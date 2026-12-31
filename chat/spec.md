# Chat app specification

One chat app, written the same way in every framework. Windows: Minion, Electron,
Flutter, GPUI and Slint. Android: Minion, React Native, Flutter and NitroUI.
Write each version from this file and the data alone, without looking at another version.
If something is missing here, fix this file first, then every version.
[How it is measured](measuring.md).

Sizes are logical pixels: px at 100% scale on Windows, dp on Android. "W" marks
Windows and "A" marks Android. Without a mark, a value applies to both.

## Data

```powershell
node scripts/chat/generate.mjs D:/bench/chat   # needs Node 24 and ffmpeg
node scripts/chat/server.mjs D:/bench/chat     # http://127.0.0.1:8787
```

| File | Content | How the app gets it |
| --- | --- | --- |
| `people.json` | 500 people: `id`, `name`, `avatar` | Packaged with the app |
| `chats.json` | 500 chats, in display order | Packaged with the app |
| `messages/<chat>.json` | Messages of one chat, oldest first | Packaged with the app |
| `avatars`, `photos`, `album`, `links`, `stickers`, `voice`, `video` | Media | `http://127.0.0.1:8787/<path>` |
| `ws://127.0.0.1:8787/stream` | New messages for chat 1 | WebSocket, opened at launch |

The generator makes simple test videos. `scripts/chat/bunny.mjs` replaces all of them with parts
of Big Buck Bunny under the same names, sizes and lengths. Its first lines say where to get the
film. Both kinds work for writing an app. Results are measured with the film.

`stream.json`, `expected.json` and `manifest.json` are for the server and the driver.
Never package them.

Pictures and trial runs must not make a sound. They use a silent copy of the data. With
`BENCH_SILENT=1` the server refuses to start with files that have sound:

```powershell
node scripts/chat/silence.mjs D:/bench/chat D:/bench/chat-silent
$env:BENCH_SILENT = '1'; node scripts/chat/server.mjs D:/bench/chat-silent
```

Measured runs use the original files, because decoding sound costs CPU time.

On Android the driver runs `adb reverse tcp:8787 tcp:8787`, so the
address is the same. Allow cleartext HTTP to 127.0.0.1 there.

The server adds 40 ms before every answer and shares 50 Mbit/s between all connections.
It sends `Cache-Control: no-store`.

A message has `id`, `author` (0 is the user, otherwise a person), `time` (seconds, UTC),
`kind` and the fields of its kind:

| `kind` | Fields |
| --- | --- |
| `text`, `emoji` | `text` |
| `reply` | `text`, `replyTo` (id of an earlier message) |
| `link` | `text`, `link` {`url`, `site`, `title`, `description`, `image`} |
| `photo` | `photo` {`file`, `width`, `height`} |
| `video` | `video` {`file`, `poster`, `width`, `height`, `seconds`} |
| `voice` | `voice` {`file`, `seconds`, `wave`: 48 levels from 3 to 31} |
| `sticker` | `sticker` {`file`: animated WebP, `sheet`: the same 24 frames as a 6 × 4 PNG} |

Chats with a fixed purpose:

| Chat | Content |
| --- | --- |
| 1 Everything | Group, 5,000 messages of every kind, last one "This is the last message." |
| 2 Video club | 12 different short videos (720p60, 10 s) between texts, last message is the film (1080p60, 60 s) |
| 3 Photo album | 20 photos of 4032 × 3024 |
| 4 Voice notes | 40 voice messages between texts |
| 5–500 | 40 text messages each |

Stream messages are JSON text frames: `{"type":"message","message":{…}}` appends a message to
chat 1. `{"type":"typing","author":5}` shows who is typing, `null` hides it.
Ignore messages of the stream while another chat is open.
Nothing is written to disk. Every launch starts with the original data, and a chat that is
opened again shows its file again, without sent or streamed messages.

### Numbers in pictures

Photos, album photos and every video frame carry a row of 16 square cells. The app only
displays them. The driver reads them to know which photo or frame is on screen.

```
 x = 5% of width, y = 5% of height, one cell = 2.5% of width

 [W][B][ 12 bits, lowest first ][parity][W]     white = 1, black = 0
```

A photo holds its file number. A video frame holds its frame number, starting at 0.
The poster is frame 0, so any higher number means that playback has started.
**Nothing may cover the top 15% of a photo or video** except full-screen controls,
which stay at the bottom.

## Look

### Colours

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `background` | `#FFFFFF` | `#15171A` | List, header, composer, settings |
| `canvas` | `#EEF1F4` | `#0D0F11` | Behind the messages |
| `text` | `#16181B` | `#F1F3F5` | Titles and message text |
| `muted` | `#69717A` | `#98A1AB` | Previews, times, placeholders |
| `line` | `#DDE1E6` | `#292D32` | 1 px dividers |
| `hover` | `#F1F3F6` | `#1E2125` | Row under the pointer (W), pressed row (A) |
| `selected` | `#DCE9FF` | `#1D3357` | Open chat (W) |
| `accent` | `#1F6FEB` | `#4C8DFF` | Links, badges, buttons, played wave |
| `onAccent` | `#FFFFFF` | `#FFFFFF` | Text on `accent` |
| `incoming` | `#FFFFFF` | `#22262B` | Bubbles of others |
| `outgoing` | `#CFE3FF` | `#1C4480` | Bubbles of the user |
| `inset` | `#16181B` at 6% | `#FFFFFF` at 8% | Quote and link card in a bubble |
| `placeholder` | `#D5DAE0` | `#2C3137` | Image that has not arrived |
| `match` | `#FFE066` | `#7A5F00` | Search highlight |

Photo viewer and full-screen video are `#000000` in both themes.

### Text

W: Segoe UI, emoji Segoe UI Emoji. A: Roboto, emoji Noto Color Emoji. Use the system fonts.
Do not package any. Size / line height / weight:

| Style | Windows | Android | Used for |
| --- | --- | --- | --- |
| Title | 16 / 22 / 600 | 20 / 26 / 500 | Headers |
| Name | 14 / 20 / 600 | 16 / 22 / 500 | Chat rows, search rows, link title |
| Body | 14 / 20 / 400 | 16 / 22 / 400 | Messages, previews, composer, menus |
| Author | 13 / 18 / 600 | 13 / 18 / 500 | Author and quote names, `accent` |
| Small | 11 / 14 / 400 | 11 / 14 / 400 | Times, badges, site names |
| Large emoji | 40 / 48 / 400 | 40 / 48 / 400 | `emoji` messages |

Times are `HH:MM` in **UTC**. Dates are `12 March 2026`. Long single-line text ends in "…".
Ignore the system font size setting. Icons are 20 × 20 line icons, any set, colour `muted`.
Buttons with an icon are 40 × 40. The send icon is `muted`, too.
The avatar in the header of a conversation is 32 × 32. The user is called "You" in quotes and search results.

### Windows layout

Client area 1200 × 800 with a normal title bar. Resizable down to 720 × 480.
The list keeps its width.

```
 0             320                                       1200
 +--------------+------------------------------------------+ 0
 | Chats    [s] | (o) Everything                       [f] |     s settings, f search
 +--------------+------------------------------------------+ 56
 | (o) Title 14:05                                         |
 |     preview (12)     canvas, messages                   |
 +--------------+                                          | 128
 | ...          |                                          |
 |              +------------------------------------------+ 744
 |              | [ Write a message              ] [send]  |
 +--------------+------------------------------------------+ 800
```

A 1 px `line` sits at x = 320 and below both headers, inside their 56 px.
Centres used by the driver: settings (292, 28), search (1172, 28), send (1172, 772),
composer (720, 772), chat row *n* (160, 92 + 72 × (*n* − 1)) while the list is at the top.
New-messages button (1164, 708), with a composer of one line and no typing row.
At launch no chat is open and the right side shows "Select a chat" in `muted`, centred on `canvas`.

### Android layout

One screen at a time, portrait, edge to edge. System bars are transparent and show `background`.
Headers are 56 high below the status bar. A conversation has a back button at the left of its
header. Settings and search are the rightmost header buttons, 8 from the edge. The composer sits
above the navigation bar or the keyboard.

### Chat list

Row height 72, padding 12. Avatar 48 × 48, round, 12 from the text. First line: title and
time (Small, `muted`, right). Second line: preview (Body, `muted`, one line) and, when `unread`
is above 0, a badge: height 20, minimum width 20, padding 6, fully round, `accent`, Small in
`onAccent`. Between rows a 1 px `line` from the text to the right edge, inside the 72 px.
Opening a chat sets its unread count to 0. Its header and composer show at once, on both
platforms, and the messages follow as soon as they are loaded.
The order, preview and time of a row never change.

### Messages

```
 (o) Author name              |                    +--------------------+
 +------------------------+   |                    | My text            |
 | | Quoted name          |   |                    |              14:07 |
 | | Quoted text, 1 line  |   |                    +--------------------.
 | Reply text that wraps  |   |
 |                  14:05 |   |      corner next to the edge: radius 4
 '------------------------+   |      other corners: radius 18
```

- Side margin 16 (W), 8 (A). Own messages right, others left.
- Gap 4 after a message of the same author, 12 after another author.
- Group chat only: others are indented by 40. The first message of a run shows the author name
  as the first line in the bubble and a 32 × 32 avatar beside the top of the bubble. If that
  message has no bubble (`emoji`, `sticker`, `photo`, `video`), only the avatar is shown and the
  run has no name.
- Bubble padding 12 sideways, 8 above and below. Maximum bubble width 480 (W), 300 (A).
  Text that wraps makes the bubble as wide as its maximum. Text on one line makes it as wide as
  its content. In a narrow window the maximum is the space between the margins.
- The time is always on its own line, right-aligned, 14 high. No text flows around it.
- A day change adds a centred pill: height 24, padding 10, radius 12, `background`, Small in
  `muted`, 12 above and below. These 12 replace the gap between the messages. The first message
  of a chat has a pill, too. A new day starts a new run, also for the same author.
- There are 12 px below the last message.

| Kind | Content |
| --- | --- |
| Text | Body. Selection is not required |
| Emoji | No bubble. Large emoji, time below |
| Reply | Quote box above the text: height 44, radius 6, `inset`, 3 px `accent` bar at the left, 8 from the bar and from the right edge, author and one line of text, the two lines centred vertically ("Photo", "Video", "Voice message" or "Sticker" when it has none). 6 below it. A click jumps to the original and centres it, without an animation |
| Link | Text, then the URL on its own line in `accent` (one line), then 6, then a card: width 320 (W), 276 (A), height 88, radius 8, `inset`. Image 72 × 72, centre crop, radius 6, 8 from the edges. Right of it: title (one line), description (Body, `muted`, one line), site (Small, `muted`). A click does nothing |
| Photo | No padding and no bubble colour. Radius 14. Scaled to fit 320 × 320 (W), 260 × 320 (A), keeping its shape. The time lies in the bottom right corner in a pill of `#000000` at 50% with white text: height 20, padding 8, fully round, 8 from the edges |
| Video | Like a photo. Duration `0:10` bottom left and time bottom right, same pills. A muted-speaker icon, 14 × 14, follows the duration after 4 |
| Voice | Bubble content 260 wide, 40 high: round 40 × 40 `accent` play or pause button, 12, then the wave: 48 bars, 2 wide, gap 2, height = level, centred vertically. The duration shares the line of the time, at the left |
| Sticker | No bubble. 160 × 160, time below. Loops at 24 frames per second while any part is visible |

Avatars, link images and photos show `placeholder` until they are decoded, then appear
without a fade. A message never changes its height when media arrives.

### Composer

Text field from 12 at the left to the send button, radius 20, `canvas`, padding 16 sideways
and 10 above and below, placeholder "Write a message". It grows from one to five lines, then
scrolls inside. The composer is 8 taller than the field above and below. The message list
shrinks by the same amount and keeps its bottom edge in place. Growing has no animation.

"Ada Cole is typing" appears above the composer in chat 1: height 24, Small in `muted`,
followed by three dots of 4 × 4, gap 3. Each dot moves up by 4 and back in 1,200 ms
(ease-in-out), 150 ms after the one before it, in a loop. The row takes its space from the
message list, without an animation.

## Behaviour

### Scrolling

- The chat list and every message list are virtualized. Keep at most one viewport height of
  extra rows on each side.
- A conversation opens at its end. Leaving it forgets the position.
- W: one wheel notch (120 units) is 100 px. Smaller wheel steps scroll by their share.
  Keep the smoothing that the framework's own scroll view has, and write it down.
- A: the scroll physics of the framework's own list.
- When the list is within 80 px of the end, new messages keep it at the end.
  Otherwise the position on screen stays exactly where it is and a round 40 × 40 button with an
  arrow and the count of new messages appears, 16 from the bottom right.
  The 16 count from the edges of the message area, also when a scroll bar takes space.
  A click on the button jumps to the end, without an animation.
- Scroll bars: whatever the framework shows by default. Their look may differ. Where a scroll bar
  takes space, the right margins of rows and messages count from it.

### Loading and caches

| What | When |
| --- | --- |
| `people.json`, `chats.json` | At launch |
| `messages/<chat>.json` | When the chat is opened, whole file. Dropped when it is left |
| Avatars, photos, link images, stickers, posters | When their row is built |
| Video data | When the video starts, never before |
| Voice data | When play is pressed |
| Album photos in the viewer | The current one and one on each side |

- At most six requests at once. A request whose row is gone is cancelled if the library can do so.
- Decode images at the size they are shown, times the screen scale, if the library can do so.
- Keep at most 96 MiB of decoded images. If the library counts differently or has no setting,
  leave its default and write it down.
- No disk cache.

### Video in the conversation

A video is **visible** when at least 60% of its height is inside the message area (between
header and composer). At most one video plays.

- When the list has not moved for 100 ms, the visible video whose centre is closest to the
  centre of the area plays, muted, in a loop. The end counts as part of the loop.
- A playing video goes on while the list moves, until it is no longer visible. Then it pauses
  and keeps its position and last frame. When it is chosen again it continues.
- The poster stays until the first frame of the video can be drawn. No black or empty frame between.
- A video that was opened in full screen goes on in the list afterwards until it is no longer
  visible, also when another video is closer to the centre and when the list moves.
- A video whose row was removed may show its poster again until it continues.
- A conversation that is left, a window that is minimized or an app in the background plays nothing.

### Full-screen video

A click or tap on a video opens it: W the window fills the monitor without borders, A the bars
hide. The video grows from its place in 250 ms, keeps its shape on black and continues from its
position with sound at 50%. A video that was not playing starts from its position.

Controls lie at the bottom, height 72, `#000000` at 60%: play or pause, position, timeline
(4 px high, `accent`), duration, volume, exit. They appear on pointer movement or tap and hide
after 2 s without input.

| Action | Windows | Android |
| --- | --- | --- |
| Play or pause | Space, click on the button | Tap on the button |
| 10 s forward or back | Right, Left | Double tap on the right or left third |
| Seek anywhere | Click on the timeline | Tap on the timeline |
| Volume by 10% | Up, Down | Volume keys, system volume |
| Mute | M | Not offered |
| Leave | Escape, click on exit | Back, tap on exit |

Leaving runs the opening animation backwards. The video goes on in the conversation, muted, from
the same position, without its poster.

### Photo viewer

A click or tap on a photo opens it. It grows from its place in 250 ms on black, fitted to the
window. The viewer pages through all photos of the chat.

- Page: Right and Left (W), swipe (A). 300 ms. A swipe follows the finger.
- Zoom: Ctrl and wheel at the pointer (W), pinch (A), from 1× to 5×. Double click or double tap
  switches between 1× and 2.5× at that point in 250 ms. Dragging moves a zoomed photo.
- The decoded photo must have at least one pixel for each screen pixel at the current zoom, up to
  the size of the file.
- Only the current photo and its two neighbours stay decoded.
- Escape (W) or back (A) closes it with the same animation backwards, to the place of the current
  photo. If the row of that photo is gone, it goes to the place the viewer was opened from.

### Voice messages

The played part of the wave is `accent`, the rest `muted`. The edge moves every frame, also
within a bar. Playback goes on while the list scrolls and when the row is gone.
Starting another message stops the first. At the end the wave returns to the start.
Leaving the chat stops the playback.

### Writing

- W: a click on the composer focuses it. Enter sends, Shift+Enter adds a line.
- A: a tap opens the keyboard. Composer and list move with it, in step with the system animation.
  The send button sends. Enter adds a line. Back closes the keyboard first.
- Sending is local. A sent message is 60 s later than the last one. The message appears at the end, the field empties in the same frame and the
  list goes to its end. An empty text is not sent. The keyboard stays open.
- A message that is sent or received while the list is at its end enters in 180 ms: from 12 px
  lower and transparent to its place. The other messages move up in the same 180 ms.

### Search

The header button turns the header of the conversation into a text field with a count and a
close button. The field has the focus. Below, results cover the messages, not the composer.

- Every key filters all messages of the chat in memory, without a delay or a worker that would
  show an older query. Compare `text` without case, anywhere in the word.
- Newest first. Row height 64, padding 12: author (Name) and date (Small), then one line of
  Body that starts at most 20 characters before the first match, always at the beginning of a
  word. If text was cut there, "…" stands directly before it and does not count. All matches in
  that line have a `match` background.
- The count reads "60 results". An empty field shows no results and no count.
- A click on a result closes the search and jumps to the message, centred, without an animation.
  Escape (W) or back (A) closes the search.

### Menu, settings and theme

- Right click (W) or a 500 ms press (A) on a message opens a menu at that point: width 200,
  padding 4, radius 8, `background`, 1 px `line`, shadow 0 8 24 `#000000` at 20%. Items of
  40: Reply, Copy, Forward, Delete. Copy copies the text. All four close the menu. It opens in 150 ms from 90% size
  and transparent, and closes in 100 ms by fading. Escape, back or a click outside closes it.
- Settings has a back button and three rows of 56 with radio buttons: System, Light, Dark.
  W: it covers the right side, and the settings button closes it as well. The first start uses Light.
- A theme change is one step: every colour changes in the same frame.

### Animations

| Animation | Duration | Curve | Change |
| --- | ---: | --- | --- |
| New message | 180 ms | `cubic-bezier(0.2, 0, 0, 1)` | 12 px up, opacity 0 to 1 |
| Open settings (W) | 200 ms | `cubic-bezier(0.2, 0, 0, 1)` | 24 px from the right, opacity 0 to 1 |
| Open a screen (A) | 300 ms | `cubic-bezier(0.2, 0, 0, 1)` | New screen from the right edge, old one 25% to the left |
| Open photo or video | 250 ms | `cubic-bezier(0.2, 0, 0, 1)` | From its place to full size |
| Page in the viewer | 300 ms | `cubic-bezier(0.2, 0, 0, 1)` | One screen width |
| Menu in / out | 150 / 100 ms | `cubic-bezier(0.2, 0, 0, 1)` / linear | Size and opacity / opacity |
| Typing dots | 1,200 ms | ease-in-out | 4 px up and back, endless |

Going back uses the same duration and curve in reverse. Opening a chat on Windows has no
animation. Ignore the system setting for reduced motion.

## Scenarios

"Quiet" means that the pixels of the window do not change for 200 ms. Each scenario begins with
a fresh process and a quiet screen unless it says otherwise. Chat rows are pressed at their
centre. Coordinates are those of the Windows layout. On Android the driver uses the same places
in the phone layout.

Input rates:

- **Wheel** (W): 10 units every 4 ms, 250 steps per second, about 2,080 px per second.
  A step this small gives every frame of a 165 Hz screen something to move.
- **Fling** (A): 500 dp in 80 ms along the vertical centre, one every 900 ms.
- **Drag** (A): follows the finger at 1,000 dp per second.

| # | Scenario | Start | Input | End |
| --- | --- | --- | --- | --- |
| 1a | Cold start | Not running, files read once before | Start the process | Rows 1–8 with titles and avatars |
| 1b | Return | List on screen, then minimized (W) or home (A) for 3 s | Restore the window or launch the app | As 1a |
| 2 | Chat list | List at the top | Wheel down 6 s, up 2 s. A: 6 flings down, 2 up | Quiet |
| 3 | Open chat | List at the top | Click row 1 | "This is the last message." at the bottom and every visible image |
| 4 | History | Chat 1, open and quiet | Wheel up 10 s. A: 10 flings | Every visible image shown |
| 5 | Video in the list | List at the top | Click row 2. After 3 s wheel up 300 px, wait 2 s. Do this 3 times | Last pause is over |
| 6 | Full-screen video | Chat 2, quiet apart from the playing clip, the film in view | Click the film, 5 s, Right, 3 s, Right, 3 s, Up, Escape, 2 s | Film plays in the list |
| 7 | Photo viewer | Chat 3, quiet, then the last photo opened | Left 19 times, one every 400 ms. Double click the centre, drag 400 px, double click | Photo 1 fits the window |
| 8 | Voice | Chat 4, quiet | Play on the lowest voice message. After 1 s wheel up 4 s, down 4 s | Quiet apart from the wave |
| 9 | Write and send | Chat 1, quiet | Click the composer, type the text below, one key every 100 ms, Enter | New message at the end, empty field |
| 10 | Message rain | Chat 1, quiet | Start the stream for 10 s. After 4 s wheel up 2 s, then down 4 s. 500 ms after the last message click the new-messages button | Stream over, list at its end |
| 11 | Search | Chat 1, quiet | Click search, type `harbour`, one key every 250 ms | "60 results" |
| 12a | Theme | Chat 1, settings open | Click Dark, 1 s, Light, 1 s | Light |
| 12b | Menu | Chat 1, quiet | Right click or long press the last message, 500 ms, close. 3 times | Quiet |
| 12c | Screen | List at the top | Open and close settings 3 times, one action every 600 ms | Quiet |
| 12d | Resize (W) | Chat 1, quiet | Move the right edge from 1200 to 800 and back, 4 px every 4 ms, twice | Quiet at 1200 |
| 13 | Long use | Fresh process | 2 to 12 in order without a restart, going back to the start of each through the list. Then 50 times: open chat 1, wait 400 ms, leave it. Then 10 s nothing | Chat list, quiet |

The text of 9 is `Hello 👋 this is a longer message for tonight`, Shift+Enter (A: Enter),
`second line 🎉`. Emoji are sent as text input, not through a picker. On Android the
driver uses key events for letters and only checks the keyboard. If a version cannot take the
emoji from the driver, all versions of that platform leave them out.
"Leave" in 13 is a click on row 5 (W) or back (A).

### What is measured

"Visible" means read from the screen by the driver, never reported by the app.

| # | Measured | Seen from outside |
| --- | --- | --- |
| 1 | Time to the usable screen | Eight avatars and titles differ from `background` and `placeholder` at their places |
| 2 | Missed frames, CPU | The strip through the list moves in every refresh |
| 3 | Time to the last message, time to all images | Bubble at the end, then the numbers in the visible photos |
| 4 | Missed frames, longest freeze, highest memory, time until the images are there | Moving strip, numbers in photos |
| 5 | Time from rest to the first moving frame, missed frames, CPU, GPU | Number in the video rises above 0 |
| 6 | Click to first full-screen frame, seek time, dropped video frames, CPU, GPU | Number in the video: position, jumps of 600 frames and gaps |
| 7 | Missed frames, highest memory, time until each photo is there | Number in the photo |
| 8 | Missed frames, CPU | Moving strip |
| 9 | Key to screen for every key, send to screen. A: tap to keyboard and composer at rest | Pixels in the composer, new bubble at the end |
| 10 | Missed frames, CPU, longest freeze | Moving strip, new bubbles |
| 11 | Key to screen for every key | Count and first result change |
| 12 | Time to the end state, missed frames | Colours of fixed points, edges of menu and screen |
| 13 | Highest memory, memory after the last 10 s, total CPU time | From the system |

### Check points

The driver stores a screenshot at each of these. Before any measurement, a person compares the
versions side by side. Text may differ by 2 px and one line break in 50 messages. Everything else
may differ by 1 px, and colours by 3 of 255.

| Point | Must show |
| --- | --- |
| 1 | Chats 1–10 in order, chat 1 titled "Everything" with preview "This is the last message.", badges as in `chats.json` |
| 2 | About 8,330 px from the top (W), all avatars |
| 3 | The last message 12 px above the composer, no placeholder |
| 4 | Every photo in view with the number of its file name, no placeholder |
| 5 | One playing video with a number above 0, all others with their poster or last frame |
| 6a | Full screen, number about 300 above the one at the click (0 for a film that was not playing, less the time to its first frame), controls hidden |
| 6b | Number at least 1,200 above that after two seeks, the film plays in the list without a poster |
| 7 | Photo 1 fitted, black around it. At 2.5× the edges of its cells are sharp |
| 8 | One wave partly `accent`, button shows pause |
| 9 | Two-line message at the right, field with one line and placeholder |
| 10 | Message 5,200 last, no gap in the ids, no typing row, list at its end |
| 11 | "60 results", seven highlighted letters in each row |
| 12 | The full window in dark, the menu, settings, the window at 800 px without cut-off text |
| 13 | As point 1, with all counts of opened chats at 0. W: chat 5 is open |

The pictures are PNG files of the client area without the title bar, at 100% scale, in one folder
for each version. W: 1200 × 800, `12-narrow` 800 × 800, `06a-full` the whole monitor (1920 × 1080).

| File | Taken |
| --- | --- |
| `01-start`, `01-return` | At the end of 1a and 1b |
| `02-list`, `03-open`, `04-history` | At the end of 2, 3 and 4 |
| `05-video` | After the last pause of 5 |
| `06a-full`, `06b-list` | 5 s after the click, and at the end of 6 |
| `07-fit` | At the end of 7 |
| `07-zoom` | Photo 1 after a double click at (200, 60) instead of the centre, so that the cells are in view |
| `08-voice` | 1 s after play, before the wheel |
| `09-sent`, `10-rain`, `11-search` | At the end of 9, 10 and 11 |
| `12-dark`, `12-narrow` | Chat 1 at its end, dark at 1200 px and light at 800 px |
| `12-settings-light`, `12-settings-dark` | Settings over chat 1 |
| `12-menu-light`, `12-menu-dark` | Right click at (450, 700) in chat 1 (W), long press on the last message (A) |
| `13-end` | At the end of 13 |

## Libraries and missing features

Use the framework's own list, image, video, audio and animation parts first. If it has none, use
the library its documentation recommends, otherwise the most used one that is maintained.
Write down for each version: name, version, why, and which part of this file it covers.
Release builds with the settings that the framework recommends for shipping.

- Do not write a decoder, a player or a list engine for the test. Code that connects a library
  to the framework is fine.
- Do not tune a version for a scenario in a way that a normal app would not do.
- A framework without animated WebP draws the frames of `sheet` instead. Write it down.
- If a feature cannot be built with reasonable effort, leave it out and write down what was tried.
  Every number that depends on it is reported as "—". It is never zero, never the worst value and
  never counts as lost. A scenario with one missing part keeps its other numbers only if the
  missing part does not make the work smaller. Otherwise the whole scenario is "—".
- 13 runs without the scenarios that a framework cannot do. Its numbers are then "—" as well,
  because the work is different.
