# Chat app in GPUI

Follows the [specification](../../../chat/spec.md). Data comes from `scripts/chat/generate.mjs`.
Rust with the MSVC toolchain is all it needs.

```powershell
cargo build --release
```

Put the files `people.json`, `chats.json` and `messages/` of the data folder into a folder `data`
beside `chat-gpui.exe`. Start `node scripts/chat/server.mjs <data folder>` first, then the app.

| Variable             | Effect                                                              |
| -------------------- | ------------------------------------------------------------------- |
| `BENCH_SILENT=1`     | Videos stay muted and videos and voice messages play with volume 0  |
| `BENCH_X`, `BENCH_Y` | Position of the window in pixels. It then opens without the focus   |

Set `BENCH_SILENT=1` for every test run and use the silent copy of the data. The loopback of the app
then still shows single samples of 0.000001 (-120 dBFS) while the device for voice messages is open.
They also come without any file and are rounding, not sound.

## Libraries

| Library                         | Used for                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `gpui` 0.3.0, `gpui_platform`   | Window, `uniform_list` (chats, results), `list` (messages), images, animations, full screen, clipboard      |
| `gpui-component` 1.2.0          | Text fields of composer and search. GPUI itself has none                                                    |
| `windows` 0.62.2                | Media Foundation (`IMFMediaEngine`) for all videos                                                          |
| `windows-core` 0.62.2           | Needed by the `implement` macro of `windows`                                                                |
| `rodio` 0.23.0                  | Voice messages, with its AAC and MP4 decoder. The most used audio library in Rust                           |
| `image` 0.25.10                 | Decodes JPEG and animated WebP (the sticker files themselves, not `sheet`)                                  |
| `fast_image_resize` 6.2.0       | Scales photos to the size they are shown at                                                                 |
| `ureq` 3.6.1                    | Downloads                                                                                                   |
| `tungstenite` 0.30.0            | WebSocket of the message rain                                                                               |
| `serde`, `serde_json`           | Reads the data                                                                                              |
| `futures` 0.3, `smol` 2         | Channel of the message rain, limit of six downloads at a time                                               |
| Lucide icons                    | Eleven SVG files in `assets/icons`, taken from `gpui-kit-assets` 1.2.0                                      |

**GPUI has no common video library.** Its own `surface` element for video frames exists only on macOS and iOS.
The app therefore uses the player that is part of Windows. It decodes on the graphics card, each frame
is scaled there, copied to main memory and handed to GPUI as an image, which uploads it again.

## Defaults that were kept

- The wheel moves a list at once, GPUI does not smooth it. One notch is 100 px.
- GPUI shows no scroll bars.

## What GPUI does differently

- An element cannot be scaled. The menu animates its sizes and its font size instead.
- Images on screen count towards the limit of 96 MiB. The photo viewer keeps its photos outside of it:
  the current one and its two neighbours, in full size only after a zoom.
- GPUI has no hidden pointer, full screen uses `ShowCursor` of Windows.
