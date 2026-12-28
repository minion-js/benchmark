"""Install verified release files. Accept a local download directory for offline builds."""

from pathlib import Path
from hashlib import sha256
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import argparse
import subprocess
import shutil

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("platform", choices=["windows", "android"])
parser.add_argument("--from-dir", type=Path)
args = parser.parse_args()
sums = dict(
    line.split()[::-1]
    for line in (root / "results/SHA256SUMS").read_text().splitlines()
)
names = (
    ["minion-windows-x64.zip"]
    if args.platform == "windows"
    else ["minion-khr.apk", "minion-ahb.apk"]
)
with TemporaryDirectory() as tmp:
    folder = args.from_dir or Path(tmp)
    for name in names:
        if not args.from_dir:
            subprocess.run(
                [
                    "gh",
                    "release",
                    "download",
                    (
                        "bench-2026-12"
                        if args.platform == "windows"
                        else "android-5da8c3a6"
                    ),
                    "--repo",
                    "minion-js/benchmark",
                    "--pattern",
                    name,
                    "--dir",
                    tmp,
                ],
                check=True,
            )
        if sha256((folder / name).read_bytes()).hexdigest() != sums[name]:
            raise SystemExit("SHA-256 mismatch for " + name)
    if args.platform == "windows":
        dest = root / "apps/windows/dist/minion"
        dest.mkdir(parents=True, exist_ok=False)
        with ZipFile(folder / names[0]) as archive:
            archive.extractall(dest)
    else:
        dest = root / "apps/android/minion/.deps/benchmark-apks"
        dest.mkdir(parents=True, exist_ok=True)
        for name in names:
            shutil.copyfile(folder / name, dest / name)
