"""Stands in for the engine's own sign-in, so no test ever opens a browser or needs an account.

    pretend_signin.py auth login --console | auth status | auth logout          what happens is in PRETEND_SIGNIN
"""

import json
import os
import sys
import time
from pathlib import Path

home, account, how = Path(os.environ["CLAUDE_CONFIG_DIR"]), Path(os.environ["ANTHROPIC_CONFIG_DIR"]), os.environ["PRETEND_SIGNIN"]
keep, profile = home / "pretend.json", account / "credentials" / "default.json"
assert not [k for k in os.environ if k in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CLAUDE_CODE_OAUTH_TOKEN", "CLAUDE_CODE_OAUTH_REFRESH_TOKEN")]
what = sys.argv[2]
if what == "login":
    assert sys.argv[3:] == ["--console"]
    if how == "slow":
        time.sleep(60)
    if how == "no":
        sys.exit(1)
    if how == "profile":                                      # signed in without a key: status says nothing about it
        profile.parent.mkdir(parents=True, exist_ok=True)
        profile.write_text("{}")
    elif how != "nothing":
        keep.write_text(json.dumps({"loggedIn": True, "authMethod": {"key": "api_key", "plan": "claude.ai"}[how]}))
elif what == "status":
    print(keep.read_text() if keep.exists() else json.dumps({"loggedIn": False, "authMethod": "none"}))
elif what == "logout":
    keep.unlink(missing_ok=True)
