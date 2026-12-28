from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[2] / "apps"
photos = list((root / "shared/photos").glob("img_*.jpg"))
assert len(photos) == 24
for dest in ["rn/assets", "flutter/assets"]:
    folder = root / "android" / dest
    folder.mkdir(parents=True, exist_ok=True)
    for photo in photos:
        shutil.copyfile(photo, folder / photo.name)
