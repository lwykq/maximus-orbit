"""What only happens on a Mac, with a pretend one."""

import subprocess
import sys
import types
from pathlib import Path

import pytest

from maximus import orbit, overlay

ROOT = Path(__file__).resolve().parent.parent


def rect(x, y, width, height):
    return types.SimpleNamespace(origin=types.SimpleNamespace(x=x, y=y), size=types.SimpleNamespace(width=width, height=height))


def screens(monkeypatch, *pairs):
    """Each one is (all of it, the part without menu bar and Dock), counted from the bottom left like a Mac does."""
    made = [types.SimpleNamespace(frame=lambda f=f: rect(*f), visibleFrame=lambda v=v: rect(*v)) for f, v in pairs]
    monkeypatch.setitem(sys.modules, "AppKit", types.SimpleNamespace(NSScreen=types.SimpleNamespace(screens=lambda: made)))


BIG = (0, 0, 1512, 982), (0, 70, 1512, 874)                      # 38 for the menu bar, 70 for the Dock
RIGHT = (1512, 100, 1280, 800), (1512, 100, 1280, 775)           # a second screen, a bit higher than the first


def test_he_stays_off_the_menu_bar_and_the_dock(monkeypatch):
    screens(monkeypatch, BIG)
    assert overlay.mac_area(1300, 800, 1448, 948) == (0, 38, 1512, 912)
    assert overlay.mac_area(9000, 9000, 9148, 9148) == (0, 38, 1512, 912)      # that screen was unplugged


def test_he_opens_on_the_screen_he_is_on(monkeypatch):
    screens(monkeypatch, BIG, RIGHT)
    assert overlay.mac_area(2500, 700, 2648, 848) == (1512, 107, 2792, 882)
    assert overlay.mac_area(100, 100, 248, 248) == (0, 38, 1512, 912)


def test_only_a_mac_picks_the_screen(monkeypatch):
    monkeypatch.setattr(overlay.pc, "MAC", False)
    assert overlay.main_screen() == {}
    monkeypatch.setattr(overlay.pc, "MAC", True)
    monkeypatch.setattr(overlay, "webview", types.SimpleNamespace(screens=["with the menu bar", "other"]))
    assert overlay.main_screen() == {"screen": "with the menu bar"}


def test_he_finds_orbit_on_a_mac(monkeypatch, tmp_path):
    ran = []
    monkeypatch.setattr(orbit.sys, "platform", "darwin")
    monkeypatch.setattr(orbit, "HOME", tmp_path)
    monkeypatch.setattr(orbit.subprocess, "run", lambda words, **_: ran.append(words))
    if not Path("/Applications/Orbit.app").exists():
        assert orbit.app() is None
        with pytest.raises(ValueError):
            orbit.show()
        (tmp_path / "Applications/Orbit.app").mkdir(parents=True)
        orbit.show()
        assert ran == [["open", str(tmp_path / "Applications/Orbit.app")]]


def has_bash() -> bool:
    """Windows brings a "bash" that only says you should install Linux first."""
    try:
        return subprocess.run(["bash", "-c", "echo ready"], capture_output=True, timeout=30).stdout.strip() == b"ready"
    except (OSError, subprocess.TimeoutExpired):
        return False


def test_the_mac_files_are_fine():
    import plistlib
    info = plistlib.loads((ROOT / "mac/Info.plist").read_bytes())
    assert info["LSMinimumSystemVersion"] == "14.0" and info["CFBundleExecutable"] == "maximus"
    bash = has_bash()
    for name in ("Install on Mac.command", "mac/maximus"):
        text = (ROOT / name).read_bytes().replace(b"\r\n", b"\n")
        assert text.startswith(b"#!/bin/bash\n") and text.isascii()
        if bash:
            done = subprocess.run(["bash", "-n"], input=text, capture_output=True, timeout=30)
            assert done.returncode == 0, done.stderr
