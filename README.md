# UI benchmarks for Windows and Android

How much time, memory and CPU does the same UI workload cost across frameworks?
We compare empty surfaces, 1,000 text rows, 300 photos, a counter, 600 rows mounted
at once and 300 moving boxes. Each app uses its own rendering and scrolling APIs.

## Windows

December 27–28, 2026 · one Windows 11 PC · Core Ultra 7 265KF · RTX 5070 · 165 Hz.
Minion 0.0.4 (`ca4bbe3a` for timing, `6a25e5ad` for resources and size),
Electron 45.8.2, Flutter 3.50.4, GPUI 0.3.0 and Slint 1.19.1.

<!-- windows -->
| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Launch to first frame marker (ms) | 341.7 | 287.6 | 566.8 | 340.9 | 332.3 |
| Counter click (ms) | 6.81 | 6.13 | 19.48 | 9.66 | 6.35 |
| Open text list (ms) | 11.43 | 16.33 | 55.10 | 13.56 | 12.65 |
| Open photo list (ms) | 6.94 | 12.76 | 34.91 | 24.22 | 30.16 |
| Show 600 rows (ms) | 60.91 | 26.00 | 72.44 | 29.60 | 24.61 |
| Portable folder (MiB) | 33.09 | 358.1 | 24.33 | 15.34 | 12.87 |
| Empty private working set (MiB) | 29.11 | 69.55 | 50.99 | 16.59 | 33.97 |
| Empty private bytes (MiB) | 135.7 | 140.4 | 169.4 | 65.74 | 68.69 |
| Empty dedicated GPU (MiB) | 65.79 | 17.55 | 69.74 | 16.55 | 16.98 |
| Text scroll CPU (%) | 0.85 | 1.54 | 0.85 | 0.46 | 0.44 |
| Photo scroll CPU (%) | 0.68 | 1.83 | 0.63 | 0.32 | 0.51 |
| Moving boxes CPU (%) | 3.71 | 2.05 | 1.51 | 0.63 | 0.95 |
| Moving boxes GPU (%) | 1.04 | 1.51 | 1.26 | 1.35 | 1.37 |
<!-- /windows -->

Times are medians from the composited desktop. Treat any gap below 6.06 ms as a **tie**.
CPU is a percentage of the whole PC. [Ranges, ties and setup](docs/windows.md) · [Data](results/windows)

## Android

December 28, 2026 · Xiaomi 2107113SR · Android 14 · 120 Hz.
Minion 0.0.4 (`5da8c3a6`, Vulkan KHR and AHB), React Native 0.88.1,
Flutter 3.50.4 and NitroUI 0.8.0. All five builds ran on the same phone.
The tests spanned three sessions that day.

<!-- android -->
| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| ARM64 APK (MiB) | 17.59 | 17.59 | 23.36 | 15.34 | 22.98 |
| Idle PSS (MiB) | 120.2 | 117.8 | 123.9 | 122.4 | 68.6 |
| Text FPS / stutter | 120.8 / 0.1% | 120.9 / 0.2% | 120.6 / 0.2% | 121.1 / 0.1% | 120.6 / 0.2% |
| Text CPU (one core) | 32% | 32% | 67% | 27% | 28% |
| Text PSS (MiB) | 151.1 | 150.0 | 190.5 | 121.0 | 105.4 |
| Photos FPS / stutter | 120.7 / 0.1% | 120.8 / 0.2% | 120.7 / 0.3% | 121.1 / 0.1% | 120.7 / 0.3% |
| Photos CPU (one core) | 18% | 17% | 55% | 20% | 27% |
| Photos PSS (MiB) | 132.8 | 129.8 | 187.1 | 108.8 | 111.5 |
| Boxes FPS / stutter | 121.1 / 0.2% | 121.0 / 0.2% | 103.4 / 17.0% | 121.2 / 0.1% | 121.2 / 0.1% |
| Boxes CPU (one core) | 108% | 118% | 162% | 43% | 75% |
| Boxes PSS (MiB) | 135.7 | 122.9 | 270.3 | 106.5 | 112.8 |
| Transitions FPS / stutter | 121.1 / 0.2% | 120.5 / 0.3% | 120.4 / 0.5% | 121.1 / 0.1% | 120.5 / 0.7% |
| Transitions CPU (one core) | 6% | 6% | 24% | 8% | 9% |
<!-- /android -->

Both Minion columns show the same UI rendered with Vulkan. **KHR** uses a
standard Vulkan swapchain to display frames. **AHB** uses Android Hardware
Buffers to send frames to the Android system compositor.

PSS apportions shared pages. CPU uses one core as 100%. App-specific latency
measurements appear only in [Android details](docs/android.md). [Data](results/android)

## Findings

- Electron opened fastest on Windows. Minion and GPUI tied.
- Photo opening was a tie for Minion and Electron (5.82 ms apart). On the counter
  and text list, Electron, GPUI, Minion and Slint all tied.
- Slint, Electron and GPUI tied on 600 Windows rows. Minion took about 61 ms.
- Android text scrolling was a tie at 8.27–8.28 ms per frame (p95).
  CPU usage ranged from 27% of one core in Flutter to 67% in React Native.
- On Android, 300 moving boxes used 108–118% of one CPU core in Minion
  (KHR 108%, AHB 118%), 43% in Flutter and 75% in NitroUI. Each motion
  workload ran once per build.
- NitroUI used 68.6 MiB of idle PSS. The other four Android builds used
  between 117.8 and 123.9 MiB.

## Scope and reproduction

The two comparison tables cover one PC and one phone. The Android motion tests have one run each.
Windows update callbacks can differ from displayed frames. Photo markers can
precede image decoding. See [method and limitations](docs/method.md).

Minion's runtime source is still private. The benchmark app code is here.
Configs use the current TypeScript API. The APK hashes match the Android measurements.
Use the [Android APKs](https://github.com/minion-js/benchmark/releases/tag/android-5da8c3a6),
[Windows package](https://github.com/minion-js/benchmark/releases/tag/bench-2026-12) and their
[SHA-256 checksums](results/SHA256SUMS) for Minion. Build the other apps from source.

1. Regenerate both tables with `python scripts/report.py` (Python 3.12+).
2. Follow [Windows](docs/windows.md) or [Android](docs/android.md) for builds and drivers.

[MIT license](LICENSE) · [Asset and template credits](docs/method.md#credits) · Contributors include hanzydev and SpongeBed81.
