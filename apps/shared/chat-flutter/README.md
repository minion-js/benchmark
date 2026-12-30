# Chat app in Flutter

Follows the [specification](../../../chat/spec.md). Data comes from `scripts/chat/generate.mjs`.

This package holds the whole app. `apps/windows/chat-flutter` and `apps/android/chat-flutter` are
the two apps. They hold their runner and what only one platform needs, and each builds on its own.

Built with Flutter 3.50.0 (Dart 3.14.0). Copy the data first, once for both apps:

```powershell
cd apps/shared/chat-flutter
dart run tool/data.dart <data folder>
```

```powershell
cd apps/windows/chat-flutter
flutter build windows --release
```

```powershell
cd apps/android/chat-flutter
flutter build apk --release --target-platform android-arm64
```

## Test runs

- Windows: `BENCH_X` and `BENCH_Y` set the window position. The window then opens without the focus.
  Set `BENCH_SILENT=1` for every test run and every picture.
- Android: build with `--dart-define=SILENT=true`.

Video and voice then play with volume 0. These runs also use the silent copy of the data, see the
specification.

## Libraries

| Library                                                              | Version       | Why                                                       | Covers                                                                             |
| -------------------------------------------------------------------- | ------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Flutter                                                              | 3.50.0        | Its own lists, images and animations                      | Lists, `Image.network`, `PageView`, `InteractiveViewer`, routes, animated WebP     |
| material_ui                                                          | 1.11.1        | The Material package of the Flutter team                  | App, theme, text fields, radio buttons, icons                                      |
| video_player                                                         | 2.14.1        | Recommended by the Flutter documentation                  | Videos. Uses ExoPlayer on Android                                                  |
| video_player_media_kit with media_kit and media_kit_libs_windows_video | 2.0.0, 1.2.6 and 1.0.11 | video_player has no Windows part. media_kit is the most used one with its own decoder (libmpv) | Videos on Windows |
| audioplayers                                                         | 6.8.1         | Most used audio library that supports both platforms      | Voice messages                                                                     |
| window_manager                                                       | 0.7.2         | Most used one                                             | Full screen on Windows                                                             |

## How it is built

- The messages are two `SliverList`s in one `CustomScrollView` that grow away from a fixed point
  (`center`), older ones upwards and newer ones downwards. A new message therefore moves nothing.
  A jump to a message makes it the new fixed point.
- Lists keep Flutter's default of 250 px of extra rows on each side.
- Wheel: Flutter does not smooth it. Every step moves the list at once.
- Images are decoded at the size they are shown. The image cache is limited to 96 MiB. Images on
  screen that no longer fit into it are not counted.
- Flutter keeps no encoded files, so a zoomed photo is loaded again for its larger size.
- Requests for images are not cancelled when their row is gone. `NetworkImage` cannot do that.
- Scroll bars on Windows lie over the content and take no space.
- The radio buttons in the settings are those of Material.
- Android has no volume control in full screen. The volume keys change the system volume.
