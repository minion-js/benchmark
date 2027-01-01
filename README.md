# UI benchmarks for Windows and Android

How much time, memory and CPU does the same UI workload cost across frameworks?
We compare empty surfaces, 1,000 text rows, 300 photos, a counter, 600 rows mounted
at once and 300 moving boxes. Each app uses its own rendering and scrolling APIs.

## Windows

December 28, 2026 · one Windows 11 PC · Core Ultra 7 265KF · RTX 5070 · 165 Hz.
Minion 0.0.4 (`5a21197b`, ANGLE, Hermes ThinLTO + PGO),
Electron 45.8.2, Flutter 3.50.4, GPUI 0.3.0 and Slint 1.19.1.

<!-- windows -->
| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Launch to first frame marker (ms) | 235.9 | 293.6 | 566.3 | 360.9 | 380.5 |
| Counter click (ms) | 6.84 | 4.57 | 18.28 | 6.87 | 6.34 |
| Open text list (ms) | 6.74 | 14.45 | 42.26 | 11.98 | 12.64 |
| Open photo list (ms) | 6.80 | 10.83 | 25.16 | 24.82 | 25.04 |
| Show 600 rows (ms) | 55.24 | 25.41 | 72.55 | 25.76 | 25.09 |
| Portable folder (MiB) | 33.36 | 358.1 | 24.33 | 15.34 | 12.87 |
| Empty private working set (MiB) | 29.13 | 69.57 | 50.47 | 16.74 | 33.97 |
| Empty private bytes (MiB) | 134.9 | 140.2 | 173.6 | 65.89 | 68.50 |
| Empty dedicated GPU (MiB) | 65.79 | 17.55 | 69.74 | 16.55 | 16.98 |
| Text scroll CPU (%) | 0.81 | 1.42 | 0.85 | 0.42 | 0.49 |
| Photo scroll CPU (%) | 0.56 | 1.66 | 0.71 | 0.41 | 0.49 |
| Moving boxes CPU (%) | 1.95 | 1.90 | 1.46 | 0.56 | 0.88 |
| Moving boxes GPU (%) | 1.24 | 1.38 | 1.18 | 1.45 | 1.39 |
<!-- /windows -->

Times are medians from the composited desktop. Treat any gap below 6.06 ms as a **tie**.
CPU is a percentage of the whole PC. [Ranges, ties and setup](docs/windows.md) · [Data](results/windows)

Dedicated GPU memory is the Windows counter `Dedicated Usage`. It can be too high for apps that share textures, see [Memory](chat/measuring.md#memory).

## Chat app on Windows

One chat app with the same specification in five versions, measured from outside with
real input on the same PC. Three rounds, one for the long use. Minion built from runtime `7c7f19e6`, Flutter 3.50.0, the others as above.

**Two days.** Minion was measured on January 1, 2027, the other apps on December 31, 2026. Small differences
can come from that. [What does not compare](docs/chat.md#chat-app-on-windows)

Minion gives its working set back when it rests, so compare the highest value and private bytes
([Memory](chat/measuring.md#memory)).
[All scenarios](docs/chat.md) · [Data](results/windows/chat) · [Method](chat/measuring.md)

<!-- chat -->
| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold start (ms) | 477.8 | 559.2 | 631.1 | 490.7 | 462 |
| Chat list: missed refreshes (%) | — † | — † | — † | 0.08 | 3.78 |
| Open chat: last message (ms) | 72.99 | — † | 65.32 | — † | 57.77 |
| Open chat: all images (ms) | 167.6 | — † | 150.8 | — † | 172.2 |
| History: missed refreshes (%) | — † | 15.38 | 0.06 ≈ | 0 ≈ | 3.57 |
| History: images after the last step (ms) | 30.96 | 180.9 | 888.8 | 10.94 | 182.8 |
| History: CPU of the app (%) | 1.661 | 1.499 | 1.279 | 0.573 | 0.776 |
| History: private working set, highest (MiB) | 94.5 | 204.8 | 185.9 | 133 | 127.5 |
| History: private bytes, highest (MiB) | 290.9 | 326.1 | 441.7 | 304.2 | 253.3 |
| History: committed GPU memory, highest (MiB) | 180.6 | 96.8 | 231.2 | 150.2 | 65.5 |
| Video in the list: click to moving video (ms) | 360.6 | 301 | 677.9 | 650.5 | 264.8 |
| Video in the list: rest to moving video (ms) | 248.1 | 188 | 561.6 | 175.9 | 234.8 |
| Video in the list: CPU of the app (%) | 1.126 ≈ | 1.027 ≈ | 1.479 | 1.068 ≈ | 1.035 ≈ |
| Video in the list: committed GPU memory, highest (MiB) | 276.7 | 195.3 | 446.7 | 165.7 | 64.4 |
| Full-screen video: click to full screen (ms) | 276.8 | 266 | 245.2 | — † | 233.5 |
| Full-screen video: seek (ms) | 34.51 ≈ | 31.13 ≈ | 52.62 | 862.7 | 161.8 |
| Full-screen video: dropped video frames | 0 ≈ | — † | 5 | 0 ≈ | 0 ≈ |
| Photo viewer: page to photo in place (ms) | 259.7 ≈ | 277.8 | 259.8 ≈ | 258.4 ≈ | 253.9 ≈ |
| Write and send: key to screen (ms) | 5.11 ≈ | 7.32 ≈ | 6.78 ≈ | 9.33 | 3.21 ≈ |
| Message rain: missed refreshes (%) | — † | 20.85 | — † | 0.11 | 3.72 |
| Theme: click to new theme (ms) | 51.25 | 48.61 | 241 | 44.2 ≈ | 39.32 ≈ |
| Long use: private bytes, last (MiB) | 314.9 | 453.6 | 404.1 | 469.8 | 400.6 |

† Not stable: Minion, Chat list: missed refreshes; Electron, Chat list: missed refreshes; Flutter, Chat list: missed refreshes; Electron, Open chat: last message; GPUI, Open chat: last message; Electron, Open chat: all images; GPUI, Open chat: all images; Minion, History: missed refreshes; GPUI, Full-screen video: click to full screen; Electron, Full-screen video: dropped video frames; Minion, Message rain: missed refreshes; Flutter, Message rain: missed refreshes.

≈ is a tie with the lowest value of the line. † is a value that was not stable between rounds two and three.

- Minion has the lowest value (next one in brackets): History: private working set, highest 94.5 MiB (Slint 127.5 MiB); Long use: private bytes, last 314.9 MiB (Slint 400.6 MiB).
- Minion ties with the lowest value: Video in the list: CPU of the app 1.126%; Full-screen video: seek 34.51 ms; Full-screen video: dropped video frames 0, without Electron; Photo viewer: page to photo in place 259.7 ms; Write and send: key to screen 5.11 ms.
- Minion is behind (lowest value in brackets): Cold start 477.8 ms (Slint 462 ms); Open chat: last message 72.99 ms, without Electron and GPUI (Slint 57.77 ms); Open chat: all images 167.6 ms, without Electron and GPUI (Flutter 150.8 ms); History: images after the last step 30.96 ms (GPUI 10.94 ms); History: CPU of the app 1.661% (GPUI 0.573%); History: private bytes, highest 290.9 MiB (Slint 253.3 MiB); History: committed GPU memory, highest 180.6 MiB (Slint 65.5 MiB); Video in the list: click to moving video 360.6 ms (Slint 264.8 ms); Video in the list: rest to moving video 248.1 ms (GPUI 175.9 ms); Video in the list: committed GPU memory, highest 276.7 MiB (Slint 64.4 MiB); Full-screen video: click to full screen 276.8 ms, without GPUI (Slint 233.5 ms); Theme: click to new theme 51.25 ms (Slint 39.32 ms).
<!-- /chat -->

## Chat app on Android

December 31, 2026 and January 1, 2027 · Xiaomi 2107113SR · Android 14 · 120 Hz. The same chat app in four versions, driven with real touches.
Only cold start, chat list, open chat and message rain were measured. Three rounds, values marked ¹ have one.

**Minion was not measured together with the others**, but on the same phone with the same driver. Its cold start and chat
list ran about two hours later, its open chat and message rain are from a newer build on January 1, 2027. Small
differences between Minion and the others can come from that. Its chat list ran in three series and the table has the best one; over all
nine runs the middle value is 0.23%, the same as Flutter. Minion uses more CPU and memory than Flutter in the chat list.
React Native and NitroUI scroll a shorter distance with the same swipes.
[Details and check runs](docs/chat.md#chat-app-on-android) · [Data](results/android/chat) · [Method](chat/measuring.md#android)

<!-- chat-android -->
| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| Cold start: first frame (ms) | 333 | 361.1 | 359.4 | 321.6 |
| Cold start: last change (ms) | 704 | 674.4 | 755.1 | 841 |
| Chat list: missed refreshes (%) | 0.12 ≈ | 0.23 ≈ | 0.12 ≈ | 0.35 |
| Chat list: longest freeze (ms) | 16.49 ≈ | 24.74 ≈ | 16.5 ≈ | 16.55 ≈ |
| Chat list: CPU of the app (%) | 6.798 | 4.204 | 10.99 | 7.455 |
| Chat list: PSS at the end (MiB) | 162.3 | 130 | 227.7 | 207.2 |
| Open chat: tap to first frame (ms) | 54.48 ¹ | 59.72 ≈ | 56.34 ≈ | 77.7 |
| Open chat: missed refreshes while it opens | 5 ¹ | — † | 21 | 6 |
| Open chat: longest freeze while it opens (ms) | 24.79 ¹ | — † | 74.22 | 32.99 |
| Open chat: CPU of the app (%) | 3.604 ¹ | 5.688 | 6.783 | 5.144 |
| Open chat: PSS at the end (MiB) | 189.9 ¹ | 198.2 | 247.3 | 186.8 |
| Message rain: missed refreshes (%) | 0.92 | 0 | — † | — |
| Message rain: longest freeze (ms) | 24.74 | 8.42 | — † | — |
| Message rain: CPU of the app (%) | 12.04 | 5.574 | 19.1 | — |
| Message rain: PSS at the end (MiB) | 241.3 | 147.5 | 515.7 | — |

† Not stable: Flutter, Open chat: missed refreshes while it opens; Flutter, Open chat: longest freeze while it opens; React Native, Message rain: missed refreshes; React Native, Message rain: longest freeze.

¹ is one round only, so it has no median and is not ranked.

- NitroUI, scenario 10: its WebSocket does not connect, so no streamed message arrives

≈ is a tie with the lowest value of the line. † is a value that was not stable between rounds two and three.

- Minion ties with the lowest value: Chat list: missed refreshes 0.12%; Chat list: longest freeze 16.49 ms.
- Minion is behind (lowest value in brackets): Cold start: first frame 333 ms (NitroUI 321.6 ms); Cold start: last change 704 ms (Flutter 674.4 ms); Chat list: CPU of the app 6.798% (Flutter 4.204%); Chat list: PSS at the end 162.3 MiB (Flutter 130 MiB); Message rain: missed refreshes 0.92%, without React Native and NitroUI (Flutter 0%); Message rain: longest freeze 24.74 ms, without React Native and NitroUI (Flutter 8.42 ms); Message rain: CPU of the app 12.04%, without NitroUI (Flutter 5.574%); Message rain: PSS at the end 241.3 MiB, without NitroUI (Flutter 147.5 MiB).
<!-- /chat-android -->

## Android

December 28, 2026 · Xiaomi 2107113SR · Android 14 · 120 Hz.
Minion 0.0.4 (`5a21197b`, Vulkan KHR and AHB), React Native 0.88.1,
Flutter 3.50.4 and NitroUI 0.8.0. All five builds ran in one interleaved session.

<!-- android -->
| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| ARM64 APK (MiB) | 17.60 | 17.60 | 23.36 | 15.34 | 22.98 |
| Idle PSS (MiB) | 115.6 | 111.2 | 120.3 | 103.4 | 66.2 |
| Text FPS / stutter | 121.0 / 0.1% | 120.9 / 0.2% | 120.7 / 0.2% | 121.2 / 0.1% | 120.9 / 0.2% |
| Text CPU (one core) | 33% | 33% | 68% | 27% | 30% |
| Text PSS (MiB) | 141.0 | 151.2 | 182.2 | 106.4 | 86.6 |
| Photos FPS / stutter | 120.6 / 0.2% | 120.8 / 0.2% | 120.3 / 0.2% | 121.0 / 0.2% | 120.7 / 0.4% |
| Photos CPU (one core) | 18% | 18% | 56% | 21% | 27% |
| Photos PSS (MiB) | 141.4 | 130.9 | 176.5 | 109.6 | 97.1 |
| Boxes FPS / stutter | 120.9 / 0.2% | 121.1 / 0.1% | 101.5 / 19.1% | 121.3 / 0.0% | 121.3 / 0.0% |
| Boxes CPU (one core) | 76% | 76% | 161% | 44% | 76% |
| Boxes PSS (MiB) | 133.8 | 133.8 | 259.7 | 103.5 | 100.2 |
| Transitions FPS / stutter | 120.7 / 0.3% | 119.8 / 1.0% | 120.6 / 0.1% | 120.9 / 0.2% | 121.3 / 0.0% |
| Transitions CPU (one core) | 6% | 6% | 25% | 8% | 9% |
<!-- /android -->

Both Minion columns show the same UI rendered with Vulkan. **KHR** uses a
standard Vulkan swapchain to display frames. **AHB** uses Android Hardware
Buffers to send frames to the Android system compositor.

PSS apportions shared pages. CPU uses one core as 100%. App-specific latency
measurements appear only in [Android details](docs/android.md). [Data](results/android)

## Findings

- Minion reached the first Windows marker in 235.9 ms. Electron was next at 293.6 ms.
  This marker does not imply that every image has loaded.
- On Windows, Minion tied with Electron for photos and with GPUI and Slint for text.
  Counter clicks were a four-way tie excluding Flutter. Ties are pairwise.
- Minion took 55.24 ms to show 600 rows. Slint, Electron and GPUI tied near 25 ms.
  Minion used the most CPU for moving boxes and more idle RAM than GPUI.
- On Android, moving boxes used 76% of one core in both Minion builds and NitroUI,
  44% in Flutter and 161% in React Native. Each motion workload ran once per app.
- Both Minion builds used more idle PSS than NitroUI or Flutter. AHB had the
  highest transition stutter rate (1.0%).

## Scope and reproduction

The comparison tables cover one PC and one phone. The Android motion tests have one run each.
Windows update callbacks can differ from displayed frames. Photo markers can
precede image decoding. See [method and limitations](docs/method.md).

Minion's runtime source is still private. The benchmark app code is here.
Configs use the current TypeScript API. The APK hashes match the Android measurements.
Use the [Minion APKs and Windows package](https://github.com/minion-js/benchmark/releases/tag/bench-5a21197b)
with their [SHA-256 checksums](results/SHA256SUMS). Build the other apps from source.

1. Regenerate all tables with `python scripts/report.py` (Python 3.12+).
2. Follow [Windows](docs/windows.md) or [Android](docs/android.md) for builds and drivers.

[MIT license](LICENSE) · [Asset and template credits](docs/method.md#credits) · Contributors include hanzydev and SpongeBed81.
