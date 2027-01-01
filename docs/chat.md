# Chat app on Windows

December 31, 2026, Minion January 1, 2027. One chat app with the same [specification](../chat/spec.md) in five versions, measured from outside with real
input. [How it is measured](../chat/measuring.md) · [Raw values](../results/windows/chat)

The PC is the one of the [older test](windows.md): Windows 11, Core Ultra 7 265KF, 32 GB RAM, RTX 5070. The window has
1200 × 800 px on a monitor of 1920 × 1080 at 165 Hz and 100%. The numbers are from this PC only.

| Version | Framework | Source |
| --- | --- | --- |
| Minion | Built from runtime `7c7f19e6`, React 19.3.1 | [chat-minion](../apps/windows/chat-minion) at `c668f4c` |
| Electron | Electron 45.8.2, React 19.3.1 | [chat-electron](../apps/windows/chat-electron) |
| Flutter | Flutter 3.50.0 | [chat-flutter](../apps/windows/chat-flutter) at `989826b` |
| GPUI | GPUI 0.3.0 | [chat-gpui](../apps/windows/chat-gpui) |
| Slint | Slint 1.19.1 | [chat-slint](../apps/windows/chat-slint) |

**Two days.** Electron, Flutter, GPUI and Slint ran on December 31, 2026. A newer build of Minion ran alone on January 1,
2027, from 02:05 to 02:25, on the same PC with the same driver, scenarios and number of rounds. So the order of the apps was not
mixed for Minion. Electron then ran scenarios 2, 4 and 8 once more as a check:

| Electron | December 31 | January 1, one round |
| --- | --- | --- |
| GPU, busiest engine, 2 / 4 / 8 (%) | 2.69 / 2.87 / 2.05 | 1.42 / 1.23 / 1.5 |
| CPU of the PC, 2 / 4 / 8 (%) | 7.66 / 5.776 / 5.908 | 8.318 / 6.65 / 6.536 |
| CPU of the app, 2 / 4 / 8 (%) | 2.246 / 1.499 / 1.737 | 2.246 / 1.864 / 1.76 |
| Missed refreshes, 4 / 8 (%) | 15.38 / 18.32 | 15.25 / 18.51 |
| Private working set, highest, 2 / 4 / 8 (MiB) | 172.2 / 204.8 / 157.6 | 171.5 / 198.5 / 154.9 |

The use of the GPU and the CPU of the whole PC do not compare between the two days. **In the lines "CPU of the PC", "GPU, busiest
engine" and "GPU, video decoder" Minion therefore keeps its values of December 31**, from runtime `293df142`. The CPU of the
app was also higher for Electron in scenario 4, so small differences there say little.

**Worse or less even than on December 31.** The cold start of Minion took 477.8 ms, before 452.3 ms. Its missed refreshes per round
were 0.08, 0.24 and 0.08% in scenario 2 and 0.21, 0.74 and 0.64% in scenario 10, so they are not stable and not in the
tables. Before, the middle values were 0.08 and 0.11%. All earlier files of Minion and the check of Electron are in
[other](../results/windows/chat/other).

**Memory.** Minion takes its pages out of the working set when its window has rested. So its last private
working set can be very low, 3.8 MiB in scenario 4, while about 248 MiB of private bytes stay reserved there.
Compare the highest private working set and the private bytes. [More](../chat/measuring.md#memory)

<!-- chat -->
Middle value of the runs, smallest and largest in brackets. Lower is better.
≈ is a tie with the lowest value of the line. † is a value that was not stable between rounds two and three.

### 1a Cold start

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cold start (ms) | 477.8 (477.5–478.9) | 559.2 (552.8–563.2) | 631.1 (618.2–635) | 490.7 (487.1–497.6) | 462 (461.3–465.6) |

### 1b Return

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Return (ms) | 191.7 (188.4–195.3) | 182.9 (182.5–186.1) ≈ | 182.4 (182–184.7) ≈ | 186.7 (185.9–187.4) ≈ | 187.6 (186.9–188) ≈ |

### 2 Chat list

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Missed refreshes (%) | — † | — † | — † | 0.08 (0.08–0.08) | 3.78 (3.62–3.86) |
| Longest freeze (ms) | 12.13 (11.3–12.25) ≈ | — † | 18.55 (14.95–21.43) | 6.49 (6.49–6.85) ≈ | 13.46 (13.02–14.48) |

† Not stable: Minion, Missed refreshes; Electron, Missed refreshes; Flutter, Missed refreshes; Electron, Longest freeze.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.209 (1.16–1.251) | 2.246 (2.172–2.246) | 1.177 (1.02–1.358) | 0.502 (0.477–0.56) | 0.806 (0.716–0.815) |
| CPU of the PC (%) | — † | 7.66 (7.035–8.179) | 6.508 (6.311–6.92) | 5.9 (5.538–6.015) ≈ | 5.76 (5.677–6.196) ≈ |
| CPU time (s) | 2.297 (2.203–2.375) | 4.266 (4.125–4.266) | 2.234 (1.938–2.578) | 0.953 (0.906–1.062) | 1.531 (1.359–1.547) |
| GPU, busiest engine (%) | 2.41 (2.35–2.64) | 2.69 (2.65–2.79) | — † | 1.75 (1.72–1.88) ≈ | 1.72 (1.47–1.8) ≈ |
| GPU, video decoder (%) | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ |
| Private working set, highest (MiB) | 63.8 (62.5–64.3) | 172.2 (171.3–173.8) | 105.4 (104–108.5) | 28.1 (28.1–28.2) | 62.5 (62.3–62.6) |
| Private working set, last (MiB) | 55.7 (55.5–55.7) | 169.1 (168.1–169.7) | 84.1 (83.7–88.4) | 26.6 (26.4–26.7) | 62.5 (61.7–62.6) |
| Private bytes, highest (MiB) | 224.3 (221.6–225.4) | 287.8 (287.8–290.3) | 300.2 (300–300.8) | 149.1 (149–149.2) | 179.5 (178.9–179.9) |
| Private bytes, last (MiB) | 207.1 (206.9–218.6) | 284.8 (283.6–287.3) | 280 (279.3–280.7) | 147.6 (147.4–147.7) | 179.5 (178.3–179.9) |
| Committed GPU memory, highest (MiB) | 79.2 (79.1–80.2) | 64.7 (64.7–69.7) | 114.7 (113.7–115.5) | 43.5 (43.5–43.5) | 57 (57–57) |
| Committed GPU memory, last (MiB) | 69.1 (69–69.1) | 64.6 (64.6–69.7) | 108.7 (108.4–108.7) | 43.5 (43.5–43.5) | 57 (57–57) |

† Not stable: Minion, CPU of the PC; Flutter, GPU, busiest engine.

### 3 Open chat

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Last message (ms) | 72.99 (72.11–77.82) | — † | 65.32 (65.12–66.65) | — † | 57.77 (47.09–58.1) |
| All images (ms) | 167.6 (166.5–173.8) | — † | 150.8 (150.5–153.4) | — † | 172.2 (167.4–172.3) |

† Not stable: Electron, Last message; GPUI, Last message; Electron, All images; GPUI, All images.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 0.955 (0.898–1.127) ≈ | 1.109 (0.784–1.224) | 1.185 (0.994–1.205) | 1.032 (0.822–1.051) | 0.783 (0.764–1.032) ≈ |
| CPU of the PC (%) | — † | 5.24 (5.049–5.409) | 5.505 (5.144–6.597) | 4.778 (4.489–5.176) | — † |
| CPU time (s) | 0.781 (0.734–0.922) ≈ | 0.906 (0.641–1) | 0.969 (0.812–0.984) | 0.844 (0.672–0.859) ≈ | — † |
| GPU, busiest engine (%) | 1.72 (1.59–1.8) | 2.04 (1.82–2.09) | 2.77 (2.55–2.84) | 2.39 (2.31–2.43) | 1.07 (1.02–1.14) |
| GPU, video decoder (%) | 1.55 (1.39–1.58) | 1.79 (1.71–1.82) | 1.45 (1.45–1.46) | 1.44 (1.42–1.46) | 0 (0–0) |
| Private working set, highest (MiB) | 101.8 (101.8–106.3) | 149.5 (147–149.9) | 176.9 (176.1–180.6) | 68.5 (66.4–74.2) | 128.5 (128.4–128.8) |
| Private working set, last (MiB) | 92.5 (92.3–92.7) | 147 (146.9–149.7) | 176.9 (176.1–180.6) | 66.4 (65.1–67.2) | 128.5 (128.4–128.8) |
| Private bytes, highest (MiB) | 270.9 (269.9–276.2) | 297 (296.6–303.8) | 433.8 (431.9–436.5) | 210.7 (209.6–216.7) | 255.2 (254.7–255.4) |
| Private bytes, last (MiB) | 261.7 (261–262.1) | 295.9 (285.4–296.8) | 433.6 (430.9–436.5) | 208.6 (207.7–209.2) | 255.2 (254.7–255.4) |
| Committed GPU memory, highest (MiB) | 155.6 (155.4–155.6) | 113.6 (101–128.4) | 224.2 (223.9–228.2) | 120.4 (118.5–120.5) | 61.6 (61.6–61.6) |
| Committed GPU memory, last (MiB) | 155.6 (155.4–155.6) | 76.2 (76.2–76.2) | 223.9 (223.9–228.2) | 120.4 (118.5–120.5) | 61.6 (61.6–61.6) |

† Not stable: Minion, CPU of the PC; Slint, CPU of the PC; Slint, CPU time.

### 4 History

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Missed refreshes (%) | — † | 15.38 (15.14–15.51) | 0.06 (0.06–0.18) ≈ | 0 (0–0.12) ≈ | 3.57 (3.57–3.63) |
| Longest freeze (ms) | 12.23 (12.19–12.29) ≈ | 17.85 (17.72–18) | 9.85 (9.62–10.65) ≈ | 6.89 (6.54–12.56) ≈ | 11.35 (10.58–12.15) ≈ |
| Refreshes with an empty area | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ |
| Images after the last step (ms) | 30.96 (27.41–31.56) | 180.9 (180.2–183.7) | 888.8 (883.9–890.1) | 10.94 (9.76–11.05) | 182.8 (179–182.8) |

† Not stable: Minion, Missed refreshes.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.661 (1.661–1.754) | 1.499 (1.47–1.632) | 1.279 (1.169–1.291) | 0.573 (0.532–0.596) | 0.776 (0.764–1.024) |
| CPU of the PC (%) | 5.371 (5.001–5.643) | 5.776 (5.331–6.118) | 5.029 (4.902–5.44) | 4.781 (4.613–5.157) ≈ | 4.844 (4.717–5.134) ≈ |
| CPU time (s) | 4.484 (4.484–4.734) | 4.047 (3.969–4.406) | 3.453 (3.156–3.484) | 1.547 (1.438–1.609) | — † |
| GPU, busiest engine (%) | 1.99 (1.99–1.99) | 2.87 (2.56–2.95) | 1.58 (1.56–1.99) | 2 (1.98–2.05) | 1.86 (1.56–1.86) |
| GPU, video decoder (%) | 0.02 (0.02–0.02) ≈ | 0.03 (0.03–0.03) ≈ | 0.02 (0.01–0.02) ≈ | 0.02 (0.02–0.02) ≈ | 0 (0–0) ≈ |
| Private working set, highest (MiB) | 94.5 (94.1–99) | 204.8 (201–206.7) | 185.9 (179.3–186.1) | 133 (132.8–133.5) | 127.5 (127.4–127.6) |
| Private working set, last (MiB) | 3.8 (3.7–3.8) | 204.4 (200.1–205.5) | 116.5 (111.2–120.2) | 115.8 (115.4–116) | 73.5 (72.8–74.2) |
| Private bytes, highest (MiB) | 290.9 (288.9–294.7) | 326.1 (320.1–328.5) | 441.7 (436.8–444.2) | 304.2 (303.7–304.7) | 253.3 (253.1–253.8) |
| Private bytes, last (MiB) | 247.5 (246.2–248) | 325.5 (318.8–327) | 337.2 (330.8–341.5) | 286.7 (286.4–287.2) | 199.7 (198.4–200) |
| Committed GPU memory, highest (MiB) | 180.6 (180.5–184.5) | 96.8 (96.7–96.9) | 231.2 (225.3–231.3) | 150.2 (150.2–150.3) | 65.5 (65.5–65.5) |
| Committed GPU memory, last (MiB) | 98.1 (98.1–98.1) | 92.1 (91.6–93.4) | 112.2 (111.3–112.2) | 149.8 (149.8–150.3) | 64.8 (64.8–64.8) |

† Not stable: Slint, CPU time.

### 5 Video in the list

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Click to moving video (ms) | 360.6 (360–362.9) | 301 (294.7–302.8) | 677.9 (675–691.4) | 650.5 (643.3–655.1) | 264.8 (258.1–271.8) |
| Rest to moving video (ms) | 248.1 (246.4–249.4) | 188 (187.9–193.7) | 561.6 (559.4–564.1) | 175.9 (169.9–175.9) | 234.8 (230.4–253.4) |
| Dropped video frames | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ |
| Late video frames | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 1 (1–1) | 0 (0–0) ≈ |

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.126 (1.109–1.265) ≈ | 1.027 (0.969–1.117) ≈ | 1.479 (1.332–1.487) | 1.068 (1.052–1.109) ≈ | 1.035 (0.945–1.257) ≈ |
| CPU of the PC (%) | 6.589 (6.359–6.797) | 6.128 (5.891–6.489) | 6.263 (5.907–6.877) | 5.76 (5.745–5.98) | 4.733 (3.961–5.052) |
| CPU time (s) | — † | 1.953 (1.844–2.125) ≈ | 2.812 (2.531–2.828) | 2.031 (2–2.109) ≈ | — † |
| GPU, busiest engine (%) | 4.18 (4.1–4.34) | 2.53 (2.15–2.77) | 3.08 (2.94–3.18) | 2.31 (2.3–2.38) | 1.69 (1.09–1.88) |
| GPU, video decoder (%) | 2.87 (2.6–3.06) | 2.53 (2.15–2.77) | 1.4 (1.39–1.41) | 1.51 (1.5–1.51) | 0 (0–0) |
| Private working set, highest (MiB) | 142 (139.7–142.2) | 209.5 (208.9–211.3) | 311 (309.7–316.2) | 94.7 (94.7–94.9) | 127.7 (127.7–132.9) |
| Private working set, last (MiB) | 122.5 (121.8–123.9) | 209.5 (208.2–211.3) | 311 (309.7–316.2) | 83 (82.8–83.9) | 127.7 (127.2–127.8) |
| Private bytes, highest (MiB) | 347.7 (344.8–348.8) | 357.3 (348.6–360.3) | 633.3 (632.2–637.8) | 240.5 (240.4–241.5) | 259.4 (258.6–264.8) |
| Private bytes, last (MiB) | 297.4 (295.8–298.3) | 353.5 (348.6–356.6) | 633.3 (632.2–637.8) | 228.6 (228.4–229.9) | 259.4 (258.6–259.5) |
| Committed GPU memory, highest (MiB) | 276.7 (276.6–276.7) | 195.3 (191.3–199.9) | 446.7 (446.7–452.9) | 165.7 (165.7–165.8) | 64.4 (64.4–64.4) |
| Committed GPU memory, last (MiB) | 223.1 (219.2–225.1) | 186.3 (186.2–186.5) | 446.7 (446.7–452.9) | 165.7 (165.7–165.8) | 63.8 (63.8–63.8) |

† Not stable: Minion, CPU time; Slint, CPU time.

### 6 Full-screen video

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Click to full screen (ms) | 276.8 (276.6–280) | 266 (250.5–272.9) | 245.2 (242.6–249) | — † | 233.5 (231.8–235.3) |
| Seek (ms) | 34.51 (31.95–34.66) ≈ | 31.13 (26.05–31.27) ≈ | 52.62 (49.17–54.93) | 862.7 (862.1–895.6) | 161.8 (144.7–161.8) |
| Dropped video frames | 0 (0–0) ≈ | — † | 5 (5–5) | 0 (0–0) ≈ | 0 (0–0) ≈ |
| Late video frames | 0 (0–0) | — † | 1 (1–1) | 1 (1–1) | 1 (1–1) |

† Not stable: GPUI, Click to full screen; Electron, Dropped video frames; Electron, Late video frames.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.162 (1.009–1.244) | 0.716 (0.687–0.781) | 1.262 (1.209–1.309) | 1.162 (1.045–1.215) | 5.359 (5.33–5.594) |
| CPU of the PC (%) | 8.43 (7.954–8.488) | 8.452 (7.742–8.646) | 9.152 (8.611–9.827) | 5.693 (5.653–5.887) | 9.991 (9.973–10.68) |
| CPU time (s) | — † | 1.906 (1.828–2.078) | 3.359 (3.219–3.484) | 3.094 (2.781–3.234) | 14.27 (14.19–14.89) |
| GPU, busiest engine (%) | 3.7 (3.69–3.71) ≈ | 11.6 (10.95–11.75) | 4.27 (4.25–4.33) | 3.86 (3.84–3.88) ≈ | 7.73 (7.65–7.81) |
| GPU, video decoder (%) | 3.7 (3.69–3.71) | 11.6 (10.95–11.75) | 3.78 (3.75–3.79) | 3.16 (3.11–3.17) | 0 (0–0) |
| Private working set, highest (MiB) | 222.5 (222.2–222.6) | 259.6 (258.3–259.9) | 324.5 (321.5–326.6) | 200.3 (194.8–213.1) | 217.9 (216.5–221) |
| Private working set, last (MiB) | 145.3 (145.2–145.6) | 258.8 (257.7–259.9) | 322.6 (319.9–324.8) | 181.7 (178.6–184.3) | 137.7 (137.5–143.9) |
| Private bytes, highest (MiB) | 463.9 (463.8–464.6) | 428.4 (425.1–431.9) | 725.1 (722.4–732) | — † | 403.4 (398.3–405.8) |
| Private bytes, last (MiB) | 340.8 (339.8–342.3) | 409.6 (407–411.8) | 724.6 (722.4–731) | — † | 321.4 (321.2–330) |
| Committed GPU memory, highest (MiB) | 416.6 (416.4–416.6) | 266.9 (266.8–267) | 492.1 (489–524.6) | 355.5 (349.6–359.7) | 144.6 (144.6–144.6) |
| Committed GPU memory, last (MiB) | 288.8 (288.6–288.8) | 218 (211.2–237) | 412.4 (408.7–412.8) | 294.5 (292.3–304.5) | 106.1 (106.1–123) |

† Not stable: Minion, CPU time; GPUI, Private bytes, highest; GPUI, Private bytes, last.

### 7 Photo viewer

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Page to photo in place (ms) | 259.7 (258.9–260.3), p95 265.5 ≈ | 277.8 (276.1–278.9), p95 288.1 | 259.8 (257.8–260), p95 265.9 ≈ | 258.4 (256–259.3), p95 259.7 ≈ | 253.9 (253.7–254.9), p95 257 ≈ |
| Missed refreshes while paging | 24 (23–24) | — † | — † | 19 (19–20) | 38 (38–39) |
| Zoom at rest (ms) | 296 (290.2–296.5) | 375.5 (375.4–411.8) | 475.7 (474.4–477.9) | 248.3 (248–248.6) | 475.3 (474.9–475.4) |

† Not stable: Electron, Missed refreshes while paging; Flutter, Missed refreshes while paging.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.517 (1.51–1.532) | 0.973 (0.936–0.994) ≈ | 0.813 (0.748–0.82) ≈ | 0.792 (0.762–0.806) ≈ | 0.987 (0.878–1.052) ≈ |
| CPU of the PC (%) | — † | 6.401 (5.886–6.619) | — † | 7.657 (7.226–7.862) | 7.061 (6.851–7.171) |
| CPU time (s) | 3.266 (3.25–3.297) | 2.094 (2.016–2.141) | 1.75 (1.609–1.766) ≈ | 1.703 (1.641–1.734) ≈ | 2.125 (1.891–2.266) |
| GPU, busiest engine (%) | — † | 2.4 (2.2–2.52) | — † | 2.49 (2.4–2.57) | 1.77 (1.39–2.18) |
| GPU, video decoder (%) | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ |
| Private working set, highest (MiB) | 90.4 (86.7–91.6) | 261 (249.5–268.2) | 108.7 (105.4–113.2) | 155 (150–156.6) | 161.3 (161.1–165.8) |
| Private working set, last (MiB) | 51.4 (51.3–51.8) | 255.9 (246.8–257.2) | 101.7 (98.1–106.2) | 138.7 (136.9–140) | — † |
| Private bytes, highest (MiB) | 398.4 (388.5–400.5) | 877.2 (876.3–885.7) | 359.3 (354–360.6) | 312.7 (312.5–314.6) | 338.1 (315.8–351.7) |
| Private bytes, last (MiB) | 340.7 (340.3–341.5) | 840.8 (692.4–841.5) | 341.5 (340.8–347) | 306.4 (305.6–306.5) | 319.2 (315.8–351.7) |
| Committed GPU memory, highest (MiB) | 232.6 (230.5–232.7) | 669.6 (623.6–670.9) | 159.2 (159.1–159.9) | — † | — † |
| Committed GPU memory, last (MiB) | 207.1 (207.1–207.3) | 402.5 (325.3–404.4) | 111.1 (110.4–111.3) | 90.4 (90.4–90.4) | — † |

† Not stable: Minion, CPU of the PC; Flutter, CPU of the PC; Minion, GPU, busiest engine; Flutter, GPU, busiest engine; Slint, Private working set, last; GPUI, Committed GPU memory, highest; Slint, Committed GPU memory, highest; Slint, Committed GPU memory, last.

### 8 Voice

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Missed refreshes (%) | 0.23 (0.11–0.23) | 18.32 (17.83–18.84) | — † | 0 (0–0.11) | 3.34 (3.23–3.57) |
| Longest freeze (ms) | 12.15 (12.09–12.17) ≈ | 12.43 (12.41–36.27) ≈ | 17.97 (14.85–19.16) | 6.39 (6.29–12.05) ≈ | 10.37 (8.16–11.92) ≈ |

† Not stable: Flutter, Missed refreshes.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.667 (1.62–1.783) | 1.737 (1.527–1.775) | 2.225 (2.132–2.233) | 0.566 (0.558–0.574) | 1.085 (1–1.132) |
| CPU of the PC (%) | 4.505 (4.218–5.543) | 5.908 (5.497–6.225) | 6.047 (6.001–6.272) | 5.295 (5.062–5.458) | — † |
| CPU time (s) | 3.359 (3.266–3.594) | — † | 4.484 (4.297–4.5) | 1.141 (1.125–1.156) | 2.188 (2.016–2.281) |
| GPU, busiest engine (%) | 2.46 (2.09–2.48) | 2.05 (2.02–2.09) ≈ | 2.18 (2.14–2.35) ≈ | 3.03 (2.71–3.18) | 2.3 (2.26–2.31) |
| GPU, video decoder (%) | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ |
| Private working set, highest (MiB) | 55.5 (52.6–57) | 157.6 (157.4–158) | 105.7 (105.2–106.8) | 29.3 (29.1–29.3) | 70.1 (70–70.3) |
| Private working set, last (MiB) | 42.8 (42.7–43.3) | 156.9 (156.9–157.3) | 83 (82.7–84.1) | 28.3 (28.2–28.4) | 70 (69.8–70) |
| Private bytes, highest (MiB) | 255.7 (252.1–256.2) | 275.9 (274.7–278.1) | 294.2 (294.2–294.8) | 150.3 (150.2–150.5) | 194.8 (188.9–194.8) |
| Private bytes, last (MiB) | 211.9 (211.8–214.1) | 263 (262.5–265.9) | 272.5 (272.2–273.4) | 149.2 (149.1–149.5) | 188.5 (188.3–188.6) |
| Committed GPU memory, highest (MiB) | 91.5 (91.3–95.2) | — † | 96.7 (96.6–112.8) | 44.4 (44.4–44.4) | 56.8 (56.8–56.8) |
| Committed GPU memory, last (MiB) | 66.2 (66.2–66.4) | 36.6 (36.5–37.1) | 96.7 (96.6–96.8) | 44.4 (44.4–44.4) | 56.6 (56.6–56.6) |

† Not stable: Slint, CPU of the PC; Electron, CPU time; Electron, Committed GPU memory, highest.

### 9 Write and send

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Key to screen (ms) | 5.11 (4.89–7.44), p95 10.37 ≈ | 7.32 (6.05–8.09), p95 11.23 ≈ | 6.78 (6.63–7.6), p95 10.01 ≈ | 9.33 (9.18–9.76), p95 11.49 | 3.21 (2.97–3.28), p95 7.13 ≈ |
| Enter to new message (ms) | 10.66 (10.24–11.41) ≈ | 18.13 (13.67–33.47) | 5.28 (4.62–6.93) ≈ | 7.65 (6.14–11.78) ≈ | 5.18 (4.76–9.46) ≈ |
| Enter to empty field (ms) | 10.66 (10.24–11.41) ≈ | 18.13 (13.67–33.47) | 5.28 (4.62–6.93) ≈ | 7.65 (6.14–11.78) ≈ | 5.18 (4.76–9.46) ≈ |

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.196 (1.024–1.427) | 0.679 (0.575–0.725) | 1.381 (0.783–1.681) | 1.001 (0.886–1.093) | 1.036 (0.898–1.163) |
| CPU of the PC (%) | — † | — † | — † | 4.052 (3.867–4.385) ≈ | 3.971 (3.499–4.27) ≈ |
| CPU time (s) | — † | 0.922 (0.781–0.984) | — † | 1.359 (1.203–1.484) | 1.406 (1.219–1.578) |
| GPU, busiest engine (%) | 4.1 (3.86–4.15) | 3.94 (3.69–3.97) | — † | 2.44 (2.44–2.45) | 3.15 (2.6–3.41) |
| GPU, video decoder (%) | 2.49 (2.42–2.68) | 3.94 (3.69–3.97) | 2.43 (2.38–2.66) | 1.72 (1.71–1.74) | 0 (0–0) |
| Private working set, highest (MiB) | 98.9 (96.7–100.8) | 154.5 (152.9–161.5) | 185.3 (181.3–189.2) | 68.7 (68–76.1) | 130.4 (130.1–130.6) |
| Private working set, last (MiB) | 96 (94.2–98) | 150.5 (149.1–160.4) | 178.7 (176.8–181) | 66.2 (65.9–73.7) | 130.4 (130.1–130.6) |
| Private bytes, highest (MiB) | 297.6 (296.2–297.9) | 299.6 (297.8–300.8) | 441.8 (436.6–445.7) | 210.3 (210.3–217.4) | 256.9 (256.4–257) |
| Private bytes, last (MiB) | — † | 284.7 (274.4–292) | 435.2 (433.3–437.8) | 208 (208–215.4) | 256.9 (256.4–257) |
| Committed GPU memory, highest (MiB) | 188 (185.9–189.7) | 114.7 (110.5–118) | 231 (227–233) | 120.5 (120.5–128.5) | 61.9 (61.9–62) |
| Committed GPU memory, last (MiB) | 158.3 (155.9–159.2) | 106.4 (106.3–109.6) | 228.7 (224.7–232.3) | 120.5 (120.5–128.5) | 61.6 (61.6–61.6) |

† Not stable: Minion, CPU of the PC; Electron, CPU of the PC; Flutter, CPU of the PC; Minion, CPU time; Flutter, CPU time; Flutter, GPU, busiest engine; Minion, Private bytes, last.

### 10 Message rain

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Missed refreshes (%) | — † | 20.85 (20.74–21.38) | — † | 0.11 (0.11–0.11) | 3.72 (3.72–3.94) |
| Longest freeze while scrolling (ms) | 12.2 (12.13–12.22) ≈ | 12.48 (12.42–12.64) ≈ | 12.16 (9.39–12.46) ≈ | 6.43 (6.35–6.45) ≈ | 10.75 (9.01–12) ≈ |
| Longest time without a change, list at its end (ms) | 12 (11.03–12.6) ≈ | 11.85 (11.82–11.92) ≈ | 9.43 (6.82–12.39) ≈ | 6.43 (6.32–6.46) ≈ | 11.16 (10.13–15.22) ≈ |

† Not stable: Minion, Missed refreshes; Flutter, Missed refreshes.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 2.427 (2.353–2.603) | 2.245 (2.151–2.481) | 1.578 (1.429–1.74) | 0.661 (0.607–0.688) | 1.126 (0.93–1.153) |
| CPU of the PC (%) | 7.383 (6.849–7.591) | 6.405 (6.081–6.654) | — † | — † | 5.832 (5.536–5.913) |
| CPU time (s) | 5.625 (5.453–6.031) | 5.203 (4.984–5.75) | 3.656 (3.312–4.031) | 1.531 (1.406–1.594) | — † |
| GPU, busiest engine (%) | 2.57 (2.56–2.6) | — † | — † | 2.52 (2.45–2.69) | 2.22 (2.09–2.45) |
| GPU, video decoder (%) | 0.04 (0.03–0.04) ≈ | 0.03 (0.03–0.03) ≈ | 0.06 (0.05–0.06) ≈ | 0.03 (0.03–0.04) ≈ | 0 (0–0) ≈ |
| Private working set, highest (MiB) | 99.3 (98.8–103.3) | 225.5 (224.9–226.7) | 180.8 (179.6–181) | 169.8 (167.2–173.6) | 128.3 (128.1–128.8) |
| Private working set, last (MiB) | 88.3 (88–89.2) | 225.2 (224.6–226.5) | 119 (118.3–122.8) | 157.8 (155.6–162) | 70.7 (70.4–70.9) |
| Private bytes, highest (MiB) | 506.6 (500.3–507.2) | 396.3 (390.4–401) | 453.1 (446.3–456.4) | 356.7 (355.5–358.1) | 259.6 (259.5–260.7) |
| Private bytes, last (MiB) | 253.2 (250–254.1) | 378.6 (378.3–390) | 362.2 (356–377.6) | 352.7 (351.9–358.1) | 198.3 (197.7–199) |
| Committed GPU memory, highest (MiB) | 284 (274.2–286) | 138.4 (137.2–143.3) | 235.6 (235.4–235.6) | 174.1 (172.2–178.1) | 67.6 (67.6–67.6) |
| Committed GPU memory, last (MiB) | 94.1 (93.8–94.2) | 100.2 (99–101) | 114.2 (113.7–115.2) | 174.1 (172.2–178.1) | 64.6 (64.6–64.6) |

† Not stable: Flutter, CPU of the PC; GPUI, CPU of the PC; Slint, CPU time; Electron, GPU, busiest engine; Flutter, GPU, busiest engine.

### 11 Search

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Key to screen (ms) | 10.93 (10.61–14.32), p95 22.55 | 10.99 (10.75–11.87), p95 20.32 | 9.34 (8.69–9.66), p95 13.07 ≈ | 9.81 (8.89–10.7), p95 12.24 ≈ | 4.5 (4.5–4.62), p95 9.22 ≈ |

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 0.193 (0.11–0.276) ≈ | 0.248 (0.11–0.386) ≈ | 0.303 (0.276–0.331) ≈ | 0.138 (0.11–0.165) ≈ | 0.386 (0.22–0.386) |
| CPU of the PC (%) | — † | — † | — † | — † | — † |
| CPU time (s) | 0.109 (0.062–0.156) ≈ | 0.141 (0.062–0.219) ≈ | 0.172 (0.156–0.188) ≈ | 0.078 (0.062–0.094) ≈ | 0.219 (0.125–0.219) |
| GPU, busiest engine (%) | 0.4 (0.37–0.51) ≈ | 0.3 (0.3–0.38) ≈ | 0.59 (0.56–1.11) | 0.42 (0.41–0.44) ≈ | 0.41 (0.39–0.46) ≈ |
| GPU, video decoder (%) | 0.21 (0.17–0.29) | 0.3 (0.3–0.38) | 0.29 (0.27–0.3) | 0.26 (0.26–0.28) | 0 (0–0) |
| Private working set, highest (MiB) | 103.6 (102.9–104.2) | 155.6 (154.2–158.6) | 182 (181.3–182.7) | 70 (69.1–70.2) | — † |
| Private working set, last (MiB) | 100.7 (100.2–102.1) | 155.6 (153.1–158.6) | 181.9 (181–182.6) | 68.7 (68.6–68.8) | — † |
| Private bytes, highest (MiB) | 271.4 (270.9–272.2) | 303.8 (300.8–305.5) | 438.7 (437.5–439.1) | 212.1 (211.7–214.5) | — † |
| Private bytes, last (MiB) | 267.8 (266.7–268) | 286.2 (277.9–297.5) | 436.8 (435.8–437.7) | 210.9 (210.8–212.9) | — † |
| Committed GPU memory, highest (MiB) | 155.6 (155.6–155.6) | 98.2 (98.2–98.2) | 223.7 (223.6–223.8) | 121.1 (121.1–121.1) | 64.2 (64.2–64.2) |
| Committed GPU memory, last (MiB) | 155.6 (155.6–155.6) | 98.2 (98.2–98.2) | 223.7 (223.6–223.8) | 121.1 (121.1–121.1) | 63.6 (63.6–63.6) |

† Not stable: Minion, CPU of the PC; Electron, CPU of the PC; Flutter, CPU of the PC; GPUI, CPU of the PC; Slint, CPU of the PC; Slint, Private working set, highest; Slint, Private working set, last; Slint, Private bytes, highest; Slint, Private bytes, last.

### 12a Theme

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Click to first change (ms) | 47.33 (47.18–47.37) | 48.42 (47.74–59.51) | 41.17 (39.77–41.97) ≈ | 44.2 (43.38–44.39) ≈ | 39.32 (38.95–39.53) ≈ |
| Click to new theme (ms) | 51.25 (49.02–53.7) | 48.61 (48.42–60.41) | 241 (240.8–241.8) | 44.2 (43.38–44.39) ≈ | 39.32 (38.95–39.53) ≈ |

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 0.266 (0.177–0.472) ≈ | 0.177 (0.147–0.265) ≈ | 0.679 (0.59–1.003) | 0.118 (0.059–0.147) ≈ | 0.266 (0.236–0.295) ≈ |
| CPU of the PC (%) | — † | — † | — † | — † | — † |
| CPU time (s) | 0.141 (0.094–0.25) ≈ | 0.094 (0.078–0.141) ≈ | 0.359 (0.312–0.531) | 0.062 (0.031–0.078) ≈ | 0.141 (0.125–0.156) ≈ |
| GPU, busiest engine (%) | 0.72 (0.71–0.89) | 0.31 (0.3–0.31) ≈ | 1.15 (1.07–1.21) | 0.32 (0.28–0.34) ≈ | 2.44 (2.42–2.52) |
| GPU, video decoder (%) | 0.25 (0.24–0.3) | 0.12 (0.12–0.14) ≈ | 0.34 (0.28–0.38) | 0.12 (0.08–0.14) ≈ | 0 (0–0) ≈ |
| Private working set, highest (MiB) | 96.4 (96.2–97) | 154.8 (154.7–155.9) | 183.8 (181.3–185.9) | 67.5 (67.3–71.3) | 76.6 (76.5–77) |
| Private working set, last (MiB) | 95.2 (95.2–95.3) | 152.1 (151–155.4) | 181.4 (178.1–182.3) | 67.4 (67.3–71.3) | 76.6 (76.5–77) |
| Private bytes, highest (MiB) | 295.3 (294.7–297.6) | 310.3 (308.2–312.3) | 483.3 (481.2–487) | 209.2 (208.9–213.1) | 218.8 (218.6–219.6) |
| Private bytes, last (MiB) | 295.3 (294.7–297) | 296.6 (277–300.8) | 483.3 (478.4–483.6) | 209.2 (208.8–213.1) | 218.8 (218.6–219.6) |
| Committed GPU memory, highest (MiB) | 185.1 (185–185.3) | 109.4 (105.1–109.5) | 258.6 (254.4–258.7) | 120.6 (120.4–124.6) | 78.7 (78.7–78.7) |
| Committed GPU memory, last (MiB) | 155.4 (155.3–155.5) | 104.4 (104.3–104.4) | 228.1 (223.9–229.1) | 120.6 (120.4–124.6) | 78.7 (78.7–78.7) |

† Not stable: Minion, CPU of the PC; Electron, CPU of the PC; Flutter, CPU of the PC; GPUI, CPU of the PC; Slint, CPU of the PC.

### 12b Menu

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Click to first change (ms) | 48.41 (47.06–48.49) | 41.98 (41.53–44.5) | 13.97 (11.52–14.62) | 14.25 (14.23–14.5) | 2.25 (2.08–6.91) |
| Menu open (ms) | 189.7 (187.8–189.9) | 187.3 (187–190.1) | 161.2 (161.1–162.2) | 159.8 (159.7–160.1) | 2.25 (2.08–6.91) |
| Menu closed (ms) | 139.8 (139.4–141.5) | 110.2 (109.2–110.4) ≈ | 110.8 (109.4–112.5) | 110.8 (110.4–111.2) | 104.4 (102.8–104.7) ≈ |

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.075 (0.959–1.122) | 0.561 (0.561–0.935) | — † | 1.05 (1.028–1.098) | 1.005 (0.888–1.029) |
| CPU of the PC (%) | — † | — † | — † | — † | 4.349 (3.389–4.767) |
| CPU time (s) | 0.719 (0.641–0.75) ≈ | — † | — † | 0.703 (0.688–0.734) ≈ | 0.672 (0.594–0.688) ≈ |
| GPU, busiest engine (%) | 2.2 (2.18–2.35) ≈ | 2.24 (2.01–2.27) ≈ | 3.12 (3.1–3.15) | 2.42 (2.41–2.42) | 2.13 (2.09–2.38) ≈ |
| GPU, video decoder (%) | 1.59 (1.58–1.6) | 2.24 (2.01–2.27) | 1.73 (1.71–1.76) | 1.59 (1.58–1.6) | 0 (0–0) |
| Private working set, highest (MiB) | 95.8 (95.7–96.5) | 153.8 (153.2–154.1) | 183 (180.5–187.6) | 69.1 (68.7–69.1) | 129.2 (128.7–129.4) |
| Private working set, last (MiB) | 93.1 (93.1–93.3) | 152.7 (151.9–153.6) | 178.7 (175.8–184) | 67.9 (67.9–68.1) | 129.2 (128.7–129.4) |
| Private bytes, highest (MiB) | 294.1 (294–294.9) | 300.8 (299.2–308.6) | 470.2 (469.4–483.3) | 211.3 (210.7–211.3) | 257.4 (256–257.5) |
| Private bytes, last (MiB) | 262.2 (261.4–289.2) | 276.8 (273.4–283.7) | 465.6 (464.1–478.6) | 209.9 (209.8–210.1) | 257.4 (256–257.5) |
| Committed GPU memory, highest (MiB) | 179.1 (179–179.1) | — † | 247.6 (243.5–250.8) | 120.6 (120.5–120.6) | 62.6 (62.6–62.6) |
| Committed GPU memory, last (MiB) | 155.4 (155.2–155.4) | — † | 226.8 (223.2–230.8) | 120.6 (120.5–120.6) | 62.2 (62.2–62.2) |

† Not stable: Flutter, CPU of the app; Minion, CPU of the PC; Electron, CPU of the PC; Flutter, CPU of the PC; GPUI, CPU of the PC; Electron, CPU time; Flutter, CPU time; Electron, Committed GPU memory, highest; Electron, Committed GPU memory, last.

### 12c Settings

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Click to first change (ms) | 48.67 (48.66–50.96), p95 55.09 | 41.67 (41.24–42.89), p95 303.7 ≈ | 46.05 (43.73–46.85), p95 53.08 ≈ | 46.34 (44.43–48.62), p95 54.62 | 40.03 (39.6–43.02), p95 45.31 ≈ |
| At rest (ms) | 244.3 (241.6–246.8), p95 251.3 | 240 (237.9–240.6), p95 448.9 | 240 (237.4–240.7), p95 243.1 | 240.2 (238.4–242.3), p95 248.5 | 136.2 (135.4–137.5), p95 235.2 |
| Missed refreshes | 6 (6–6) ≈ | 7 (7–7) | 8 (8–12) | 6 (6–6) ≈ | 66 (66–68) |

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 0.325 (0.191–0.344) ≈ | 0.268 (0.172–0.344) ≈ | 0.44 (0.421–0.459) | 0.134 (0.115–0.172) ≈ | 0.249 (0.191–0.306) ≈ |
| CPU of the PC (%) | — † | 2.046 (1.759–2.755) ≈ | 2.219 (1.989–2.736) ≈ | — † | — † |
| CPU time (s) | 0.266 (0.156–0.281) | 0.219 (0.141–0.281) | 0.359 (0.344–0.375) | 0.109 (0.094–0.141) ≈ | 0.203 (0.156–0.25) ≈ |
| GPU, busiest engine (%) | 0.71 (0.69–0.79) | 0.43 (0.41–0.44) ≈ | 0.82 (0.8–0.87) | 0.46 (0.43–0.46) ≈ | 1.18 (1.14–1.18) |
| GPU, video decoder (%) | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ | 0 (0–0) ≈ |
| Private working set, highest (MiB) | 48.1 (47.9–48.3) | 98.8 (98–99.3) | 78.6 (78.4–78.7) | 26.2 (25.9–26.3) | 67 (66.8–67) |
| Private working set, last (MiB) | 47.8 (47.4–48) | 98.8 (98–99.3) | 77.2 (75.8–77.2) | 25.4 (25.3–25.5) | 67 (66.8–67) |
| Private bytes, highest (MiB) | 221.4 (221.2–221.6) | 199.3 (199.2–200.2) | 318.8 (301.3–331.4) | 141.6 (141.4–143.1) | 207.6 (204.3–211.6) |
| Private bytes, last (MiB) | 221.1 (220.7–221.3) | 199.3 (199.2–200.2) | 313.3 (300.3–317.6) | 140.7 (140.5–141.6) | 207.6 (204.3–211.6) |
| Committed GPU memory, highest (MiB) | 90.7 (90.7–90.8) | 50.4 (50.1–50.4) | 109.1 (109–109.2) | 39.8 (39.6–40) | 74.1 (74.1–74.1) |
| Committed GPU memory, last (MiB) | 90.7 (90.7–90.8) | 50.4 (50.1–50.4) | 106.1 (104.9–106.4) | 39.4 (39.4–39.4) | 69.9 (69.9–69.9) |

† Not stable: Minion, CPU of the PC; GPUI, CPU of the PC; Slint, CPU of the PC.

### 12d Resize

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| Missed refreshes | 1 (1–2) | 0 (0–0) ≈ | 1 (0–1) | 0 (0–0) ≈ | — † |
| Longest freeze (ms) | 9.49 (7.36–11.88) ≈ | 7.01 (6.88–7.03) ≈ | 8.71 (6.97–12.43) ≈ | 6.68 (6.67–15.04) ≈ | 8.86 (7.43–12.24) ≈ |

† Not stable: Slint, Missed refreshes.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 3.503 (3.442–3.744) | 3.735 (3.676–3.736) | 2.718 (2.445–2.868) | 3.404 (2.952–3.525) | 3.05 (3.05–3.411) |
| CPU of the PC (%) | 10.21 (9.844–10.72) | — † | 7.881 (7.366–9.54) | — † | 9.089 (8.875–9.572) |
| CPU time (s) | 1.812 (1.781–1.938) | 1.938 (1.906–1.938) | 1.406 (1.266–1.484) | 1.766 (1.531–1.828) | 1.578 (1.578–1.766) |
| GPU, busiest engine (%) | 2.84 (2.66–2.89) | 2.03 (1.99–2.03) ≈ | 3.78 (3.64–3.95) | 3.2 (3.17–3.21) | 1.94 (1.93–2.15) ≈ |
| GPU, video decoder (%) | 1.51 (1.29–1.53) | 1.28 (1.28–1.31) | 1.66 (1.64–1.66) | 1.54 (1.54–1.58) | 0 (0–0) |
| Private working set, highest (MiB) | 105.3 (101.9–105.4) | 197.2 (191.2–204.6) | 181.1 (179.5–185.4) | 73.6 (72.9–73.7) | 128.2 (128.2–128.5) |
| Private working set, last (MiB) | 102.2 (98.7–102.5) | 197.2 (191.2–204.6) | 172.2 (172–175.4) | 72.5 (71.7–72.7) | 128.2 (128.2–128.5) |
| Private bytes, highest (MiB) | 648.8 (636.3–655.1) | 337.9 (336.9–338.7) | 861.2 (850.9–879.6) | 282.6 (277–286.7) | 260.3 (260.3–260.7) |
| Private bytes, last (MiB) | — † | 320.5 (317–325.3) | 683.5 (678.1–686.2) | 281.6 (275.9–285.5) | 260.3 (260.3–260.7) |
| Committed GPU memory, highest (MiB) | 329 (324.9–337.7) | 114.1 (112–123.8) | 496.7 (491.1–523.4) | 157.6 (151–157.8) | 61.6 (61.6–61.6) |
| Committed GPU memory, last (MiB) | 159.1 (155.2–162.9) | 102 (99.3–103.9) | 228.2 (224.9–231.4) | 120.5 (120.5–120.6) | 61.6 (61.6–61.6) |

† Not stable: Electron, CPU of the PC; GPUI, CPU of the PC; Minion, Private bytes, last.

### 13 Long use

Rounds: 1. Too few to say whether the values are stable.

| | Minion | Electron | Flutter | GPUI | Slint |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 1.122 | 0.968 | 1.067 | 0.735 | 1.195 |
| CPU of the PC (%) | 5.409 | 4.857 | 5.68 | 5.104 | 5.482 |
| CPU time (s) | 44.69 | 38.58 | 42.53 | 29.33 | 47.61 |
| GPU, busiest engine (%) | 3.1 | 2.66 | 2.18 ≈ | 2.09 ≈ | 2.4 |
| GPU, video decoder (%) | 1.84 | 2.07 | 0.72 | 0.69 | 0 |
| Private working set, highest (MiB) | 197.4 | 398.8 | 385.1 | 383.9 | 239.7 |
| Private working set, last (MiB) | 69.8 | 305.3 | 164.5 | 265.3 | 238.1 |
| Private bytes, highest (MiB) | 744.1 | 1036 | 952 | 751.3 | 423.9 |
| Private bytes, last (MiB) | 314.9 | 453.6 | 404.1 | 469.8 | 400.6 |
| Committed GPU memory, highest (MiB) | 427.3 | 695.8 | 557.9 | 408.1 | 193.7 |
| Committed GPU memory, last (MiB) | 144 | 129.3 | 137.7 | 253.5 | 82.3 |
<!-- /chat -->

# Chat app on Android

December 31, 2026 and January 1, 2027. The same [specification](../chat/spec.md) in four versions on a Xiaomi 2107113SR with Android 14,
1080 × 2400 px at 120 Hz. [How it is measured](../chat/measuring.md#android) · [Raw values](../results/android/chat)

| Version | Framework | Source |
| --- | --- | --- |
| Minion, scenarios 1a and 2 | Built from runtime `a7ac2582`, React 19.3.1 | [chat-minion](../apps/android/chat-minion) |
| Minion, scenarios 3 and 10 | Built from runtime `7c7f19e6`, React 19.3.1 | [chat-minion](../apps/android/chat-minion) at `c668f4c` |
| Flutter | Flutter | [chat-flutter](../apps/android/chat-flutter) |
| React Native | React Native 0.88.1, React 19.3.0 | [chat-rn](../apps/android/chat-rn) |
| NitroUI | NitroUI 0.8.0, React 19.3.0 | [chat-nitro-ui](../apps/android/chat-nitro-ui) |

The SHA-256 of each measured APK is in [device.json](../results/android/chat/device.json).

**Not compared on Android:** return (1b), history (4), both video scenarios (5, 6), photo viewer (7), voice (8), write and
send (9), search (11), theme, menu and settings (12) and long use (13). Only Minion ran some of them, once, see below.

**Three sessions.** Flutter, React Native and NitroUI ran from 19:12 to 19:39. An earlier build of Minion ran with them
and missed 22, 25 and 30 refreshes in the chat list. Its runtime was then changed, and the new build ran alone from
21:26 to 21:37, about two hours later. The battery was at 13–14% and 34–35 °C in the first session and at 14–15% and
34–36 °C in the second. The thermal status was 0 in both. So the order of the apps was not mixed for Minion.

On January 1, 2027, from 02:50 to 03:05, a newer build of Minion ran alone, with the battery at 77% and 33–35 °C and thermal status 0.
Scenario 10 ran three times, the last two rounds 9 minutes after the first. Everything else ran once. The tables take scenarios 3 and 10
from this session, because the older values had one round as well. Scenarios 1a and 2 keep the three rounds of December 31.

**The newer build, one round each.** No other app was measured with it, and one round says nothing about the spread. Its cold start was
slower than the middle value in the table, its chat list was smoother. [Files](../results/android/chat/other/minion-2027-01-01)

| Scenario | Times | CPU of the app (%) | PSS at the end (MiB) |
| --- | --- | ---: | ---: |
| 1a Cold start | First frame 362.7 ms, last change 733.7 ms | | |
| 2 Chat list | Missed refreshes 0%, longest freeze 8.44 ms | 6.503 | 151.4 |
| 4 History | Missed refreshes 0.09%, longest freeze 16.5 ms | 9.339 | 227.5 |
| 5 Video in the list | Missed refreshes 1.11%, longest freeze 16.49 ms, longest time without a frame while a clip plays 24.75 ms | 4.803 | 249.8 |
| 8 Voice | Missed refreshes 0%, longest freeze 8.41 ms | 6.531 | 156.6 |
| 9 Write and send | Send to first frame 70.33 ms, the driver saw no frame for the keys | 3.292 | 229.5 |
| 12a Theme | Tap to first frame 29.69 ms, tap to quiet screen 62.43 ms | 0.27 | 140.5 |

**Check runs of the chat list.** All files are in [other](../results/android/chat/other).

| Series | Rounds | Missed refreshes | Longest freeze (ms) |
| --- | ---: | --- | --- |
| Flutter, 19:12 session, in the table | 3 | 3, 2, 2 | 24.66, 24.74, 24.75 |
| Flutter, repeated at 21:07 | 1 | 1 | 16.49 |
| Minion, series before | 3 | 3, 2, 5 | 16.53, 24.78, 32.96 |
| Minion, in the table | 3 | 1, 0, 1 | 16.52, 8.58, 16.49 |
| Minion, series after | 3 | 2, 1, 2 | 16.53, 16.54, 16.53 |

All nine runs of Minion are from December 31 and use the same APK. The series in the table is the best of the three. It is the one in which
CPU and memory were measured too. Over all nine runs the middle value is 2 missed refreshes, the same as Flutter
in the table. So the chat list does not show that Minion is smoother than Flutter. In the repeated run Flutter used 4.13% CPU
and 130 MiB PSS, close to its values in the table. Minion used 6.80% and 162.3 MiB.

**One round (¹).** Minion ran scenario 3 once, so these values are not ranked.

**Message rain got worse.** On December 31 Minion ran scenario 10 once and missed no refresh, with a longest freeze of 8.66 ms. On January 1
it missed 5, 0 and 3 refreshes, with a longest freeze of 41.31, 8.44 and 24.74 ms. Its CPU went from 15.21 to 12.04%. The
older files are in [other](../results/android/chat/other/minion-2026-12-31).

**Corrected: the longest freeze in scenario 3.** The first version of this page gave 206 ms for Minion, 74 ms for React Native and
no stable value for Flutter and NitroUI. Most of all for Minion and NitroUI, it counted time in which the picture stands still after the
new screen has arrived, until the first video starts. Now only gaps that begin while the screen moves in count.
[More](../chat/measuring.md#android)

**Distance.** The swipes are the same, the scrolling of the frameworks is not. In scenario 2 the list of React Native and
NitroUI ends 11,016 dp further down, that of Flutter 15,120 dp and that of Minion 14,904 dp (middle values). React Native and
NitroUI use the scroller of the phone. The apps also ask the server for a different number of images in
that run: Minion about 355, React Native and NitroUI about 260, Flutter 195. So CPU and memory do not compare the same work.

**NitroUI in scenario 10.** The server had no open WebSocket from this app, so no message arrived. The cause is not
proven. The likely one is in our app and not in NitroUI: the app keeps no reference to its socket after the start, and
`nitro-networking` closes a socket when the garbage collector removes it. This is no result about NitroUI.

<!-- chat-android -->
Middle value of the runs, smallest and largest in brackets. Lower is better.
≈ is a tie with the lowest value of the line. † is a value that was not stable between rounds two and three.

### 1a Cold start

| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| First frame (ms) | 333 (312.2–367.5) | 361.1 (337.2–390.2) | 359.4 (347.2–385.5) | 321.6 (312.5–424.6) |
| Last change (ms) | 704 (674.9–713.6) | 674.4 (662.2–675.5) | 755.1 (726.4–789.3) | 841 (823.6–935.6) |

### 2 Chat list

| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| Missed refreshes (%) | 0.12 (0–0.12) ≈ | 0.23 (0.23–0.35) ≈ | 0.12 (0.12–0.23) ≈ | 0.35 (0.23–0.58) |
| Longest freeze (ms) | 16.49 (8.58–16.52) ≈ | 24.74 (24.66–24.75) ≈ | 16.5 (16.47–16.5) ≈ | 16.55 (16.54–24.71) ≈ |

| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 6.798 (6.202–6.951) | 4.204 (3.992–4.338) | 10.99 (10.46–11.38) | 7.455 (7.108–7.65) |
| CPU of the phone (%) | 19.18 (17.79–31.86) | 19.97 (19.43–21.52) | — † | 22.76 (21.58–24.41) |
| CPU time (s) | 5.69 (5.19–5.82) | 3.52 (3.34–3.63) | 9.2 (8.75–9.54) | 6.24 (5.95–6.41) |
| PSS at the end (MiB) | 162.3 (153.2–166) | 130 (127.8–134.6) | 227.7 (226.8–233.3) | 207.2 (205.3–217.1) |
| Private dirty at the end (MiB) | 128.5 (119.3–129.6) | 105.6 (103.2–106.1) | 177.4 (177.2–178.7) | 182.7 (179.7–183.2) |

† Not stable: React Native, CPU of the phone.

### 3 Open chat

| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| Tap to first frame (ms) | 54.48 ¹ | 59.72 (57.23–69.89) ≈ | 56.34 (49.88–61.36) ≈ | 77.7 (74.45–81.61) |
| Missed refreshes while it opens | 5 ¹ | — † | 21 (20–21) | 6 (5–6) |
| Longest freeze while it opens (ms) | 24.79 ¹ | — † | 74.22 (57.68–74.22) | 32.99 (32.99–33) |

† Not stable: Flutter, Missed refreshes while it opens; Flutter, Longest freeze while it opens.

¹ is one round only, so it has no median and is not ranked.

| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 3.604 ¹ | 5.688 (5.378–5.723) | 6.783 (6.351–6.973) | 5.144 (4.908–5.199) |
| CPU of the phone (%) | 18.76 ¹ | 21.68 (21.64–22.48) | — † | 23.32 (21.07–24.17) |
| CPU time (s) | 1.32 ¹ | 2.09 (1.97–2.1) | 2.49 (2.33–2.56) | 1.89 (1.8–1.91) |
| PSS at the end (MiB) | 189.9 ¹ | 198.2 (186.8–201.6) | 247.3 (243.9–250.6) | 186.8 (185.3–191.3) |
| Private dirty at the end (MiB) | 147.4 ¹ | 146.7 (146.2–147.4) | 180.8 (180.5–181.1) | 152.1 (151.6–153.3) |

† Not stable: React Native, CPU of the phone.

¹ is one round only, so it has no median and is not ranked.

### 10 Message rain

| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| Missed refreshes (%) | 0.92 (0–1.53) | 0 (0–0) | — † | — |
| Longest freeze (ms) | 24.74 (8.44–41.31) | 8.42 (8.36–9.67) | — † | — |

† Not stable: React Native, Missed refreshes; React Native, Longest freeze.

- NitroUI, scenario 10: its WebSocket does not connect, so no streamed message arrives

| | Minion | Flutter | React Native | NitroUI |
| --- | ---: | ---: | ---: | ---: |
| CPU of the app (%) | 12.04 (11.59–12.42) | 5.574 (5.51–6.311) | 19.1 (18.8–19.16) | — |
| CPU of the phone (%) | 26.3 (25.8–30.95) | 20.24 (19.12–22.66) | 38.56 (38.27–38.95) | — |
| CPU time (s) | 11.38 (10.98–11.75) | 5.26 (5.2–5.98) | 18.08 (17.73–18.13) | — |
| PSS at the end (MiB) | 241.3 (227.1–262.6) | 147.5 (144.7–150.6) | 515.7 (512.5–560.1) | — |
| Private dirty at the end (MiB) | 207.8 (184.8–224.9) | 118.1 (117.3–119.8) | 447.8 (445.2–495) | — |

- NitroUI, scenario 10: its WebSocket does not connect, so no streamed message arrives
<!-- /chat-android -->
