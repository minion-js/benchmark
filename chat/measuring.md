# Measuring the chat app

A plan. No driver exists yet and nothing has been measured. It extends the
[current method](../docs/method.md). The app and the scenarios are in the [specification](spec.md).

## Windows

| Number | How |
| --- | --- |
| Start of a time | `QueryPerformanceCounter` just before `CreateProcess` or `SendInput` |
| End of a time | `LastPresentTime` of the first desktop frame, from DXGI Desktop Duplication, whose pixels show the end state |
| Missed frames in motion | A refresh in which the strip through the moving content is the same as in the one before, while wheel input is running. Also as a share of all refreshes |
| Longest freeze | Longest time without a change in that strip, while input is running |
| Video frames | Numbers read from the cells. A gap is a dropped frame, a repeat longer than one frame time is a late one |
| Key to screen | From `SendInput` of the key to the first changed frame of the text field |
| CPU | User and kernel time of the process tree, divided by time and logical processors, as today |
| GPU | Busiest engine of the process tree, plus the video decode engine on its own line |
| Memory | Private working set first, private bytes beside it, dedicated and shared GPU memory. Read every 100 ms, highest and last value |

The present driver copies one marker pixel. This one needs small rectangles: the strip, the cells
of a photo or video, and fixed points. They are copied on the GPU and compared in the driver.
The app shows no marker made for the test.

**Timing and cost run separately.** Desktop Duplication uses the GPU and can keep a video out of
a hardware overlay. So each scenario runs once for times and frames and once, without capture,
for CPU, GPU and memory. Reading memory every 100 ms belongs to the second run.

A difference below one refresh (6.06 ms at 165 Hz) stays a tie. 60 fps video on a 165 Hz screen
repeats frames two or three times. That is not a late frame.

The scenarios need real input and a visible window, because hover, wheel, resize and overlays
do not work the same way on an isolated desktop. The user is asked before every session.

The driver holds a mouse button for more than one frame. A real click lasts longer than a frame
anyway, and an app that reads the buttons once per frame would not see a shorter one.

## Android

| Number | How |
| --- | --- |
| Start of a time | Kernel time of the touch event, from `getevent -t`. It uses the same clock as SurfaceFlinger |
| Frames in motion | Present times of the app layers from SurfaceFlinger, as today. Gaps while the finger or a fling moves count, also above 100 ms |
| End of a time | First present after the input, and last present before 200 ms of quiet |
| Video frames | Present times of the video layer, if the player has its own |
| CPU | Process ticks as today. The CPU time of the whole device beside it, because decoding runs in other processes |
| Memory | `dumpsys meminfo` total PSS, at fixed points only, since a reading can stop the app |

SurfaceFlinger tells when a frame was shown, not what was in it. So "all photos are there" and
"first video frame" may not be measurable. A screen recording shows both, but it loads the phone
and has its own frame rate. It is used for check points, never for times.
First step on the phone: run scenario 3 ten times per app and compare the present times with a
recording. If the order of the frameworks changes between the two, the times are not ranked and
only appear in the details, like today.

## A run

1. Start the server and compare `manifest.json` with the published one. Its `videos` must say
   `big-buck-bunny`. Run `scripts/chat/check.mjs`.
2. Run the DXGI calibration (W) or read the thermal status (A). Stop if either is off.
3. Go through the check points of every version once and compare the screenshots. Nothing is
   measured before they match.
4. One warm-up of every scenario per version, not counted. It fills the file cache.
5. Five rounds. In each round the scenarios are in a fixed order and the versions are shuffled within
   each scenario with a fixed seed, so versions compared with each other run minutes apart at most.
6. Scenario 13 at the end, three times per version, shuffled as well.

Every row of a scenario starts a new process, except within 13. The server log
(`GET /control/log`) is saved after each run. It shows how much each version loads ahead.
Raw values, failed attempts and repeats go into the repository. No slow value is removed.

### Time

One scenario for all versions of a platform takes about one minute per round and pass: 5 × 12 s on
Windows, 4 × 15 s on Android, with start and waiting. With twelve scenarios, two passes and five
rounds that is about two hours for Windows. Android needs one pass, about one hour.
Scenario 13 takes about three minutes per version and round.

First test whether fewer rounds are enough. After three rounds, a number is stable when its
middle value moves by less than 5% or one refresh between rounds two and three. If all numbers of a
scenario are stable for every version, the scenario stops there. Otherwise it goes on to five.
The rule is the same for all versions, and the number of rounds is published.

Report the median with the smallest and largest value. For keys and frames, also p95.

## What could make it unfair

| Risk | What we do |
| --- | --- |
| The authors know Minion best | Same specification and check points. Source is public. Improvements from people of the other projects are taken and measured again |
| Smooth scrolling differs, so distance and work differ | Small wheel steps. The driver records the distance and reports it. A version that moves less than 95% of the distance gets "—" for that scenario |
| A list that shows blanks instead of late rows looks smooth | Count refreshes with an empty area in the strip and report them beside the missed frames |
| Some load ahead or decode smaller images | Rules in the specification, server log, check point at 2.5× |
| Decoding in other processes is missing in CPU | Total CPU of the PC or phone beside it |
| Hardware decoding in one version, software in another | Allowed, since users get the same. Written down, and seen on the decode engine |
| Players that start faster because they keep a decoder ready | Not allowed before the video is chosen. Seen in the server log |
| Different file formats | Only H.264, AAC, JPEG and animated WebP. The sticker sheet is marked |
| Text wraps differently | Allowed difference is in the check points |
| First version to run warms the caches | Warm-up and shuffled order |
| Heat and clock speed on the phone | Thermal status before and after each round. Wait for 0 |
| Notifications, updates, other programs | No other work on the PC. A covered window ends the run and it is repeated, as today |

## Open risks

- **Wheel steps below one notch.** Not every framework may take steps of 10 units. If one rounds
  them, all versions get full notches and missed frames are only comparable within the smoothing
  that each one has. Test this first.
- **Hardware overlays.** Capture may show another path than the user sees. The cost run is not
  affected. Video frame counts are, so check them once against a camera or PresentMon.
- **Reading the cells.** In the list a cell is 6 to 8 px wide. Scaling blurs its edges and the
  parity bit finds only single errors. A number that jumps backwards is thrown out and counted.
- **Capture speed.** Desktop Duplication merges frames when the driver is late. At 165 Hz it has
  6 ms for each. `AccumulatedFrames` shows this. Such frames cannot be called missed.
- **GPUI and Slint** may have no usable video or voice playback. Then 5, 6, 8 and 13 are "—".
- **Real use differs.** The server is on the same PC. It polls for exact delays, so it can keep one
  processor busy while it sends. That can change the clock speed for the app. It is not part of the
  app's CPU time, and its own is saved. A version that loads more keeps it busy for longer. One PC and one phone do not stand for others.
- **Generated video is easy to decode.** Its flat colours are only good for trying things out.
  Numbers count only with the parts of Big Buck Bunny from `scripts/chat/bunny.mjs`, for the film
  and the 12 short videos. The manifest says which kind a folder holds. The short videos are the
  parts with the most motion, so they are harder to decode than an average minute.
- **Different ffmpeg, different bytes.** Text data is the same everywhere. Media is the same only
  with the same ffmpeg version, so the measured files are published with a release.
