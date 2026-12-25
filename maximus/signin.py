"""Signing in with the browser, so nobody has to make and copy a key.

The engine does this by itself: it opens Anthropic's own page, you say yes there, and it keeps what it gets in his folder.
It has to be a Claude Console account, the kind that pays for what it uses. Anthropic doesn't let other apps use a Claude
plan (Free, Pro, Max), so a sign-in like that is thrown away again. A Claude that is installed here is never touched.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import threading
from pathlib import Path

import claude_agent_sdk

from . import claude

HIDDEN = {"creationflags": 0x08000000} if sys.platform == "win32" else {}
WAIT = 600                                                    # seconds you have to say yes in the browser
AGAIN = "The sign-in didn't finish. Try it again, or paste a key instead."
_lock = threading.Lock()
_open: subprocess.Popen | None = None
_stopped = False


def engine() -> list[str]:
    return [str(Path(claude_agent_sdk.__file__).parent / "_bundled" / ("claude.exe" if sys.platform == "win32" else "claude"))]


def surroundings() -> dict[str, str]:
    """The same folders he uses to think, and nothing about any other Claude on this computer."""
    clean = {k: v for k, v in os.environ.items() if not k.upper().startswith(("ANTHROPIC_", "CLAUDE"))}
    return {**clean, "CLAUDE_CONFIG_DIR": str(claude.HOME), "ANTHROPIC_CONFIG_DIR": str(claude.ACCOUNT), "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1"}


def _ask(*words: str) -> str:
    try:
        return subprocess.run([*engine(), "auth", *words], env=surroundings(), stdin=subprocess.DEVNULL, capture_output=True,
                              text=True, encoding="utf-8", errors="replace", timeout=60, **HIDDEN).stdout
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ValueError(AGAIN) from exc


def kind() -> str:
    """What is saved: "console", "plan" (which he may not use), or "" for nothing."""
    try:
        found = json.loads(_ask("status"))
    except ValueError:
        found = {}
    if found.get("loggedIn"):
        return "console" if found.get("authMethod") == "api_key" else "plan"
    return "console" if any((claude.ACCOUNT / "credentials").glob("*.json")) else ""   # signed in without a key: status doesn't know about it


def sign_in() -> None:
    """Opens the browser and waits for you. Raises ValueError with what to do."""
    global _open, _stopped
    if not _lock.acquire(blocking=False):
        raise ValueError("Your browser is already open for this. Finish it there first.")
    try:
        _stopped = False
        claude.HOME.mkdir(parents=True, exist_ok=True)
        try:
            _open = subprocess.Popen([*engine(), "auth", "login", "--console"], env=surroundings(), stdin=subprocess.DEVNULL,
                                     stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **HIDDEN)
            code = _open.wait(WAIT)
        except subprocess.TimeoutExpired as exc:
            raise ValueError("That took too long, so I stopped waiting. Try it again.") from exc
        except OSError as exc:
            raise ValueError(AGAIN) from exc
        if _stopped:
            raise ValueError("Okay, no sign-in.")
        got = kind() if code == 0 else ""
        if got == "plan":
            sign_out()
            raise ValueError("That was your Claude plan. Anthropic doesn't let other apps use it, so pick your Claude Console account.")
        if not got:
            raise ValueError(AGAIN)
    finally:
        stop()
        _open = None
        _lock.release()


def stop() -> None:
    """You changed your mind, or he is being closed."""
    global _stopped
    if (waiting := _open) and waiting.poll() is None:
        _stopped = True
        waiting.kill()
        waiting.wait(10)


def sign_out() -> None:
    _ask("logout")
    for left in (claude.ACCOUNT / "credentials").glob("*.json"):
        left.unlink(missing_ok=True)

