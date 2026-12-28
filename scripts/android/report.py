"""Render the interleaved Android session."""

from statistics import median
from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "scripts"))
from tables import update


session = json.loads((root / "results/android/session-2026-12-28.json").read_text())
apps = session["apps"]
assert session["device"]["model"] == "2107113SR"
assert set(apps) == {"minion-khr", "minion-ahb", "react-native", "flutter", "nitro-ui"}
hashes = dict(
    line.split()[::-1]
    for line in (root / "results/SHA256SUMS").read_text().splitlines()
)
for app in ("minion-khr", "minion-ahb"):
    assert apps[app]["apkSha256"] == hashes[app + ".apk"]
labels = {
    "minion-khr": "Minion KHR",
    "minion-ahb": "Minion AHB",
    "react-native": "React Native",
    "flutter": "Flutter",
    "nitro-ui": "NitroUI",
}
assert set(apps) == set(labels)


def metrics(a):
    mounts = [x["latency"] for x in a["mount"] if x["latency"] is not None]
    assert len(a["start"]) == 3 and len(mounts) == 2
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
        "600 rows (ms)": f"{median(mounts):.1f}",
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
