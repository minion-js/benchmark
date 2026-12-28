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
standalone = json.loads(
    (root / "results/android/nitro-ui-0.8.0-2026-12-28.json").read_text()
)
assert standalone["device"]["model"] == "2107113SR"
nitro = standalone["apps"]["nitro-ui"]
assert len(nitro["tap"][0]["latencies"]) == 20
extra = metrics(nitro)


def table(i, fields=None, headings=labels.values(), columns=cols):
    rows = [
        "| Metric | " + " | ".join(headings) + " |",
        "| --- |" + " ---: |" * len(headings),
    ]
    for name in fields or columns[0][i]:
        rows.append(
            "| " + name + " | " + " | ".join(c[i][name] for c in columns) + " |"
        )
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
    + table(1)
    + "\n\n## NitroUI 0.8.0 on Android 14\n\n"
    + "December 28, 2026 · Xiaomi 2107113SR · SM8350 · 1080 × 2400 · 120 Hz. "
    + "This standalone run used the same workloads on a different phone. "
    + "It cannot establish a speedup over 0.4.0. The median presentation interval was about 8.24 ms during scrolling, so observed FPS can exceed the nominal 120 Hz. Thermal status was 0 at both boundaries. "
    + "[Raw results](../results/android/nitro-ui-0.8.0-2026-12-28.json)\n\n"
    + table(0, headings=["NitroUI 0.8.0"], columns=[extra])
    + "\n\n**measured inside each app, not directly comparable**\n\n"
    + table(1, headings=["NitroUI 0.8.0"], columns=[extra]),
)
