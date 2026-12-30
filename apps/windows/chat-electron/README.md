# Chat app in Electron

Follows the [specification](../../../chat/spec.md). Data comes from `scripts/chat/generate.mjs`.

```powershell
pnpm install
node scripts/package.mjs <data folder> <output folder> <folder with electron-v45.8.2-win32-x64.zip>
```

`BENCH_X` and `BENCH_Y` set the window position. The window then opens without the focus.
Set `BENCH_SILENT=1` for every test run and every picture. Chromium then plays no sound.

| Library                 | Version | Why                                          | Covers                              |
| ----------------------- | ------- | -------------------------------------------- | ----------------------------------- |
| Electron                | 45.8.2  | Same version as the other test               | Window, video, audio, images, input |
| React                   | 19.3.1  | Most used UI library in Electron apps        | Interface                           |
| @tanstack/react-virtual | 3.15.5  | Rows of different heights, end-anchored mode | Chat list, messages, search results |
| lucide-react            | 1.96.0  | Line icons                                   | Icons                               |

- Wheel scrolling is Chromium's own smooth scrolling, scroll bars are its default ones.
- Chromium has no setting for its decoded image cache. The app keeps references to at most 96 MiB
  of images, counted in full size, so that Chromium can reuse them. Chromium picks the decoding size.
- A video whose row was removed shows its poster again and continues from its position when it is chosen.
- A release build has no development code. It is packed as ASAR, with Electron's fuses for Node set.
