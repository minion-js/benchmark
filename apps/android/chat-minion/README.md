# Chat app in Minion for Android

Follows the [specification](../../../chat/spec.md). The source lies in
[`apps/windows/chat-minion`](../../windows/chat-minion/README.md), files with `.android` in their
name replace their neighbours there. This folder holds the routes, the configuration and the Android
host. Needs the `minion-js` folder beside this repository, see the link in `package.json`.

```powershell
pnpm install
pnpm run data <data folder>
pnpm run setup
pnpm run build
```

Build with `PUBLIC_SILENT=1` for every test run and every picture, and use the silent copy of the
data. The app reads from `http://127.0.0.1:8787`, so the phone needs `adb reverse tcp:8787 tcp:8787`.
The release build is signed with the debug key.

Every part comes from `minion-js`, as in the Windows app. There is no other library besides
React 19.3.1. Videos and voice messages play through Media3 ExoPlayer, which `minion-js` contains.

## What differs from Windows

- The list, a chat and the settings are pages of `minion-js/router`. Back closes the keyboard, a
  menu, a photo, a video or the search before it leaves a page.
- A long press opens the menu of a message.
- Enter adds a line, the button sends. The keyboard stays open.
- Photos: swipe between them, pinch or double tap to zoom.
- Full screen: a tap shows the controls, a double tap on the left or right third seeks 10 seconds.
  There is no volume control, the keys of the phone do that.

## What Minion does differently

- A photo snaps into place in 260 ms after a swipe, not 300 ms. `ScrollView` has no setting for it.
- A player does not report its first frame. The poster stays until the player says that it plays.
