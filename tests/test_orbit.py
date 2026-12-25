"""Your Claude Code chats: he may only look when you said so, finds the right one and never changes a file."""

import json
import os
import time

import pytest
from starlette.testclient import TestClient

from maximus import orbit, tools
from maximus.gallery import READY
from maximus.server import create

ONE, TWO, HELPER = (f"{n}0000000-0000-4000-8000-000000000000" for n in "123")


def line(kind, text, **more):
    said = text if kind == "user" else [{"type": "text", "text": text}, {"type": "tool_use", "id": "t", "name": "Bash", "input": {"command": "secret step"}}]
    return json.dumps({"type": kind, "cwd": "C:\\Work\\garden", "timestamp": "2026-12-20T10:00:00Z", "message": {"role": kind, "content": said}, **more}, separators=(",", ":")) + "\n"


@pytest.fixture
def logs(tmp_path, monkeypatch):
    folder = tmp_path / "claude" / "projects" / "C--Work-garden"
    folder.mkdir(parents=True)
    monkeypatch.setenv("CLAUDE_CONFIG_DIR", str(tmp_path / "claude"))
    monkeypatch.setattr(orbit, "_app_folders", lambda: iter([]))
    (folder / f"{ONE}.jsonl").write_text(
        line("user", "<command-name>/clear</command-name>") + line("user", "water the tomatoes at noon") + line("assistant", "Done, the pump runs at noon.")
        + line("user", "now the roses too") + line("assistant", "They share the pump now."), "utf-8")
    (folder / f"{TWO}.jsonl").write_text(line("user", "make a weather map") + line("assistant", "Here it is."), "utf-8")
    (folder / f"{HELPER}.jsonl").write_text(line("user", "search every file", isSidechain=True), "utf-8")
    (folder / "notes.jsonl").write_text(line("user", "not a chat"), "utf-8")
    for age, name in enumerate((TWO, ONE, HELPER)):
        os.utime(folder / f"{name}.jsonl", (time.time() - age * 100,) * 2)
    return folder


def test_list_has_what_you_typed_and_no_helpers(logs):
    assert [(c["id"], c["title"], c["folder"]) for c in orbit.Chats().list()] == [(TWO, "make a weather map", "garden"), (ONE, "water the tomatoes at noon", "garden")]


def test_titles_from_the_app_are_used(logs, tmp_path, monkeypatch):
    names = tmp_path / "names" / "a" / "b"
    names.mkdir(parents=True)
    (names / "local_1.json").write_text(json.dumps({"cliSessionId": ONE, "title": "Garden pump"}), "utf-8")
    (names / "local_2.json").write_text("{half", "utf-8")
    monkeypatch.setattr(orbit, "_app_folders", lambda: iter([tmp_path / "names"]))
    assert orbit.Chats().list()[1]["title"] == "Garden pump"


def test_search_finds_words_from_the_middle(logs):
    found, done = orbit.Chats().search("ROSES pump tomatoes")
    assert not found and done                                  # "pump" was only said by Claude
    found, done = orbit.Chats().search("ROSES tomatoes")
    assert [c["id"] for c in found] == [ONE] and "tomatoes" in found[0]["line"]


def test_search_sees_what_was_added_since(logs):
    chats = orbit.Chats()
    assert not chats.search("tulips")[0]
    with (logs / f"{TWO}.jsonl").open("a", encoding="utf-8") as f:
        f.write(line("user", "and tulips") + '{"type":"user","half')
    assert [c["id"] for c in chats.search("tulips")[0]] == [TWO]
    (logs / f"{TWO}.jsonl").write_text(line("user", "started over"), "utf-8")
    assert not chats.search("tulips")[0]                        # shorter than before, so it was read again
    assert [c["id"] for c in chats.search("started")[0]] == [TWO]


def test_read_leaves_out_the_steps(logs):
    words = orbit.Chats().read(ONE)
    assert "They typed: now the roses too" in words and "They share the pump now." in words
    assert "secret step" not in words and "/clear" not in words
    assert orbit.Chats().read(ONE, most=80).startswith("(This is the end")


@pytest.mark.parametrize("bad", ["", "../../secret", "..\\x", "*", f"{ONE}/../{TWO}", ONE.upper() + "x"])
def test_only_real_ids_can_be_read(logs, bad):
    with pytest.raises(ValueError):
        orbit.Chats().read(bad)


def test_nothing_is_changed(logs):
    before = {f.name: (f.read_bytes(), f.stat().st_mtime) for f in logs.iterdir()}
    chats = orbit.Chats()
    chats.list(), chats.search("roses"), chats.read(ONE)
    assert before == {f.name: (f.read_bytes(), f.stat().st_mtime) for f in logs.iterdir()}


def test_tools_are_only_there_when_you_switched_it_on(app):
    assert app.store.get("orbit") is False
    names = {tools.PREFIX + n for n in tools.ORBIT}
    assert not names & set(tools.build(app, "x", False)[1])
    app.change_settings({"orbit": True})
    assert names <= set(tools.build(app, "x", False)[1])


def test_the_galaxy_page(app, logs):
    web = TestClient(create(app), base_url="http://127.0.0.1:8437")
    cid = app.store.new_chat("Hello")
    app.store.add_message(cid, "user", [{"type": "text", "text": "hi"}])
    got = web.get("/api/galaxy").json()
    assert [(c["id"], c["said"]) for c in got["mine"]] == [(cid, 1)] and got["claude"] == []
    app.change_settings({"orbit": True})
    got = web.get("/api/galaxy").json()
    assert [c["id"] for c in got["claude"]] == [TWO, ONE] and "first" not in got["claude"][0]


def test_ready_made_widgets(app):
    web = TestClient(create(app), base_url="http://127.0.0.1:8437")
    assert {w["id"] for w in web.get("/api/gallery").json()} == set(READY) and web.post("/api/gallery/nope", json={}).status_code == 404
    for key in READY:
        slug = web.post(f"/api/gallery/{key}", json={}).json()["slug"]
        page = web.get(f"/widget-frame/{slug}")
        assert page.status_code == 200 and "sandbox allow-scripts" in page.headers["content-security-policy"]
    assert all(w["on"] for w in web.get("/api/gallery").json())
