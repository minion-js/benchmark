# Android

The cross-framework tables use December 8, 2026 data from one Xiaomi 23117RA68G, MT6789,
Android 16, 1080 × 2400 at up to 120 Hz. Thermal status was 2 at both boundaries.
ARM64 release builds use Minion 0.0.4 (`2bd66236`, React 19.3.1, Hermes,
Impeller minion.7, R8, Vulkan KHR or AHB), React Native 0.88.1 (New Architecture,
Hermes), Flutter 3.48.0-1.0.pre-729 (`016b17b6b76`) and NitroUI 0.4.0.

[Core data](../results/android/raw-nitro-ui-core-2026-12-08.json) ·
[KHR navigation](../results/android/raw-nitro-ui-khr-nav-retry-2026-12-08.json).
The first KHR navigation run captured seven markers. Only the complete repeat
supplies navigation values. Three cold starts, two mounts, one run per motion
workload, eight page opens and twenty taps per app. Timing and idle PSS use medians.

<!-- android -->
| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| ARM64 APK (MiB) | 17.20 | 17.20 | 23.36 | 15.77 | 27.57 |
| Idle PSS (MiB) | 143.1 | 144.1 | 117.1 | 105.0 | 117.7 |
| Text FPS / stutter | 118.5 / 0.4% | 118.5 / 0.2% | 112.8 / 5.3% | 100.1 / 18.6% | 117.7 / 0.8% |
| Text CPU (one core) | 49% | 44% | 95% | 52% | 38% |
| Text p95 (ms) | 8.46 | 8.42 | 16.77 | 16.81 | 8.43 |
| Text PSS (MiB) | 183.8 | 177.0 | 163.5 | 135.8 | 89.9 |
| Photos FPS / stutter | 117.7 / 0.5% | 117.7 / 0.5% | 116.4 / 2.0% | 116.6 / 1.4% | 116.4 / 1.1% |
| Photos CPU (one core) | 24% | 22% | 73% | 44% | 35% |
| Photos p95 (ms) | 8.44 | 8.47 | 8.50 | 8.42 | 8.50 |
| Photos PSS (MiB) | 182.4 | 171.0 | 173.5 | 173.4 | 105.7 |
| Boxes FPS / stutter | 117.4 / 0.9% | 117.2 / 0.9% | 65.2 / 73.2% | 94.1 / 26.0% | 117.4 / 1.0% |
| Boxes CPU (one core) | 145% | 142% | 172% | 103% | 116% |
| Boxes p95 (ms) | 8.57 | 8.56 | 25.22 | 16.85 | 8.54 |
| Boxes PSS (MiB) | 157.3 | 145.6 | 205.2 | 125.3 | 94.7 |
| Transitions FPS / stutter | 117.9 / 0.7% | 116.0 / 2.5% | 118.0 / 0.2% | 116.1 / 2.0% | 118.0 / 0.3% |
| Transitions CPU (one core) | 10% | 10% | 38% | 21% | 23% |

### App timing · same December 8 builds

**measured inside each app, not directly comparable**

| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold start (ms) | 591 | 562 | 847 | 675 | 621 |
| Page open (ms) | 20.1 | 20.3 | 158.0 | 23.4 | 166.6 |
| 600 rows (ms) | 179.3 | 174.6 | 1898.7 | 261.3 | 1850.7 |
| Counter tap (ms) | 7.3 | 6.9 | 9.1 | 14.1 | 14.1 |

## NitroUI 0.8.0 on Android 14

December 28, 2026 · Xiaomi 2107113SR · SM8350 · 1080 × 2400 · 120 Hz. This standalone run used the same workloads on a different phone. It cannot establish a speedup over 0.4.0. The median presentation interval was about 8.24 ms during scrolling, so observed FPS can exceed the nominal 120 Hz. Thermal status was 0 at both boundaries. [Raw results](../results/android/nitro-ui-0.8.0-2026-12-28.json)

| Metric | NitroUI 0.8.0 |
| --- | ---: |
| ARM64 APK (MiB) | 22.98 |
| Idle PSS (MiB) | 68.6 |
| Text FPS / stutter | 120.6 / 0.2% |
| Text CPU (one core) | 28% |
| Text p95 (ms) | 8.27 |
| Text PSS (MiB) | 105.4 |
| Photos FPS / stutter | 120.7 / 0.3% |
| Photos CPU (one core) | 27% |
| Photos p95 (ms) | 8.27 |
| Photos PSS (MiB) | 111.5 |
| Boxes FPS / stutter | 121.2 / 0.1% |
| Boxes CPU (one core) | 75% |
| Boxes p95 (ms) | 8.55 |
| Boxes PSS (MiB) | 112.8 |
| Transitions FPS / stutter | 120.5 / 0.7% |
| Transitions CPU (one core) | 9% |

**measured inside each app, not directly comparable**

| Metric | NitroUI 0.8.0 |
| --- | ---: |
| Cold start (ms) | 529 |
| Page open (ms) | 71.2 |
| 600 rows (ms) | 468.3 |
| Counter tap (ms) | 13.6 |
<!-- /android -->

## Build and run

The current NitroUI sources target 0.8.0. Use a short checkout path for Ninja. If a generated callback exceeds the Windows path limit, stage the NitroUI and sibling rn/assets directories directly under a short build root. For the December 8 workload source
with NitroUI 0.4.0, use commit `1955d94`. To run just the current NitroUI app,
build it after preparing the photos and add `--only nitro-ui` to the command below.

Install the GitHub CLI for downloads. Use Windows, JDK 17, Android SDK tools with ANDROID_HOME set, Node, npm, Bun,
Flutter and one authorized ARM64 phone. Install the SDK platforms and NDKs
requested by Gradle. Keep the checkout path short for native compilation.
Use a fresh checkout. Build outputs use local development signing.

```powershell
python scripts/android/prepare.py
python scripts/packages.py android
cd apps/android/rn
npm ci
cd android
./gradlew.bat assembleRelease
cd ../../flutter
flutter pub get
flutter build apk --release --target-platform android-arm64
cd ../nitro-ui
bun install --frozen-lockfile
bun run android --build-only --release --abi arm64-v8a
cd ../../..
node scripts/android/run.mjs --refresh-hz 120 --rounds-start 3 --rounds-scroll 1 --rounds-images 1 --rounds-nav 1 --rounds-tap 1 --rounds-anim 1 --rounds-mount 2
```

The driver installs the selected APKs with adb, uses gestures and clears logcat.
Use a dedicated test device. Output goes to `apps/android/runs`.
The Minion release APKs use the original runtime revision with source paths removed and unused diagnostic routes omitted. The source example uses the current TypeScript config API. The hashes and
sizes in the raw results identify the original builds. [Method](method.md)
