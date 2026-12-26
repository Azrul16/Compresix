"""Run from the repository root with the project interpreter."""

import argparse
import json
import os
import re
import secrets
import signal
import subprocess
import sys
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
os.chdir(ROOT)
local = ROOT / ".local"
local.mkdir(mode=0o700, exist_ok=True)
config = local / "pair.json"
pid = local / "monitor.pid"
win = os.name == "nt"


def health(settings: dict) -> bool:
    try:
        with urlopen(
            Request(
                "http://127.0.0.1:8765/v1/health",
                headers={"Authorization": "Bearer " + settings["key"]},
            ),
            timeout=1,
        ) as r:
            return r.status == 200
    except (URLError, OSError):
        return False


def monitor(settings: dict):
    with pid.open("x") as handle:
        handle.write(str(os.getpid()))
    env = dict(
        os.environ, COMPRESIX_ORIGIN=settings["origin"], COMPRESIX_KEY=settings["key"]
    )
    child = None

    def finish(*args):
        raise SystemExit

    signal.signal(signal.SIGTERM, finish)
    try:
        for _ in range(3):
            if not pid.exists():
                break
            child = subprocess.Popen([sys.executable, "-m", "server.app"], env=env)
            while child.poll() is None and pid.exists():
                time.sleep(0.25)
            if child.poll() is None:
                break
            time.sleep(1)
    finally:
        if child and child.poll() is None:
            child.terminate()
            try:
                child.wait(timeout=4)
            except subprocess.TimeoutExpired:
                child.kill()
        pid.unlink(missing_ok=True)
        (local / "stopping").unlink(missing_ok=True)


def startup(enable: bool):
    path = (
        Path(os.environ["APPDATA"])
        / "Microsoft/Windows/Start Menu/Programs/Startup/Compresix.cmd"
        if win
        else Path.home() / ".config/autostart/compresix.desktop"
    )
    if not enable:
        path.unlink(missing_ok=True)
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    script = Path(__file__).resolve()
    if win:
        content = f'@start "" "{Path(sys.executable).with_name("pythonw.exe")}" "{script}" start\n'
    else:
        content = f'[Desktop Entry]\nType=Application\nName=Compresix\nExec="{sys.executable}" "{script}" start\nTerminal=false\n'
    path.write_text(content)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "command",
        choices=[
            "pair",
            "start",
            "monitor",
            "status",
            "stop",
            "restart",
            "enable-login",
            "disable-login",
        ],
    )
    parser.add_argument("origin", nargs="?")
    a = parser.parse_args()
    cmd = a.command
    if cmd.endswith("login"):
        startup(cmd == "enable-login")
        return
    if cmd == "pair":
        if pid.exists():
            sys.exit("Stop the engine before pairing.")
        if not re.fullmatch(
            r"chrome-extension://[a-p]{32}|moz-extension://[0-9a-f-]{36}|userscript",
            a.origin or "",
        ):
            sys.exit("Use the origin shown in settings.")
        with os.fdopen(
            os.open(config, os.O_CREAT | os.O_TRUNC | os.O_WRONLY, 0o600), "w"
        ) as f:
            json.dump({"origin": a.origin, "key": secrets.token_urlsafe(32)}, f)
        print(json.loads(config.read_text())["key"])
        return
    if not config.exists():
        sys.exit("Pair first.")
    settings = json.loads(config.read_text())
    if cmd == "monitor":
        monitor(settings)
        return
    if cmd == "status":
        print("online" if health(settings) else "offline")
        return
    if cmd in ["stop", "restart"]:
        marker = local / "stopping"
        if pid.exists():
            pid.rename(marker)
            for _ in range(60):
                if not marker.exists():
                    break
                time.sleep(0.1)
        if cmd == "stop":
            return
    if pid.exists() or health(settings):
        return
    subprocess.Popen(
        [sys.executable, __file__, "monitor"],
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=not win,
        creationflags=subprocess.CREATE_NO_WINDOW if win else 0,
    )
    for _ in range(50):
        time.sleep(0.1)
        if health(settings):
            return
    sys.exit("Startup failed. Check the port and .local/monitor.pid.")


if __name__ == "__main__":
    main()
