import shutil, sys
from pathlib import Path

out = Path("dist")
out.mkdir(exist_ok=True)
for name, exe in [("gpui", "benchgp"), ("slint", "benchsl")]:
    d = out / name
    shutil.copytree("photos", d / "photos", dirs_exist_ok=True)
    shutil.copy2(f"{name}/target/release/{exe}.exe", d)
shutil.copytree(Path(sys.argv[1]), out / "electron", dirs_exist_ok=True)
shutil.copytree("electron", out / "electron/resources/app", dirs_exist_ok=True)
shutil.copytree(
    Path(sys.argv[2]) / "build/windows/x64/runner/Release",
    out / "flutter",
    dirs_exist_ok=True,
)
