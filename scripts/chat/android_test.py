"""python -m unittest discover -s scripts/chat -p android_test.py. Needs no phone"""

import json
import struct
import unittest

import android
from android_frames import (
    Broken,
    Take,
    cpu,
    list_position,
    memory,
    recording_times,
    recording_values,
)
from android_scenarios import SCENARIOS, build

PERIOD = 1000 / 120
LAYOUT = dict(width=1080, height=2400, density=440, top=100, bottom=44, keyboard=1500)
# kernel time minus wall clock of the log
OFFSET = 5000


def frame_text(presents, every=400):
    out = []
    for poll in range(int(presents[0]), int(presents[-1]) + every + 1, every):
        rows = [t for t in presents if t <= poll][-127:]
        lines = "\n".join(f"{t * 1e6:.0f}\t{t * 1e6:.0f}\t{t * 1e6:.0f}" for t in rows)
        period = f"{PERIOD * 1e6:.0f}"
        out.append(f"#L {poll - OFFSET} SurfaceView[app]#7\n{period}\n{lines}\n0\t0\t0\n")
    return "".join(out)


def take(presents, downs=(10000,), label="up", every=400, more=""):
    log = [f"S 1 {4000}", f"S 2 {4100}"]
    log += [f"A {label} {t - OFFSET - 1} 0" for t in downs]
    text = "[ 9.001000] 0004 0004 00000001\n[ 9.100000] 0004 0004 00000002\n"
    text += "".join(f"[ {t / 1000:.6f}] 0001 014a 00000001\n" for t in downs)
    return Take("\n".join(log), text, frame_text(presents, every) + more)


class Frames(unittest.TestCase):
    def test_even(self):
        t = take([10010 + PERIOD * i for i in range(400)])
        self.assertEqual(t.offset, OFFSET)
        self.assertEqual(t.at("up"), 10000)
        found = t.motion([(10000, 13000)])
        self.assertEqual(found["missed"], 0)
        self.assertAlmostEqual(found["freezeMs"], PERIOD, 1)
        self.assertAlmostEqual(t.fastest(), 120, 1)
        self.assertEqual(t.first(10000), 10)

    def test_missed(self):
        shown = [10010 + PERIOD * i for i in range(400) if not 100 <= i < 120 and i != 200]
        found = take(shown).motion([(10000, 14000)])
        self.assertEqual(found["missed"], 21)
        self.assertAlmostEqual(found["freezeMs"], 21 * PERIOD, 1)

    def test_real_period(self):
        # the phone reports 8.333 ms and shows a frame every 8.245 ms
        shown = [10010 + 8.245 * i for i in range(400) if i not in (100, 200)]
        self.assertEqual(take(shown).motion([(10000, 14000)])["missed"], 2)

    def test_transition_standstill(self):
        # 300 ms of motion, then nothing until the video starts on the same layer
        moved = [10050 + PERIOD * i for i in range(38)]
        video = [moved[-1] + 165 + 2 * PERIOD * i for i in range(60)]
        found = take(moved + video).transition(10000)
        self.assertEqual(found["missed"], 0)
        self.assertAlmostEqual(found["freezeMs"], PERIOD, 1)

    def test_transition_freeze(self):
        # a gap that begins within the transition counts in full, also beyond its end
        moved = [10050 + PERIOD * i for i in range(60) if not 30 <= i < 45]
        found = take(moved).transition(10000)
        self.assertEqual(found["missed"], 15)
        self.assertAlmostEqual(found["freezeMs"], 16 * PERIOD, 1)

    def test_transition_layer(self):
        # another layer has more frames in the first second, but does not draw the transition
        moved = [10050 + PERIOD * i for i in range(40) if i != 10]
        window = [10100, 10306, *(10400 + PERIOD * i for i in range(60))]
        more = frame_text(window).replace("SurfaceView[app]#7", "MainActivity#8")
        found = take(moved, more=more).transition(10000)
        self.assertEqual(found["missed"], 1)
        self.assertAlmostEqual(found["freezeMs"], 2 * PERIOD, 1)

    def test_lost(self):
        with self.assertRaises(Broken):
            take([10010 + PERIOD * i for i in range(600)], every=1500)

    def test_unquiet(self):
        t = take([9900 + PERIOD * i for i in range(400)])
        self.assertIsNone(t.first(10000))
        self.assertIsNone(t.quiet(10000, 11000))

    def test_quiet(self):
        t = take([9500, 10020, 10030, 10150, 10900])
        self.assertEqual(t.quiet(10000, 10800), 150)

    def test_missing_input(self):
        text = "[ 9.001000] 0004 0004 00000001\n"
        with self.assertRaises(Broken):
            Take("S 1 4000\nA up 5000", text, "")


class Readings(unittest.TestCase):
    def test_cpu(self):
        stat = "(a b) c) S 1 1 0 0 -1 0 0 0 0 0 {} {} 0 0 20 0"
        log = "\n".join(
            [
                "C 1000 cpu 100 0 100 1000 0 0 0 0 0 0",
                "P 1000 42 " + stat.format(10, 5),
                "C 3000 cpu 300 0 200 2000 50 0 0 0 0 0",
                "P 3000 42 " + stat.format(90, 45),
            ]
        )
        found = cpu(log, 8)
        self.assertEqual((found["cpuSeconds"], found["cpu"]), (1.2, 7.5))
        self.assertEqual(found["pcCpu"], 18.75)

    def test_memory(self):
        text = (
            "        TOTAL   149410   102400    12000     2000   230000\n"
            "           TOTAL PSS:   149410            TOTAL RSS:   230000\n"
        )
        self.assertEqual(memory(text), dict(pssEnd=145.9, privateDirtyEnd=100))

    def test_list(self):
        tree = (
            '<node text="Bo Lee" class="a" bounds="[0,300][9,400]"/>'
            '<node text="" content-desc="Al Fox&#10;14:05" bounds="[0,150][9,300]"/>'
        )
        self.assertEqual(list_position(tree, ["Everything", "Al Fox", "Bo Lee"]), 72)

    def test_recording(self):
        data = b"xx#VV1NSC0PET1ME!#" + struct.pack("<Iqq", 2, 1000000, 1008000)
        self.assertEqual(recording_times(data), [1000, 1008])
        blank = bytes(27 * 60)
        shown = bytes([9]) + blank[1:]
        pictures = [blank, blank, shown, shown, shown]
        found = recording_values(pictures, [0, 100, 200, 300, 4000], 150, range(27))
        self.assertEqual(found, dict(first=50, images=50))


class PhoneTexts(unittest.TestCase):
    def test_volume(self):
        text = (
            "- STREAM_RING:\n   streamVolume:7\n- STREAM_MUSIC:\n   Muted: false\n"
            "   Max: 150\n   streamVolume:0\n- STREAM_ALARM:\n   streamVolume:9\n"
        )
        self.assertEqual(android.music_volume(text), 0)
        with self.assertRaises(android.Stopped):
            android.music_volume("")

    def test_layout(self):
        text = (
            "InsetsSource id=1 type=statusBars frame=[0,0][1080,96] visible=true\n"
            "InsetsSource id=2 type=navigationBars frame=[0,2356][1080,2400] visible=true\n"
            "InsetsSource id=3 type=ime frame=[0,1500][1080,2400] visible=true\n"
        )
        self.assertEqual(android.bars(text), (96, 44))
        self.assertEqual(android.keyboard_top(text), 1500)

    def test_touch(self):
        text = (
            'add device 1: /dev/input/event3\n  name:     "fts"\n'
            "    ABS (0003): 002f  : value 0\n                0035  : value 0, min 0\n"
            'add device 2: /dev/input/event9\n  name:     "Chat Bench"\n'
            "                0035  : value 0, min 0\n"
        )
        self.assertEqual(android.touch_screens(text), ["/dev/input/event3"])

    def test_steps(self):
        for name, (steps, _) in SCENARIOS.items():
            built = build(LAYOUT, steps, launched=name != "1a")
            self.assertEqual(built.script().count("\nbegin\n"), 1)
            for text in built.gestures:
                for command in text.replace("}{", "}\n{").splitlines():
                    values = json.loads(command)
                    if values["command"] != "inject":
                        continue
                    events = values["events"]
                    points = zip(events[::3], events[1::3], events[2::3])
                    for kind, code, value in points:
                        if kind == 3 and code in (53, 54):
                            limit = LAYOUT["width"] if code == 53 else LAYOUT["height"]
                            self.assertTrue(0 <= value < limit, (name, code, value))


if __name__ == "__main__":
    unittest.main()
