"""Run from apps/windows/ on 64-bit Windows at 100% DPI."""

import ctypes as c, os, time, sys, json, random, uuid
from pathlib import Path
from ctypes import wintypes as wt
import win32process as proc, win32job as job, win32api
import win32gui as gui, psutil
from PIL import Image

clock = time.perf_counter
u = c.WinDLL("user32", use_last_error=True)
u.SetProcessDpiAwarenessContext(c.c_void_p(-4))
name = None


def isolated_desktop():
    global name
    if name is None:
        u.CreateDesktopW.restype = c.c_void_p
        name = "Bench" + uuid.uuid4().hex
        desk = u.CreateDesktopW(name, None, None, 0, 0x1FF, None)
        if not desk or not u.SetThreadDesktop(c.c_void_p(desk)):
            raise c.WinError(c.get_last_error())
    return name


if not __debug__:
    raise RuntimeError("Run Python without -O")
colors = json.loads(
    Path("electron/data.js").read_text().split("=")[1].split(",subtitles")[0]
)


def app_dir(k):
    return Path("dist", k)


def start(k, edge=None, *, activate=False):
    d = app_dir(k).resolve()
    exe = next(d.glob("*.exe"))
    si = proc.STARTUPINFO()
    if edge is None:
        si.lpDesktop = isolated_desktop()
    else:
        si.dwFlags = 5  # STARTF_USEPOSITION | STARTF_USESHOWWINDOW
        si.wShowWindow = 1 if activate else 4  # SW_SHOWNORMAL / SW_SHOWNOACTIVATE
        si.dwX, si.dwY = edge
    if k == "minion":
        import msvcrt

        f = open(d / "ticks.log", "wb")
        fd = msvcrt.get_osfhandle(f.fileno())
        os.set_handle_inheritable(fd, True)
        si.dwFlags |= 256
        si.hStdOutput = si.hStdError = fd
        si.hStdInput = 0
    h, th, pid, _ = proc.CreateProcess(
        str(exe),
        chr(34) + str(exe) + chr(34),
        None,
        None,
        k == "minion",
        4,
        None,
        str(d),
        si,
    )
    j = job.CreateJobObject(None, uuid.uuid4().hex)
    info = job.QueryInformationJobObject(j, 9)
    info["BasicLimitInformation"]["LimitFlags"] |= 0x2000
    job.SetInformationJobObject(j, 9, info)
    job.AssignProcessToJobObject(j, h)
    proc.ResumeThread(th)
    return j, psutil.Process(pid)


def window(p, edge=None):
    found = []

    def visit(h, _):
        if proc.GetWindowThreadProcessId(h)[1] == p.pid and gui.IsWindowVisible(h):
            _, _, w, hg = gui.GetClientRect(h)
            if w > 300 and hg > 300:
                found.append(h)
        return True

    gui.EnumWindows(visit, None)
    if found:
        h = found[0]
        x, y, r, b = gui.GetWindowRect(h)
        _, _, w, hg = gui.GetClientRect(h)
        if edge is not None:
            gui.SetWindowPos(h, -1, *edge, 960 + r - x - w, 640 + b - y - hg, 0x10)
        elif (w, hg) != (960, 640):
            gui.SetWindowPos(h, 0, 0, 0, 960 + r - x - w, 640 + b - y - hg, 0x16)
        return h


g = c.WinDLL("gdi32")
for f in (g.CreateCompatibleDC, g.CreateDIBSection, g.SelectObject):
    f.restype = c.c_void_p


class Capture:
    def __init__(self, h):
        self.h = h
        self.dc = c.c_void_p(g.CreateCompatibleDC(None))
        self.bits = c.c_void_p()
        info = (c.c_int32 * 10)(40, 960, -640, 0x200001)
        self.bmp = c.c_void_p(
            g.CreateDIBSection(self.dc, c.byref(info), 0, c.byref(self.bits), None, 0)
        )
        assert self.bmp and g.SelectObject(self.dc, self.bmp)

    def snap(self):
        assert u.PrintWindow(self.h, self.dc, 3)
        g.GdiFlush()
        return Image.frombytes(
            "RGB", (960, 640), c.string_at(self.bits, 960 * 640 * 4), "raw", "BGRX"
        )

    def close(self):
        g.DeleteDC(self.dc)
        g.DeleteObject(self.bmp)


def click(h, x=480):
    for m, f in [(512, 0), (513, 1), (514, 0)]:
        gui.PostMessage(h, m, f, 320 << 16 | x)


def waitwin(p, k, edge=None):
    t = clock()
    while clock() - t < 10:
        h = window(p, edge)
        if h:
            if k == "flutter":
                h = gui.FindWindowEx(h, 0, "FLUTTERVIEW", None)
                if not h:
                    continue
            if gui.GetClientRect(h)[2:] == (960, 640):
                return h
        time.sleep(0.004)
    raise RuntimeError("No matching client")


def clean(d):
    for pattern in [
        "frame.raw",
        "phase.txt",
        "times?.txt",
        "shot?.rgb",
        "shot?.png",
        "ticks.log",
    ]:
        for f in d.glob(pattern):
            for attempt in range(100):
                try:
                    f.unlink()
                    break
                except PermissionError:
                    if attempt == 99:
                        raise
                    time.sleep(0.05)


from gpu import GPU
import re, math


class Memory(c.Structure):
    _fields_ = [("cb", wt.DWORD), ("faults", wt.DWORD)] + [
        (f"v{i}", c.c_size_t) for i in range(11)
    ]


def snapshot(p):
    tree = [p] + p.children(recursive=True)
    gpu = GPU([q.pid for q in tree])
    engines = gpu.engines()
    timestamp = clock()
    cpu = ram = private = 0
    for q in tree:
        m = Memory()
        m.cb = c.sizeof(m)
        handle = win32api.OpenProcess(0x410, False, q.pid)
        assert c.windll.psapi.GetProcessMemoryInfo(
            wt.HANDLE(int(handle)), c.byref(m), m.cb
        )
        ram += m.v9
        private += m.v8
        times = q.cpu_times()
        cpu += times.user + times.system
    dedicated, shared = gpu.read()
    return dict(
        seconds=timestamp,
        cpu=cpu,
        engines=engines,
        processes=len(tree),
        ram=ram / 1048576,
        private=private / 1048576,
        dedicated=dedicated,
        shared=shared,
    )


def interval(p, marker, moving, d):
    def until(offset):
        time.sleep(max(0, marker + offset - clock()))

    until(0.25)
    a = snapshot(p)
    until(1)
    mem = snapshot(p)
    if (d / "ticks.log").exists() and "TRIM" in (d / "ticks.log").read_text(
        errors="ignore"
    ):
        raise RuntimeError("Trim before memory sample")
    if moving:
        until(3.45)
        b = snapshot(p)
    else:
        b = mem
    dt = b["seconds"] - a["seconds"]
    rates = {}
    for key, value in b["engines"].items():
        if key not in a["engines"]:
            continue
        engine = key.split("_", 2)[2]
        rates[engine] = rates.get(engine, 0) + (value - a["engines"][key]) / 1e5 / dt
    return dict(
        seconds=round(dt, 4),
        sampleMs=round(1000 * (mem["seconds"] - marker), 2),
        cpu=round(100 * (b["cpu"] - a["cpu"]) / dt / os.cpu_count(), 4),
        gpu=round(max(rates.values()), 4) if rates else None,
        **{
            key: round(mem[key], 3)
            for key in ["ram", "private", "dedicated", "shared", "processes"]
        },
    )


def presentations(d):
    log = (d / "ticks.log").read_text(errors="ignore")
    return [float(x) for x in re.findall(r"PRESENT ([0-9.]+) 960 640", log)]


def ticks(k, d, i, trigger):
    if k == "minion":
        times = [x for x in presentations(d) if x >= trigger * 1000]
    else:
        file = d / f"times{i}.txt"
        times = json.loads(file.read_text()) if file.exists() else []
    if not times:
        return {}
    samples = [t for t in times if 300 < t - times[0] < 3500]
    delta = [b - a for a, b in zip(samples, samples[1:])]
    if not delta or sum(delta) < 3000:
        return {}
    return dict(
        fps=round(1000 * len(delta) / sum(delta), 2),
        p95=round(sorted(delta)[math.ceil(0.95 * len(delta)) - 1], 3),
        stutter=round(100 * sum(x > 1500 / 165 for x in delta) / len(delta), 2),
        intervals=[round(x, 3) for x in delta],
    )


scenes = [
    "empty",
    "text",
    "scrollText",
    "photo",
    "scrollPhoto",
    "mount",
    "zero",
    "counter",
    "boxes",
]
groups = [(0,), (1, 2), (3, 4), (5,), (6, 7), (8,)]


def marker(k, d, i, t, cap):
    target = bytes.fromhex(colors[i][1:])
    while clock() - t < 6:
        if k == "minion":
            stamps = [s for s in presentations(d) if s >= 1000 * t]
            if stamps:
                return stamps[0] / 1000
        elif k in ["slint", "flutter"]:
            try:
                if (d / "phase.txt").read_text() == str(i):
                    return clock()
            except OSError:
                pass
        else:
            rgb = cap.snap().getpixel((5, 5))
            if max(abs(a - b) for a, b in zip(target, rgb)) <= (
                45 if k == "electron" else 30
            ):
                return clock()
        time.sleep(0.002)
    raise ValueError((k, i, "timeout"))


def picture(d, k, i, cap):
    if k == "flutter":
        return Image.open(d / f"shot{i}.png").convert("RGB")
    if k in ("slint", "minion"):
        f = d / ("frame.raw" if k == "minion" else f"shot{i}.rgb")
        return (
            Image.frombytes("RGBA", (960, 640), f.read_bytes())
            .transpose(Image.Transpose.FLIP_TOP_BOTTOM)
            .convert("RGB")
        )
    return cap.snap()


def session(k, group, shots=False):
    d = app_dir(k)
    clean(d)
    t = clock()
    j, p = start(k)
    result = {}
    try:
        h = waitwin(p, k)
        cap = Capture(h)
        ready = marker(k, d, 0, t, cap)
        if group != (0,):
            time.sleep(0.35)
        for i in group:
            if i:
                t = clock()
                x = (
                    96 + 192 * ([1, 3, 5, 6, 8].index(i))
                    if i in (1, 3, 5, 6, 8)
                    else 480
                )
                click(h, x)
                ready = marker(k, d, i, t, cap)
            scene = scenes[i]
            r = result[scene] = {"latency": round((ready - t) * 1000, 3)}
            moving = i in (2, 4, 8)
            if shots:
                time.sleep(4.3 if i in (2, 4) else 0.55)
                image = picture(d, k, i, cap)
                path = Path("screens", k)
                path.mkdir(exist_ok=True, parents=True)
                image.save(path / f"{i}.png")
                print(k, i, image.getpixel((5, 5)), flush=True)
            elif i != 6:
                r.update(interval(p, ready, moving, d))
                if moving:
                    time.sleep(max(0, t + 4.2 - clock()))
                    r.update(ticks(k, d, i, t))
                print(k, scene, r["latency"], r["ram"], r.get("fps"), flush=True)
            else:
                time.sleep(0.25)
        cap.close()
    finally:
        j.Close()
        p.wait(5)
    return result


def trial(k):
    d = app_dir(k)
    clean(d)
    result = {
        "app": k,
        "mib": round(
            sum(f.stat().st_size for f in d.rglob("*") if f.is_file()) / 1048576, 3
        ),
    }
    for group in groups:
        result.update(session(k, group))
    return result


def capture(k):
    os.environ["BENCH_CAPTURE"] = "1"
    try:
        for group in groups:
            session(k, group, True)
    finally:
        os.environ.pop("BENCH_CAPTURE")


apps = ["minion", "electron", "flutter", "gpui", "slint"]
if __name__ == "__main__":
    os.environ.pop("BENCH_CAPTURE", None)
    os.environ.pop("MINION_RENDERER", None)
    if sys.argv[1] == "capture":
        for k in sys.argv[2:] or apps:
            capture(k)
    else:
        out = Path(sys.argv[1])
        out.mkdir(exist_ok=True, parents=True)
        rng = random.Random(7305)
        for i in range(5):
            sequence = rng.sample(apps, len(apps))
            for order, k in enumerate(sequence):
                file = out / f"{i+1}-{order+1}-{k}.json"
                if not file.exists():
                    result = trial(k)
                    file.write_text(json.dumps(result, indent=2) + "\n")
