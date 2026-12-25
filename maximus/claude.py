"""Shared settings for every conversation with Claude, plus plain-English errors.

He runs on your own Anthropic account and on nothing else: an API key you pasted in, or a sign-in you did for him (see
signin.py). A Claude login that may be on this computer is never looked at: the engine gets folders of its own, and every
other way to sign in is blanked out.
"""

from __future__ import annotations

import functools
import sys
from typing import Any

import anyio
import httpx2 as httpx
from claude_agent_sdk import ClaudeAgentOptions, SystemMessage

from . import __version__
from .store import DATA


if sys.platform == "win32":  # the engine is a console program: without this a black window pops up behind the overlay
    anyio.open_process = functools.partial(anyio.open_process, creationflags=0x08000000)


API = "https://api.anthropic.com"
NOT_THESE = ("ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX",
             "CLAUDE_CODE_USE_FOUNDRY", "ANTHROPIC_MODEL", "ANTHROPIC_CUSTOM_HEADERS", "ANTHROPIC_PROFILE", "ANTHROPIC_FEDERATION_RULE_ID",
             "ANTHROPIC_ORGANIZATION_ID", "ANTHROPIC_IDENTITY_TOKEN", "ANTHROPIC_IDENTITY_TOKEN_FILE")
HOME = DATA / "engine"                                        # the engine's own settings folder
ACCOUNT = HOME / "account"                                    # and where it keeps a sign-in that has no key
NO_KEY = "I can't think before you sign in. Click me and I'll show you how."
_key = ""
_signed_in = False


def use_key(value: str) -> None:
    global _key
    _key = value


def use_signin(value: bool) -> None:
    global _signed_in
    _signed_in = value


def has_key() -> bool:
    """Can he think? With a key, or because you signed in."""
    return bool(_key) or _signed_in


def check_key(value: str) -> None:
    """Ask Anthropic if this key works. Listing the models is free. Raises ValueError with what to do."""
    value = value.strip()
    if not value.startswith("sk-ant-") or not value.isascii() or any(c.isspace() for c in value):
        raise ValueError("That isn't an API key from Anthropic. It starts with sk-ant-")
    try:
        r = httpx.get(API + "/v1/models", headers={"x-api-key": value, "anthropic-version": "2023-06-01"}, timeout=15)
    except httpx.HTTPError as exc:
        raise ValueError("I couldn't reach Anthropic. Check your internet and try again.") from exc
    if r.status_code in (401, 403):
        raise ValueError("Anthropic says this key doesn't work. Copy it again, or make a new one.")
    if r.status_code == 400:
        raise ValueError("This key needs a workspace. Make a new one, and pick a workspace under Scope instead of Organization.")
    if r.status_code >= 400:
        raise ValueError("Anthropic has a problem right now. Try again in a moment.")


def options(**kw: Any) -> ClaudeAgentOptions:
    """Uses the engine that came along with the app, never one that is installed on this computer."""
    if not has_key():
        raise ValueError(NO_KEY)
    base: dict[str, Any] = dict(
        setting_sources=[],
        strict_mcp_config=True,
        include_partial_messages=True,
        max_buffer_size=64 * 1024 * 1024,        # one photo he opens can be over the usual 1 MB, and then the whole answer was lost
        client_app=f"maximus-orbit/{__version__}",
        env={**dict.fromkeys(NOT_THESE, ""),
             "ANTHROPIC_API_KEY": _key,                                # empty if you signed in: then the engine uses that
             "ANTHROPIC_CONFIG_DIR": str(ACCOUNT),
             "ANTHROPIC_BASE_URL": API,
             "CLAUDE_CONFIG_DIR": str(HOME),
             "CLAUDE_CODE_SUBPROCESS_ENV_SCRUB": "1",                  # the commands he runs can't see your key
             "CLAUDE_CODE_USE_POWERSHELL_TOOL": "1",                   # else he has no way to run commands on a PC without Git
             "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC": "1",
             "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1"},                  # he has his own memory
        stderr=lambda line: None,
    )
    base.update(kw)
    return ClaudeAgentOptions(**base)


def give_up_on(message: Any) -> None:
    """The engine tries ten times, for minutes, before it says anything. With a key that doesn't work that is pointless."""
    if isinstance(message, SystemMessage) and message.subtype == "api_retry" and message.data.get("error_status") in (401, 403):
        raise RuntimeError("authentication_failed")


def cost(client: Any, result: Any) -> float:
    """What this answer cost in dollars. The engine counts up for as long as it runs, so take off what was there before."""
    total = float(getattr(result, "total_cost_usd", None) or 0)
    before = getattr(client, "_paid", 0.0) if client is not None else 0.0
    if client is not None:
        client._paid = total
    return total - before if total >= before else total


def quick(model: str, system: str, **kw: Any) -> ClaudeAgentOptions:
    """No tools, short prompt, as little waiting as possible."""
    if model == "haiku":
        kw.setdefault("thinking", {"type": "disabled"})
    kw.setdefault("effort", "low")
    return options(model=model, tools=[], system_prompt=system, **kw)


def user_message(text: str, images: list[str] | None = None) -> dict:
    content: list[dict] = [
        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}}
        for data in images or []
    ]
    content.append({"type": "text", "text": text})
    return {"type": "user", "message": {"role": "user", "content": content}, "parent_tool_use_id": None}


async def one(message: dict):
    yield message


def friendly_error(raw: str) -> str:
    low = raw.lower()
    if "credit balance" in low or "billing" in low:
        return "Your Anthropic account is out of credit. Add some at platform.claude.com/spending/billing, then try again." + (
            "" if _key else " If there should be some left, paste a key under Menu, Key & costs instead of signing in.")
    if "max_budget" in low or "budget" in low and "usd" in low:
        return OVER
    if "rate_limit" in low or "429" in low:
        return "That was too much at once for your Anthropic account. Wait a minute and try again."
    if "authentication" in low or "invalid x-api-key" in low or "invalid api key" in low or "/login" in low or "401" in low:
        return "Anthropic didn't accept your API key. Put in a new one under Menu, Key & costs." if _key else (
            "Your sign-in doesn't work any more. Sign in again under Menu, Key & costs.")
    if "overloaded" in low or "529" in low:
        return "Claude is very busy right now. Try again in a moment."
    if "maximum buffer size" in low:
        return "Something I opened was too big for me to take in. Ask me again and I'll use a smaller version."
    return raw.strip()[:500] or "Something went wrong talking to Claude."


OVER = "That's your spending limit for today, so I stopped. You can change it under Menu, Key & costs."
