import runpy
from pathlib import Path

for platform in ["android", "windows", "chat"]:
    runpy.run_path(str(Path(__file__).parent / platform / "report.py"), run_name="__main__")
