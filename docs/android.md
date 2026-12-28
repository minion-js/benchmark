# Android

December 28, 2026 · Xiaomi 2107113SR · Snapdragon 888 (SM8350) · Android 14
· 1080 × 2400 at 120 Hz. Both tables use the same phone and ARM64 release builds.

- Minion 0.0.4 (`5da8c3a6`) with React 19.3.1, Hermes, Impeller minion.9 and R8.
  KHR uses a Vulkan swapchain. AHB passes Android Hardware Buffers to the compositor.
- React Native 0.88.1 with React 19.3.0, New Architecture and Hermes.
- Flutter 3.50.4 with Dart 3.14.4.
- NitroUI 0.8.0 with React 19.3.0.

[NitroUI](../results/android/nitro-ui-0.8.0-2026-12-28.json),
[React Native and Flutter](../results/android/react-native-flutter-2026-12-28.json)
and [Minion](../results/android/minion-5da8c3a6-2026-12-28.json) ran in that
order on the same phone with the same workloads. These were three sessions.
The middle session also included an earlier Minion build, excluded here.
Thermal status was 0 at each session boundary. Each column uses three cold starts, two mounts, eight page opens, twenty
taps and one run per motion workload. Idle PSS and app timings are medians.
The nominal refresh rate was 120 Hz. Shorter measured frame intervals can
produce slightly higher FPS. Stutter uses a fixed 12.5 ms threshold.

Idle PSS was sampled on the 1,000-row text list, 2.5 seconds after the
runner detected each app's own `BENCH_READY list` signal. NitroUI's three
samples were 62,713, 70,230 and 77,300 KiB (median 68.6 MiB). All builds
use `dumpsys meminfo` total PSS, including whatever graphics memory Android
attributes to that total. The logs contain no graphics breakdown, so they
cannot establish full GPU memory coverage.

<!-- android -->
| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| ARM64 APK (MiB) | 17.59 | 17.59 | 23.36 | 15.34 | 22.98 |
| Idle PSS (MiB) | 120.2 | 117.8 | 123.9 | 122.4 | 68.6 |
| Text FPS / stutter | 120.8 / 0.1% | 120.9 / 0.2% | 120.6 / 0.2% | 121.1 / 0.1% | 120.6 / 0.2% |
| Text CPU (one core) | 32% | 32% | 67% | 27% | 28% |
| Text p95 (ms) | 8.28 | 8.27 | 8.27 | 8.27 | 8.27 |
| Text PSS (MiB) | 151.1 | 150.0 | 190.5 | 121.0 | 105.4 |
| Photos FPS / stutter | 120.7 / 0.1% | 120.8 / 0.2% | 120.7 / 0.3% | 121.1 / 0.1% | 120.7 / 0.3% |
| Photos CPU (one core) | 18% | 17% | 55% | 20% | 27% |
| Photos p95 (ms) | 8.28 | 8.27 | 8.27 | 8.27 | 8.27 |
| Photos PSS (MiB) | 132.8 | 129.8 | 187.1 | 108.8 | 111.5 |
| Boxes FPS / stutter | 121.1 / 0.2% | 121.0 / 0.2% | 103.4 / 17.0% | 121.2 / 0.1% | 121.2 / 0.1% |
| Boxes CPU (one core) | 108% | 118% | 162% | 43% | 75% |
| Boxes p95 (ms) | 8.52 | 8.53 | 16.52 | 8.55 | 8.55 |
| Boxes PSS (MiB) | 135.7 | 122.9 | 270.3 | 106.5 | 112.8 |
| Transitions FPS / stutter | 121.1 / 0.2% | 120.5 / 0.3% | 120.4 / 0.5% | 121.1 / 0.1% | 120.5 / 0.7% |
| Transitions CPU (one core) | 6% | 6% | 24% | 8% | 9% |

### App timing · same December 28 builds

**measured inside each app, not directly comparable**

| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold start (ms) | 292 | 294 | 373 | 288 | 529 |
| Page open (ms) | 10.1 | 10.7 | 98.2 | 17.4 | 71.2 |
| 600 rows (ms) | 90.5 | 91.0 | 713.2 | 91.2 | 468.3 |
| Counter tap (ms) | 7.1 | 7.1 | 8.9 | 13.6 | 13.6 |
<!-- /android -->

## Build and run

The test used a separate application ID
(`dev.minionbench.rn.dec28`) for React Native to preserve an installed app
signed with a different key. The activity and workload were unchanged.

Install the GitHub CLI for downloads. Use Windows, JDK 17, Android SDK tools with ANDROID_HOME set, Node, npm, Bun,
Flutter and one authorized ARM64 phone. Install the SDK platforms and NDKs
requested by Gradle. Use a short path for Ninja. If necessary, stage NitroUI
and its sibling rn/assets directory under a short build root.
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
The Minion APKs match [the release hashes](../results/SHA256SUMS).
The source examples use the current TypeScript config API. [Method](method.md)
