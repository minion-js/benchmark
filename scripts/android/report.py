"""Combine the December 28 sessions on the same phone."""

from statistics import median
from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "scripts"))
from tables import update


def read(name):
    path = root / "results/android" / f"{name}-2026-12-28.json"
    return json.loads(path.read_text(encoding="utf-8"))


core = read("react-native-flutter")
minion = read("minion-5da8c3a6")
nitro = read("nitro-ui-0.8.0")
for key in ("model", "soc", "android"):
    assert core["device"][key] == nitro["device"][key] == minion["device"][key], key
assert core["device"]["model"] == "2107113SR"
assert set(nitro["apps"]) == {"nitro-ui"}
assert set(core["apps"]) == {"react-native", "flutter"}
assert set(minion["apps"]) == {"minion-khr", "minion-ahb"}
hashes = dict(
    line.split()[::-1]
    for line in (root / "results/SHA256SUMS").read_text().splitlines()
)
for app, data in minion["apps"].items():
    assert data["apkSha256"] == hashes[app + ".apk"]
apps = {**minion["apps"], **core["apps"], **nitro["apps"]}
labels = {
    "minion-khr": "Minion KHR",
    "minion-ahb": "Minion AHB",
    "react-native": "React Native",
    "flutter": "Flutter",
    "nitro-ui": "NitroUI",
}
assert set(apps) == set(labels)


def metrics(a):
    assert len(a["start"]) == 3 and len(a["mount"]) == 2
    assert len(a["tap"][0]["latencies"]) == 20
    assert len(a["nav"][0]["latencies"]) == 8
    rows = {
        "ARM64 APK (MiB)": f"{a['apkBytes']/2**20:.2f}",
        "Idle PSS (MiB)": f"{median(x['idlePssKb'] for x in a['start'])/1024:.1f}",
    }
    for key, name in [
        ("scroll", "Text"),
        ("images", "Photos"),
        ("anim", "Boxes"),
        ("nav", "Transitions"),
    ]:
        (x,) = a[key]
        rows[name + " FPS / stutter"] = f"{x['fps']:.1f} / {x['jankPct']:.1f}%"
        rows[name + " CPU (one core)"] = f"{x['cpuPct']}%"
        if key != "nav":
            rows[name + " p95 (ms)"] = f"{x['p95Ms']:.2f}"
            rows[name + " PSS (MiB)"] = f"{x.get('pssAfterKb',x.get('pssKb'))/1024:.1f}"
    return rows, {
        "Cold start (ms)": str(median(x["contentMs"] for x in a["start"])),
        "Page open (ms)": f"{median(a['nav'][0]['latencies']):.1f}",
        "600 rows (ms)": f"{median(x['latency'] for x in a['mount']):.1f}",
        "Counter tap (ms)": f"{median(a['tap'][0]['latencies']):.1f}",
    }


cols = [metrics(apps[k]) for k in labels]


def table(index, fields=None):
    rows = [
        "| Metric | " + " | ".join(labels.values()) + " |",
        "| --- |" + " ---: |" * len(labels),
    ]
    for name in fields or cols[0][index]:
        values = " | ".join(column[index][name] for column in cols)
        rows.append(f"| {name} | {values} |")
    return "\n".join(rows)


summary = table(
    0,
    [
        "ARM64 APK (MiB)",
        "Idle PSS (MiB)",
        "Text FPS / stutter",
        "Text CPU (one core)",
        "Text PSS (MiB)",
        "Photos FPS / stutter",
        "Photos CPU (one core)",
        "Photos PSS (MiB)",
        "Boxes FPS / stutter",
        "Boxes CPU (one core)",
        "Boxes PSS (MiB)",
        "Transitions FPS / stutter",
        "Transitions CPU (one core)",
    ],
)
update(
    "android",
    summary,
    table(0)
    + "\n\n### App timing · same December 28 builds\n\n"
    + "**measured inside each app, not directly comparable**\n\n"
    + table(1),
)
