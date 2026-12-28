from pathlib import Path
import json, colorsys, shutil

palette = [
    "#%02x%02x%02x"
    % tuple(round(255 * x) for x in colorsys.hls_to_rgb(i * 37 % 360 / 360, 0.55, 0.65))
    for i in range(24)
]
subs = (
    Path("../android/minion/src/shared.tsx")
    .read_text()
    .split("SUBTITLES = [")[1]
    .split("];")[0]
)
subs = [s.split("'")[1] for s in subs.splitlines() if "'" in s]
for dest in ["electron/photos", "flutter/photos", "photos"]:
    d = Path(dest)
    d.mkdir(exist_ok=True)
    for i in range(24):
        shutil.copy2("../shared/photos/img_%d.jpg" % i, d)
for file in [
    "electron/data.js",
    "flutter/lib/data.dart",
    "gpui/src/data.rs",
    "slint/src/data.rs",
]:
    a = json.dumps(palette)
    b = json.dumps(subs)
    if file.endswith("rs"):
        code = (
            "pub const COLORS:[u32;24]="
            + a.replace('"#', "0x").replace('"', "")
            + ";\npub const SUB:[&str;5]="
            + b
            + ";"
        )
    elif file.endswith("dart"):
        code = (
            "const palette="
            + a.replace('"#', "0xff").replace('"', "")
            + ";\nconst subtitles="
            + b
            + ";"
        )
    else:
        code = (
            ("export " if file.endswith("ts") else "")
            + "const palette="
            + a
            + ",subtitles="
            + b
            + ";"
        )
    Path(file).write_text(code + "\n")
