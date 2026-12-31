"""The scenarios of chat/spec.md for the phone, as steps and as the values read from them.

Steps become a shell script that runs on the phone, so no step waits for the cable. Times are in
milliseconds. Values that need to know what a frame shows do not exist here, see
chat/measuring.md."""

import json

LETTERS = dict(
    zip(
        "qwertyuiopasdfghjklzxcvbnm",
        [*range(16, 26), *range(30, 39), *range(44, 51)],
    )
) | {" ": 57, "\n": 28}
SHIFT, BACK, HOME = 42, 158, 172
TOUCH = 330
STEP = 4
FLING, FLING_MS, FLING_EVERY = 500, 80, 900
# time from the launch to the first step, the same for every app
READY = 3500
TEXT = "Hello this is a longer message for tonight\nsecond line"


def register(width, height):
    # q is not among the keys: with it Android would take the device for a real keyboard and hide
    # the one on the screen
    keys = [TOUCH, SHIFT, BACK, HOME, *(v for k, v in LETTERS.items() if k != "q")]
    axes = {47: 9, 53: width - 1, 54: height - 1, 57: 65535}
    limits = dict(value=0, minimum=0, fuzz=0, flat=0, resolution=0)
    return json.dumps(
        dict(
            id=1,
            command="register",
            name="Chat Bench",
            vid=0x18D1,
            pid=0x4242,
            bus="usb",
            configuration=[
                dict(type=100, data=[0, 1, 3, 4]),
                dict(type=101, data=keys),
                dict(type=103, data=list(axes)),
                dict(type=104, data=[4]),
                dict(type=110, data=[1]),
            ],
            abs_info=[
                dict(code=code, info=dict(**limits, maximum=top))
                for code, top in axes.items()
            ],
        )
    )


def inject(*events):
    values = [x for event in (*events, (0, 0, 0)) for x in event]
    return json.dumps(dict(id=1, command="inject", events=values), separators=(",", ":"))


def delay(duration):
    return json.dumps(dict(id=1, command="delay", duration=duration), separators=(",", ":"))


class Steps:
    """The script of one run. Sizes are dp"""

    def __init__(self, layout):
        self.scale = layout["density"] / 160
        self.width = layout["width"] / self.scale
        self.height = layout["height"] / self.scale
        self.top = layout["top"] / self.scale
        # end of the messages above a composer of one line
        self.bottom = self.height - layout["bottom"] / self.scale - 50
        self.keyboard = (layout.get("keyboard") or 0) / self.scale
        self.centre = self.width / 2, self.height / 2
        self.lines, self.gestures = [], {}
        self.t = self.total = 0
        self.begun = False

    # building

    def run(self, line, ms=0):
        self.lines.append(line)
        self.total += ms

    def base(self):
        """Times count from here, after something that takes an unknown time"""
        self.total += self.t
        self.run("base")
        self.t = 0

    def begin(self):
        # 13 plays all scenarios in one recording
        if not self.begun:
            self.pause_here()
            self.run("begin", 300)
            self.base()
            # room for the first check
            self.wait(200)
        self.begun = True

    def pause_here(self):
        self.run(f"pause {self.t}")

    def finish(self):
        self.pause_here()
        self.run("finish", 3000)

    def wait(self, duration):
        self.t += duration

    def act(self, label, commands, duration):
        text = "".join(commands)
        name = self.gestures.setdefault(text, f"G{len(self.gestures)}")
        self.run(f'act {label} {self.t} "${name}"')
        self.t += duration

    def script(self):
        gestures = [f"{name}='{text}'" for text, name in self.gestures.items()]
        return "\n".join([*gestures, "main() {", *self.lines, "}", ""])

    @property
    def seconds(self):
        return (self.total + self.t) / 1000

    # input

    def at(self, x, y):
        return (3, 53, round(x * self.scale)), (3, 54, round(y * self.scale))

    def down(self, x, y):
        return inject((3, 47, 0), (3, 57, 1), *self.at(x, y), (1, TOUCH, 1))

    up = staticmethod(lambda: inject((3, 47, 0), (3, 57, -1), (1, TOUCH, 0)))

    def tap(self, label, x, y, hold=30):
        self.act(label, [self.down(x, y), delay(hold), self.up()], hold)

    def double(self, label, x, y):
        one = [self.down(x, y), delay(30), self.up()]
        self.act(label, [*one, delay(80), *one], 140)

    def move(self, label, start, end, duration, hold=0):
        """An even movement. With a pause at its end the list does not go on by itself"""
        count = duration // STEP
        (x, y), (x2, y2) = start, end
        commands = [self.down(x, y)]
        for i in range(1, count + 1):
            point = x + (x2 - x) * i / count, y + (y2 - y) * i / count
            commands += [delay(STEP), inject(*self.at(*point))]
        commands += [delay(hold)] if hold else []
        self.act(label, [*commands, self.up()], duration + hold)

    def flings(self, label, count, down):
        """`down` moves down through the list, so the finger goes up"""
        x, y = self.centre
        way = FLING / 2 if down else -FLING / 2
        for _ in range(count):
            self.move(label, (x, y + way), (x, y - way), FLING_MS)
            self.wait(FLING_EVERY - FLING_MS)

    def drag(self, label, distance):
        """1,000 dp per second. The finger goes down, the list up"""
        x, y = self.centre
        self.move(label, (x, y - distance / 2), (x, y + distance / 2), distance, 150)

    def key(self, label, code, shift=False):
        press = [inject((1, SHIFT, 1))] if shift else []
        press += [inject((1, code, 1)), delay(30), inject((1, code, 0))]
        press += [inject((1, SHIFT, 0))] if shift else []
        self.act(label, press, 30)

    def type(self, text, every):
        for character in text:
            self.key("key", LETTERS[character.lower()], character.isupper())
            self.wait(every - 30)

    # places

    def launch(self):
        self.run("start_app start", 100)
        self.base()
        self.wait(READY)

    def row(self, label, number, wait=2000):
        self.tap(label, self.width / 2, self.top + 56 + 72 * (number - 1) + 36)
        self.wait(wait)

    def corner(self, label):
        """Settings in the list, search in a chat"""
        self.tap(label, self.width - 28, self.top + 28)

    def leave(self):
        """The back button. In the list there is only the title at this place"""
        self.tap("leave", 28, self.top + 28)
        self.wait(400)


def cold(s):
    s.begin()
    s.run("start_app launch", 100)
    s.base()
    s.wait(4000)


def cold_values(take):
    begun = take.at("launch")
    return dict(firstFrame=take.first(begun, quiet=False), usable=take.usable(begun))


def back(s):
    s.key("home", HOME)
    s.wait(3000)
    s.begin()
    s.run("start_app launch", 100)
    s.base()
    s.wait(2500)


def chat_list(s):
    s.begin()
    s.flings("down", 6, down=True)
    s.flings("up", 2, down=False)
    s.wait(3000)


def chat_list_values(take):
    down, up = take.all("down"), take.all("up")
    # the last fling down can reach the end of the list, and a list at rest is no freeze
    phases = [(down[0], up[0]), (up[0], up[-1] + FLING_EVERY)]
    return dict(**take.motion(phases), fingerDp=2000)


def open_chat(s):
    s.begin()
    s.wait(300)
    s.row("open", 1, 4000)


def open_values(take):
    pressed = take.at("open")
    moved = take.motion([(pressed, pressed + 1000)])
    return dict(first=take.first(pressed), freezeMs=moved["freezeMs"])


def history(s):
    s.row("open", 1)
    s.begin()
    s.flings("up", 10, down=False)
    s.wait(3000)


def flings_values(take):
    downs = take.all("up")
    return take.motion([(downs[0], downs[-1] + FLING_EVERY)])


def list_video(s):
    s.begin()
    s.wait(300)
    s.row("open", 2, 3000)
    for _ in range(3):
        s.drag("drag", 300)
        s.wait(2000)


def list_video_values(take):
    drags = take.all("drag")
    # from the first movement to the end of the finger's way
    moved = take.motion([(t, t + 300) for t in drags])
    pauses = [take.motion([(t + 1200, t + 2350)])["freezeMs"] for t in drags]
    return dict(**moved, standstill=pauses)


def full_video(s):
    s.row("open", 2)
    s.begin()
    s.tap("full", 138, s.bottom - 85)
    s.wait(5000)
    for _ in range(2):
        s.double("seek", s.width * 5 / 6, s.height / 2)
        s.wait(3000)
    # the volume step of the specification is left out: the driver never touches the volume
    s.key("close", BACK)
    s.wait(2000)


def full_video_values(take):
    begun = take.at("full")
    return dict(standstill=[take.motion([(begun + 1500, begun + 4900)])["freezeMs"]])


def photos(s):
    s.row("open", 3)
    s.tap("viewer", 138, s.bottom - 110)
    s.wait(1500)
    s.begin()
    x, y = s.centre
    for _ in range(19):
        s.move("page", (x - 125, y), (x + 125, y), 100)
        s.wait(300)
    s.wait(1000)
    s.double("zoom", x, y)
    s.wait(600)
    s.move("pan", (x - 150, y), (x + 150, y), 300, 150)
    s.wait(300)
    s.double("zoom", x, y)
    s.wait(1000)


def photos_values(take):
    return take.motion([(t, t + 400) for t in take.all("page")])


def voice(s):
    s.row("open", 4)
    s.begin()
    # above it one own text of three lines and the distances of the specification
    s.tap("play", s.width - 260, s.bottom - 154)
    s.wait(970)
    s.flings("up", 4, down=False)
    s.flings("down", 4, down=True)
    s.wait(1000)


def there_and_back_values(take):
    # the chat is short: from the second fling on the list can be at its end, which is no freeze
    phases = [(flings[0], flings[1]) for flings in (take.all("up"), take.all("down"))]
    return take.motion(phases)


def write(s):
    s.row("open", 1)
    s.tap("composer", s.width / 2 - 20, s.bottom + 25)
    s.wait(1500)
    s.begin()
    s.type(TEXT, 100)
    s.wait(300)
    s.tap("send", s.width - 28, s.keyboard - 25)
    s.wait(1500)


def write_values(take):
    return dict(keys=[take.first(t) for t in take.all("key")], send=take.first(take.at("send")))


def rain(s):
    s.row("open", 1)
    s.begin()
    s.run("stream")
    s.wait(4000)
    s.flings("up", 2, down=False)
    s.flings("down", 4, down=True)
    s.wait(10500 - 4000 - 6 * FLING_EVERY)
    s.tap("newest", s.width - 36, s.bottom - 36)
    s.wait(1000)


def rain_values(take):
    up, down = take.all("up"), take.all("down")
    return take.motion([(up[0], down[0] + FLING_EVERY)])


def search(s):
    s.row("open", 1)
    s.corner("search")
    s.wait(1500)
    s.begin()
    s.type("harbour", 250)
    s.wait(1000)


def search_values(take):
    return dict(keys=[take.first(t) for t in take.all("key")])


def theme(s):
    s.corner("settings")
    s.wait(1000)
    s.begin()
    # rows: System, Light, Dark
    for row in 2, 1:
        s.tap("theme", s.width / 2, s.top + 56 + 56 * row + 28)
        s.wait(1000)


def theme_values(take):
    pressed = take.all("theme")
    return dict(
        first=[take.first(t) for t in pressed],
        quiet=[take.quiet(t, t + 1000) for t in pressed],
    )


def menu(s):
    s.row("open", 1)
    s.begin()
    for _ in range(3):
        s.tap("menu", 110, s.bottom - 40, hold=550)
        s.wait(500)
        s.key("close", BACK)
        s.wait(500)


def menu_values(take):
    return dict(closed=[take.first(t) for t in take.all("close")])


def screen(s):
    s.begin()
    for i in range(6):
        if i % 2:
            s.tap("screen", 28, s.top + 28)
        else:
            s.corner("screen")
        s.wait(570)
    s.wait(1000)


def screen_values(take):
    pressed = take.all("screen")
    return dict(
        first=[take.first(t) for t in pressed],
        quiet=[take.quiet(t, t + 600) for t in pressed],
        **take.motion([(t, t + 500) for t in pressed]),
    )


def long_use(s):
    s.begin()
    for name in ("2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12a", "12b", "12c"):
        SCENARIOS[name][0](s)
        if name == "2":
            s.flings("top", 10, down=False)
            s.wait(1000)
        # the viewer; the keyboard and the search. If one step closes both, the last tap does nothing
        for _ in range({"7": 1, "11": 2}.get(name, 0)):
            s.key("close", BACK)
            s.wait(600)
        if name not in ("2", "12c"):
            s.leave()
            s.wait(300)
    for _ in range(50):
        s.row("open", 1, 400)
        s.leave()
    s.wait(10000)


def calibrate(s):
    """Where the keyboard ends. Not measured"""
    s.row("open", 1)
    s.tap("composer", s.width / 2 - 20, s.bottom + 25)
    s.wait(1500)
    s.pause_here()
    s.run("dumpsys window displays > $D/layers")
    s.wait(1000)


SCENARIOS = {
    "1a": (cold, cold_values),
    "1b": (back, cold_values),
    "2": (chat_list, chat_list_values),
    "3": (open_chat, open_values),
    "4": (history, flings_values),
    "5": (list_video, list_video_values),
    "6": (full_video, full_video_values),
    "7": (photos, photos_values),
    "8": (voice, there_and_back_values),
    "9": (write, write_values),
    "10": (rain, rain_values),
    "11": (search, search_values),
    "12a": (theme, theme_values),
    "12b": (menu, menu_values),
    "12c": (screen, screen_values),
    "13": (long_use, None),
}


def build(layout, steps, launched=True):
    s = Steps(layout)
    if launched:
        s.launch()
    steps(s)
    s.finish()
    return s


