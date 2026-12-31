"""Reads what the phone wrote: the log of the steps, kernel events, frames, CPU and memory."""

from collections import Counter
import re
import struct

# the last 128 frames of a layer, the oldest first
RING = 127
QUIET = 200
# chat/spec.md, "Open a screen"
TRANSITION = 300
TICKS = 100


class Broken(Exception):
    """The run of this scenario cannot be used"""


def ms(value):
    return None if value is None else round(value, 2)


def frames(text):
    """Presents in ms and refresh periods of each layer: {layer: ([present], [(poll, period)])}"""
    layers = {}
    for section in text.split("#L ")[1:]:
        head, *lines = section.splitlines()
        stamp, _, name = head.partition(" ")
        presents, periods = layers.setdefault(name, ([], []))
        if not lines or not lines[0].strip().isdigit():
            continue
        periods.append((int(stamp), int(lines[0]) / 1e6))
        rows = [line.split() for line in lines[1:] if len(line.split()) == 3]
        seen = sorted({int(row[1]) / 1e6 for row in rows if 0 < int(row[1]) < 9e18})
        if presents and len(seen) >= RING - 1 and seen[0] > presents[-1]:
            raise Broken("frames were lost between two readings")
        last = presents[-1] if presents else 0
        presents.extend(t for t in seen if t > last)
    return layers


def events(text):
    """(time in ms, type, code, value) of the driver's own input device"""
    pattern = re.compile(r"\[\s*(\d+\.\d+)\]\s+([0-9a-f]{4}) ([0-9a-f]{4}) ([0-9a-f]{8})")
    return [
        (float(t) * 1000, int(kind, 16), int(code, 16), int(value, 16))
        for t, kind, code, value in pattern.findall(text)
    ]


class Take:
    """One recording. All times are those of the kernel clock, which SurfaceFlinger uses, too"""

    def __init__(self, log, event_text, frame_text):
        rows = [line.split() for line in log.splitlines()]
        found = events(event_text)
        sync = {value: t for t, kind, code, value in found if (kind, code) == (4, 4)}
        gaps = [sync[int(r[1])] - int(r[2]) for r in rows if r[0] == "S" and int(r[1]) in sync]
        if not gaps:
            raise Broken("the clocks could not be compared")
        self.offset = min(gaps)
        downs = [t for t, kind, code, value in found if kind == 1 and value == 1]
        self.steps = {}
        self.late = 0
        for row in rows:
            if row[0] != "A":
                continue
            stamp = int(row[2]) + self.offset
            if row[1] not in ("start", "launch"):
                down = next((t for t in downs if t > stamp - 3), None)
                if down is None or down > stamp + 100:
                    raise Broken(f"the input {row[1]} did not reach the kernel in time")
                self.late = max(self.late, int(row[3]))
                stamp = down
            self.steps.setdefault(row[1], []).append(stamp)
        self.layers = frames(frame_text)
        self.rate = None

    def all(self, label):
        return self.steps[label]

    def at(self, label):
        return self.steps[label][0]

    def presents(self, start, end):
        """The layer of the app with the most frames in this time. A video on a layer of its own
        has fewer than a list that moves"""
        parts = [
            [t for t in presents if start < t <= end] for presents, _ in self.layers.values()
        ]
        return max(parts, key=len, default=[])

    def every(self, start, end):
        return sorted(t for p, _ in self.layers.values() for t in p if start < t <= end)

    def period(self, start, end):
        shown = Counter(
            round(period, 3)
            for _, periods in self.layers.values()
            for stamp, period in periods
            if start <= stamp + self.offset <= end + 500
        )
        return shown.most_common(1)[0][0] if shown else None

    def fastest(self):
        if self.rate:
            return self.rate
        periods = [p for _, all_periods in self.layers.values() for _, p in all_periods]
        return 1000 / min(periods) if periods else None

    def motion(self, phases):
        """Refreshes without a new frame, between the first and the last frame of each phase"""
        return self.gaps([(start, end, self.presents(start, end)) for start, end in phases])

    def transition(self, start):
        """Like motion, for a new screen: the gaps that begin within the transition, on the layer
        that draws it. Then the picture can stand still until a video starts, which is no freeze"""
        shown = self.every(start, start + 2000)
        if not shown:
            raise Broken("no frames while the app should move")
        end = shown[0] + TRANSITION
        layers = [[t for t in p if t > start] for p, _ in self.layers.values()]
        drawn = max(layers, key=lambda layer: sum(t <= end for t in layer))
        # with the frame that ends the last gap
        count = sum(t <= end for t in drawn) + 1
        return self.gaps([(start, end, drawn[:count])])

    def gaps(self, phases):
        refreshes = missed = longest = 0
        for start, end, shown in phases:
            period = self.period(start, end)
            if len(shown) < 2 or not period:
                raise Broken("no frames while the app should move")
            self.rate = 1000 / period
            gaps = [b - a for a, b in zip(shown, shown[1:])]
            # each gap on its own: the phone reports a period 1% longer than the real one, and over
            # a whole phase that would hide several missed refreshes
            lost = sum(max(0, round(gap / period) - 1) for gap in gaps)
            refreshes += len(gaps) + lost
            missed += lost
            longest = max(longest, *gaps)
        share = round(100 * missed / refreshes, 2) if refreshes else None
        return dict(refreshes=refreshes, missed=missed, missedShare=share, freezeMs=ms(longest))

    def first(self, start, quiet=True):
        """Time to the next frame. Without a quiet screen before it the frame proves nothing"""
        if quiet and self.every(start - 100, start):
            return None
        shown = self.every(start, start + 2000)
        return ms(shown[0] - start) if shown else None

    def quiet(self, start, end):
        """Time to the last frame before 200 ms without one, None if that does not come"""
        shown = self.every(start, end)
        if not shown or self.every(start - 100, start):
            return None
        for a, b in zip(shown, [*shown[1:], end]):
            if b - a >= QUIET:
                return ms(a - start)
        return None

    def usable(self, start):
        """Time to the last frame before half a second without one. An app may draw again later,
        for example to hide its scroll bar"""
        shown = self.every(start, float("inf"))
        return next((ms(a - start) for a, b in zip(shown, shown[1:]) if b - a >= 500), None) or (
            ms(shown[-1] - start) if shown else None
        )


def cpu(log, cores):
    """CPU of the app's processes and of the whole phone between the two snapshots"""
    phone, processes = [], {}
    for line in log.splitlines():
        if line.startswith("C "):
            _, stamp, _, *fields = line.split()
            values = [int(x) for x in fields[:8]]
            # without idle and iowait
            phone.append((int(stamp), sum(values) - values[3] - values[4]))
        elif line.startswith("P "):
            _, stamp, pid, rest = line.split(" ", 3)
            fields = rest.rpartition(") ")[2].split()
            used = int(fields[11]) + int(fields[12])
            processes.setdefault(pid, {})[int(stamp)] = used
    if len(phone) != 2:
        raise Broken("the CPU was not read twice")
    (start, phone0), (end, phone1) = phone
    if not any(start in p and end in p for p in processes.values()):
        raise Broken("the process of the app changed")
    if any(end not in p for p in processes.values()):
        raise Broken("a process of the app ended")
    seconds = (end - start) / 1000
    used = sum(p[end] - p.get(start, 0) for p in processes.values()) / TICKS
    return dict(
        seconds=round(seconds, 3),
        cpuSeconds=round(used, 2),
        cpu=round(100 * used / seconds / cores, 3),
        pcCpu=round((phone1 - phone0) / seconds / cores, 3),
    )


def memory(text):
    """PSS and private dirty in MiB, all processes of the app together"""
    pss = re.findall(r"TOTAL PSS:\s+(\d+)", text)
    dirty = re.findall(r"^\s+TOTAL\s+\d+\s+(\d+)", text, re.M)
    if not pss or len(pss) != len(dirty):
        raise Broken("the memory could not be read")
    return dict(
        pssEnd=round(sum(map(int, pss)) / 1024, 1),
        privateDirtyEnd=round(sum(map(int, dirty)) / 1024, 1),
    )


def list_position(tree, titles):
    """How far the chat list has moved in dp, from the first title in the accessibility tree.
    None if the app shows none. Needs `titles` in display order"""
    tops = []
    for node in re.findall(r"<node [^>]*>", tree):
        top = re.search(r'bounds="\[\d+,(\d+)\]', node)
        for label in re.findall(r' (?:text|content-desc)="([^"]*)"', node):
            title = label.split("&#10;")[0].split(",")[0]
            if title in titles:
                tops.append((int(top[1]), titles.index(title)))
    return min(tops)[1] * 72 if tops else None


def recording_times(data):
    """Kernel times in ms of the frames that screenrecord wrote into its file"""
    magic = b"#VV1NSC0PET1ME!#"
    start = data.find(magic)
    if start < 0:
        raise Broken("the recording has no times")
    start += len(magic)
    count = struct.unpack_from("<I", data, start)[0]
    return [t / 1000 for t in struct.unpack_from(f"<{count}q", data, start + 4)]


def recording_values(pictures, times, pressed, area):
    """First change after the press and last change of the area, without tiles that still move at
    the end. Each picture has one byte per tile"""
    before = max(i for i, t in enumerate(times) if t <= pressed)
    last, first = {}, None
    for i in range(before + 1, min(len(pictures), len(times))):
        changed = [k for k in area if abs(pictures[i][k] - pictures[i - 1][k]) > 2]
        if changed and first is None:
            first = times[i]
        last.update((k, times[i]) for k in changed)
    moving = {k for k, t in last.items() if t > times[-1] - 1500}
    near = {k + d + 27 * e for k in moving for d in (-1, 0, 1) for e in (-1, 0, 1)}
    still = [t for k, t in last.items() if k not in near]
    return dict(
        first=ms(first - pressed) if first else None,
        images=ms(max(still) - pressed) if still else None,
    )
