"""Plays the scenarios of chat/spec.md on a phone and writes raw values, see chat/measuring.md.

python scripts/chat/android.py --data <silent data folder> --rounds 3 --out <folder>

The apps have to be installed. The driver changes no setting and no volume. It ends when somebody
touches the phone, when a call is active or when another window is in front."""

import argparse
from datetime import datetime
import json
import os
from pathlib import Path
import random
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.request

from android_frames import (
    Broken,
    Take,
    cpu,
    list_position,
    memory,
    recording_times,
    recording_values,
)
from android_scenarios import SCENARIOS, build, calibrate, open_chat, register

APPS = {
    "minion": "dev.minionbench.chat",
    "react-native": "dev.minionbench.chatrn",
    "flutter": "dev.minionbench.chat_flutter",
    "nitro-ui": "dev.minionbench.chatnitro",
}
FOLDER = "/data/local/tmp/chat-bench"
ADB = Path(os.environ["LOCALAPPDATA"]) / "Android/Sdk/platform-tools/adb.exe"
ROOT = Path(__file__).resolve().parents[2]
# the apps ask this port of the phone
PORT = 8787
ATTEMPTS = 2
# a clip is in view when the chat opens, so every app has to load it
CLIP = {"3", "4", "5", "6", "9", "10", "11", "12b"}
MIN_DISTANCE = 95
MIN_BATTERY = 7
CANVAS = 0xEE, 0xF1, 0xF4
COOL_MINUTES = 10


class Stopped(Exception):
    """The phone is not ours at the moment. The whole run ends"""


def find(pattern, text, what):
    match = re.search(pattern, text)
    if not match:
        raise Stopped(f"The phone does not tell its {what}")
    return match


def music_volume(text):
    part = text.partition("- STREAM_MUSIC:")[2].partition("- STREAM_")[0]
    return int(find(r"streamVolume:\s*(\d+)", part, "media volume")[1])


def bars(text):
    """Height of the status bar and of the navigation bar in px"""
    frame = r"type={}\s+frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\]"
    top = find(frame.format("statusBars"), text, "status bar")
    bottom = find(frame.format("navigationBars"), text, "navigation bar")
    return int(top[4]), int(bottom[4]) - int(bottom[2])


def keyboard_top(text):
    frames = re.findall(r"type=ime\s+frame=\[\d+,(\d+)\]\[\d+,(\d+)\]", text)
    tops = [int(top) for top, bottom in frames if int(bottom) > int(top) > 0]
    if not tops:
        raise Broken("the keyboard did not open")
    return min(tops)


def touch_screens(text, own="Chat Bench"):
    """Event files of the real screen"""
    parts = re.split(r"^add device \d+: ", text, flags=re.M)[1:]
    return [p.split()[0] for p in parts if own not in p and re.search(r"\b0035\s+: value", p)]


class Phone:
    def __init__(self, serial, port):
        self.serial, self.port = serial, port
        self.reversed = False

    def adb(self, *args, text=True):
        done = subprocess.run([ADB, "-s", self.serial, *args], capture_output=True)
        if done.returncode:
            raise Stopped(f"adb {args[0]}: {done.stderr.decode(errors='replace').strip()}")
        return done.stdout.decode("utf-8", "replace") if text else done.stdout

    def shell(self, command):
        # a command may find nothing, only a lost phone is an error
        return self.adb("shell", f"{command}; true")

    def connect(self):
        rules = self.adb("reverse", "--list")
        if f"tcp:{PORT} " in rules:
            raise Stopped(f"Port {PORT} of the phone is already in use: {rules.strip()}")
        self.adb("reverse", f"tcp:{PORT}", f"tcp:{self.port}")
        self.reversed = True

    def prepare(self):
        self.shell(f"mkdir -p {FOLDER}")
        width, height = find(r"(\d+)x(\d+)\s*$", self.shell("wm size").strip(), "size").groups()
        density = find(r"(\d+)\s*$", self.shell("wm density").strip(), "density")[1]
        top, bottom = bars(self.shell("dumpsys window displays"))
        self.home = find(
            r"([\w.]+)/",
            self.shell(
                "cmd package resolve-activity --brief -a android.intent.action.MAIN"
                " -c android.intent.category.HOME"
            ),
            "home screen",
        )[1]
        self.touch = touch_screens(self.shell("getevent -p 2>/dev/null"))
        if not self.touch:
            raise Stopped("The real touch screen was not found")
        self.cores = int(self.shell("nproc"))
        self.layout = dict(
            width=int(width), height=int(height), density=int(density), top=top, bottom=bottom
        )

    def state(self):
        battery = self.shell("dumpsys battery")
        thermal = self.shell("dumpsys thermalservice")
        return dict(
            level=int(find(r"level: (\d+)", battery, "battery level")[1]),
            battery=int(find(r"temperature: (\d+)", battery, "temperature")[1]) / 10,
            thermal=int(find(r"Thermal Status: (\d+)", thermal, "thermal status")[1]),
        )

    def ready(self):
        """Read only. Ends the run instead of changing anything"""
        if volume := music_volume(self.shell("dumpsys audio")):
            raise Stopped(f"The media volume is {volume}, not 0. Turn it down with the buttons")
        if self.shell("settings get global low_power").strip() == "1":
            raise Stopped("The battery saver is on")
        if "mWakefulness=Awake" not in self.shell("dumpsys power | grep mWakefulness="):
            raise Stopped("The screen is off")
        keyguard = self.shell("dumpsys window | grep -E 'mDreamingLockscreen='")
        if "mDreamingLockscreen=true" in keyguard:
            raise Stopped("The phone is locked")

    def cool(self, limit):
        end = time.time() + COOL_MINUTES * 60
        while True:
            state = self.state()
            if state["level"] < MIN_BATTERY:
                raise Stopped(f"The battery is at {state['level']}%")
            if state["thermal"] > 1:
                raise Stopped(f"The phone is too hot: {state}")
            if state["battery"] <= limit and state["thermal"] == 0:
                return state
            if time.time() > end:
                raise Stopped(f"The phone stays too warm: {state}")
            print("  waits for the phone to cool down:", state, flush=True)
            time.sleep(15)

    def end(self, package):
        self.shell(f"am force-stop {package}")

    def play(self, package, steps, mode, tree=False, extra=""):
        """Runs one script on the phone and returns the folder with everything it wrote"""
        settings = dict(
            D=FOLDER,
            PKG=package,
            ACTIVITY=f"{package}.MainActivity",
            HOME_PKG=self.home,
            TOUCH=" ".join(self.touch),
            MODE=mode,
            TREE="1" if tree else "",
            REGISTER=register(self.layout["width"], self.layout["height"]),
        )
        head = "".join(f"{name}='{value}'\n" for name, value in settings.items())
        library = (Path(__file__).parent / "android_device.sh").read_text("utf-8")
        tail = f"{extra}\nrun | uinput - > /dev/null 2> $D/uinput.err\n"
        local = Path(tempfile.mkdtemp(prefix="chat-bench-"))
        try:
            script = local / "run.sh"
            script.write_bytes((head + library + steps.script() + tail).encode())
            self.end(package)
            self.shell(f"rm -f {FOLDER}/stop")
            self.adb("push", str(script), f"{FOLDER}/run.sh")
            time.sleep(1)
            try:
                self.shell(f"sh {FOLDER}/run.sh")
            except KeyboardInterrupt:
                self.shell(f"touch {FOLDER}/stop")
                raise
            self.adb("pull", f"{FOLDER}/.", str(local))
        except BaseException:
            shutil.rmtree(local)
            raise
        finally:
            self.end(package)
        return local

    def close(self):
        # without the port another driver has the phone
        if not self.reversed:
            return
        for package in APPS.values():
            self.end(package)
        names = (
            "run.sh stop log events foreign frames done stream layers uinput.err memory"
            " picture.png tree.xml check.mp4"
        )
        files = " ".join(f"{FOLDER}/{name}" for name in names.split())
        self.shell(f"rm -f {files}; rmdir {FOLDER}")
        self.adb("reverse", "--remove", f"tcp:{PORT}")


def read(folder, name):
    file = folder / name
    return file.read_text("utf-8", "replace") if file.exists() else ""


def check_log(folder):
    log = read(folder, "log")
    for line in log.splitlines():
        if line.startswith("STOP "):
            reason = line[5:]
            for start in "ENDED ", "FAILED ":
                if reason.startswith(start):
                    raise Broken(reason.removeprefix(start))
            raise Stopped(reason)
    if not log.endswith("END\n"):
        raise Broken(f"the script ended early: {read(folder, 'uinput.err')[-300:]}")
    return log


def times(folder, log, name, titles, refresh):
    take = Take(log, read(folder, "events"), read(folder, "frames"))
    result = SCENARIOS[name][1](take)
    rate = take.fastest()
    if not rate or abs(rate / refresh - 1) > 0.02:
        raise Broken(f"the screen ran at {rate and round(rate, 1)} Hz, not at {refresh}")
    if name == "2":
        moved = list_position(read(folder, "tree.xml"), titles)
        # the way of the finger is the least that every list has to move
        result["distance"] = moved
        if moved is not None:
            share = round(100 * moved / result["fingerDp"], 1)
            result["distanceShare"] = share
            if share < MIN_DISTANCE:
                raise Broken(f"the list moved only {share}% of the way of the finger")
    layers = {layer: len(presents) for layer, (presents, _) in take.layers.items() if presents}
    return dict(**result, refreshHz=round(rate, 1), inputLateMs=round(take.late, 1), layers=layers)


def cost(folder, log, cores, refresh):
    rates = [1e9 / int(line.split()[1]) for line in log.splitlines() if re.match(r"R \d+$", line)]
    if rates and abs(max(rates) / refresh - 1) > 0.02:
        raise Broken(f"the screen ran at {max(rates):.1f} Hz, not at {refresh}")
    rate = round(max(rates), 1) if rates else None
    return dict(**cpu(log, cores), **memory(read(folder, "memory")), refreshHz=rate)


def at_end(picture, layout):
    """The last message of the stream is short and from another person. So at the end of the list
    the 12 dp below it, the place of the new-messages button and the place beside it show nothing
    but the canvas. The last message from before the stream is longer and reaches that place"""
    scale = layout["density"] / 160
    bottom = layout["height"] - layout["bottom"] - 58 * scale
    right = layout["width"]
    areas = [
        (10 * scale, bottom - 10 * scale, right - 20 * scale, 8 * scale),
        (right - 56 * scale, bottom - 56 * scale, 40 * scale, 40 * scale),
        (225 * scale, bottom - 50 * scale, 15 * scale, 20 * scale),
    ]
    for x, y, width, height in areas:
        crop = f"crop={width:.0f}:{height:.0f}:{x:.0f}:{y:.0f}"
        command = ["ffmpeg", "-v", "error", "-i", str(picture), "-vf", crop]
        command += ["-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
        data = subprocess.run(command, capture_output=True, check=True).stdout
        if any(abs(value - CANVAS[i % 3]) > 3 for i, value in enumerate(data)):
            return False
    return True


class Server:
    """The data server on this PC. Only one that was started here is stopped"""

    def __init__(self, folder, port):
        self.url = f"http://127.0.0.1:{port}"
        self.process = None
        try:
            self.log()
            return
        except OSError:
            pass
        self.process = subprocess.Popen(
            ["node", str(ROOT / "scripts/chat/server.mjs"), str(folder), str(port)],
            env={**os.environ, "BENCH_SILENT": "1"},
            stdout=subprocess.DEVNULL,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        for _ in range(50):
            time.sleep(0.2)
            try:
                self.log()
                return
            except OSError:
                if self.process.poll() is not None:
                    break
        self.stop()
        raise SystemExit("The data server does not start")

    def log(self):
        with urllib.request.urlopen(f"{self.url}/control/log", timeout=5) as answer:
            return json.load(answer)

    def stop(self):
        if self.process:
            self.process.kill()


class Driver:
    def __init__(self, options, phone, server):
        self.options, self.phone, self.server = options, phone, server
        chats = json.loads((options.data / "chats.json").read_text("utf-8"))
        self.titles = [chat["title"] for chat in chats]

    def keyboard(self, package):
        folder = self.phone.play(package, build(self.phone.layout, calibrate), "times")
        try:
            check_log(folder)
            self.phone.layout["keyboard"] = keyboard_top(read(folder, "layers"))
        finally:
            shutil.rmtree(folder)

    def once(self, app, name, part, key):
        """One scenario in a fresh process"""
        steps = build(self.phone.layout, SCENARIOS[name][0], launched=name != "1a")
        self.server.log()
        folder = self.phone.play(APPS[app], steps, part, tree=name == "2" and part == "times")
        try:
            log = check_log(folder)
            requests = self.server.log()
            videos = sum(x["name"].endswith(".mp4") for x in requests)
            images = sum(x["name"].endswith((".jpg", ".png", ".webp")) for x in requests)
            if name in ("1a", "2") and not images:
                raise Broken("no image was requested, so the app has them from an earlier run")
            if name == "10" and not at_end(folder / "picture.png", self.phone.layout):
                raise Broken("the list does not end with the last message of the stream")
            if name in CLIP and not videos:
                raise Broken("the visible clip was never requested")
            if name in ("10", "13") and " 202 " not in read(folder, "stream"):
                raise Broken("the stream did not start")
            if part == "cost":
                result = cost(folder, log, self.phone.cores, self.options.refresh_hz)
            else:
                result = times(folder, log, name, self.titles, self.options.refresh_hz)
            guards = [int(line[2:]) for line in log.splitlines() if line.startswith("G ")]
            return dict(
                **result,
                guardMs=max(guards),
                requests=len(requests),
                imageRequests=images,
                videoRequests=videos,
            )
        finally:
            raw = self.options.out / "raw" / key
            shutil.rmtree(raw, ignore_errors=True)
            shutil.move(folder, raw)
            if (raw / "picture.png").exists():
                pictures = self.options.out / "pictures"
                pictures.mkdir(exist_ok=True)
                shutil.move(raw / "picture.png", pictures / f"{key}.png")

    def measure(self, app, name, part, number, place):
        key = f"{number}-{name}-{app}-{part}"
        file = self.options.out / f"{key}.json"
        if file.exists():
            return
        failed, result = [], None
        if reason := self.options.without.get(f"{name}:{app}"):
            row = {"app": app, "scenario": name, "round": number, "place": place, "before": {}}
            row.update({part: None, "failed": [reason]})
            file.write_text(json.dumps(row, indent=1) + "\n")
            return
        for _ in range(ATTEMPTS):
            time.sleep(self.options.pause)
            state = self.phone.cool(self.options.max_temperature)
            self.phone.ready()
            started = datetime.now().isoformat(timespec="seconds")
            try:
                result = self.once(app, name, part, key)
                break
            except Broken as reason:
                failed.append(str(reason))
                print("  failed:", key, reason, flush=True)
        row = {
            "app": app,
            "scenario": name,
            "round": number,
            "place": place,
            "started": started,
            "before": state,
            "after": self.phone.state(),
            part: result,
            "failed": failed,
        }
        file.write_text(json.dumps(row, indent=1) + "\n")
        print(started[11:], key, str(result)[:300], flush=True)

    def compare(self, app, number):
        """Scenario 3 with a screen recording beside the present times"""
        self.phone.cool(self.options.max_temperature)
        self.phone.ready()
        steps = build(self.phone.layout, open_chat)
        steps.lines.insert(-1, "wait $RECORDER")
        steps.lines.insert(
            steps.lines.index("begin"),
            "screenrecord --time-limit 7 $D/check.mp4 > /dev/null 2>&1 & RECORDER=$!; sleep 1",
        )
        folder = self.phone.play(APPS[app], steps, "times")
        try:
            log = check_log(folder)
            take = Take(log, read(folder, "events"), read(folder, "frames"))
            pressed = take.at("open")
            video = folder / "check.mp4"
            moments = recording_times(video.read_bytes())
            filters = "scale=27:60:flags=area,format=gray"
            command = ["ffmpeg", "-v", "error", "-i", str(video), "-vf", filters]
            command += ["-fps_mode", "passthrough", "-f", "rawvideo", "-"]
            data = subprocess.run(command, capture_output=True, check=True).stdout
            size = 27 * 60
            pictures = [data[i : i + size] for i in range(0, len(data), size)]
            # below the header, above the composer
            layout = self.phone.layout
            scale = layout["density"] / 160
            top = (layout["top"] + 56 * scale) / layout["height"] * 60 + 1
            bottom = (layout["height"] - layout["bottom"] - 58 * scale) / layout["height"] * 60 - 1
            area = [k for k in range(size) if top <= k // 27 < bottom]
            found = recording_values(pictures, moments, pressed, area)
            result = dict(
                app=app,
                round=number,
                presents=dict(first=take.first(pressed), quiet=take.quiet(pressed, pressed + 4000)),
                recording=found,
            )
            (self.options.out / f"check.{app}.{number}.json").write_text(json.dumps(result) + "\n")
            print(result, flush=True)
        finally:
            shutil.rmtree(folder)


def plan(names, parts, apps, rounds, pause):
    layout = dict(width=1080, height=2400, density=440, top=100, bottom=44, keyboard=1500)
    total = 0
    for name in names:
        steps = build(layout, SCENARIOS[name][0], launched=name != "1a")
        count = sum(measured(name, part) for part in parts)
        # start of the input device, copying and the readings between two runs
        seconds = steps.seconds + 6 + pause
        total += seconds * count
        print(f"{name}: {seconds:.0f} s, {count} passes")
    print(f"One app: {total / 60:.1f} min. All: {total * len(apps) * rounds / 60:.0f} min")


def measured(name, part):
    # 13 is about cost only, the two starts are about time only
    return name not in (("13",) if part == "times" else ("1a", "1b"))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apps", default=",".join(APPS))
    parser.add_argument("--scenarios", default="all", help="all or names like 2,4,12a")
    parser.add_argument("--passes", default="times,cost")
    parser.add_argument("--rounds", type=int, default=3)
    parser.add_argument("--out", type=Path)
    parser.add_argument("--data", type=Path)
    parser.add_argument("--serial", default=os.environ.get("ANDROID_SERIAL"))
    parser.add_argument("--port", type=int, default=8797, help="port of the data server on the PC")
    parser.add_argument("--pause", type=float, default=4)
    parser.add_argument("--max-temperature", type=float, default=39)
    parser.add_argument("--refresh-hz", type=float, default=120)
    parser.add_argument(
        "--without",
        type=json.loads,
        default={},
        help='what an app cannot do, with the reason: {"10:minion": "..."}',
    )
    parser.add_argument("--check", action="store_true", help="scenario 3 against a recording")
    parser.add_argument("--plan", action="store_true", help="only print how long it takes")
    options = parser.parse_args()
    apps, parts = options.apps.split(","), options.passes.split(",")
    names = list(SCENARIOS) if options.scenarios == "all" else options.scenarios.split(",")
    if unknown := (set(names) - set(SCENARIOS)) | (set(apps) - set(APPS)):
        parser.error(f"unknown names {unknown}")
    if options.plan:
        return plan(names, parts, apps, options.rounds, options.pause)
    if not (options.out and options.data and options.serial):
        parser.error("--out, --data and --serial are needed")
    (options.out / "raw").mkdir(parents=True, exist_ok=True)

    phone = Phone(options.serial, options.port)
    server = None
    try:
        phone.ready()
        server = Server(options.data, options.port)
        phone.connect()
        phone.prepare()
        device = dict(
            model=phone.shell("getprop ro.product.model").strip(),
            android=phone.shell("getprop ro.build.version.release").strip(),
            apps={},
        )
        for app in apps:
            path = phone.shell(f"pm path {APPS[app]}").partition("package:")[2].split()
            if not path:
                raise Stopped(f"{app} is not installed")
            device["apps"][app] = phone.shell(f"sha256sum {path[0]}").split()[0]
        driver = Driver(options, phone, server)
        if not options.check and {"9", "13"} & set(names):
            driver.keyboard(APPS[apps[0]])
        (options.out / "device.json").write_text(
            json.dumps(dict(**device, layout=phone.layout), indent=1) + "\n"
        )
        if options.check:
            for number in range(1, 11):
                for app in random.Random(number).sample(apps, len(apps)):
                    try:
                        driver.compare(app, number)
                    except Broken as reason:
                        print("  failed:", app, number, reason, flush=True)
            return
        for number in range(1, options.rounds + 1):
            for name in names:
                order = list(apps)
                random.Random(f"{number} {name}").shuffle(order)
                for part in parts:
                    if measured(name, part):
                        for place, app in enumerate(order, 1):
                            driver.measure(app, name, part, number, place)
    except Stopped as reason:
        sys.exit(f"Stopped: {reason}")
    finally:
        try:
            phone.close()
        except Stopped as reason:
            print(f"The phone could not be cleaned up: {reason}")
        finally:
            if server:
                server.stop()


if __name__ == "__main__":
    main()
