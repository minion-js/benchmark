# Chat app in Slint

Follows the [specification](../../../chat/spec.md). Data comes from `scripts/chat/generate.mjs`.

```powershell
$env:FFMPEG_DIR = '<folder of ffmpeg-9.0.2-full_build-shared>'
$env:LIBCLANG_PATH = '<folder with libclang.dll>'
node scripts/package.mjs <data folder> <output folder>
<output folder>/app/chat-slint.exe
```

The script puts the program, `data` and the five FFmpeg DLLs that it needs in one folder.
FFmpeg is the [full shared build](https://github.com/GyanD/codexffmpeg/releases), which is GPL.
libclang is only used while building, for the bindings of FFmpeg.

`BENCH_X` and `BENCH_Y` set the window position. The window then opens without the focus.
Set `BENCH_SILENT=1` for every test run and every picture. The volume is then 0 at the source.

| Library                     | Version          | Why                                             | Covers                                    |
| --------------------------- | ---------------- | ----------------------------------------------- | ----------------------------------------- |
| Slint                       | 1.19.1           | Same version and renderer as the other test     | Interface, winit window, FemtoVG drawing  |
| i-slint-core                | 1.19.1           | Slint has no setting for the wheel distance     | Wheel events of 100 px per notch          |
| ffmpeg-next                 | 9.1.0            | What Slint's own video example uses             | Video, sound of videos and voice messages |
| rodio                       | 0.23.0           | Most used audio output library for Rust         | Playing sound                             |
| tokio                       | 1.55.1           | Usual runtime for network code                  | Requests and decoding off the UI thread   |
| reqwest                     | 0.13.6           | Most used HTTP client                           | Images                                    |
| tokio-tungstenite           | 0.30.0           | Most used WebSocket client                      | Message stream                            |
| futures-util                | 0.3.34           | Reads the WebSocket as a stream                 | Message stream                            |
| image                       | 0.25.10          | Slint uses it too                               | Decoding and scaling images               |
| moka                        | 0.12.16          | Cache with a limit by weight                    | 96 MiB of decoded images                  |
| serde, serde_json           | 1                | Standard for JSON                               | Data files, stream                        |
| chrono                      | 0.4.46           | Standard for dates                              | Times and day labels                      |
| arboard                     | 3.7.0            | Slint has no clipboard call for apps            | Copy in the message menu                  |

- The messages are in Slint's `ListView`. It only builds the visible rows and takes rows of any
  height, but it estimates the height of the content from the visible ones. The app therefore never
  computes a position from an index. It goes to a row with `ensure-row-visible`, and centres it one
  moment later, when its height is known. The scroll bar moves a little unevenly for the same reason.
- The rows come from own `Model`s, which build a row when the list asks for it. An image is requested
  at that moment. When it arrives, only its row is updated.
- The list remembers whether it is at its end. Only scrolling changes that, so new messages, the typing
  row, a taller composer and another window width keep the last message in view.
- Wheel scrolling is Slint's own animation of 180 ms. Slint moves 60 px per notch and has no setting
  for that, so the app passes the wheel events on with 100 px. The call for it is internal to Slint.
- The scroll bars are those of Slint's Fluent style. They lie on top of the content.
- At most 6 images are loaded at once, the newest first. More than 48 waiting ones drop the oldest.
  Images are decoded to the size in which they are shown.
- Slint has no video element. As in its FFmpeg example, a thread decodes in software and hands every
  frame to an `Image`. The frames are scaled to the size in which they are shown.
- Animated WebP is played by Slint's `Image`.
- With silent test files and `BENCH_SILENT=1` the app only writes zeros. The loopback of Windows still
  shows single samples of 0.000001, also for a program that writes nothing but zeros.
- The `driver` feature reads test commands from the standard input. Release builds do not have it.
