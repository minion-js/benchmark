# Chat app in Minion

Follows the [specification](../../../chat/spec.md). Data comes from `scripts/chat/generate.mjs`.
Needs the `minion-js` folder beside this repository, see the link in `package.json`.

```powershell
pnpm install
pnpm run data <data folder>
pnpm run setup
pnpm run build
```

Build with `PUBLIC_SILENT=1` for every test run and every picture. The film, the videos in the list
and the voice messages then play with volume 0. Leave it out only when a run needs sound.
Volume 0 alone is not enough, so these runs also need the silent copy of the data, see the
specification.

Every part comes from `minion-js`. There is no other library besides React 19.3.1.

| Part                                      | Used for                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------ |
| `VirtualizedList`, `ScrollView`           | Chat list, messages, search results                                                  |
| `Image`                                   | Avatars, photos, posters, animated WebP stickers (the files themselves, not `sheet`) |
| `VideoView`, `minion-js/video`            | Videos in the list and in full screen (Media Foundation)                             |
| `minion-js/audio`                         | Voice messages                                                                       |
| `minion-js/motion`                        | All animations                                                                       |
| `Zoomable`                                | Zoom and drag in the photo viewer                                                    |
| `ContextMenu`                             | Menu of a message                                                                    |
| `minion-js/router`                        | Chats                                                                                |
| `minion-js/window`, `minion-js/clipboard` | Full screen, Copy                                                                    |
| `@iconify-json/mdi` 1.2.3                 | Icons, packed at build time                                                          |

## Defaults that were kept

- Wheel: whole notches move with a spring of 110 ms, smaller steps in a straight line over 120 ms.
- Images are decoded at the size they are shown, larger ones again when they are zoomed.
- The limit of 96 MiB in the specification has no setting here. Minion keeps images that left the
  screen in a cache of 1/256 of the memory of the PC, at least 32 and at most 64 MiB. A PC with
  16 GB or more gets 64 MiB. Images on screen are not counted.
- Scroll bars lie over the content and take no space.

## What Minion does differently

- `Zoomable` also zooms on a wheel without Ctrl. The app holds these events back in `onWheel`.
- Text that wraps shrinks to its longest line. The app measures the text to keep bubbles wide.
