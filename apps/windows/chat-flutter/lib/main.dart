import 'package:chat/chat.dart';
import 'package:flutter/widgets.dart';
import 'package:video_player_media_kit/video_player_media_kit.dart';
import 'package:window_manager/window_manager.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  VideoPlayerMediaKit.ensureInitialized(windows: true);

  await runChatApp(
    fullScreen: (isFullScreen) async =>
        WindowManager.instance.getAll().first.isFullScreen = isFullScreen,
  );
}
