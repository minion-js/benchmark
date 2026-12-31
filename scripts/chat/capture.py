"""What the screen showed: movement, changes and numbers of one recording."""

import ctypes as c
import struct
import time
import zlib

READERS, FOUND, TILE = 4, 3, 20
CANVAS = 0xEEF1F4


class Area(c.Structure):
    _fields_ = [(name, c.c_int) for name in ("x", "y", "width", "height")]


class Reader(c.Structure):
    _fields_ = [
        ("x", c.c_double),
        ("cell", c.c_double),
        ("top", c.c_int),
        ("bottom", c.c_int),
    ]


class Frame(c.Structure):
    _fields_ = [
        ("time", c.c_double),
        ("merged", c.c_int),
        ("shift", c.c_int),
        ("blank", c.c_int),
        ("number", c.c_int * FOUND * READERS),
        ("place", c.c_int * FOUND * READERS),
    ]


def check(code):
    if code < 0:
        raise RuntimeError(f"DXGI error 0x{code & 0xffffffff:08X}")


def ms(seconds):
    return round(1000 * seconds, 2)


class Capture:
    def __init__(self, folder):
        self.dll = c.CDLL(str(folder / "duplication.dll"))
        check(self.dll.openOutput(0, 0))
        self.refresh = None

    def calibrate(self):
        stamps = (c.c_double * 165)()
        check(self.dll.calibrate(len(stamps), stamps))
        present = [t for t in stamps if t]
        steps = sorted(b - a for a, b in zip(present, present[1:]))
        self.refresh = steps[len(steps) // 2]
        return dict(sent=len(stamps), seen=len(present), refreshMs=ms(self.refresh))

    def start(self, area, strip, empty=CANVAS, readers=()):
        self.area = area
        cells = (Reader * READERS)(*[Reader(*r) for r in readers])
        check(
            self.dll.startRecording(
                c.byref(Area(*area)),
                c.byref(Area(*strip)),
                empty,
                cells,
                len(readers),
            )
        )

    def stop(self):
        count = c.c_int()
        end = time.perf_counter()
        check(self.dll.stopRecording(c.byref(count)))
        return Take(self, count.value, end)

    def picture(self, file, x, y, width, height):
        """The last picture of the window as PNG, without the desktop around it"""
        left, top, wide, high = self.area
        pixels = c.create_string_buffer(wide * high * 4)
        self.dll.readImage(pixels)
        raw = pixels.raw
        rgb = bytearray(width * height * 3)
        rows = [((y - top + i) * wide + x - left) * 4 for i in range(height)]
        window = b"".join(raw[at : at + width * 4] for at in rows)
        for to, source in enumerate((2, 1, 0)):
            rgb[to::3] = window[source::4]
        rows = b"".join(
            b"\0" + rgb[y * width * 3 : (y + 1) * width * 3] for y in range(height)
        )

        def chunk(kind, data):
            return (
                struct.pack(">I", len(data))
                + kind
                + data
                + struct.pack(">I", zlib.crc32(kind + data))
            )

        file.write_bytes(
            b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(rows, 1))
            + chunk(b"IEND", b"")
        )


class Take:
    """Areas are relative to the recorded one. Times are those of the performance counter."""

    def __init__(self, capture, count, end):
        # a still window gives no frames, so the last one can be older
        self.end = end
        self.dll = capture.dll
        self.refresh = capture.refresh
        self.frames = (Frame * count)()
        self.dll.readFrames(self.frames)
        _, _, width, height = capture.area
        self.columns = -(-width // TILE)
        self.tiles = self.columns * -(-height // TILE)

    def between(self, start, end):
        return [f for f in self.frames if start < f.time <= end]

    def active(self, area):
        """Times of the frames in which something in the area changed"""
        flags = (c.c_ubyte * len(self.frames))()
        self.dll.readActivity(c.byref(Area(*area)), flags)
        return [f.time for f, flag in zip(self.frames, flags) if flag]

    def first(self, area, start, end=float("inf")):
        """Milliseconds until the area changes"""
        return next(
            (ms(t - start) for t in self.active(area) if start < t < end), None
        )

    def settled(self, area, start, end=float("inf"), moving=0.5, spread=0):
        """Milliseconds until the area shows its last state.

        Parts that change in the last seconds (`moving`) are left out: a clip, a sticker or
        a caret. `spread` also leaves out the tiles around them, for quiet parts of a clip."""
        index = [i for i, f in enumerate(self.frames) if start < f.time <= end]
        if not index:
            return None
        changes = (c.c_int * self.tiles)()
        last = (c.c_double * self.tiles)()
        self.dll.readChanges(index[0], index[-1] + 1, changes, last)
        x, y, width, height = area
        limit = min(end, self.end) - moving
        restless = {
            (row + dy, column + dx)
            for row in range(self.tiles // self.columns)
            for column in range(self.columns)
            if last[row * self.columns + column] >= limit
            for dy in range(-spread, spread + 1)
            for dx in range(-spread, spread + 1)
        }
        still = [
            t
            for row in range(y // TILE, -(-(y + height) // TILE))
            for column in range(x // TILE, -(-(x + width) // TILE))
            if (row, column) not in restless
            and (t := last[row * self.columns + column]) > start
        ]
        return ms(max(still) - start) if still else None

    def motion(self, phases):
        """Refreshes in which the strip stood still while the wheel turned"""
        total = dict(refreshes=0, moved=0, merged=0, missed=0, blank=0)
        freeze = 0
        for first, last in phases:
            # the first refreshes belong to the smoothing of the app
            start = first + 0.15
            moved = [f for f in self.between(start, last) if f.shift]
            if not moved:
                return None
            # the list has reached its end
            end = moved[-1].time if last - moved[-1].time > 0.3 else last
            merged = sum(f.merged for f in self.between(start, end))
            refreshes = round((end - start) / self.refresh)
            total["refreshes"] += refreshes
            total["moved"] += len(moved)
            total["merged"] += merged
            total["missed"] += max(0, refreshes - len(moved) - merged)
            total["blank"] += sum(f.blank > 150 for f in moved)
            times = [start, *[f.time for f in moved], end]
            freeze = max(freeze, *[b - a for a, b in zip(times, times[1:])])
        total["missedShare"] = round(100 * total["missed"] / total["refreshes"], 2)
        total["freezeMs"] = ms(freeze)
        return total

    def distance(self, start, end=float("inf")):
        return sum(f.shift for f in self.between(start, end))

    def gap(self, area, start, end):
        """Longest time without a change"""
        times = [start, *[t for t in self.active(area) if start < t < end], end]
        return ms(max(b - a for a, b in zip(times, times[1:])))

    def animation(self, area, start, seconds):
        """Missed frames in the first 60% of an animation. Its end moves less than a pixel"""
        active = [t for t in self.active(area) if t > start]
        if not active:
            return None
        end = active[0] + 0.6 * seconds
        shown = sum(active[0] < t <= end for t in active)
        merged = sum(f.merged for f in self.between(active[0], end))
        refreshes = round((end - active[0]) / self.refresh)
        return dict(
            refreshes=refreshes,
            merged=merged,
            missed=max(0, refreshes - shown - merged),
        )

    def numbers(self, start, end=float("inf"), readers=range(READERS)):
        """Readings by the place where they stand: {(reader, y): [(time, number)]}.

        A frame without a reading at a known place gives None."""
        frames = self.between(start, end)
        places = {
            (r, f.place[r][i])
            for f in frames
            for r in readers
            for i in range(FOUND)
            if f.number[r][i] >= 0
        }
        found = {place: [] for place in places}
        for f in frames:
            for (r, y), series in found.items():
                i = next(
                    (
                        i
                        for i in range(FOUND)
                        if f.number[r][i] >= 0 and f.place[r][i] == y
                    ),
                    None,
                )
                series.append((f.time, None if i is None else f.number[r][i], f.merged))
        return found

    def readings(self, start, end, reader):
        """The number of one reader in every frame, wherever it stands"""
        return [
            (f.time, n if (n := f.number[reader][0]) >= 0 else None, f.merged)
            for f in self.between(start, end)
        ]

    def playing(self, start, end=float("inf"), readers=range(READERS)):
        """The readings of the video that plays: the ones with the most different numbers"""
        found = self.numbers(start, end, readers).values()
        return max(found, key=lambda s: len({n for _, n, _ in s}), default=[])


def playback(series):
    """Dropped and late frames of a 60 fps video. Loops and seeks do not count"""
    dropped = late = unread = 0
    shown = []
    last = None
    unknown = False
    for time, number, merged in series:
        unknown = unknown or number is None or merged > 0
        if number is None:
            unread += 1
            continue
        if last is None or number != last[1]:
            if last:
                step = number - last[1]
                if 0 < step < 100 and not unknown:
                    dropped += step - 1
                    late += time - last[0] > 2 / 60 + 0.001
            shown.append((ms(time - series[0][0]), number))
            last = time, number
        unknown = False
    return dict(
        shown=len(shown), dropped=dropped, late=late, unread=unread, frames=shown
    )
