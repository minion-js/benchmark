"""Tables from the raw values of run.py: python scripts/chat/report.py <folder> > tables.md"""

import json
from pathlib import Path
from statistics import median
import sys

NAMES = {
    "minion": "Minion",
    "electron": "Electron",
    "flutter": "Flutter",
    "gpui": "GPUI",
    "slint": "Slint",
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
MIN_DISTANCE = 95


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


def cell(rows, part, path, unit):
    runs = [values(row, part, path) for row in rows if part in row]
    seen = [[x for x in run if x is not None] for run in runs]
    seen = [run for run in seen if run]
    if not seen:
        return "—"
    middles = [median(run) for run in seen]
    text = f"{median(middles):.4g}"
    if len(middles) > 1:
        text += f" ({min(middles):.4g}–{max(middles):.4g})"
    every = [x for run in seen for x in run]
    if unit == "ms" and len(seen[0]) > 5:
        text += f", p95 {percentile(every, 0.95):.4g}"
    missing = sum(len(run) for run in runs) - len(every)
    return text + (f", {missing} not seen" if missing else "")


def reason(rows, part):
    """Why a cell is empty"""
    runs = [row for row in rows if part in row]
    if not runs:
        return "not measured"
    if any((row[part] or {}).get("distanceShare", 100) < MIN_DISTANCE for row in runs):
        return "the list moved less than 95% of the distance"
    if all(row[part] is None for row in runs):
        return "; ".join(sorted({x for row in runs for x in row["failed"]}))
    return "the end state was not seen in the recording"


def table(rows, apps, part, lines):
    if not any(part in row for app in apps for row in rows[app]):
        return
    print("| | " + " | ".join(NAMES[app] for app in apps) + " |")
    print("| --- |" + " ---: |" * len(apps))
    empty = []
    for title, path, unit in lines:
        cells = [cell(rows[app], part, path, unit) for app in apps]
        print(f"| {title}{f' ({unit})' if unit else ''} | " + " | ".join(cells) + " |")
        empty += [
            f"- {NAMES[app]}, {title}: {reason(rows[app], part)}"
            for app, text in zip(apps, cells)
            if text == "—"
        ]
    print()
    if empty:
        print("\n".join(empty) + "\n")


def main():
    folder = Path(sys.argv[1])
    data = [json.loads(f.read_text()) for f in sorted(folder.glob("*-*-*-*.json"))]
    apps = [app for app in NAMES if any(row["app"] == app for row in data)]
    print("Middle value of the runs, smallest and largest in brackets.\n")
    for name, title in TITLES.items():
        rows = {
            app: [r for r in data if r["app"] == app and r["scenario"] == name]
            for app in apps
        }
        if not any(rows.values()):
            continue
        print(f"## {name} {title}\n")
        table(rows, apps, "times", TIMES.get(name, []))
        table(rows, apps, "cost", COST)
        for app in apps:
            for row in rows[app]:
                for reason in row["failed"]:
                    print(f"- {NAMES[app]}, round {row['round']}, repeated: {reason}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
