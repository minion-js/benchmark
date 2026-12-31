"""Replace only generated blocks. Run scripts/report.py from any directory."""

from pathlib import Path

root = Path(__file__).resolve().parents[1]


def update(platform, summary, details, page=None):
    for path, value in [
        (root / "README.md", summary),
        (root / f"docs/{page or platform}.md", details),
    ]:
        start, end = f"<!-- {platform} -->", f"<!-- /{platform} -->"
        text = path.read_text(encoding="utf-8")
        assert text.count(start) == text.count(end) == 1
        path.write_text(
            text.split(start)[0]
            + start
            + "\n"
            + value
            + "\n"
            + end
            + text.split(end)[1],
            encoding="utf-8",
        )
