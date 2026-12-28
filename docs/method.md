# Method and limits

## Windows

The blank window has five equal click targets for text, photos, mounting rows,
the counter and moving boxes. Each scene starts in a fresh process. The lists
use fixed-height virtualization with framework-specific overscan. Text rows
are 72 px tall. Photo rows are 88 px tall with 96 × 72 thumbnails. The mount
test creates all 600 rows. The animation moves 300 individual elements.
Electron runs a local HTML page without a UI framework. Its four processes
are counted together. Flutter uses release AOT, Slint uses FemtoVG, GPUI
uses its Windows backend and Minion uses ANGLE with D3D11.

### Timing

One excluded warm-up per app, then 15 shuffled blocks of four actions per app
give 60 launches and 15 samples per action. A further 40 Minion launches cover
reliability only. All five apps had zero marker failures. Four Minion runs and
one GPUI run were repeated because DXGI combined frames. The originals are in
the timing JSON. No elapsed-time outliers were trimmed.

Timing starts before process creation or posting mouse messages. The endpoint
is DXGI Desktop Duplication's LastPresentTime for the first matching scene
marker at client pixel (5, 5). The driver checks nine points for coverage and
raises a covered test window with the timer running. The marker must be the
nearest scene color and within 45 levels per channel. A control window showed
165 distinct colors, all captured in sequence at 165.01 Hz. Differences below
one refresh are pairwise ties. This detects composition rather than physical
scanout. A marker does not guarantee that all photos have decoded.

### Resources

Five runs per app with warm caches on an isolated desktop. Minion was refreshed
separately. Idle and scrolling samples for a list share a process. Each memory
reading is scheduled one second after the scene marker, before any Minion
working-set trim. One GPUI block was repeated after a late memory reading.
CPU and GPU intervals start at 250 ms and end at 1 s for static scenes or
3.45 s for motion. CPU sums process-tree user and kernel deltas over elapsed
time and 20 logical processors. GPU utilization reports the busiest engine.
Folder size counts shipped files before compression.

Motion intervals use app-specific updates, including Minion submissions,
Electron animation callbacks, Flutter scroll and animation updates, GPUI render
and Slint AfterRendering. p95 uses nearest rank. Long intervals exceed 9.09 ms.
Displayed FPS was unavailable. Empty cells mark unavailable readings.

## Android

The core suite drives a real device over adb. PSS comes from dumpsys meminfo.
CPU uses process user and kernel ticks over elapsed time. Values can exceed
100% with multiple cores. SurfaceFlinger presentation intervals below 100 ms
supply the motion figures. Stutter counts intervals over 1.5 refresh periods.
The cutoff excludes gesture pauses and can hide severe stalls. Each app marks
its own first content and interaction completion. Those callbacks have different
boundaries. No cross-framework timing ranking is inferred.

## Credits

The Minion benchmark app sources omit internal diagnostics. Windows release binaries retain the original timing hooks. Absolute source paths embedded in the executable were reduced to filenames.

The 24 [shared photos](../apps/shared/photos) are synthetic JPEG fixtures.
The optional album code references the [NASA Image and Video Library](https://images.nasa.gov/).
No NASA media is bundled. See [NASA media guidance](https://www.nasa.gov/nasa-brand-center/images-and-media/).
No endorsement is implied.

The [repository license](../LICENSE) covers original benchmark code.
Template code retains its upstream terms, including [React Native](https://github.com/facebook/react-native),
[React Native Community Template](https://github.com/react-native-community/template),
[Flutter](https://github.com/flutter/flutter), [NitroUI](https://registry.npmjs.org/nitro-ui-cli/0.4.0)
and the [Gradle wrapper](https://github.com/gradle/gradle).
Dependencies and release binaries retain their respective licenses.
