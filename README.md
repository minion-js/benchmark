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

One chat app with the same specification in five versions, measured from outside with real input on the
same PC. Three rounds, one for the long use. Minion runtime `91e9f3dd`, Flutter 3.50.0, the others as above.
[All scenarios](docs/chat.md) · [Method](chat/measuring.md)

<!-- chat -->
The results follow.
<!-- /chat -->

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

The two comparison tables cover one PC and one phone. The Android motion tests have one run each.
Windows update callbacks can differ from displayed frames. Photo markers can
precede image decoding. See [method and limitations](docs/method.md).

Minion's runtime source is still private. The benchmark app code is here.
Configs use the current TypeScript API. The APK hashes match the Android measurements.
Use the [Minion APKs and Windows package](https://github.com/minion-js/benchmark/releases/tag/bench-5a21197b)
with their [SHA-256 checksums](results/SHA256SUMS). Build the other apps from source.

1. Regenerate both tables with `python scripts/report.py` (Python 3.12+).
2. Follow [Windows](docs/windows.md) or [Android](docs/android.md) for builds and drivers.

[MIT license](LICENSE) · [Asset and template credits](docs/method.md#credits) · Contributors include hanzydev and SpongeBed81.
