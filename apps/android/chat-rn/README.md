# Chat app in React Native for Android

Follows the [specification](../../../chat/spec.md). React Native 0.88.1 with Hermes and the new
architecture, as in [`apps/android/rn`](../rn).

```powershell
npm ci
npm run data <data folder>
cd android
./gradlew :app:assembleRelease -Psilent
```

Build with `-Psilent` for every test run and every picture, and use the silent copy of the data.
Videos and voice messages then play muted, with volume 0. Leave it out only when a run needs sound.
The app reads from `http://127.0.0.1:8787`, so the phone needs `adb reverse tcp:8787 tcp:8787`.
The release build is signed with the debug key. On Windows, build from a short path such as `D:\crn`:
CMake fails here when a path is longer than 260 characters.

| Library                                                  | Used for                                               |
| -------------------------------------------------------- | ------------------------------------------------------ |
| `Image` of React Native (Fresco), `animated-webp` 3.7.0  | Avatars, photos, posters, stickers (the animated WebP) |
| `@shopify/flash-list` 2.3.3                              | Chat list, messages, search results                    |
| `react-native-video` 6.20.0 with Media3 1.11.0           | Videos and voice messages                              |
| `react-native-teleport` 1.3.0                            | Moves the running video to full screen and back        |
| `react-native-reanimated` 4.9.0, `react-native-worklets` | Animations                                             |
| `react-native-gesture-handler` 3.5.2                     | Long press, and swipe, pinch and double tap on photos  |
| `react-native-keyboard-controller` 1.25.1                | Composer and messages move in step with the keyboard   |
| `@react-navigation/stack` 7.13.0, `react-native-screens` | Pages with the transition of the specification         |
| `react-native-safe-area-context` 5.11.1                  | System bars                                            |
| `react-native-svg` 15.16.2, `@mdi/js` 7.4.47             | Icons, waves                                           |
| `@react-native-clipboard/clipboard` 1.17.2               | Copy                                                   |

`ChatHostModule.kt` belongs to the app. It reads the packaged messages, hides the navigation bar and
tells the app whether the build is silent. React Native has no part for these.

## Defaults that were kept

- `FlashList` builds 250 dp of extra rows on each side.
- Images are decoded near the size they are shown. A zoomed photo is decoded again at the size of
  the file.
- Fresco sets the limit of decoded images itself, from the memory of the phone. The limit of 96 MiB
  in the specification is not set. The disk cache is off.
