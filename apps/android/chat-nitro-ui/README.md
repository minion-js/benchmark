# Chat app in NitroUI for Android

Follows the [specification](../../../chat/spec.md). Sizes, colours and texts are those of
[`chat-minion`](../chat-minion/README.md). Needs Bun, JDK 17, Android SDK 36, NDK 29.0.14206865 and
CMake 3.22.1.

```powershell
bun install
bun run data <data folder>
bun x nitro-ui android --build-only --release --abi arm64-v8a --env-file silent.env
```

`silent.env` sets `NITRO_PUBLIC_SILENT=1`, which compiles the volume 0 into the app. Use it for
every test run and every picture, together with the silent copy of the data. Leave `--env-file` out
for a build with sound. The app reads from `http://127.0.0.1:8787`, so the phone needs
`adb reverse tcp:8787 tcp:8787`. The release build is signed with the debug key. On Windows, CMake
needs a short path to the project, for example `D:\n9\app`.

## Libraries

| Library                     | For                                              |
| --------------------------- | ------------------------------------------------ |
| `nitro-ui-renderer` 0.8.0   | Views, text, images, lists, text input, gestures |
| `nitro-ui-navigation` 0.8.0 | Back gesture and button                          |
| `nitro-networking` 0.8.0    | `fetch` and the WebSocket                        |
| `nitro-ui-cli` 0.8.0        | Build                                            |
| React 19.3.0                |                                                  |
| Media3 ExoPlayer 1.11.0     | Videos and voice messages                        |

NitroUI has no component for video or sound. `Modules/ChatKit` is a native module of this app that
connects ExoPlayer to it. The module also reads the message files, copies text, sets the system
bars, styles the text input, colours a pressed row and scrolls a list, because NitroUI has no
function for these.

## What is left out

- Zooming with two fingers. NitroUI has no pinch gesture. A double tap zooms, one finger moves the
  zoomed photo.
- The preview of the back gesture.

## What NitroUI does differently

- Stickers draw the frames of `sheet`. NitroUI shows only the first frame of an animated WebP.
- The stack of `nitro-ui-navigation` can only fade on Android. The app moves its two pages itself.
- NitroUI has four fixed curves. The curve of the specification is computed in JavaScript, which
  runs on the main thread.
- The request of a photo that scrolls out of view is not cancelled.
- An excerpt in the search is a row of several texts, because a `Text` has one style.
- The accessibility labels are missing. NitroUI has no property for them.
