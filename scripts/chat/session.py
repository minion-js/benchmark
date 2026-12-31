"""One app in front of the driver: start, real input, recording and cost."""

import ctypes as c
import os
from pathlib import Path
import sys
import threading
import time

import psutil
import win32api
import win32con as con
import win32event as event
import win32gui as gui
import win32job as job
import win32process as proc

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "windows"))
from gpu import GPU
from process import launch, memory

clock = time.perf_counter
SIZE = 1200, 800
# client area on the main monitor
ORIGIN = 300, 100
MONITOR = 0, 0, 1920, 1080
MIB = 1048576
REASONS = {
    2: "the app is not in front",
    3: "the pointer is not where it was put",
    4: "another window covers the app",
}


class ForeignInput(Exception):
    """A person uses the PC. The whole run ends"""


class Lost(Exception):
    """The run of this scenario cannot be used"""


class Input:
    def __init__(self, folder):
        self.dll = c.CDLL(str(folder / "input.dll"))
        self.dll.sawForeignInput.restype = c.c_bool
        self.dll.startGuard.restype = c.c_bool
        steps = [c.c_int, c.c_int, c.c_double, c.c_void_p, c.c_void_p]
        self.dll.drag.argtypes = steps
        self.dll.wheel.argtypes = [*steps, c.c_void_p]
        if not self.dll.startGuard():
            raise RuntimeError("The guard does not run")

    def check(self, code=0):
        if code == 1 or self.dll.sawForeignInput():
            self.dll.releaseAll()
            raise ForeignInput
        if code:
            raise Lost(REASONS[code])

    def wait(self, seconds):
        self.until(clock() + seconds)

    def until(self, end):
        while (rest := end - clock()) > 0:
            self.check()
            time.sleep(min(rest, 0.01))
        self.check()


class Cost:
    """CPU, GPU and memory of all processes in the job, read every 100 ms"""

    def __init__(self, handle):
        self.job = handle
        self.gpu = GPU([])
        self.rows = []
        self.done = threading.Event()
        self.start = self.point()
        self.thread = threading.Thread(target=self.sample)
        self.thread.start()

    def processes(self):
        ids = job.QueryInformationJobObject(self.job, job.JobObjectBasicProcessIdList)
        self.gpu.pid = tuple(f"pid_{i}_" for i in ids)
        return ids

    def point(self):
        self.processes()
        engines = self.gpu.engines()
        used = job.QueryInformationJobObject(
            self.job, job.JobObjectBasicAccountingInformation
        )
        pc = psutil.cpu_times()
        return dict(
            time=clock(),
            cpu=(used["TotalUserTime"] + used["TotalKernelTime"]) / 1e7,
            pc=pc.user + pc.system,
            engines=engines,
        )

    def sample(self):
        while not self.done.wait(0.1):
            working = private = 0
            for pid in self.processes():
                try:
                    a, b = memory(pid)
                except Exception:  # the process has just ended
                    continue
                working += a
                private += b
            self.rows.append((working / MIB, private / MIB, *self.gpu.read()))

    def stop(self):
        end = self.point()
        self.done.set()
        self.thread.join()
        seconds = end["time"] - self.start["time"]
        engines = {}
        for name, value in end["engines"].items():
            engine = name.split("_", 2)[2]
            used = (value - self.start["engines"].get(name, 0)) / 1e5 / seconds
            engines[engine] = engines.get(engine, 0) + used
        decode = [v for k, v in engines.items() if "VideoDecode" in k]
        names = (
            "workingSet",
            "privateBytes",
            "gpuDedicated",
            "gpuShared",
            "gpuCommitted",
        )
        cpu = end["cpu"] - self.start["cpu"]
        return dict(
            seconds=round(seconds, 3),
            cpuSeconds=round(cpu, 3),
            cpu=round(100 * cpu / seconds / os.cpu_count(), 3),
            pcCpu=round(
                100 * (end["pc"] - self.start["pc"]) / seconds / os.cpu_count(), 3
            ),
            gpu=round(max(engines.values(), default=0), 2),
            videoDecode=round(max(decode, default=0), 2),
            **{
                f"{name}{kind}": round(pick(column), 1)
                for name, column in zip(names, zip(*self.rows))
                for kind, pick in (("Max", max), ("End", lambda x: x[-1]))
            },
        )


class Session:
    # where each app puts its client area, compared with the position it was given
    offsets = {}

    def __init__(self, app, exe, hand, capture=None):
        self.app, self.exe, self.hand, self.capture = app, exe, hand, capture
        self.dll = hand.dll
        self.job = self.process = self.cost = self.window = None
        self.recording = False
        self.late = 0
        self.wait, self.until = hand.wait, hand.until

    def start(self):
        dx, dy = self.offsets.get(self.app, (0, 0))
        x, y = ORIGIN[0] + dx, ORIGIN[1] + dy
        env = {
            **os.environ,
            "BENCH_SILENT": "1",
            "BENCH_X": str(x),
            "BENCH_Y": str(y),
            "MINION_TEST_WINDOW_POSITION": f"{x},{y}",
        }
        started = clock()
        self.job, pid = launch(self.exe, proc.STARTUPINFO(), env=env)
        self.watch(pid)
        while not self.find():
            if not self.alive():
                raise Lost(self.gone())
            if clock() - started > 30:
                raise Lost("no window")
            self.wait(0.01)
        self.watch(proc.GetWindowThreadProcessId(self.window)[1])
        return started

    def watch(self, pid):
        """An open handle keeps the exit code"""
        access = con.PROCESS_QUERY_LIMITED_INFORMATION | con.SYNCHRONIZE
        self.process = win32api.OpenProcess(access, False, pid)

    def gone(self):
        """Why the app cannot go on, None while its process and window exist"""
        if not self.process:
            return None
        window = self.window and gui.IsWindow(self.window)
        # the window of a crashed app goes a little before its process
        timeout = 0 if window else 5000
        if event.WaitForSingleObject(self.process, timeout) == event.WAIT_OBJECT_0:
            code = proc.GetExitCodeProcess(self.process) & 0xFFFFFFFF
            return f"the app ended by itself, exit code {code:#x}"
        return "the app lost its window" if self.window and not window else None

    def find(self):
        ids = self.alive()

        def visit(h, _):
            if (
                proc.GetWindowThreadProcessId(h)[1] in ids
                and gui.IsWindowVisible(h)
                and gui.GetClientRect(h)[2] > 1000
            ):
                self.window = h
            return True

        gui.EnumWindows(visit, None)
        return self.window

    def front(self):
        """Puts the client area to its place and the window in front"""
        h = self.window
        x, y = gui.ClientToScreen(h, (0, 0))
        left, top, right, bottom = gui.GetWindowRect(h)
        _, _, width, height = gui.GetClientRect(h)
        if (x, y) != ORIGIN or (width, height) != SIZE:
            dx, dy = self.offsets.get(self.app, (0, 0))
            self.offsets[self.app] = dx + ORIGIN[0] - x, dy + ORIGIN[1] - y
            gui.SetWindowPos(
                h,
                0,
                left + ORIGIN[0] - x,
                top + ORIGIN[1] - y,
                right - left + SIZE[0] - width,
                bottom - top + SIZE[1] - height,
                con.SWP_NOZORDER | con.SWP_NOACTIVATE,
            )
        self.dll.aim(proc.GetWindowThreadProcessId(h)[1])
        user = c.windll.user32
        for _ in range(20):
            if gui.GetForegroundWindow() == h:
                break
            other = proc.GetWindowThreadProcessId(gui.GetForegroundWindow())[0]
            own = c.windll.kernel32.GetCurrentThreadId()
            user.AttachThreadInput(own, other, True)
            user.BringWindowToTop(h)
            user.SetForegroundWindow(h)
            user.AttachThreadInput(own, other, False)
            self.wait(0.05)
        else:
            raise Lost(REASONS[2])
        if gui.ClientToScreen(h, (0, 0)) != ORIGIN or gui.GetClientRect(h)[2:] != SIZE:
            raise Lost("the window has another size or place")

    def park(self):
        """The next app starts under the pointer, so it must not lie on a row"""
        self.point(760, 28)

    def close(self):
        self.dll.releaseAll()
        self.dll.aim(0)
        if self.recording:
            self.capture.stop()
        if self.cost:
            self.cost.stop()
        if self.job:
            left = [psutil.Process(i) for i in self.alive()]
            # an app that is killed while a video plays can block other starts for a minute
            if self.window and gui.IsWindow(self.window):
                gui.PostMessage(self.window, con.WM_CLOSE, 0, 0)
                psutil.wait_procs(left, 20)
            self.job.Close()
            # a second start would find the first
            if psutil.wait_procs(left, 60)[1]:
                raise RuntimeError(f"{self.app} does not end")

    def alive(self):
        ids = job.QueryInformationJobObject(self.job, job.JobObjectBasicProcessIdList)
        return [i for i in ids if psutil.pid_exists(i)]

    # recording in the pass for times, cost in the other one

    def begin(self, strip=(0, 0, 0, 0), empty=0xEEF1F4, readers=(), full=False):
        if self.capture:
            area = MONITOR if full else (*ORIGIN, *SIZE)
            self.capture.start(area, strip, empty, readers)
            self.recording = True
            self.wait(0.1)
        elif not self.cost:
            self.cost = Cost(self.job)

    def end(self):
        if self.recording:
            self.recording = False
            return self.capture.stop()

    # input in coordinates of the client area

    def point(self, x, y):
        self.hand.check(self.dll.movePointer(ORIGIN[0] + x, ORIGIN[1] + y))

    def press(self, up=False, right=False):
        stamp = c.c_double()
        self.hand.check(self.dll.button(right, up, c.byref(stamp)))
        return stamp.value

    def click(self, x, y, right=False):
        """Time of the press. The button is held for 30 ms, longer than a frame"""
        self.point(x, y)
        self.wait(0.05)
        pressed = self.press(right=right)
        self.wait(0.03)
        self.press(up=True, right=right)
        return pressed

    def double(self, x, y):
        self.click(x, y)
        self.wait(0.04)
        return self.click(x, y)

    def wheel(self, seconds, up):
        """10 units every 4 ms. Returns the time of the first and the last step"""
        first, last, late = c.c_double(), c.c_double(), c.c_double()
        self.hand.check(
            self.dll.wheel(
                10 if up else -10,
                round(seconds * 250),
                0.004,
                c.byref(first),
                c.byref(last),
                c.byref(late),
            )
        )
        self.late = max(self.late, late.value)
        return first.value, last.value

    def drag(self, dx, steps):
        first, last = c.c_double(), c.c_double()
        self.hand.check(
            self.dll.drag(dx, steps, 0.004, c.byref(first), c.byref(last))
        )
        return first.value, last.value

    def key(self, code, hold=0.03):
        stamp = c.c_double()
        self.hand.check(self.dll.key(code, 0, False, c.byref(stamp)))
        self.wait(hold)
        self.hand.check(self.dll.key(code, 0, True, c.byref(c.c_double())))
        return stamp.value

    def hold_shift_enter(self):
        unused = c.byref(c.c_double())
        self.hand.check(self.dll.key(con.VK_SHIFT, 0, False, unused))
        self.wait(0.02)
        try:
            self.key(con.VK_RETURN)
        finally:
            # the DLL remembers one key only, so this one is released here
            self.dll.key(con.VK_SHIFT, 0, True, unused)

    def text(self, character):
        """Text input, so the keyboard layout does not matter"""
        stamps = [c.c_double(), c.c_double()]
        for up, stamp in enumerate(stamps):
            self.hand.check(self.dll.key(0, c.c_wchar(character), up, c.byref(stamp)))
        return stamps[0].value
