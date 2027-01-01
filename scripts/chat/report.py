"""Tables from the raw values of run.py and android.py.

python scripts/chat/report.py                      writes README.md and docs/chat.md
python scripts/chat/report.py <folder> > tables.md  prints the tables of another folder"""

import json
from pathlib import Path
from statistics import median
import sys

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "scripts"))
from tables import update

NAMES = {
    "minion": "Minion",
    "electron": "Electron",
    "flutter": "Flutter",
    "gpui": "GPUI",
    "slint": "Slint",
    "react-native": "React Native",
    "nitro-ui": "NitroUI",
}
# title, part, values of one run, unit. A list gives all its values
TIMES = {
    "1a": [("Cold start", "usable", "ms")],
    "1b": [("Return", "usable", "ms")],
    "2": [("Missed refreshes", "missedShare", "%"), ("Longest freeze", "freezeMs", "ms")],
    "3": [("Last message", "lastMessage", "ms"), ("All images", "images", "ms")],
    "4": [
        ("Missed refreshes", "missedShare", "%"),
        ("Longest freeze", "freezeMs", "ms"),
        ("Refreshes with an empty area", "blank", ""),
        ("Images after the last step", "images", "ms"),
    ],
    "5": [
        ("Click to moving video", "open", "ms"),
        ("Rest to moving video", "starts", "ms"),
        ("Dropped video frames", "pauses.dropped", ""),
        ("Late video frames", "pauses.late", ""),
    ],
    "6": [
        ("Click to full screen", "full", "ms"),
        ("Seek", "seeks", "ms"),
        ("Dropped video frames", "dropped", ""),
        ("Late video frames", "late", ""),
    ],
    "7": [
        ("Page to photo in place", "pages", "ms"),
        ("Missed refreshes while paging", "missed", ""),
        ("Zoom at rest", "zoom", "ms"),
    ],
    "8": [("Missed refreshes", "missedShare", "%"), ("Longest freeze", "freezeMs", "ms")],
    "9": [
        ("Key to screen", "keys", "ms"),
        ("Enter to new message", "send", "ms"),
        ("Enter to empty field", "empty", "ms"),
    ],
    "10": [
        ("Missed refreshes", "missedShare", "%"),
        ("Longest freeze while scrolling", "freezeMs", "ms"),
        ("Longest time without a change, list at its end", "rainGapMs", "ms"),
    ],
    "11": [("Key to screen", "keys", "ms")],
    "12a": [("Click to first change", "first", "ms"), ("Click to new theme", "done", "ms")],
    "12b": [
        ("Click to first change", "open", "ms"),
        ("Menu open", "opened", "ms"),
        ("Menu closed", "closed", "ms"),
    ],
    "12c": [
        ("Click to first change", "first", "ms"),
        ("At rest", "done", "ms"),
        ("Missed refreshes", "missed", ""),
    ],
    "12d": [
        ("Missed refreshes", "missed", ""),
        ("Longest freeze", "freezeMs", "ms"),
    ],
}
COST = [
    ("CPU of the app", "cpu", "%"),
    ("CPU of the PC", "pcCpu", "%"),
    ("CPU time", "cpuSeconds", "s"),
    ("GPU, busiest engine", "gpu", "%"),
    ("GPU, video decoder", "videoDecode", "%"),
    ("Private working set, highest", "workingSetMax", "MiB"),
    ("Private working set, last", "workingSetEnd", "MiB"),
    ("Private bytes, highest", "privateBytesMax", "MiB"),
    ("Private bytes, last", "privateBytesEnd", "MiB"),
    ("Committed GPU memory, highest", "gpuCommittedMax", "MiB"),
    ("Committed GPU memory, last", "gpuCommittedEnd", "MiB"),
]
MOTION = [("Missed refreshes", "missedShare", "%"), ("Longest freeze", "freezeMs", "ms")]
# the phone tells when a frame was shown, not what was in it
ANDROID_TIMES = {
    "1a": [("First frame", "firstFrame", "ms"), ("Last change", "usable", "ms")],
    "1b": [("First frame", "firstFrame", "ms"), ("Last change", "usable", "ms")],
    "2": MOTION,
    "3": [
        ("Tap to first frame", "first", "ms"),
        ("Missed refreshes while it opens", "missed", ""),
        ("Longest freeze while it opens", "freezeMs", "ms"),
    ],
    "4": MOTION,
    "5": [*MOTION, ("Longest time without a frame while a clip plays", "standstill", "ms")],
    "6": [("Longest time without a frame while the film plays", "standstill", "ms")],
    "7": MOTION,
    "8": MOTION,
    "9": [("Key to first frame", "keys", "ms"), ("Send to first frame", "send", "ms")],
    "10": MOTION,
    "11": [("Key to first frame", "keys", "ms")],
    "12a": [("Tap to first frame", "first", "ms"), ("Tap to quiet screen", "quiet", "ms")],
    "12b": [("Back to first frame", "closed", "ms")],
    "12c": [
        ("Tap to first frame", "first", "ms"),
        ("Tap to quiet screen", "quiet", "ms"),
        *MOTION,
    ],
}
ANDROID_COST = [
    ("CPU of the app", "cpu", "%"),
    ("CPU of the phone", "pcCpu", "%"),
    ("CPU time", "cpuSeconds", "s"),
    ("PSS at the end", "pssEnd", "MiB"),
    ("Private dirty at the end", "privateDirtyEnd", "MiB"),
]
TITLES = {
    "1a": "Cold start",
    "1b": "Return",
    "2": "Chat list",
    "3": "Open chat",
    "4": "History",
    "5": "Video in the list",
    "6": "Full-screen video",
    "7": "Photo viewer",
    "8": "Voice",
    "9": "Write and send",
    "10": "Message rain",
    "11": "Search",
    "12a": "Theme",
    "12b": "Menu",
    "12c": "Settings",
    "12d": "Resize",
    "13": "Long use",
}
# the lines of README.md: scenario, part, value
SUMMARY = [
    ("1a", "times", "usable"),
    ("2", "times", "missedShare"),
    ("3", "times", "lastMessage"),
    ("3", "times", "images"),
    ("4", "times", "missedShare"),
    ("4", "times", "images"),
    ("4", "cost", "cpu"),
    ("4", "cost", "workingSetMax"),
    ("4", "cost", "privateBytesMax"),
    ("4", "cost", "gpuCommittedMax"),
    ("5", "times", "open"),
    ("5", "times", "starts"),
    ("5", "cost", "cpu"),
    ("5", "cost", "gpuCommittedMax"),
    ("6", "times", "full"),
    ("6", "times", "seeks"),
    ("6", "times", "dropped"),
    ("7", "times", "pages"),
    ("9", "times", "keys"),
    ("10", "times", "missedShare"),
    ("12a", "times", "done"),
    ("13", "cost", "privateBytesEnd"),
]
ANDROID_SUMMARY = [
    ("1a", "times", "firstFrame"),
    ("1a", "times", "usable"),
    ("2", "times", "missedShare"),
    ("2", "times", "freezeMs"),
    ("2", "cost", "cpu"),
    ("2", "cost", "pssEnd"),
    ("3", "times", "first"),
    ("3", "times", "missed"),
    ("3", "times", "freezeMs"),
    ("3", "cost", "cpu"),
    ("3", "cost", "pssEnd"),
    ("10", "times", "missedShare"),
    ("10", "times", "freezeMs"),
    ("10", "cost", "cpu"),
    ("10", "cost", "pssEnd"),
]
# Minion was measured again on January 1. Electron showed that these values of the two days
# do not compare, so the tables keep those of December 31
KEPT = ("pcCpu", "gpu", "videoDecode")
KEPT_FOLDER = root / "results/windows/chat/other/minion-2026-12-31"
MIN_DISTANCE = 95
REFRESH = 6.06
# below this a difference is a tie, and a middle value that moves less is stable
STEPS = {"ms": REFRESH, "%": 0.2, "MiB": 5, "s": 0.1, "": 1}
MARKS = (
    "≈ is a tie with the lowest value of the line. "
    "† is a value that was not stable between rounds two and three."
)


ONCE = "¹ is one round only, so it has no median and is not ranked."


def values(row, part, path):
    """The numbers of one run. A value that was not seen is None"""
    result = row.get(part)
    if result is None or result.get("distanceShare", 100) < MIN_DISTANCE:
        return [None]
    first, _, second = path.partition(".")
    value = result.get(first)
    if second:
        return [x[second] for x in value or []]
    return value if isinstance(value, list) else [value]


def percentile(numbers, share):
    return sorted(numbers)[min(len(numbers) - 1, int(share * len(numbers)))]


class Cell:
    """One value of one app"""

    def __init__(self, app, rows, part, path, unit):
        self.app, self.unit = app, unit
        self.rows = [row for row in rows if part in row]
        self.part, self.path = part, path
        self.runs = [values(row, part, path) for row in self.rows]
        self.step = STEPS[unit]
        # the phone has a slower screen
        if unit == "ms" and rows and "before" in rows[0]:
            self.step = 1000 / 120
        if path == "missedShare":
            seen = [row[part]["refreshes"] for row in self.rows if row[part]]
            self.step = 100 / median(seen) if seen else 0
        self.value = self.middle(99)
        self.stable = self.is_stable()
        self.tie = False
        # fewer rounds than the other apps of the line
        self.once = False

    def middles(self, last):
        """The middle value of each run up to a round"""
        runs = [
            [x for x in run if x is not None]
            for row, run in zip(self.rows, self.runs)
            if row["round"] <= last
        ]
        return [median(run) for run in runs if run]

    def middle(self, last):
        middles = self.middles(last)
        return median(middles) if middles else None

    def is_stable(self):
        if self.value is None or max(row["round"] for row in self.rows) < 3:
            return True
        two, three = self.middles(2), self.middles(3)
        # without a value from round three there is nothing to compare
        if not two or len(two) == len(three):
            return False
        two, three = median(two), median(three)
        return two == three or abs(three - two) < max(0.05 * abs(two), self.step)

    @property
    def shown(self):
        return self.value is not None and self.stable

    def text(self, details=True):
        if not self.shown:
            return "—" if self.stable else "— †"
        text = f"{self.value:.4g}"
        if details:
            middles = self.middles(99)
            if len(middles) > 1:
                text += f" ({min(middles):.4g}–{max(middles):.4g})"
            every = [x for run in self.runs for x in run if x is not None]
            if self.unit == "ms" and len(self.runs[0]) > 5:
                text += f", p95 {percentile(every, 0.95):.4g}"
            if missing := sum(map(len, self.runs)) - len(every):
                text += f", {missing} not seen"
        return text + (" ≈" if self.tie else " ¹" if self.once else "")

    @property
    def absent(self):
        """The scenario was left out for this app"""
        return bool(self.rows) and all(row.get("before") == {} for row in self.rows)

    def reason(self):
        """Why the cell is empty"""
        if not self.rows:
            return "not measured"
        results = [row[self.part] for row in self.rows]
        if any((x or {}).get("distanceShare", 100) < MIN_DISTANCE for x in results):
            return "the list moved less than 95% of the distance"
        if not any(results):
            return "; ".join(sorted({x for row in self.rows for x in row["failed"]}))
        if not any(self.path.partition(".")[0] in x for x in results if x):
            return "not measured"
        return "the end state was not seen in the recording"


class Line:
    """One value of all apps"""

    def __init__(self, data, apps, name, part, line):
        title, path, self.unit = line
        self.title, self.path = title, path
        self.cells = [
            Cell(
                app,
                [r for r in data if r["app"] == app and r["scenario"] == name],
                part,
                path,
                self.unit,
            )
            for app in apps
        ]
        rounds = [len({row["round"] for row in cell.rows}) for cell in self.cells]
        for cell, count in zip(self.cells, rounds):
            cell.once = count == 1 < max(rounds)
        ranked = [c for c in self.cells if c.shown and not c.once]
        self.order = sorted(ranked, key=lambda c: c.value)
        step = max(c.step for c in self.cells)
        ties = [c for c in self.order if c.value - self.order[0].value < step]
        for cell in ties if len(ties) > 1 else []:
            cell.tie = True


def table(lines, details=True):
    apps = [NAMES[cell.app] for cell in lines[0].cells]
    out = ["| | " + " | ".join(apps) + " |", "| --- |" + " ---: |" * len(apps)]
    for line in lines:
        unit = f" ({line.unit})" if line.unit else ""
        cells = " | ".join(cell.text(details) for cell in line.cells)
        out.append(f"| {line.title}{unit} | {cells} |")
    every = [(line, cell) for line in lines for cell in line.cells]
    unstable = [f"{NAMES[c.app]}, {x.title}" for x, c in every if not c.stable]
    if unstable:
        out += ["", "† Not stable: " + "; ".join(unstable) + "."]
    if any(cell.once and cell.shown for _, cell in every):
        out += ["", ONCE]
    empty = [
        f"- {NAMES[c.app]}, "
        + (f"scenario {c.rows[0]['scenario']}" if c.absent else x.title)
        + f": {c.reason()}"
        for x, c in every
        if c.value is None
    ]
    # an app that has no run at all needs one line, not one for each value
    empty = list(dict.fromkeys(empty))
    return "\n".join(out + ([""] + empty if empty else []))


def scenario(data, apps, name):
    rows = [r for r in data if r["scenario"] == name]
    out = [f"### {name} {TITLES[name]}"]
    if (rounds := max(r["round"] for r in rows)) < 3:
        out.append(f"Rounds: {rounds}. Too few to say whether the values are stable.")
    android = "before" in rows[0]
    parts = (
        [("times", ANDROID_TIMES.get(name, [])), ("cost", ANDROID_COST)]
        if android
        else [("times", TIMES.get(name, [])), ("cost", COST)]
    )
    for part, lines in parts:
        if any(part in row for row in rows):
            out.append(table([Line(data, apps, name, part, line) for line in lines]))
    repeated = [
        f"- {NAMES[row['app']]}, round {row['round']}, repeated: {reason}"
        for app in apps
        for row in rows
        if row["app"] == app and row.get("before") != {}
        for reason in row["failed"]
    ]
    return "\n\n".join(out + (["\n".join(repeated)] if repeated else []))


def details(data, apps):
    names = [n for n in TITLES if any(r["scenario"] == n for r in data)]
    top = f"Middle value of the runs, smallest and largest in brackets. Lower is better.\n{MARKS}"
    return "\n\n".join([top, *(scenario(data, apps, name) for name in names)])


def amount(cell):
    unit = "%" if cell.unit == "%" else f" {cell.unit}" if cell.unit else ""
    return f"{cell.value:.4g}{unit}"


def summary(data, apps):
    lines = []
    android = "before" in data[0]
    times, cost = (ANDROID_TIMES, ANDROID_COST) if android else (TIMES, COST)
    for name, part, path in ANDROID_SUMMARY if android else SUMMARY:
        found = next(x for x in [*times.get(name, []), *cost] if x[1] == path)
        line = Line(data, apps, name, part, found)
        if line.title != TITLES[name]:
            line.title = f"{TITLES[name]}: {line.title[0].lower()}{line.title[1:]}"
            line.title = line.title.replace(": cPU", ": CPU").replace(": pSS", ": PSS")
        lines.append(line)
    lowest, tied, behind = [], [], []
    for line in lines:
        own = next(cell for cell in line.cells if cell.app == "minion")
        if not own.shown or own.once:
            continue
        text = f"{line.title} {amount(own)}"
        # an app without a value here could be lower
        if hidden := [NAMES[cell.app] for cell in line.cells if not cell.shown]:
            text += f", without {' and '.join(hidden)}"
        first = line.order[0]
        if own.tie:
            tied.append(text)
        elif own is first:
            following = line.order[1:2]
            lowest.append(text + "".join(f" ({NAMES[c.app]} {amount(c)})" for c in following))
        else:
            behind.append(f"{text} ({NAMES[first.app]} {amount(first)})")
    groups = [
        ("Minion has the lowest value (next one in brackets)", lowest),
        ("Minion ties with the lowest value", tied),
        ("Minion is behind (lowest value in brackets)", behind),
    ]
    points = [f"- {title}: {'; '.join(texts)}." for title, texts in groups if texts]
    return "\n\n".join([table(lines, details=False), MARKS, "\n".join(points)])


def load(folder):
    data = [json.loads(f.read_text()) for f in sorted(folder.glob("*-*-*-*.json"))]
    return data, [app for app in NAMES if any(row["app"] == app for row in data)]


def keep_older(data):
    for row in data:
        if row["app"] == "minion" and "cost" in row:
            name = f"{row['round']}-{row['scenario']}-minion-cost.json"
            older = json.loads((KEPT_FOLDER / name).read_text())["cost"]
            row["cost"] |= {key: older[key] for key in KEPT}


def main():
    if len(sys.argv) > 1:
        print(details(*load(Path(sys.argv[1]))))
        return
    for marker, folder in [
        ("chat", "results/windows/chat"),
        ("chat-android", "results/android/chat"),
    ]:
        data = load(root / folder)
        if marker == "chat":
            keep_older(data[0])
        update(marker, summary(*data), details(*data), "chat")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
