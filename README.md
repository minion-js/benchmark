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

December 8, 2026 · one Xiaomi 23117RA68G · Android 16 · 120 Hz.
Minion 0.0.4 (`2bd66236`, Vulkan KHR and AHB), React Native 0.88.1,
Flutter 3.48.0-1.0.pre-729 and NitroUI 0.4.0.

<!-- android -->
| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| ARM64 APK (MiB) | 17.20 | 17.20 | 23.36 | 15.77 | 27.57 |
| Idle PSS (MiB) | 143.1 | 144.1 | 117.1 | 105.0 | 117.7 |
| Text FPS / stutter | 118.5 / 0.4% | 118.5 / 0.2% | 112.8 / 5.3% | 100.1 / 18.6% | 117.7 / 0.8% |
| Text CPU (one core) | 49% | 44% | 95% | 52% | 38% |
| Photos FPS / stutter | 117.7 / 0.5% | 117.7 / 0.5% | 116.4 / 2.0% | 116.6 / 1.4% | 116.4 / 1.1% |
| Photos CPU (one core) | 24% | 22% | 73% | 44% | 35% |
| Boxes FPS / stutter | 117.4 / 0.9% | 117.2 / 0.9% | 65.2 / 73.2% | 94.1 / 26.0% | 117.4 / 1.0% |
| Boxes CPU (one core) | 145% | 142% | 172% | 103% | 116% |
<!-- /android -->

Both Minion columns show the same UI rendered with Vulkan. **KHR** uses a
standard Vulkan swapchain to display frames. **AHB** uses Android Hardware
Buffers to send frames to the Android system compositor.

[NitroUI 0.8.0 results](docs/android.md#nitroui-080-on-android-14) are separate
because that run used a different phone. The table above uses 0.4.0.

PSS apportions shared pages. CPU uses one core as 100%. App-specific latency
measurements appear only in [Android details](docs/android.md). [Data](results/android)

## Findings

- Electron opened fastest on Windows. Minion and GPUI tied.
- Photo opening was a tie for Minion and Electron (5.82 ms apart). On the counter
  and text list, Electron, GPUI, Minion and Slint all tied.
- Slint, Electron and GPUI tied on 600 Windows rows. Minion took about 61 ms.
- Both Minion builds used more idle Android memory than all three alternatives.
- Android text scrolling had less than 1% stutter for Minion and NitroUI.
  Moving 300 boxes used more CPU in Minion than in Flutter or NitroUI.

## Scope and reproduction

The two comparison tables cover one PC and one phone. The Android motion tests have one run each.
Windows update callbacks can differ from displayed frames. Photo markers can
precede image decoding. See [method and limitations](docs/method.md).

Minion's runtime source is still private. The benchmark app code is here.
Configs use the current TypeScript API. The release preserves the recorded settings.
Use the [release packages](https://github.com/minion-js/benchmark/releases/tag/bench-2026-12) and their
[SHA-256 checksums](results/SHA256SUMS) for Minion. Build the other apps from source.

1. Regenerate both tables with `python scripts/report.py` (Python 3.12+).
2. Follow [Windows](docs/windows.md) or [Android](docs/android.md) for builds and drivers.

[MIT license](LICENSE) · [Asset and template credits](docs/method.md#credits) · Contributors include hanzydev and SpongeBed81.
