# Android

December 28, 2026 · Xiaomi 2107113SR · Snapdragon 888 (SM8350) · Android 14
· 1080 × 2400 at 120 Hz. Both tables use the same phone and ARM64 release builds.

- Minion 0.0.4 (`5a21197b`) with React 19.3.1, Hermes, Impeller minion.9 and R8.
  KHR uses a Vulkan swapchain. AHB passes Android Hardware Buffers to the compositor.
- React Native 0.88.1 with React 19.3.0, New Architecture and Hermes.
- Flutter 3.50.4 with Dart 3.14.4.
- NitroUI 0.8.0 with React 19.3.0.

[Raw data](../results/android/session-2026-12-28.json) covers a single session.
The driver iterated through all five builds for each workload, checking each
installed APK against the local SHA-256 digest before starting.
Android reported thermal status 0 at both ends of the run. Each column uses
three cold starts, two valid mounts, eight page opens, twenty
taps and one run per motion workload. Flutter missed the first mount signal.
The raw data retains that null and one retry after the main run. Only the two
valid mount samples contribute to the median. Idle PSS and app timings are medians.
The nominal refresh rate was 120 Hz. Shorter measured frame intervals can
produce slightly higher FPS. Stutter uses a fixed 12.5 ms threshold.

Idle PSS was sampled on the 1,000-row text list, 2.5 seconds after the
runner detected each app's own `BENCH_READY list` signal. All builds
use `dumpsys meminfo` total PSS, including whatever graphics memory Android
attributes to that total. The logs contain no graphics breakdown, so they
cannot establish full GPU memory coverage.

<!-- android -->
| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| ARM64 APK (MiB) | 17.60 | 17.60 | 23.36 | 15.34 | 22.98 |
| Idle PSS (MiB) | 115.6 | 111.2 | 120.3 | 103.4 | 66.2 |
| Text FPS / stutter | 121.0 / 0.1% | 120.9 / 0.2% | 120.7 / 0.2% | 121.2 / 0.1% | 120.9 / 0.2% |
| Text CPU (one core) | 33% | 33% | 68% | 27% | 30% |
| Text p95 (ms) | 8.28 | 8.27 | 8.28 | 8.27 | 8.27 |
| Text PSS (MiB) | 141.0 | 151.2 | 182.2 | 106.4 | 86.6 |
| Photos FPS / stutter | 120.6 / 0.2% | 120.8 / 0.2% | 120.3 / 0.2% | 121.0 / 0.2% | 120.7 / 0.4% |
| Photos CPU (one core) | 18% | 18% | 56% | 21% | 27% |
| Photos p95 (ms) | 8.28 | 8.28 | 8.27 | 8.28 | 8.27 |
| Photos PSS (MiB) | 141.4 | 130.9 | 176.5 | 109.6 | 97.1 |
| Boxes FPS / stutter | 120.9 / 0.2% | 121.1 / 0.1% | 101.5 / 19.1% | 121.3 / 0.0% | 121.3 / 0.0% |
| Boxes CPU (one core) | 76% | 76% | 161% | 44% | 76% |
| Boxes p95 (ms) | 8.54 | 8.54 | 16.53 | 8.54 | 8.55 |
| Boxes PSS (MiB) | 133.8 | 133.8 | 259.7 | 103.5 | 100.2 |
| Transitions FPS / stutter | 120.7 / 0.3% | 119.8 / 1.0% | 120.6 / 0.1% | 120.9 / 0.2% | 121.3 / 0.0% |
| Transitions CPU (one core) | 6% | 6% | 25% | 8% | 9% |

### App timing · same December 28 builds

**measured inside each app, not directly comparable**

| Metric | Minion KHR | Minion AHB | React Native | Flutter | NitroUI |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold start (ms) | 249 | 345 | 328 | 296 | 259 |
| Page open (ms) | 10.6 | 9.9 | 96.2 | 16.0 | 71.7 |
| 600 rows (ms) | 90.2 | 92.8 | 739.9 | 95.2 | 480.8 |
| Counter tap (ms) | 7.1 | 7.2 | 9.1 | 13.5 | 13.6 |
<!-- /android -->

## Build and run

The test used a separate application ID
(`dev.minionbench.rn.dec28`) for React Native to preserve an installed app
signed with a different key. The activity and workload were unchanged.
Use `--rn-id` for an alternate application ID and `--installed` to verify
already-installed builds. Unlock the phone before running the driver.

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
