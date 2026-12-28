"""Visible DXGI benchmark. Run only on an unlocked, unobstructed 100% DPI desktop."""

import ctypes as c
import json
import os
from pathlib import Path
import random
import statistics
import sys
import time

from display_test import display, placement, visible
from run import (
    app_dir,
    apps,
    clean,
    click,
    clock,
    colors,
    gui,
    scenes,
    start,
    u,
    waitwin,
)

dx = c.CDLL(str(Path("duplication.dll").resolve()))
targets = [bytes.fromhex(color[1:]) for color in colors[:9]]
buttons = {1: 96, 3: 288, 5: 480, 6: 672}
output = Path("runs/secondary.json")
output.parent.mkdir(exist_ok=True)


def check(code):
    if code < 0:
        raise RuntimeError(f"DXGI error 0x{code & 0xffffffff:08X}")


def calibrate():
    stamps = (c.c_double * 165)()
    check(dx.calibrate(len(stamps), stamps))
    present = [x for x in stamps if x]
    if len(present) < 2:
        raise RuntimeError(f"Only {len(present)} calibration markers detected")
    intervals = [round((b - a) * 1000, 4) for a, b in zip(present, present[1:])]
    result = dict(
        sent=len(stamps),
        seen=len(present),
        missed=[i for i, t in enumerate(stamps) if not t],
        hz=round(1000 * len(intervals) / sum(intervals), 2),
        median=statistics.median(intervals),
        p95=sorted(intervals)[int(0.95 * len(intervals))],
        intervals=intervals,
    )
    print({k: v for k, v in result.items() if k != "intervals"}, flush=True)
    return result


def check_window(h):
    left, top = gui.ClientToScreen(h, (0, 0))
    if gui.GetClientRect(h)[2:] != (960, 640):
        raise RuntimeError("Client resized")
    for x in (5, 480, 954):
        for y in (5, 320, 634):
            point = left + x, top + y
            if gui.GetAncestor(gui.WindowFromPoint(point), 2) != gui.GetAncestor(h, 2):
                raise RuntimeError("Covered window")
    return left + 5, top + 5


def expose(h):
    root = gui.GetAncestor(h, 2)
    gui.SetWindowPos(root, -1, 0, 0, 0, 0, 3)
    u.SetForegroundWindow(root)


def observe(h, phase, trigger):
    stamp, pixel, count = c.c_double(), c.c_uint(), c.c_uint()
    covered = 0
    last_check = 0
    last = None
    while clock() - trigger < 2:
        if clock() - last_check > 0.012:
            state = visible(h)
            if state["visiblePoints"] != 9:
                expose(h)
                covered += 1
            last_check = clock()
        x, y = gui.ClientToScreen(h, (5, 5))
        code = dx.sample(x, y, c.byref(stamp), c.byref(pixel), c.byref(count))
        check(code)
        if code or stamp.value < trigger:
            continue
        rgb = tuple((pixel.value >> s) & 255 for s in (16, 8, 0))
        last = rgb
        errors = [sum((a - b) ** 2 for a, b in zip(rgb, ref)) for ref in targets]
        if errors.index(min(errors)) != phase:
            continue
        if max(abs(a - b) for a, b in zip(rgb, targets[phase])) <= 45:
            if check_window(h) != (x, y):
                raise RuntimeError("Window moved")
            return dict(
                ms=round(1000 * (stamp.value - trigger), 3),
                rgb=rgb,
                frames=count.value,
                raises=covered,
            )
    raise RuntimeError(
        f"Missing marker {phase}, last RGB {last}, visibility {visible(h)}"
    )


def measure(k, phase):
    pos = (-1450, 190)
    clean(app_dir(k))
    trigger = clock()
    job, p = start(k, pos, activate=True)
    try:
        h = waitwin(p, k, pos)
        expose(h)
        result = {"empty": observe(h, 0, trigger)}
        for i in ([6, 7] if phase == 6 else [phase] if phase else []):
            time.sleep(0.12)
            check_window(h)
            trigger = clock()
            click(h, buttons.get(i, 480))
            result[scenes[i]] = observe(h, i, trigger)
        return result
    finally:
        job.Close()
        p.wait(5)
        time.sleep(0.04)


def schedule():
    rng = random.Random(7801)
    for block in range(16):
        phases = list(buttons) if block else [0]
        rng.shuffle(phases)
        for phase in phases:
            order = apps.copy()
            rng.shuffle(order)
            for k in order:
                yield block, phase, k


def main():
    os.environ.pop("MINION_RENDERER", None)
    os.environ.pop("BENCH_CAPTURE", None)
    rect, hz, dpi = display()
    os.environ["BENCH_X"] = str(rect[0] + 470)
    check(dx.openOutput(*rect[:2]))
    if "--resume" in sys.argv:
        data = json.loads(output.read_text())
    else:
        data = dict(hz=hz, dpi=dpi, calibration=calibrate(), runs=[])
        output.write_text(json.dumps(data, indent=2))
    cal = data["calibration"]
    if cal["hz"] < 150 or abs(cal["median"] - 1000 / 165) > 0.6:
        raise RuntimeError("Check calibration before benchmarking")
    if "--calibrate" in sys.argv:
        return
    planned = list(schedule()) + [(16, 0, "minion")] * 40
    for idx, (block, phase, k) in enumerate(planned):
        if idx < len(data["runs"]):
            continue
        for attempt in range(4):
            try:
                samples = measure(k, phase)
                break
            except RuntimeError as exc:
                print("Retry", idx, k, exc, flush=True)
                data.setdefault("retries", []).append(
                    dict(index=idx, app=k, reason=str(exc).split(",")[0])
                )
                output.write_text(json.dumps(data, indent=2))
                if attempt == 3:
                    raise
        data["runs"].append(dict(block=block, app=k, samples=samples))
        print(idx, block, k, {s: x["ms"] for s, x in samples.items()}, flush=True)
        output.write_text(json.dumps(data, indent=2) + "\n")

    # A coalesced update could have hidden an earlier matching frame.
    # Repeat only these slots, retaining the original samples for audit.
    repeat = [
        idx
        for idx, row in enumerate(data["runs"])
        if any(sample["frames"] != 1 for sample in row["samples"].values())
    ]
    random.Random(7802).shuffle(repeat)
    for idx in repeat:
        block, phase, k = planned[idx]
        for attempt in range(5):
            try:
                samples = measure(k, phase)
            except RuntimeError as exc:
                print("Retry", idx, k, exc, flush=True)
                data.setdefault("retries", []).append(
                    dict(index=idx, app=k, reason=str(exc).split(",")[0])
                )
                continue
            if any(s["frames"] != 1 for s in samples.values()):
                data.setdefault("coalesced", []).append(
                    dict(index=idx, app=k, samples=samples)
                )
                continue
            data.setdefault("coalesced", []).append(
                dict(index=idx, **data["runs"][idx])
            )
            data["runs"][idx] = dict(block=block, app=k, samples=samples)
            output.write_text(json.dumps(data, indent=2) + chr(10))
            print("Single-frame repeat", idx, k, flush=True)
            break
        else:
            raise RuntimeError("No unambiguous repeat for slot " + str(idx))


if __name__ == "__main__":
    with placement():
        main()
