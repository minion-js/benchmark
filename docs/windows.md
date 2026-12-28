# Windows

December 27–28, 2026. Windows 11 26H2 build 26320.10270, Core Ultra 7 265KF
(20 logical processors), 32 GB RAM, one NVIDIA RTX 5070. 960 × 640 client, Segoe UI.
Timing used display 2 exclusively, 1920 × 1080 at 165 Hz and 100% scale.

All tables use Electron 45.8.2, Flutter 3.50.4 (Dart 3.14.4), GPUI 0.3.0,
Slint 1.19.1 and Minion 0.0.4 with React 19.3.1, Hermes and Impeller 15 on ANGLE.
Timing, reliability and ties use Minion `ca4bbe3a` on December 28.
All size, resource and motion tables use `6a25e5ad` (Minion December 28,
others December 27). [Timing](../results/windows/secondary.json) · [Resources](../results/windows/raw)

<!-- windows -->
## Windows results

60 captured warm launches and 15 clicks per action per app. Resource and animation metrics use the original five runs. Each cell gives the median (minimum–maximum). A single number means all readings were identical. Empty cells mean a measurement was unavailable. See the [protocol](method.md) for timing boundaries and limitations.

### Opening and interaction · Minion ca4bbe3a

| Framework | Valid measured launches | Marker errors / other rejected attempts | Coalesced runs repeated |
| --- | ---: | ---: | ---: |
| Minion | 100 | 0 | 4 |
| Electron | 60 | 0 | 0 |
| Flutter | 60 | 0 | 0 |
| GPUI | 60 | 0 | 1 |
| Slint | 60 | 0 | 0 |

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Launch to first frame marker (ms) | 341.7 (330.8–388.6) | 287.6 (275.5–334.4) | 566.8 (516.4–698.6) | 340.9 (326.1–398.5) | 332.3 (321.3–374.9) |
| Counter click (ms) | 6.81 (5.85–14.38) | 6.13 (3.50–12.87) | 19.48 (12.37–35.28) | 9.66 (5.44–12.90) | 6.35 (4.12–9.37) |
| Open text list (ms) | 11.43 (6.13–12.72) | 16.33 (14.04–20.05) | 55.10 (35.82–91.81) | 13.56 (11.62–18.60) | 12.65 (11.32–17.22) |
| Open photo list (ms) | 6.94 (5.73–12.06) | 12.76 (10.69–14.01) | 34.91 (16.05–72.94) | 24.22 (20.78–25.05) | 30.16 (27.01–31.99) |
| Show 600 rows (ms) | 60.91 (60.12–67.76) | 26.00 (24.37–32.01) | 72.44 (57.50–116.0) | 29.60 (24.29–36.22) | 24.61 (20.82–30.33) |

| Test | Pairwise ties (median gap below 6.06 ms) |
| --- | --- |
| Launch to first frame marker (ms) | Minion / GPUI |
| Counter click (ms) | Minion / Electron, Minion / GPUI, Minion / Slint, Electron / GPUI, Electron / Slint, GPUI / Slint |
| Open text list (ms) | Minion / Electron, Minion / GPUI, Minion / Slint, Electron / GPUI, Electron / Slint, GPUI / Slint |
| Open photo list (ms) | Minion / Electron, Flutter / Slint, GPUI / Slint |
| Show 600 rows (ms) | Electron / GPUI, Electron / Slint, GPUI / Slint |

### Resources · Minion 6a25e5ad

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Portable folder (MiB) | 33.09 | 358.1 | 24.33 | 15.34 | 12.87 |

### Empty window

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 29.11 (29.05–29.55) | 69.55 (69.28–69.66) | 50.99 (49.56–51.89) | 16.59 (16.36–16.98) | 33.97 (33.73–34.02) |
| Private bytes (MiB) | 135.7 (135.7–135.8) | 140.4 (139.0–140.5) | 169.4 (168.9–173.9) | 65.74 (65.41–65.98) | 68.69 (68.58–69.25) |
| Dedicated GPU (MiB) | 65.79 | 17.55 | 69.74 (69.74–69.74) | 16.55 | 16.98 |
| Shared GPU (MiB) | 1.92 (1.92–2.04) | 1.85 | 4.87 (4.87–5.85) | 0.77 | 4.67 |
| CPU (%) | 0.00 | 0.00 | 2.50 (1.88–2.81) | 0.00 (0.00–0.10) | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.03 (0.02–0.03) | 0.00 | 0.00 | 0.00 |

### Text list, idle

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 33.48 (33.38–33.65) | 72.41 (72.31–72.72) | 58.93 (58.66–60.66) | 17.70 (17.61–17.81) | 41.82 (41.65–41.90) |
| Private bytes (MiB) | 140.6 (139.6–140.8) | 151.1 (149.8–152.3) | 183.2 (182.0–185.1) | 72.17 (72.06–72.27) | 78.97 (78.78–79.21) |
| Dedicated GPU (MiB) | 67.17 | 24.39 | 75.14 | 25.30 (22.93–25.30) | 19.31 |
| Shared GPU (MiB) | 3.26 (3.14–3.26) | 2.06 (1.93–2.06) | 10.95 (10.88–11.87) | 1.22 (1.15–1.22) | 10.67 |
| CPU (%) | 0.00 (0.00–0.10) | 0.00 (0.00–0.21) | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.01) | 0.00 | 0.00 | 0.00 |

### Text list, scrolling

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 43.80 (43.33–44.13) | 75.74 (75.45–76.19) | 65.81 (65.49–66.50) | 19.52 (19.29–19.85) | 44.07 (43.88–45.09) |
| Private bytes (MiB) | 174.8 (173.8–175.1) | 156.3 (154.9–160.2) | 191.5 (189.8–192.9) | 74.19 (73.99–74.57) | 83.49 (83.01–84.37) |
| Dedicated GPU (MiB) | 91.81 | 26.20 (26.20–29.02) | 75.15 (75.15–75.15) | 25.26 | 21.32 |
| Shared GPU (MiB) | 7.05 (6.93–7.05) | 2.96 (2.96–3.03) | 14.64 | 1.43 (1.10–1.45) | 13.16 |
| CPU (%) | 0.85 (0.83–0.93) | 1.54 (1.39–1.64) | 0.85 (0.73–1.03) | 0.46 (0.41–0.68) | 0.44 (0.39–0.54) |
| Busiest GPU engine (%) | 1.24 (1.02–1.30) | 1.39 (1.37–1.42) | 1.17 (1.02–1.26) | 1.25 (1.18–1.35) | 1.12 (1.04–1.14) |
| App updates/s | 165.0 (164.9–165.1) | 165.0 (165.0–165.0) | 166.1 (165.0–167.2) | 165.0 (164.9–165.0) | 158.0 (157.2–158.3) |
| Long intervals (%) | 0.00 | 0.00 | 0.00 | 0.00 (0.00–0.19) | 0.00 |
| Interval p95 (ms) | 7.20 (7.16–7.41) | 6.20 | 7.10 (7.02–7.20) | 7.05 (6.88–7.15) | 6.67 (6.61–6.68) |
| Displayed FPS |  |  |  |  |  |

### Photo list, idle

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 33.00 (32.60–33.10) | 75.81 (74.82–76.64) | 63.86 (63.09–65.32) | 38.45 (38.34–38.49) | 67.62 (67.53–67.78) |
| Private bytes (MiB) | 141.9 (141.5–142.1) | 157.8 (156.8–160.5) | 199.6 (198.2–200.1) | 104.2 (104.1–104.4) | 115.2 (114.9–115.4) |
| Dedicated GPU (MiB) | 68.56 (68.55–68.56) | 26.91 (25.97–27.86) | 86.19 (86.17–86.20) | 33.32 | 29.72 |
| Shared GPU (MiB) | 3.90 (3.53–4.03) | 2.94 (2.66–3.00) | 14.43 (13.76–16.21) | 6.42 (6.41–6.42) | 21.67 |
| CPU (%) | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.02) | 0.00 | 0.00 | 0.00 |

### Photo list, scrolling

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 42.76 (42.13–43.05) | 80.08 (79.47–80.26) | 70.80 (69.84–71.18) | 35.79 (35.73–35.85) | 69.87 (69.76–70.01) |
| Private bytes (MiB) | 178.6 (177.9–179.0) | 163.8 (162.3–165.4) | 207.5 (206.4–207.8) | 119.0 (118.9–119.0) | 120.9 (120.3–121.3) |
| Dedicated GPU (MiB) | 94.82 (94.82–94.82) | 27.96 (27.96–28.91) | 86.21 (86.19–86.22) | 49.28 | 31.73 |
| Shared GPU (MiB) | 7.57 (7.20–7.82) | 2.11 (2.11–2.23) | 18.41 (17.61–19.08) | 1.98 (1.96–1.98) | 24.66 |
| CPU (%) | 0.68 (0.46–0.85) | 1.83 (1.54–1.93) | 0.63 (0.46–0.71) | 0.32 (0.22–0.51) | 0.51 (0.29–0.61) |
| Busiest GPU engine (%) | 1.17 (0.96–1.30) | 1.47 (1.39–1.54) | 1.17 (1.05–1.21) | 1.25 (1.22–1.34) | 1.27 (1.20–1.32) |
| App updates/s | 165.0 (165.0–165.1) | 165.0 (165.0–165.0) | 166.6 (165.3–169.5) | 165.0 (165.0–165.0) | 157.8 (157.5–158.2) |
| Long intervals (%) | 0.00 (0.00–0.19) | 0.00 | 0.00 | 0.00 | 0.20 (0.00–0.20) |
| Interval p95 (ms) | 7.15 (7.07–7.22) | 6.20 | 7.11 (7.04–7.11) | 7.03 (6.87–7.21) | 7.34 (7.25–7.35) |
| Displayed FPS |  |  |  |  |  |

### 600 rows

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 51.12 (50.62–51.61) | 84.09 (83.34–84.61) | 95.39 (94.64–96.79) | 33.77 (33.65–35.14) | 51.16 (51.00–51.25) |
| Private bytes (MiB) | 159.4 (158.8–159.4) | 163.0 (161.7–164.6) | 221.3 (220.5–223.6) | 88.42 (88.14–90.28) | 88.16 (87.64–88.69) |
| Dedicated GPU (MiB) | 67.17 (67.17–67.17) | 24.39 | 75.14 | 25.30 | 19.31 |
| Shared GPU (MiB) | 3.01 (3.01–3.14) | 2.04 | 10.95 (10.95–11.93) | 1.21 (1.21–1.31) | 10.67 |
| CPU (%) | 0.00 | 0.00 | 0.00 | 0.00 (0.00–0.10) | 0.00 |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.03) | 0.00 | 0.00 | 0.00 |

### Counter after click

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 30.68 (30.31–30.78) | 71.03 (70.69–71.10) | 57.39 (57.21–58.57) | 18.05 (17.86–18.12) | 39.12 (38.92–39.16) |
| Private bytes (MiB) | 138.6 (138.5–138.8) | 149.5 (148.9–151.1) | 181.2 (179.7–181.4) | 72.86 (72.68–73.02) | 76.23 (75.93–76.75) |
| Dedicated GPU (MiB) | 67.17 (67.17–67.17) | 24.36 | 75.14 | 25.30 | 19.31 |
| Shared GPU (MiB) | 2.95 (2.95–3.08) | 1.87 | 10.89 | 1.14 (1.14–1.16) | 8.67 |
| CPU (%) | 0.00 | 0.00 | 0.00 | 0.00 (0.00–0.10) | 0.00 (0.00–0.10) |
| Busiest GPU engine (%) | 0.00 | 0.01 (0.01–0.01) | 0.00 | 0.00 | 0.00 |

### 300 moving boxes

| Test | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Private working set (MiB) | 41.83 (41.78–41.98) | 105.3 (105.0–105.6) | 62.40 (61.59–64.09) | 21.93 (21.72–22.05) | 41.72 (41.57–42.18) |
| Private bytes (MiB) | 146.3 (146.2–146.6) | 181.7 (180.4–182.4) | 182.1 (180.2–182.6) | 71.17 (71.14–71.41) | 78.27 (77.69–79.03) |
| Dedicated GPU (MiB) | 65.80 | 22.20 (22.19–22.20) | 69.76 (69.75–69.76) | 21.26 | 18.51 |
| Shared GPU (MiB) | 4.56 (4.43–4.56) | 3.10 (2.97–3.10) | 9.59 (9.41–9.72) | 1.65 | 10.66 |
| CPU (%) | 3.71 (3.71–4.62) | 2.05 (1.81–2.17) | 1.51 (1.34–1.66) | 0.63 (0.46–0.76) | 0.95 (0.85–1.17) |
| Busiest GPU engine (%) | 1.04 (0.83–1.17) | 1.51 (1.44–1.55) | 1.26 (1.12–1.31) | 1.35 (1.28–1.40) | 1.37 (1.26–1.44) |
| App updates/s | 165.0 (164.9–165.1) | 165.0 (165.0–165.0) | 166.2 (165.0–168.4) | 165.0 (165.0–165.1) | 156.6 (156.1–156.8) |
| Long intervals (%) | 0.00 (0.00–0.19) | 0.00 | 0.00 | 0.00 | 0.00 |
| Interval p95 (ms) | 7.67 (7.46–7.89) | 6.20 | 6.06 | 7.05 (6.86–7.21) | 6.76 (6.72–6.79) |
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
The release provides the timing build. The historical resource snapshot uses
a different Minion revision.

Screenshots show [Electron text](screens/electron.png), [Minion photos](screens/minion.png)
and [Flutter rows](screens/flutter.png).
