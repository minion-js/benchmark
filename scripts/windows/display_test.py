"""Display geometry, temporary placement and visibility checks. Use a dedicated, unobstructed secondary 1080p screen."""

import ctypes as c
import json
import os
from contextlib import contextmanager
from pathlib import Path
import win32api
import psutil

from run import gui


def display():
    screens = []
    for handle, _, rect in win32api.EnumDisplayMonitors():
        info = win32api.GetMonitorInfo(handle)
        if info["Flags"] & 1:
            continue
        x, y = c.c_uint(), c.c_uint()
        result = c.windll.shcore.GetDpiForMonitor(
            c.c_void_p(int(handle)), 0, c.byref(x), c.byref(y)
        )
        if result:
            raise RuntimeError("DPI query failed")
        hz = win32api.EnumDisplaySettings(info["Device"], -1).DisplayFrequency
        screens.append((rect, hz, x.value))
    assert len(screens) == 1
    rect, hz, dpi = screens[0]
    assert rect == (-1920, 0, 0, 1080) and hz == 165 and dpi == 96
    return rect, hz, dpi


@contextmanager
def placement(app="dev.minionbench.desktop", width=1024, height=768):
    if any(
        (p.info["name"] or "").lower() == "benchmark.exe"
        for p in psutil.process_iter(["name"])
    ):
        raise RuntimeError("Close the benchmark before changing its saved placement")
    file = Path(os.environ["LOCALAPPDATA"], app, "window-bounds.json")
    if file.is_symlink() or file.parent.is_junction():
        raise RuntimeError("Unexpected link")
    file.parent.mkdir(exist_ok=True)
    original = file.read_bytes() if file.exists() else None
    rect, _, _ = display()
    bounds = dict(
        x=rect[0] + (1920 - width) // 2,
        y=(1032 - height) // 2,
        width=width,
        height=height,
        maximized=False,
    )
    try:
        file.write_text(json.dumps(bounds))
        yield
    finally:
        if original is not None:
            file.write_bytes(original)
        else:
            file.unlink(missing_ok=True)


def visible(h):
    root = gui.GetAncestor(h, 2)
    points = [
        gui.ClientToScreen(h, (x, y)) for x in (5, 480, 954) for y in (5, 320, 634)
    ]
    assert all(-1920 <= x < 0 and 0 <= y < 1080 for x, y in points)
    owners = [gui.GetAncestor(gui.WindowFromPoint(pt), 2) == root for pt in points]
    return dict(
        markerVisible=owners[0],
        visiblePoints=sum(owners),
        foreground=gui.GetForegroundWindow() == root,
        topmost=bool(gui.GetWindowLong(root, -20) & 8),
        minimized=bool(gui.IsIconic(root)),
        rect=gui.GetWindowRect(root),
    )
