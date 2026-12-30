# Chat app with Minion

Written from [the specification](../../../chat/spec.md). Every part comes from `minion-js`, there
is no other library besides React.

| Part | Used for |
| --- | --- |
| `VirtualizedList`, `ScrollView` | Chat list, messages, search results |
| `Image` | Avatars, photos, posters, animated WebP stickers (the files themselves, not `sheet`) |
| `VideoView`, `minion-js/video` | Videos in the list and in full screen (Media Foundation) |
| `minion-js/audio` | Voice messages |
| `minion-js/motion` | All animations |
| `Zoomable` | Zoom and drag in the photo viewer |
| `ContextMenu` | Menu of a message |
| `minion-js/router` | Chats |
| `minion-js/window`, `minion-js/clipboard` | Full screen, Copy |
| `@iconify-json/mdi` 1.2.3 | Icons, packed at build time |

## Defaults that were kept

- Wheel: whole notches move with a spring of 110 ms, smaller steps in a straight line over 120 ms.
- Decoded images: the cache has no setting. Its size follows the memory of the PC, 32 to 64 MiB for
  images that are not on screen. Images on screen are not counted.
- Images are decoded at the size they are shown.

## What Minion does differently

- A single line that is too long ends after a whole word, so "…" can come earlier than elsewhere.
- `Zoomable` also zooms on a wheel without Ctrl. The app holds these events back in `onWheel`.
- Text that wraps shrinks to its longest line. The app measures the text to keep bubbles wide.
