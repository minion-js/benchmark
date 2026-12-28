"""December 8 core suite. Only the complete eight-marker navigation run is used."""

from statistics import median
from pathlib import Path
import json
import sys

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "scripts"))
from tables import update


def read(name):
    path = root / "results/android" / f"raw-nitro-ui-{name}-2026-12-08.json"
    return json.loads(path.read_text())["apps"]


apps = read("core")
retry = read("khr-nav-retry")["minion-khr"]
assert retry["apkSha256"] == apps["minion-khr"]["apkSha256"]
apps["minion-khr"]["nav"] = retry["nav"]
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


def table(i, fields=None):
    rows = [
        "| Metric | " + " | ".join(labels.values()) + " |",
        "| --- |" + " ---: |" * len(labels),
    ]
    for name in fields or cols[0][i]:
        rows.append("| " + name + " | " + " | ".join(c[i][name] for c in cols) + " |")
    return "\n".join(rows)


summary = table(
    0,
    [
        "ARM64 APK (MiB)",
        "Idle PSS (MiB)",
        "Text FPS / stutter",
        "Text CPU (one core)",
        "Photos FPS / stutter",
        "Photos CPU (one core)",
        "Boxes FPS / stutter",
        "Boxes CPU (one core)",
    ],
)
update(
    "android",
    summary,
    table(0)
    + "\n\n### App timing · same December 8 builds\n\n**measured inside each app, not directly comparable**\n\n"
    + table(1),
)
