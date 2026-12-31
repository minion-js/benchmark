"""Plays the scenarios of chat/spec.md on the main monitor with real input and writes raw values.

python scripts/chat/run.py --apps minion,electron --scenarios all --rounds 5 --out <folder>

Needs the data server, the build of build.ps1 and a file with the paths of the apps, see
chat/measuring.md. The first touch of the mouse or the keyboard ends the run."""

import argparse
import ctypes as c
from datetime import datetime
import json
from pathlib import Path
import random
import sys
import time
import traceback
import urllib.request

c.WinDLL("user32").SetProcessDpiAwarenessContext(c.c_void_p(-4))

from capture import Capture
from scenarios import SCENARIOS, SERVER
from session import ORIGIN, SIZE, ForeignInput, Input, Lost, Session

ATTEMPTS = 3
# time from the window to the first step, the same for every app
READY = 1.5
# a clip is in view when the chat opens, so every app has to load it
CLIP = {"3", "4", "5", "6", "9", "10", "11", "12a", "12b", "12d"}


def server_log():
    with urllib.request.urlopen(SERVER + "/control/log") as answer:
        return json.load(answer)


def play(app, exe, name, hand, capture=None, picture=None):
    """One scenario in a fresh process: the times with a recording, or the cost without"""
    s = Session(app, exe, hand, capture)
    server_log()
    try:
        result = steps(s, name, capture, picture)
        if reason := s.gone():
            raise Lost(reason)
        return result
    except ForeignInput:
        raise
    except Exception:
        # the end of the app is the reason for any other error
        if reason := s.gone():
            raise Lost(reason)
        raise
    finally:
        s.close()


def steps(s, name, capture, picture):
    if name != "1a":
        s.start()
        s.front()
        s.wait(READY)
    times = SCENARIOS[name](s)
    if name == "1a":
        s.front()
    s.park()
    if capture and picture:
        capture.picture(picture, *ORIGIN, *SIZE)
    if not capture:
        cost, s.cost = s.cost, None
        used = cost.stop()
    log = server_log()
    videos = sum(x["name"].endswith(".mp4") for x in log)
    if name in CLIP and not videos:
        raise Lost("the visible clip was never requested")
    return times if capture else dict(**used, requests=len(log), videoRequests=videos)


def attempts(run, failed):
    for _ in range(ATTEMPTS):
        try:
            return run()
        except Lost as reason:
            failed.append(str(reason))
            print("  again:", reason, flush=True)
            time.sleep(1)
        except ForeignInput:
            raise
        except Exception as error:
            # the other apps go on, the run of this one stays empty with its reason
            traceback.print_exc()
            failed.append(repr(error))
            break
    return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apps", default="minion,electron,flutter,gpui,slint")
    parser.add_argument("--scenarios", default="all", help="all or names like 2,4,12a")
    parser.add_argument("--passes", default="times,cost")
    parser.add_argument("--rounds", type=int, default=5)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--config", type=Path, default=Path("chat/apps.local.json"))
    parser.add_argument("--test-guard", action="store_true")
    options = parser.parse_args()
    config = json.loads(options.config.read_text())
    native = Path(config["native"])
    paths = {k: Path(config["apps"][k]).resolve() for k in options.apps.split(",")}
    names = (
        list(SCENARIOS) if options.scenarios == "all" else options.scenarios.split(",")
    )
    if unknown := set(names) - set(SCENARIOS):
        parser.error(f"unknown scenarios {unknown}")
    urllib.request.urlopen(SERVER + "/control/log").close()
    options.out.mkdir(parents=True, exist_ok=True)
    pictures = options.out / "pictures"
    pictures.mkdir(exist_ok=True)

    # two drivers would take the pointer from each other
    kernel = c.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW(None, False, "ChatBenchDriver")
    if c.get_last_error() == 183:
        sys.exit("Another driver is running")

    capture = Capture(native)
    calibration = capture.calibrate()
    if calibration["seen"] < 150 or abs(calibration["refreshMs"] - 1000 / 165) > 0.6:
        sys.exit(f"The capture is not exact enough: {calibration}")
    hand = Input(native)
    try:
        # the first start tells where an app puts its window and fills the file cache
        for app, exe in paths.items():
            s = Session(app, exe, hand)
            try:
                s.start()
                s.front()
                s.wait(READY)
                s.park()
                if options.test_guard:
                    s.point(760, 400)
                    hand.dll.fakeForeignInput()
                    s.wheel(1, up=True)
            finally:
                s.close()
        for number in range(1, options.rounds + 1):
            for name in names:
                order = list(paths)
                random.Random(f"{number} {name}").shuffle(order)
                for part in options.passes.split(","):
                    # 13 is about cost only, the two starts are about time only
                    if name in (("13",) if part == "times" else ("1a", "1b")):
                        continue
                    for place, app in enumerate(order, 1):
                        file = options.out / f"{number}-{name}-{app}-{part}.json"
                        if file.exists():
                            continue
                        failed, exe = [], paths[app]
                        started = datetime.now().isoformat(timespec="seconds")
                        picture = pictures / f"{number}-{name}-{app}.png"
                        result = attempts(
                            lambda: (
                                play(app, exe, name, hand, capture, picture)
                                if part == "times"
                                else play(app, exe, name, hand)
                            ),
                            failed,
                        )
                        row = {
                            "app": app,
                            "scenario": name,
                            "round": number,
                            "place": place,
                            "started": started,
                            "calibration": calibration,
                            part: result,
                            "failed": failed,
                        }
                        file.write_text(json.dumps(row, indent=1) + "\n")
                        print(started[11:], number, name, app, part, str(result)[:400], flush=True)
    except ForeignInput:
        sys.exit("Stopped: somebody used the mouse or the keyboard. The app is closed.")
    finally:
        hand.dll.stopGuard()


if __name__ == "__main__":
    main()
