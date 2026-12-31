# Windows

December 28, 2026. Windows 11 26H2 build 26320.10270, Core Ultra 7 265KF
(20 logical processors), 32 GB RAM, one NVIDIA RTX 5070. 960 × 640 client, Segoe UI.
Timing used display 2 exclusively, 1920 × 1080 at 165 Hz and 100% scale.

All tables use Electron 45.8.2, Flutter 3.50.4 (Dart 3.14.4), GPUI 0.3.0,
Slint 1.19.1 and Minion 0.0.4 with React 19.3.1, Hermes and Impeller 15 on ANGLE.
All measurements use Minion `5a21197b` with the Windows x64 Hermes minion.5 build
(ThinLTO and PGO). All five frameworks ran in the same session.
[Timing](../results/windows/secondary.json) · [Resources](../results/windows/raw)

Dedicated GPU memory is the Windows counter `Dedicated Usage`. It can be too high for apps that share textures, see [Memory](../chat/measuring.md#memory).

<!-- windows -->
## Windows results

60 captured warm launches and 15 clicks per action per app. Resource and animation metrics use five shuffled runs per app. Each cell gives the median (minimum–maximum). A single number means all readings were identical. Empty cells mean a measurement was unavailable. See the [protocol](method.md) for timing boundaries and limitations.

### Opening and interaction · Minion 5a21197b

| Framework | Valid measured launches | Marker errors / other rejected attempts | Coalesced runs repeated |
| --- | ---: | ---: | ---: |
| Minion | 100 | 4 | 11 |
| Electron | 60 | 0 | 0 |
| Flutter | 60 | 0 | 0 |
| GPUI | 60 | 0 | 7 |
| Slint | 60 | 3 | 2 |

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Launch to first frame marker (ms) | 235.9 (227.5–725.7) | 293.6 (283.7–316.3) | 566.3 (529.6–1032.6) | 360.9 (352.7–402.2) | 380.5 (349.4–939.8) |
| Counter click (ms) | 6.84 (6.12–7.62) | 4.57 (3.27–15.07) | 18.28 (11.91–31.16) | 6.87 (6.21–13.16) | 6.34 (5.29–9.97) |
| Open text list (ms) | 6.74 (5.99–12.86) | 14.45 (13.60–18.94) | 42.26 (30.55–55.40) | 11.98 (6.50–13.27) | 12.64 (12.05–13.31) |
| Open photo list (ms) | 6.80 (5.97–7.51) | 10.83 (9.83–13.67) | 25.16 (18.64–49.02) | 24.82 (23.72–25.57) | 25.04 (24.02–30.88) |
| Show 600 rows (ms) | 55.24 (54.12–55.88) | 25.41 (24.25–28.18) | 72.55 (60.51–97.42) | 25.76 (25.01–37.01) | 25.09 (24.29–25.72) |

| Test | Pairwise ties (median gap below 6.06 ms) |
| --- | --- |
| Launch to first frame marker (ms) | None |
| Counter click (ms) | Minion / Electron, Minion / GPUI, Minion / Slint, Electron / GPUI, Electron / Slint, GPUI / Slint |
| Open text list (ms) | Minion / GPUI, Minion / Slint, Electron / GPUI, Electron / Slint, GPUI / Slint |
| Open photo list (ms) | Minion / Electron, Flutter / GPUI, Flutter / Slint, GPUI / Slint |
| Show 600 rows (ms) | Electron / GPUI, Electron / Slint, GPUI / Slint |

### Resources · Minion 5a21197b

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Portable folder (MiB) | 33.36 | 358.1 | 24.33 | 15.34 | 12.87 |

### Empty window

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 29.13 (28.62–29.47) | 69.57 (68.72–69.80) | 50.47 (50.33–53.81) | 16.74 (16.59–16.89) | 33.97 (33.82–34.17) |
| Private bytes (MiB) | 134.9 (131.2–135.7) | 140.2 (138.1–140.8) | 173.6 (169.4–177.7) | 65.89 (65.68–66.64) | 68.50 (68.26–69.26) |
| Dedicated GPU (MiB) | 65.79 (35.29–65.79) | 17.55 | 69.74 (69.74–69.74) | 16.55 | 16.98 |
| Shared GPU (MiB) | 2.04 (1.88–2.04) | 1.85 | 4.87 (4.87–5.85) | 0.77 | 4.67 |
| CPU (%) | 0.00 | 0.00 | 2.39 (1.87–2.71) | 0.00 (0.00–0.10) | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.04 (0.03–0.04) | 0.00 | 0.00 | 0.00 |

### Text list, idle

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 33.52 (33.34–33.86) | 71.81 (71.41–72.68) | 60.07 (58.90–60.95) | 18.15 (17.93–18.27) | 41.81 (41.71–42.55) |
| Private bytes (MiB) | 139.5 (108.9–140.9) | 151.5 (149.7–152.1) | 184.9 (183.5–186.6) | 72.67 (72.42–73.25) | 79.19 (78.78–79.64) |
| Dedicated GPU (MiB) | 67.17 (37.18–67.17) | 24.39 | 75.14 | 25.30 | 19.31 |
| Shared GPU (MiB) | 3.14 (3.12–3.26) | 2.06 | 11.87 (10.88–11.93) | 1.22 (1.20–1.22) | 10.67 |
| CPU (%) | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) | 0.00 | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.03) | 0.00 | 0.00 | 0.00 |

### Text list, scrolling

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 43.98 (43.88–44.28) | 75.17 (74.67–75.82) | 66.68 (65.85–66.78) | 19.68 (19.34–20.17) | 44.99 (44.01–45.78) |
| Private bytes (MiB) | 173.9 (145.1–175.3) | 156.3 (154.7–157.1) | 192.8 (191.6–193.6) | 74.43 (73.98–75.49) | 84.44 (83.47–84.95) |
| Dedicated GPU (MiB) | 91.81 (61.80–91.81) | 26.20 | 75.15 (75.15–75.15) | 25.26 | 21.32 |
| Shared GPU (MiB) | 6.93 (6.91–7.05) | 2.96 (2.96–3.08) | 14.64 | 1.12 (1.10–1.45) | 13.16 |
| CPU (%) | 0.81 (0.71–0.88) | 1.42 (1.37–1.56) | 0.85 (0.61–1.03) | 0.42 (0.34–0.68) | 0.49 (0.46–0.68) |
| Busiest GPU engine (%) | 1.43 (1.39–1.49) | 1.34 (1.31–1.48) | 1.16 (1.11–1.19) | 1.33 (1.24–1.34) | 1.12 (1.06–1.24) |
| App updates/s | 165.0 (165.0–165.1) | 165.0 (165.0–165.0) | 165.0 (164.9–165.0) | 165.0 (164.7–165.1) | 158.1 (157.6–158.7) |
| Long intervals (%) | 0.00 | 0.00 | 0.00 | 0.00 (0.00–0.19) | 0.00 |
| Interval p95 (ms) | 7.25 (7.15–7.44) | 6.20 | 7.05 (7.02–7.08) | 7.07 (6.89–7.13) | 6.69 (6.63–6.71) |
| Displayed FPS |  |  |  |  |  |

### Photo list, idle

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 33.08 (32.96–33.99) | 75.61 (75.21–76.04) | 63.02 (62.08–64.81) | 38.69 (38.43–38.75) | 67.73 (67.64–67.75) |
| Private bytes (MiB) | 141.9 (110.4–142.1) | 157.3 (156.8–158.2) | 198.0 (197.4–200.2) | 104.5 (104.2–104.6) | 114.9 (114.5–115.6) |
| Dedicated GPU (MiB) | 68.56 (38.55–68.56) | 26.91 | 86.19 (86.18–86.20) | 33.32 | 29.72 |
| Shared GPU (MiB) | 3.78 (3.78–4.03) | 2.94 | 14.43 (13.76–16.21) | 6.42 (6.41–6.44) | 21.67 |
| CPU (%) | 0.00 | 0.00 | 0.00 | 0.00 (0.00–0.21) | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.03) | 0.00 | 0.00 | 0.00 |

### Photo list, scrolling

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 42.65 (42.32–43.56) | 79.57 (78.63–80.62) | 69.84 (68.95–70.46) | 35.96 (35.54–40.60) | 69.93 (69.79–70.04) |
| Private bytes (MiB) | 178.3 (146.9–178.6) | 162.5 (161.8–164.8) | 205.9 (205.4–207.3) | 119.2 (118.7–123.8) | 121.7 (119.9–121.9) |
| Dedicated GPU (MiB) | 94.82 (64.82–94.83) | 27.97 | 86.20 (86.19–86.21) | 49.28 | 31.73 |
| Shared GPU (MiB) | 7.57 (7.32–7.70) | 2.11 (2.11–2.12) | 18.16 (17.61–18.99) | 1.98 (1.96–1.98) | 24.66 |
| CPU (%) | 0.56 (0.39–0.83) | 1.66 (1.51–1.81) | 0.71 (0.59–0.90) | 0.41 (0.37–0.51) | 0.49 (0.42–0.85) |
| Busiest GPU engine (%) | 1.46 (1.43–1.46) | 1.43 (1.39–1.79) | 1.19 (1.15–1.20) | 1.35 (1.34–1.42) | 1.33 (1.28–1.43) |
| App updates/s | 165.0 (165.0–165.1) | 165.0 (165.0–165.0) | 165.0 (165.0–165.0) | 165.0 (164.7–165.0) | 157.8 (157.4–158.1) |
| Long intervals (%) | 0.00 | 0.00 | 0.00 | 0.00 (0.00–0.19) | 0.00 (0.00–0.20) |
| Interval p95 (ms) | 7.14 (7.08–7.24) | 6.20 | 7.05 (7.03–7.11) | 7.11 (7.04–7.18) | 7.33 (7.30–7.39) |
| Displayed FPS |  |  |  |  |  |

### 600 rows

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 50.46 (49.90–51.34) | 83.53 (83.34–84.10) | 95.93 (94.95–97.28) | 34.05 (33.61–35.31) | 51.28 (51.12–51.30) |
| Private bytes (MiB) | 126.8 (126.7–159.6) | 162.6 (161.1–164.3) | 222.4 (221.7–225.5) | 88.71 (88.16–90.31) | 88.56 (88.09–88.83) |
| Dedicated GPU (MiB) | 37.17 (37.17–67.17) | 24.39 (24.36–24.39) | 75.14 | 25.30 (22.93–25.30) | 19.31 |
| Shared GPU (MiB) | 3.00 (3.00–3.01) | 2.04 | 10.95 (10.88–10.95) | 1.21 (1.18–1.31) | 10.67 |
| CPU (%) | 0.00 | 0.00 | 0.00 | 0.10 (0.00–0.21) | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.02) | 0.00 | 0.00 | 0.00 |

### Counter after click

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 30.66 (30.40–30.79) | 70.62 (70.34–71.52) | 58.58 (57.15–60.06) | 18.17 (18.09–18.46) | 39.11 (39.10–39.20) |
| Private bytes (MiB) | 107.5 (106.8–139.1) | 149.7 (147.9–150.7) | 182.9 (181.1–184.5) | 73.22 (72.98–73.41) | 76.40 (75.81–76.76) |
| Dedicated GPU (MiB) | 37.17 (37.17–67.17) | 24.36 | 75.14 | 25.30 | 19.31 |
| Shared GPU (MiB) | 2.94 (2.94–2.95) | 1.90 (1.87–2.03) | 10.89 (10.89–11.87) | 1.14 (1.05–1.16) | 8.67 |
| CPU (%) | 0.00 | 0.00 (0.00–0.31) | 0.00 | 0.00 (0.00–0.10) | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.02) | 0.00 | 0.00 | 0.00 |

### 300 moving boxes

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 41.62 (41.32–41.72) | 104.8 (103.4–105.2) | 62.64 (62.41–63.43) | 22.26 (22.03–22.40) | 43.06 (42.11–43.07) |
| Private bytes (MiB) | 114.8 (114.4–145.6) | 179.5 (179.3–181.6) | 182.4 (182.1–182.5) | 71.53 (71.37–71.73) | 79.68 (78.24–81.27) |
| Dedicated GPU (MiB) | 35.80 (35.80–65.80) | 22.19 | 69.76 (69.75–69.76) | 21.26 | 18.51 |
| Shared GPU (MiB) | 4.43 (4.42–4.54) | 2.97 (2.95–2.97) | 9.72 (9.41–9.72) | 1.65 | 10.66 |
| CPU (%) | 1.95 (1.80–2.03) | 1.90 (1.81–2.12) | 1.46 (1.32–1.76) | 0.56 (0.51–0.71) | 0.88 (0.78–0.93) |
| Busiest GPU engine (%) | 1.24 (1.22–1.32) | 1.38 (1.32–1.41) | 1.18 (1.14–1.23) | 1.45 (1.37–1.48) | 1.39 (1.26–1.50) |
| App updates/s | 165.0 (165.0–165.1) | 165.0 | 165.0 (165.0–165.1) | 165.0 (165.0–165.0) | 156.4 (154.6–156.5) |
| Long intervals (%) | 0.00 (0.00–0.19) | 0.00 | 0.00 | 0.00 | 0.00 |
| Interval p95 (ms) | 7.16 (7.09–7.39) | 6.20 | 6.06 | 7.05 (6.97–7.14) | 6.76 (6.74–6.82) |
| Displayed FPS |  |  |  |  |  |
<!-- /windows -->

## Build and run

Install the GitHub CLI for downloads. Use Windows x64, Python 3.12+, Visual Studio C++ desktop tools, Rust stable
(MSVC), Node and Flutter 3.50.4. Extract the official Electron 45.8.2 Windows
x64 archive. Use a fresh checkout and an x64 developer PowerShell.

```powershell
python -m pip install -r scripts/windows/requirements.txt
./scripts/windows/build.ps1 -ElectronDirectory ./electron-x64
python scripts/packages.py windows
cl /nologo /std:c++20 /EHsc /O2 /LD scripts/windows/duplication.cpp d3d11.lib user32.lib /Fe:apps/windows/duplication.dll
cd apps/windows
python ../../scripts/windows/desktop.py
python ../../scripts/windows/run.py runs/resources
```

The timing script opens real windows and temporarily sets the benchmark placement.
It expects the secondary display left of the primary at (−1920, 0). Keep it clear.
The resource driver uses a separate process per scene. Use an isolated desktop
for that driver as described in [method](method.md). Outputs go under `apps/windows/runs`.
The release provides the same Minion executable for both drivers.

Screenshots show [Electron text](screens/electron.png), [Minion photos](screens/minion.png)
and [Flutter rows](screens/flutter.png).
