# Measuring the chat app

How the drivers measure the Windows and the Android versions.
The app and the scenarios are in the [specification](spec.md). The older test has its own
[method](../docs/method.md).

## Windows

`scripts/chat/run.py` starts each release app, plays the scenarios with real input and writes raw
values as JSON. `scripts/chat/report.py` makes the tables from these files only.

| Number | How |
| --- | --- |
| Start of a time | `QueryPerformanceCounter` just before `CreateProcess` or `SendInput`. For a click it is the press. The button is held for 30 ms, the same for every app |
| End of a time | `LastPresentTime` of the desktop frame, from DXGI Desktop Duplication, after which the watched part of the window keeps its last state. No app reports anything |
| Missed refreshes in motion | Refreshes without a movement of the strip through the list while the wheel turns, without the first 150 ms of each direction. Also as a share of all refreshes |
| Longest freeze | Longest time without a movement of that strip |
| Empty area | Moving refreshes in which more than 150 px of the strip have the background colour |
| Video frames | Numbers read from the cells. A gap is a dropped frame, a number that stays longer than two frames is a late one |
| Key to screen | From `SendInput` of the key to the first change in the text field, for the search in the results |
| CPU | User and kernel time of the job with all processes of the app, divided by time and logical processors. The CPU of the whole PC beside it |
| GPU | Busiest engine of these processes, and the video decode engine on its own line |
| Memory | Private working set first, private bytes beside it, committed GPU memory. Read every 100 ms, highest and last value. See [Memory](#memory) |

**The recording.** `scripts/windows/duplication.cpp` copies the window from every desktop frame and
keeps a hash for each tile of 20 × 20 px, the movement of the strip and the numbers in the cells.
The movement is the shift at which the rows of two frames match best, so a sticker or a
clip in the list does not count as scrolling. The app shows no marker made for the test.

**"All images are there"** is the last change of the message area. Tiles that still change 1.5 s before
the end are left out with their neighbours, because they belong to a clip or a sticker. The poster
of a clip that then plays is therefore not part of the number.

**Timing and cost run separately**, each in a fresh process with the same steps at the same times.
Desktop Duplication uses the GPU and can keep a video out of a hardware overlay, so the runs for
CPU, GPU and memory have no capture. The two starts have times only, scenario 13 has cost only.

A 60 fps video on a 165 Hz screen
repeats frames two or three times. That is not a late frame. Desktop Duplication merges frames when the driver
is late. Such refreshes are counted as `merged`, never as missed.

### Memory

**Private working set** is the private memory that is in RAM at that moment. **Private bytes** are what
the app has reserved, in RAM or not. A small working set does not mean that memory was freed.

Minion asks Windows to take all its pages out of the working set (`SetProcessWorkingSetSizeEx`). It does
so for the first time when at least 3 s have passed since its first frame and it has drawn nothing for
1 s. Later it does so again after 3 s without drawing or input when it is not in front, or after 30 s
without input or motion when it is, if its working set has grown by 15 MiB. It waits while it plays sound. Pages it needs again come back
when they are used. So the last working set can be very small: scenario 4 ended at 3.8 MiB, just after the
first of these moments. Private bytes do not go down by this, so read the last private
bytes beside it.

**GPU memory** is the counter `GPU Process Memory\Total Committed` of Windows, for every app. It
contains the memory on the graphics card and the main memory that the GPU uses. Our first
runs showed `Dedicated Usage`, and there Minion had much higher numbers. That counter is wrong for apps
that share textures between two Direct3D devices, as video players and web views often do: once the
second device has opened a texture, Windows never subtracts it, even after its memory is free.

- A small test program without any of the frameworks created and freed such a texture three times. The dedicated
  value rose from 23 to 135.5 MiB. The committed value was back at 25.8 MiB each time. With textures that
  were not shared, both went back.
- Minion opened a chat with a video 50 times. Dedicated rose from 115 to 1953 MiB, committed stayed
  at 92 MiB, and the use of the whole graphics card did not rise.

The change can lower the number of any app that shares textures. The raw files keep the dedicated
and shared values.

### Input

The wheel sends 10 units every 4 ms from a high-resolution timer. The largest delay of a step is
saved as `wheelLateMs`. Text is sent as Unicode input, so the keyboard layout does not matter.
Slint drops emoji that arrive this way, so all Windows versions get the text of 9 without them.

The PC must be free during a run. The driver only sends input while a window of the app is in front, the
pointer is where the driver put it, and the app lies under it. Otherwise the scenario is repeated
up to twice, and the reason is saved in `failed`. The same happens when an app ends by itself or loses its
window, with the exit code, and when a clip is in view at the start (3 to 6, 9 to 11, 12a, 12b, 12d) but the
app never requested a video. A low-level hook sees every mouse and keyboard event that is not injected.
At the first one the driver releases all keys and buttons, closes the app and ends. `--test-guard`
checks this with an event of its own. Finished files stay, so the same command goes on later.

### A run

It needs 64-bit Windows, a main monitor of 1920 × 1080 at 100% and 165 Hz, the MSVC build tools and Python with
`psutil` and `pywin32` from `scripts/windows/requirements.txt`.

```powershell
scripts/chat/build.ps1 D:/bench/native
$env:BENCH_SILENT = '1'; node scripts/chat/server.mjs D:/bench/chat-silent
python scripts/chat/run.py --apps minion,electron --scenarios 2,4 --rounds 3 --out D:/bench/runs
python scripts/chat/report.py D:/bench/runs > D:/bench/tables.md
```

The JSON files of the published run are in `results/windows/chat`. Without a folder `report.py` reads those and
writes the tables in [docs/chat.md](../docs/chat.md) and in the README. Minion was measured one day after the other apps. Three of its
cost values do not compare between the days, so `report.py` takes them from `other/minion-2026-12-31`.

The paths are in `chat/apps.local.json`, which Git ignores, or in the file given with `--config`:

```json
{ "native": "D:/bench/native", "apps": { "minion": "D:/…/ChatMinion.exe" } }
```

1. The driver calibrates the capture with 165 coloured frames and stops when more than 15 are not
   seen.
2. Each app starts once, not counted. This fills the file cache and tells where it puts its window.
3. In each round the scenarios have a fixed order. The apps are shuffled within each scenario with a
   fixed seed. `--passes times` or `--passes cost` runs one of the two passes only.
4. Every scenario starts a new process, waits 1.5 s, and opens its chat 2 s before the first step. These fixed
   times replace the wait for a quiet window, because a clip at the end of chat 1 never lets it be quiet.
5. The last picture of the app in each timing run is saved in `pictures`, never the desktop around it. A person compares them with the
   check points before the numbers are used.

The driver always starts the apps with `BENCH_SILENT=1`. Minion has to be built with
`PUBLIC_SILENT=1`. Sound is decoded only where the data has a sound track.

### Time

One scenario of one version takes about 12 s per pass, with start and end. A round of the scenarios 1 to 12
for five versions therefore takes about 35 minutes with both passes. Scenario 13 takes about four minutes
per version, 20 minutes for all.
Three rounds of 1 to 12 and one of 13 need about two hours:

```powershell
python scripts/chat/run.py --scenarios 1a,1b,2,3,4,5,6,7,8,9,10,11,12a,12b,12c,12d --rounds 3 --out D:/bench/runs
python scripts/chat/run.py --scenarios 13 --rounds 1 --out D:/bench/runs
```

### Stable values and ties

A value is stable when its middle value after round three differs from the one after round two by less
than 5% or less than the step below, whichever is larger. This was fixed before the published run.

| Kind of value | Step |
| --- | --- |
| Times and freezes | One refresh, 6.06 ms |
| Counts of refreshes and of dropped or late video frames | 1 |
| Share of missed refreshes | The share of one refresh in that run |
| CPU and GPU | 0.2 percentage points |
| Memory | 5 MiB |
| CPU time | 0.1 s |

A value that is not stable is not shown. The table has "— †" in its place and a line below names it. The
same happens when round three, or both rounds before it, gave no value. Scenario 13 has one
round, so nothing is said about its stability.

Two apps tie when they differ by less than the step.

The tables show the middle value of the runs with the smallest and largest one, and p95 for keys
and pages. A scenario in which a list moved less than 95% of the distance gets "—", and so does a
value that was never seen. No slow value is removed.

## Android

`scripts/chat/android.py` plays the scenarios on the phone and writes raw values as JSON. The published run has
scenarios 1a, 2, 3 and 10. Minion alone also ran 4, 5, 8, 9 and 12a once. The others are written, but there are no published numbers.

| Number | How |
| --- | --- |
| Input | Touches and keys from a `uinput` device on the phone, the same for every app |
| Start of a time | Kernel time of the touch event, from `getevent -t`. For the cold start it is just before the start command. It uses the same clock as SurfaceFlinger |
| Frames | Present times of the app layers, from SurfaceFlinger |
| First frame | First present after the input |
| Last change of the cold start | Last present before 500 ms without a frame |
| Missed refreshes | Each gap between two frames in motion, rounded to refreshes, minus one. Also as a share of all refreshes |
| Longest freeze | Longest gap between two frames in motion |
| Opening a chat | Missed refreshes and longest freeze of the gaps that begin within 300 ms after the first frame, the length of the transition in the [specification](spec.md), on the layer with the most frames in that time |
| CPU | Process ticks from `/proc`, divided by time and by all cores. The CPU of the whole phone beside it, because decoding runs in other processes |
| Memory | PSS and private dirty from `dumpsys meminfo`, once at the end, since a reading can stop the app |

Times and cost come from separate runs. The driver checks before every input that the app is in front, that no call is
active and that nobody touches the screen. It starts a scenario only when the phone is cool enough and has thermal status 0. It changes no setting. Stable values and ties follow the rules above, with a refresh of 8.33 ms.

SurfaceFlinger tells when a frame was shown, not what was in it. So "all photos are there" is not measured, and "last change"
is only the last frame. A comparison with a screen recording (`--check`) is written but has not been run.

**A value with one round** is marked ¹. It has no median and is left out of ranks and ties.

**Three rules were looked at after the data was seen.** The numbers below are from the runs of December 31.

- *Missed refreshes.* At first they were counted over a whole scroll: its time divided by the reported refresh of 8.333 ms,
  minus the frames. The screen really refreshes every 8.245 ms, so up to nine missed refreshes per run stayed hidden. Now each gap counts
  on its own. The files were computed again from the raw frames for all apps. No other value changed.

  | Missed refreshes per round | Before | Now |
  | --- | --- | --- |
  | Chat list, Minion | 0, 0, 0 | 1, 0, 1 |
  | Chat list, Flutter | 0, 0, 0 | 3, 2, 2 |
  | Chat list, React Native | 0, 0, 0 | 1, 1, 2 |
  | Chat list, NitroUI | 0, 0, 0 | 5, 3, 2 |
  | Chat list, Minion, series before and after | 0, 0, 2 and 0, 0, 0 | 3, 2, 5 and 2, 1, 2 |
  | Message rain, Minion (one round) | 0 | 0 |
  | Message rain, Flutter | 0, 0, 0 | 0, 0, 0 |
  | Message rain, React Native | 3, 8, 4 | 7, 11, 8 |

- *Longest freeze when a chat opens.* This value was published wrong and then corrected. It was the longest gap in the first second after
  the tap. But the transition is over after about 400 ms, and then the picture stands still until the first video
  frame. That is no freeze. The driver also took the layer with the most frames in that second. In one run of Minion this
  was a layer that did not draw the transition. Now only gaps that begin within the 300 ms count, in full length. The
  files were computed again from the raw frames for all apps.

  | Longest freeze per round (ms) | Before | Now | Missed refreshes now |
  | --- | --- | --- | --- |
  | Minion (one round) | 206 | 33 | 8 |
  | Flutter | 49, 107, 41 | 33, 107, 41 | 7, 17, 6 |
  | React Native | 58, 99, 74 | 58, 74, 74 | 21, 21, 20 |
  | NitroUI | 66, 165, 165 | 33, 33, 33 | 6, 5, 6 |
  | Minion, build of the first session | 82, 132, 82 | 25, 25, 25 | 5, 5, 7 |
  | Minion, build of 21:08 | 181, 49, 33 | 25, 16, 25 | 5, 3, 4 |

  In every run the standstill begins at least 297 ms after the first frame. A limit of 180 or 284 ms gives the same longest freeze
  in every run. Some apps still draw a few frames after the 300 ms, and gaps between those are not counted. The time to the first
  video frame is not given: only Minion draws videos on a layer of their own, so it cannot be read for the others.
  Scenarios 2 and 10 are not affected by the choice of the layer, since only one layer of each app draws there.

- *Last change of the cold start.* An earlier build of Minion drew its window once more 478 to 527 ms after its last frame.
  With the limit of 500 ms its value jumped between about 950 and 1,440 ms. A limit of 400 ms was considered. It would have
  helped only Minion, so the limit stays at 500 ms. In the published runs, 400 ms gives the same value for every run of
  all four apps. In the earlier build it gives 1002, 988 and 994 ms instead of 1489, 1466 and 1473 ms. React Native
  draws again about 1.4 s after the counted one. It is outside both limits.

## What could make it unfair

| Risk | What we do |
| --- | --- |
| The authors know Minion best | Same specification and check points. Source is public. Improvements from people of the other projects are taken and measured again |
| Smooth scrolling differs, so distance and work differ | Small wheel steps. The driver records the distance. A version that moves less than 95% of the distance gets "—" for that scenario |
| A list that shows blanks instead of late rows looks smooth | Count refreshes with an empty area in the strip and report them beside the missed frames |
| Some load ahead or decode smaller images | Rules in the specification, number of requests in each cost run, check point at 2.5× |
| Decoding in other processes is missing in CPU | Total CPU of the PC or phone beside it |
| Hardware decoding in one version, software in another | Allowed, since users get the same. Written down, and seen on the decode engine |
| Players that start faster because they keep a decoder ready | Not allowed before the video is chosen. Seen in the number of video requests |
| Different file formats | Only H.264, AAC, JPEG and animated WebP. The sticker sheet is marked |
| Text wraps differently | Allowed difference is in the check points |
| First version to run warms the caches | Warm-up and shuffled order |
| Heat and clock speed on the phone | Thermal status before and after each round. Wait for 0 |
| Notifications, updates, other programs | No other work on the PC. A covered window ends the scenario and it is repeated |

## Limits

- **Smoothing differs.** Electron and Slint smooth the wheel, Flutter and GPUI move at once. Missed
  refreshes compare what is on the screen, not the same work.
- **Resize, menu, settings and paging** count refreshes without any change in the area. A clip that plays in the
  area can hide a missed one. Animations are counted in their first 60%, because their end moves
  less than a pixel.
- **Return (1b)** contains the animation with which Windows restores a window. An app that is ready
  sooner does not show it, so a tie there says little.
- **Zoom (7)** counts only when the picture is at rest 530 ms after the second press.
- **The caret** can blink in the moment of a key. Then the time of that key is too short.
- **Hardware overlays.** Capture may show another path than the user sees. The cost run is not
  affected. Video frame counts are, and nobody has compared them with a camera or PresentMon.
- **Reading the cells.** In the list a cell is 8 px wide and the parity bit finds only single errors.
- **Real use differs.** The server is on the same PC. It polls for exact delays, so it can keep one
  processor busy while it sends. It is part of the CPU of the PC, not of the app. One PC and one
  phone do not stand for others.
- **A fault in the video package of Flutter.** media_kit_video 2.0.1 with media_kit 1.2.6 can end the
  app when a player is released while it starts, so the Flutter app releases it after its first frame.
- **Generated video is easy to decode.** Numbers count only with the parts of Big Buck Bunny from
  `scripts/chat/bunny.mjs`. The manifest says which kind a folder holds. The short videos are the
  parts with the most motion, so they are harder to decode than an average minute.
- **Different ffmpeg, different bytes.** Text data is the same everywhere. Media is the same only
  with the same ffmpeg version, so the measured files are published with a release.
