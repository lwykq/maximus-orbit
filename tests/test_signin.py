"""Signing in with the browser instead of a key. A pretend engine does the signing in, the real one does the thinking."""

import asyncio
import json
import os
import sys
import threading
import time
from pathlib import Path

import pytest
from test_key import GOOD, ask, page

sys.path.insert(0, str(Path(__file__).parent / "e2e"))
from pretend import Pretend  # noqa: E402

from maximus import claude, risk, signin  # noqa: E402
from maximus.app import App  # noqa: E402


@pytest.fixture
def way(app, monkeypatch, tmp_path):
    """How the next sign-in goes. His folders are new ones, and this computer is full of other people's logins."""
    monkeypatch.setattr(claude, "HOME", tmp_path / "engine")
    monkeypatch.setattr(claude, "ACCOUNT", tmp_path / "engine" / "account")
    monkeypatch.setattr(signin, "engine", lambda: [sys.executable, str(Path(__file__).parent / "e2e" / "pretend_signin.py")])
    for name in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_OAUTH_REFRESH_TOKEN"):
        monkeypatch.setenv(name, "sk-ant-somebody-elses")
    claude.use_key("")
    yield lambda how: monkeypatch.setenv("PRETEND_SIGNIN", how)
    claude.use_signin(False)


@pytest.mark.parametrize("how", ["key", "profile"])
def test_sign_in_and_out(app, way, how):
    way(how)
    web = page(app)
    assert web.get("/api/state").json()["claude"] is False
    assert web.post("/api/signin", json={}).status_code == 200
    state = web.get("/api/state").json()
    assert state["claude"] and state["signed_in"] and not state["keys"]["claude_key"]
    env = claude.options().env
    assert env["ANTHROPIC_API_KEY"] == "" and all(env[n] == "" for n in claude.NOT_THESE)
    assert env["ANTHROPIC_CONFIG_DIR"] == str(claude.ACCOUNT) and env["CLAUDE_CONFIG_DIR"] == str(claude.HOME)
    claude.use_signin(False)
    App(app.store)                                            # started again
    assert claude.has_key()
    assert web.post("/api/signout", json={}).status_code == 200
    assert not claude.has_key() and signin.kind() == "" and not web.get("/api/state").json()["signed_in"]


@pytest.mark.parametrize("how, says", [("no", "didn't finish"), ("nothing", "didn't finish"), ("plan", "Claude plan")])
def test_a_sign_in_that_is_no_good(app, way, how, says):
    way(how)
    r = page(app).post("/api/signin", json={})
    assert r.status_code == 400 and says in r.json()["error"]
    assert not claude.has_key() and signin.kind() == "" and not app.store.get_kv("signed_in")


def test_the_last_way_you_picked_counts(app, way, monkeypatch):
    server = Pretend()
    monkeypatch.setattr(claude, "API", server.url)
    way("profile")
    web = page(app)
    web.post("/api/keys/claude_key", json={"value": GOOD})
    web.post("/api/signin", json={})
    assert not app.vault.have()["claude_key"] and claude.options().env["ANTHROPIC_API_KEY"] == ""
    web.post("/api/keys/claude_key", json={"value": GOOD})
    assert claude.options().env["ANTHROPIC_API_KEY"] == GOOD and not app.store.get_kv("signed_in") and signin.kind() == ""
    server.close()


def test_changing_your_mind(way):
    way("slow")
    said = []

    def go():
        try:
            signin.sign_in()
        except ValueError as exc:
            said.append(str(exc))
    first = threading.Thread(target=go)
    first.start()
    while signin._open is None:
        time.sleep(0.02)
    with pytest.raises(ValueError, match="already open"):
        signin.sign_in()
    signin.stop()
    first.join(15)
    assert said == ["Okay, no sign-in."] and signin._open is None and not claude.has_key()


def test_he_answers_with_a_sign_in(app, way, run, monkeypatch):
    """The real engine, with nothing but what a sign-in leaves in his folder."""
    server = Pretend()
    monkeypatch.setattr(claude, "API", server.url)
    claude.HOME.mkdir(parents=True)
    (claude.HOME / ".claude.json").write_text(json.dumps({"primaryApiKey": GOOD}))
    claude.use_signin(True)
    cid = run(ask(app, "hello"))
    assert app.store.messages(cid)[-1]["blocks"] == [{"type": "text", "text": "Ave! Everything works."}]
    assert server.seen and all(s["key"] == GOOD and not s["login"] for s in server.seen)
    server.answer = lambda body: (401, {"type": "error", "error": {"type": "authentication_error", "message": "invalid x-api-key"}})
    cid = run(ask(app, "hello"))
    assert "Sign in again" in app.store.messages(cid)[-1]["blocks"][-1]["text"]
    server.close()


def test_the_real_engine_is_there_and_nobody_is_signed_in(monkeypatch, tmp_path):
    monkeypatch.setattr(claude, "HOME", tmp_path / "engine")
    monkeypatch.setattr(claude, "ACCOUNT", tmp_path / "engine" / "account")
    assert os.path.isfile(signin.engine()[0]) and signin.kind() == ""


def test_he_never_reads_your_sign_in():
    for spot in (r"C:\Maximus\data\engine\.claude.json", "/m/data/engine/account/credentials/default.json", r"data\engine\account"):
        assert risk.SECRET.search(spot), spot


def test_a_phone_cannot_sign_in():
    from maximus.server import REMOTE
    assert not any("/api/signin".startswith(p) or "/api/signout".startswith(p) for p in REMOTE)
