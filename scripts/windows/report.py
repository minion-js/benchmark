import sys
from pathlib import Path
from statistics import median
from itertools import combinations
import json, math

apps = dict(
    minion="Minion", electron="Electron", flutter="Flutter", gpui="GPUI", slint="Slint"
)
scenes = dict(
    empty="Empty window",
    text="Text list, idle",
    scrollText="Text list, scrolling",
    photo="Photo list, idle",
    scrollPhoto="Photo list, scrolling",
    mount="600 rows",
    counter="Counter after click",
    boxes="300 moving boxes",
)
root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "scripts"))
from tables import update

results = root / "results/windows"
data = {app: [] for app in apps}
for file in sorted((results / "raw").glob("*.json")):
    row = json.loads(file.read_text())
    for motion in ("scrollText", "scrollPhoto", "boxes"):
        if motion in row and row[motion].get("intervals"):
            assert row[motion]["processes"] >= 1
            assert all(x >= 0 for x in row[motion]["intervals"])
    assert file.stem.endswith("-" + row["app"])
    for section in scenes:
        sample = row[section]
        assert 990 <= sample["sampleMs"] < 1100, (file, section)
        if "intervals" in sample:
            times = sample["intervals"]
            assert abs(sample["fps"] - 1000 * len(times) / sum(times)) < 0.05
            assert (
                abs(sample["p95"] - sorted(times)[math.ceil(0.95 * len(times)) - 1])
                < 0.01
            )
    data[row["app"]].append(row)
assert all(len(d) == 5 for d in data.values())
assert all(r[s]["processes"] == 4 for r in data["electron"] for s in scenes)


desktop = json.loads((results / "secondary.json").read_text())
calibration = desktop["calibration"]
assert calibration["hz"] >= 150 and abs(calibration["median"] - 1000 / 165) <= 0.6
assert (desktop["hz"], desktop["dpi"]) == (165, 96)
captures = [r for r in desktop["runs"] if r["block"] < 16]
extra = [r for r in desktop["runs"] if r["block"] == 16]
assert len(extra) == 40 and all(r["app"] == "minion" for r in extra)
assert all(
    list(r["samples"]) == ["empty"] and r["samples"]["empty"]["frames"] == 1
    for r in extra
)
assert len(captures) == 305
for start in range(0, len(captures), 5):
    group = captures[start : start + 5]
    assert {row["app"] for row in group} == set(apps)
    assert len({tuple(row["samples"]) for row in group}) == 1
    assert all(
        s["ms"] > 0 and s["frames"] == 1
        for row in group
        for s in row["samples"].values()
    )
timings = {app: {} for app in apps}
for app in apps:
    for block in range(16):
        runs = [
            row["samples"]
            for row in captures
            if row["app"] == app and row["block"] == block
        ]
        assert len(runs) == (4 if block else 1)
        if block == 0:
            continue
        for scene in ("empty", "text", "photo", "mount", "counter"):
            samples = [run[scene]["ms"] for run in runs if scene in run]
            assert len(samples) == (4 if scene == "empty" else 1)
            timings[app].setdefault(scene, []).extend(samples)


def cell(app, key, short):
    if key.startswith("desktop."):
        return summarize(timings[app][key.split(".")[1]], short)

    vals = []
    for run in data[app]:
        value = run
        for part in key.split("."):
            value = value.get(part)
            if value is None:
                return ""
        vals.append(value)

    return summarize(vals, short)


def summarize(vals, short):
    def fmt(x):
        return f"{x:.2f}" if abs(x) < 100 else f"{x:.1f}"

    mid = fmt(median(vals))
    if short or min(vals) == max(vals):
        return mid
    return f"{mid} ({fmt(min(vals))}–{fmt(max(vals))})"


def table(metrics, short=False, columns=apps):
    header = [
        "| Test | " + " | ".join(columns.values()) + " |",
        "| --- |" + " ---: |" * len(columns),
    ]
    for label, key in metrics:
        header.append(
            "| "
            + label
            + " | "
            + " | ".join(cell(a, key, short) for a in columns)
            + " |"
        )
    return "\n".join(header)


opening = [
    ("Launch to first frame marker (ms)", "desktop.empty"),
    ("Counter click (ms)", "desktop.counter"),
    ("Open text list (ms)", "desktop.text"),
    ("Open photo list (ms)", "desktop.photo"),
    ("Show 600 rows (ms)", "desktop.mount"),
]
summary = table(
    [
        *opening,
        ("Portable folder (MiB)", "mib"),
        ("Empty private working set (MiB)", "empty.ram"),
        ("Empty private bytes (MiB)", "empty.private"),
        ("Empty dedicated GPU (MiB)", "empty.dedicated"),
        ("Text scroll CPU (%)", "scrollText.cpu"),
        ("Photo scroll CPU (%)", "scrollPhoto.cpu"),
        ("Moving boxes CPU (%)", "boxes.cpu"),
        ("Moving boxes GPU (%)", "boxes.gpu"),
    ],
    True,
)


def ties(key):
    scene = key.split(".")[1]
    values = {app: median(timings[app][scene]) for app in apps}
    tied = [
        f"{apps[a]} / {apps[b]}"
        for a, b in combinations(apps, 2)
        if abs(values[a] - values[b]) < 1000 / 165
    ]
    return ", ".join(tied) or "None"


tie_rows = [
    "| Test | Pairwise ties (median gap below 6.06 ms) |",
    "| --- | --- |",
    *(f"| {label} | {ties(key)} |" for label, key in opening),
]
attempts = [
    "| Framework | Valid measured launches | Marker errors / other rejected attempts | Coalesced runs repeated |",
    "| --- | ---: | ---: | ---: |",
]
for app, label in apps.items():
    retries = [r for r in desktop.get("retries", []) if r["app"] == app]
    coalesced = [r for r in desktop.get("coalesced", []) if r["app"] == app]
    measured = 100 if app == "minion" else 60
    attempts.append(f"| {label} | {measured} | {len(retries)} | {len(coalesced)} |")

details = [
    "## Windows results",
    "60 captured warm launches and 15 clicks per action per app. Resource and animation metrics use five shuffled runs per app. Each cell gives the median (minimum–maximum). A single number means all readings were identical. Empty cells mean a measurement was unavailable. See the [protocol](method.md) for timing boundaries and limitations.",
    "### Opening and interaction · Minion 5a21197b",
    chr(10).join(attempts),
    table(opening),
    "\n".join(tie_rows),
]
details.extend(
    ["### Resources · Minion 5a21197b", table([("Portable folder (MiB)", "mib")])]
)
for scene, label in scenes.items():
    metrics = [
        ("Private working set (MiB)", "ram"),
        ("Private bytes (MiB)", "private"),
        ("Dedicated GPU (MiB)", "dedicated"),
        ("Shared GPU (MiB)", "shared"),
        ("CPU (%)", "cpu"),
        ("Busiest GPU engine (%)", "gpu"),
    ]
    if scene in ("scrollText", "scrollPhoto", "boxes"):
        metrics.extend(
            [
                ("App updates/s", "fps"),
                ("Long intervals (%)", "stutter"),
                ("Interval p95 (ms)", "p95"),
                ("Displayed FPS", "displayed"),
            ]
        )
    details.extend(
        ["### " + label, table([(title, scene + "." + key) for title, key in metrics])]
    )

update("windows", summary, "\n\n".join(details))
