"""What he knows about your Claude Code chats, the ones Orbit shows as a galaxy. Off until you switch it on.

Reads the files Claude Code already keeps on this computer and never changes them. Finding a chat happens here. Only what
he then reads to answer you goes to Anthropic, like everything else he looks at.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Iterator

HOME = Path.home()
NOT_TYPED = re.compile(r"^(<|Caveat:|\[Request interrupted|This session is being continued)")
PASTED = re.compile(r"<pasted_content[\s\S]*?</pasted_content[^>]*>")
SESSION = re.compile(r"[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}")
MAX_LINE = 400_000                                            # longer than this is a pasted picture or file, never something typed
HEAD = 256_000
SECONDS = 8.0                                                 # looking through every chat stops after this and says so
MOST = 300


def logs() -> Path:
    return Path(os.environ.get("CLAUDE_CONFIG_DIR") or HOME / ".claude") / "projects"


def _app_folders() -> Iterator[Path]:
    """Where the Claude app keeps the names of its chats."""
    if sys.platform == "win32":
        local, roots = Path(os.environ.get("LOCALAPPDATA", "")), [Path(os.environ.get("APPDATA", ""))]
        roots += [p / "LocalCache" / "Roaming" for p in (local / "Packages").glob("Claude_*")]
        roots = [r / "Claude" for r in roots] + [local / "Claude-Data", local / "Claude"]
    else:
        roots = [HOME / "Library" / "Application Support" / "Claude"]
    for root in roots:
        yield root / "claude-code-sessions"
        yield from root.glob("claude_*/claude-code-sessions")


def titles() -> dict[str, str]:
    found: dict[str, str] = {}
    for folder in _app_folders():
        for file in folder.glob("*/*/local_*.json"):
            try:
                chat = json.loads(file.read_text("utf-8"))
                if chat.get("cliSessionId") and chat.get("title"):
                    found[chat["cliSessionId"]] = " ".join(str(chat["title"]).split())[:120]
            except (OSError, ValueError, AttributeError):
                continue                                      # half written just now
    return found


def _words(entry: dict) -> str:
    content = (entry.get("message") or {}).get("content") or ""
    if isinstance(content, str):
        return content.strip()
    return "\n\n".join(p.get("text", "") for p in content if isinstance(p, dict) and p.get("type") == "text").strip()


def typed(entry: dict) -> str:
    """What you typed yourself, or nothing."""
    if entry.get("type") != "user" or any(entry.get(k) for k in ("isMeta", "isSidechain", "isCompactSummary")):
        return ""
    if (entry.get("origin") or {}).get("kind", "human") != "human":
        return ""
    words = " ".join(PASTED.sub(" (pasted text) ", _words(entry)).split())
    return "" if NOT_TYPED.match(words) else words


def _entries(data: bytes, kinds: tuple[bytes, ...]) -> Iterator[dict]:
    for line in data.split(b"\n"):
        if len(line) > MAX_LINE or not any(k in line for k in kinds):
            continue
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if isinstance(entry, dict):
            yield entry


USER, ASSISTANT = b'"type":"user"', b'"type":"assistant"'


class Chats:
    """Remembers what it read, so asking again is quick."""

    def __init__(self) -> None:
        self.heads: dict[Path, tuple[str, str]] = {}          # the first thing you typed, and the folder
        self.said: dict[Path, tuple[int, str]] = {}           # everything you typed, and how much of the file that was

    def files(self) -> list[tuple[float, Path]]:
        found = []
        for file in logs().glob("*/*.jsonl"):
            if SESSION.fullmatch(file.stem):
                try:
                    found.append((file.stat().st_mtime, file))
                except OSError:
                    continue
        return sorted(found, reverse=True)

    def _head(self, file: Path) -> tuple[str, str]:
        if file not in self.heads:
            with file.open("rb") as f:
                data = f.read(HEAD)
            first, cwd = "", ""
            for entry in _entries(data, (USER,)):
                cwd = cwd or str(entry.get("cwd") or "")
                if first := typed(entry):
                    break
            if not first and len(data) < HEAD:
                return "", cwd                                # nothing typed yet, so look again next time
            self.heads[file] = first[:200], cwd
        return self.heads[file]

    def list(self, most: int = MOST) -> list[dict]:
        """The newest chats first. Ones where you never typed anything, like a helper's, are left out."""
        names, out = titles(), []
        for when, file in self.files():
            try:
                first, cwd = self._head(file)
            except OSError:
                continue
            title = names.get(file.stem) or first[:80]
            if title:
                folder = re.split(r"[\\/]", cwd.rstrip("\\/"))[-1]
                out.append({"id": file.stem, "title": title, "folder": "" if folder.startswith("scratch-") else folder, "updated": when, "first": first})
            if len(out) >= most:
                break
        return out

    def _typed(self, file: Path) -> str:
        size, words = self.said.get(file, (0, ""))
        now = file.stat().st_size
        if now < size:
            size, words = 0, ""
        if now > size:
            with file.open("rb") as f:
                f.seek(size)
                data = f.read()
            end = data.rfind(b"\n") + 1                       # a line that is still being written is read next time
            words += "".join("\n" + t for e in _entries(data[:end], (USER,)) if (t := typed(e)))
            self.said[file] = size + end, words
        return words

    def search(self, query: str, most: int = 12) -> tuple[list[dict], bool]:
        """Chats where every word is in the name or in something you typed, and whether there was time to look at all of them."""
        want, start, out = query.lower().split(), time.monotonic(), []
        where = {file.stem: file for _, file in self.files()}
        for chat in self.list(10_000):
            if time.monotonic() - start > SECONDS:
                return out, False
            words = f"{chat['title']} {chat['folder']}"
            if not all(w in words.lower() for w in want):
                try:
                    words += self._typed(where[chat["id"]])
                except OSError:
                    continue
                if not all(w in words.lower() for w in want):
                    continue
            line = next((t for t in words.split("\n")[1:] if any(w in t.lower() for w in want)), chat["first"])
            out.append({**chat, "line": line[:220]})
            if len(out) >= most:
                break
        return out, True

    def read(self, session: str, most: int = 14_000) -> str:
        """The end of one chat: what you typed and what Claude answered, without the steps in between."""
        if not SESSION.fullmatch(session):
            raise ValueError("That isn't the id of a chat. Look for it with claude_code_chats first.")
        file = next(logs().glob(f"*/{session}.jsonl"), None)
        if not file:
            raise ValueError("That chat isn't on this computer anymore.")
        parts: list[str] = []
        with file.open("rb") as f:
            f.seek(max(0, file.stat().st_size - 24_000_000))
            data = f.read()
        for entry in _entries(data, (USER, ASSISTANT)):
            if entry.get("type") == "user":
                if words := typed(entry):
                    parts.append(f"[{str(entry.get('timestamp', ''))[:16].replace('T', ' ')}] They typed: {words[:1500]}")
            elif not entry.get("isSidechain") and (words := _words(entry)):
                parts.append(f"Claude: {words[:1800]}")
        kept, size = [], 0
        for part in reversed(parts):
            if size + len(part) > most:
                break
            kept.append(part)
            size += len(part)
        cut = "(This is the end of a longer chat.)\n\n" if len(kept) < len(parts) else ""
        return cut + "\n\n".join(reversed(kept)) if kept else "Nothing was said in that chat yet."


# -- the Orbit app itself --------------------------------------------------------------------------------------------
def app() -> Path | None:
    """Where Orbit is on this computer, if it's here. https://github.com/lwykq/orbit"""
    if sys.platform == "darwin":
        return next((spot for spot in (Path("/Applications/Orbit.app"), HOME / "Applications/Orbit.app") if spot.is_dir()), None)
    if sys.platform != "win32":
        return None
    programs = Path(os.environ.get("APPDATA", "")) / "Microsoft/Windows/Start Menu/Programs/Orbit.lnk"
    for spot in (Path(os.environ.get("LOCALAPPDATA", "")) / "Programs/lwykq/Orbit/Orbit.exe", programs, HOME / "Desktop/Orbit.lnk"):
        if spot.is_file():
            return spot
    return None


def show() -> None:
    spot = app()
    if not spot:
        raise ValueError("Orbit isn't on this computer. It's free: github.com/lwykq/orbit")
    if sys.platform == "darwin":
        subprocess.run(["open", str(spot)], timeout=20, check=False)
        return
    os.startfile(spot)                                        # type: ignore[attr-defined]
