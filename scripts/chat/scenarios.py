"""The scenarios of chat/spec.md. Both passes run the same steps at the same times.

`s.end()` gives the recording in the pass for times and nothing in the pass for cost."""

import threading
import urllib.request

import win32con as con
import win32gui as gui

from capture import ms, playback
from session import ORIGIN, clock

LIST = 0, 56, 304, 744
ROWS = 0, 56, 300, 576
CHAT = 322, 56, 860, 688
RIGHT = 321, 0, 879, 800
COMPOSER = 340, 760, 800, 24
WHITE = 0xFFFFFF
SERVER = "http://127.0.0.1:8787"
# first cell of a photo or video in a chat with one person: left, right, right beside a scroll bar
CELLS = [(353, 8, 56, 744), (880, 8, 56, 744), (865, 8, 56, 744)]
FULL_CELLS = (96, 48, 54, 102)
FIT_CELLS = (120, 80 / 3, 40, 67)
DARK_ROW, LIGHT_ROW = (500, 196), (500, 140)
# below the clip of chat 1
MENU = 440, 540, 240, 200


def open_chat(s, row, seconds=2):
    pressed = s.click(160, 92 + 72 * (row - 1))
    s.wait(seconds)
    return pressed


def scrolled(s, take, phases, expected=None):
    result = take.motion(phases)
    if result:
        result["wheelLateMs"] = ms(s.late)
    if result and expected:
        moved = abs(take.distance(phases[0][0]))
        result["distance"] = moved
        result["distanceShare"] = round(100 * moved / expected, 1)
    return result


def start(s):
    """1a. The recording begins before the process"""
    s.begin()
    begun = s.start()
    s.until(begun + 3.5)
    if take := s.end():
        return dict(usable=take.settled(ROWS, begun))


def restore(s):
    """1b"""
    s.point(760, 400)
    gui.ShowWindow(s.window, con.SW_MINIMIZE)
    s.wait(3)
    s.begin()
    begun = clock()
    gui.ShowWindow(s.window, con.SW_RESTORE)
    s.wait(2)
    if take := s.end():
        return dict(usable=take.settled(ROWS, begun))


def chat_list(s):
    """2"""
    s.point(160, 400)
    s.begin(strip=LIST, empty=WHITE)
    phases = [s.wheel(6, up=False), s.wheel(2, up=True)]
    s.wait(1.5)
    if take := s.end():
        return scrolled(s, take, phases, 250 * 4 * 10 / 120 * 100)


def open_history(s):
    """3"""
    s.begin()
    pressed = open_chat(s, 1, 4)
    if take := s.end():
        return dict(
            first=take.first(RIGHT, pressed),
            lastMessage=take.settled((380, 660, 160, 80), pressed),
            images=take.settled(CHAT, pressed, moving=1.5, spread=2),
        )


def history(s):
    """4"""
    open_chat(s, 1)
    s.point(700, 400)
    s.begin(strip=CHAT)
    phases = [s.wheel(10, up=True)]
    s.wait(3.5)
    if take := s.end():
        return dict(
            **(scrolled(s, take, phases, 250 * 10 * 10 / 120 * 100) or {}),
            images=take.settled(CHAT, phases[0][1], moving=1.5, spread=2),
        )


def list_video(s):
    """5"""
    s.begin(strip=CHAT, readers=CELLS)
    pressed = open_chat(s, 2, 3)
    s.point(700, 400)
    stops = []
    for _ in range(3):
        # 300 px
        stops.append(s.wheel(0.144, up=True))
        s.wait(2)
    if not (take := s.end()):
        return
    opened = take.playing(pressed + 0.05, stops[0][0])
    result = dict(open=begins(opened, pressed), starts=[], pauses=[])
    ends = [first for first, _ in stops[1:]] + [float("inf")]
    for (_, last), end in zip(stops, ends):
        moved = [f.time for f in take.between(last - 0.1, end) if f.shift]
        rest = moved[-1] if moved else last
        series = take.playing(rest, end)
        begun = begins(series, rest)
        # the rule waits 100 ms, so an earlier frame is a video that went on
        result["starts"].append(begun if begun and begun > 50 else None)
        moving = [x for x in series if begun is None or x[0] >= rest + begun / 1000 - 1e-4]
        result["pauses"].append(playback(moving))
    return result


def begins(series, start):
    """Milliseconds until the number of a video changes"""
    shown = [(t, n) for t, n, _ in series if n is not None]
    return next((ms(t - start) for t, n in shown if n != shown[0][1]), None)


def full_video(s):
    """6"""
    open_chat(s, 2)
    s.begin(
        readers=[(ORIGIN[0] + CELLS[0][0], 8, ORIGIN[1] + 56, 744 + ORIGIN[1]), FULL_CELLS],
        full=True,
    )
    pressed = s.click(497, 642)
    s.wait(5)
    seeks = [s.key(con.VK_RIGHT)]
    s.wait(3)
    seeks.append(s.key(con.VK_RIGHT))
    s.wait(3)
    s.key(con.VK_UP)
    s.wait(0.1)
    left = s.key(con.VK_ESCAPE)
    s.wait(2)
    if not (take := s.end()):
        return
    full = take.readings(pressed, left, 1)
    # a growing picture can look like a number for a moment
    growing = [i for i, x in enumerate(full) if x[1] is None and x[0] < pressed + 0.6]
    full = full[growing[-1] + 1 :] if growing else full
    shown = [(t, n) for t, n, _ in full if n is not None]
    result = dict(full=ms(shown[0][0] - pressed) if shown else None, seeks=[])
    for sought in seeks:
        before = [n for t, n in shown if t <= sought]
        result["seeks"].append(
            next(
                (
                    ms(t - sought)
                    for t, n in shown
                    if t > sought and before and n > before[-1] + 300
                ),
                None,
            )
        )
    result.update(playback([x for x in full if shown and x[0] >= shown[0][0]]))
    back = take.playing(left + 0.4, readers=[0])
    result["back"] = max((n for _, n, _ in back if n is not None), default=None)
    result["last"] = shown[-1][1] if shown else None
    return result


def photos(s):
    """7"""
    open_chat(s, 3)
    s.click(497, 612)
    s.wait(1.5)
    s.begin(readers=[FIT_CELLS])
    begun = clock()
    pages = []
    for i in range(19):
        s.until(begun + 0.4 * i)
        pages.append(s.key(con.VK_LEFT))
    s.wait(1)
    zoomed = s.double(600, 400)
    s.wait(0.6)
    s.press()
    s.drag(5, 80)
    s.press(up=True)
    s.wait(0.2)
    back = s.double(600, 400)
    s.wait(1)
    if not (take := s.end()):
        return
    seen = [
        (f.time, f.number[0][0]) for f in take.between(begun, zoomed) if f.number[0][0] >= 0
    ]
    moves = [take.animation((0, 100, 1200, 700), t, 0.3) for t in pages]
    return dict(
        pages=[
            next((ms(t - page) for t, n in seen if t > page and n == 19 - i), None)
            for i, page in enumerate(pages)
        ],
        refreshes=sum(m["refreshes"] for m in moves if m),
        merged=sum(m["merged"] for m in moves if m),
        missed=sum(m["missed"] for m in moves if m),
        zoom=take.settled((0, 0, 1200, 800), zoomed, zoomed + 0.58, 0.05),
        fit=take.frames[-1].number[0][0] == 1,
        zoomBack=take.settled((0, 0, 1200, 800), back, moving=0.3),
    )


def voice(s):
    """8"""
    open_chat(s, 4)
    s.begin(strip=CHAT)
    s.click(925, 616)
    s.point(660, 400)
    s.wait(1)
    phases = [s.wheel(4, up=True), s.wheel(4, up=False)]
    s.wait(1)
    if take := s.end():
        return dict(
            **(scrolled(s, take, phases) or {}),
            wave=len(take.active((890, 590, 280, 50))) > 0,
        )


# without the emoji of the specification, because Slint does not take them from the driver
TEXT = "Hello this is a longer message for tonight"
SECOND = "second line"


def write(s):
    """9"""
    open_chat(s, 1)
    s.click(720, 772)
    s.wait(0.5)
    s.begin(strip=CHAT)
    begun = clock() + 0.1
    keys = []

    def line(text):
        for character in text:
            s.until(begun + 0.1 * len(keys))
            keys.append(s.text(character))

    line(TEXT)
    s.until(begun + 0.1 * len(keys))
    s.hold_shift_enter()
    s.wait(0.1)
    begun = clock() - 0.1 * len(keys)
    line(SECOND)
    s.wait(0.3)
    sent = s.key(con.VK_RETURN)
    s.wait(1)
    if take := s.end():
        ends = [*keys[1:], sent]
        return dict(
            keys=[take.first(COMPOSER, a, b) for a, b in zip(keys, ends)],
            send=take.first((860, 680, 300, 60), sent),
            empty=take.first(COMPOSER, sent),
        )


def rain(s):
    """10"""
    open_chat(s, 1)
    s.point(700, 400)
    s.begin(strip=CHAT)
    begun = clock()
    answer = []

    def post():
        request = urllib.request.Request(
            SERVER + "/control/stream?seconds=10", method="POST"
        )
        try:
            answer.append(urllib.request.urlopen(request).status)
        except OSError as error:
            answer.append(error)

    threading.Thread(target=post).start()
    s.until(begun + 4)
    phases = [s.wheel(2, up=True), s.wheel(4, up=False)]
    s.until(begun + 10.5)
    s.click(1157, 708)
    s.wait(1)
    take = s.end()
    if answer != [202]:
        raise RuntimeError(f"The stream did not start: {answer}")
    if take:
        return dict(
            **(scrolled(s, take, phases) or {}),
            rainGapMs=take.gap(CHAT, begun + 0.5, phases[0][0]),
        )


def search(s):
    """11"""
    open_chat(s, 1)
    s.click(1172, 28)
    s.wait(0.6)
    s.begin()
    keys = []
    begun = clock()
    for i, character in enumerate("harbour"):
        s.until(begun + 0.25 * i)
        keys.append(s.text(character))
    s.wait(1)
    take = s.end()
    if take:
        ends = [*keys[1:], keys[-1] + 0.25]
        # rows and count; the field itself has a caret
        result = dict(
            keys=[take.first((322, 60, 850, 680), a, b) for a, b in zip(keys, ends)]
        )
    s.key(con.VK_ESCAPE)
    s.wait(0.3)
    return result if take else None


def theme(s):
    """12a"""
    open_chat(s, 1)
    s.click(292, 28)
    s.wait(0.8)
    s.begin()
    pressed = [s.click(*DARK_ROW)]
    s.wait(1)
    pressed.append(s.click(*LIGHT_ROW))
    s.wait(1)
    take = s.end()
    s.click(292, 28)
    s.wait(0.4)
    if take:
        area = 0, 0, 300, 800
        return dict(
            first=[take.first(area, t) for t in pressed],
            done=[take.settled(area, t, t + 0.95, 0.3) for t in pressed],
        )


def menu(s):
    """12b"""
    open_chat(s, 1)
    s.begin()
    steps = []
    for _ in range(3):
        opened = s.click(450, 700, right=True)
        s.wait(0.5)
        closed = s.key(con.VK_ESCAPE)
        s.wait(0.5)
        steps.append((opened, closed))
    if take := s.end():
        return dict(
            open=[take.first(MENU, a, b) for a, b in steps],
            opened=[take.settled(MENU, a, b, 0.1) for a, b in steps],
            closed=[take.settled(MENU, b, b + 0.45, 0.1) for a, b in steps],
        )


def screen(s):
    """12c"""
    s.begin()
    begun = clock()
    pressed = []
    for i in range(6):
        s.until(begun + 0.6 * i)
        pressed.append(s.click(292, 28))
    s.wait(1)
    if take := s.end():
        moves = [take.animation(RIGHT, t, 0.2) for t in pressed]
        return dict(
            first=[take.first(RIGHT, t, t + 0.55) for t in pressed],
            done=[take.settled(RIGHT, t, t + 0.55, 0.1) for t in pressed],
            refreshes=sum(m["refreshes"] for m in moves if m),
            merged=sum(m["merged"] for m in moves if m),
            missed=sum(m["missed"] for m in moves if m),
        )


def resize(s):
    """12d"""
    open_chat(s, 1)
    s.point(1202, 400)
    s.wait(0.1)
    s.begin()
    s.press()
    phases = [s.drag(dx, 100) for dx in (-4, 4, -4, 4)]
    s.press(up=True)
    s.wait(1)
    size = gui.GetClientRect(s.window)[2:]
    if take := s.end():
        begun, end = phases[0][0], phases[-1][1]
        area = 321, 0, 879, 800
        active = [t for t in take.active(area) if begun < t <= end]
        refreshes = round((end - begun) / take.refresh)
        merged = sum(f.merged for f in take.between(begun, end))
        return dict(
            refreshes=refreshes,
            merged=merged,
            missed=max(0, refreshes - len(active) - merged),
            freezeMs=take.gap(area, begun, end),
            quiet=take.settled(area, end, moving=0.3),
            size=size,
        )


def long_use(s):
    """13. Cost only: 2 to 12 in one process, then chat 1 opened and left 50 times"""
    s.begin()
    for step in SCENARIOS.values():
        if step in (start, restore, long_use):
            continue
        step(s)
        if step is photos:
            s.key(con.VK_ESCAPE)
            s.wait(0.5)
        if step is chat_list:
            # 8,333 px back to the top
            s.wheel(4.5, up=True)
            s.wait(0.5)
        if step is not screen:
            open_chat(s, 5, 0.4)
    for _ in range(50):
        open_chat(s, 1, 0.4)
        open_chat(s, 5, 0.4)
    s.wait(10)


SCENARIOS = {
    "1a": start,
    "1b": restore,
    "2": chat_list,
    "3": open_history,
    "4": history,
    "5": list_video,
    "6": full_video,
    "7": photos,
    "8": voice,
    "9": write,
    "10": rain,
    "11": search,
    "12a": theme,
    "12b": menu,
    "12c": screen,
    "12d": resize,
    "13": long_use,
}
