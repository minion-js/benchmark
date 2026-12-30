import 'package:flutter/services.dart';

/// Hides the bars on Android. The Windows app sets a function that fills the monitor.
Future<void> Function(bool isFullScreen) setFullScreen = _hideBars;

Future<void> _hideBars(bool isFullScreen) => SystemChrome.setEnabledSystemUIMode(
  isFullScreen ? SystemUiMode.immersiveSticky : SystemUiMode.edgeToEdge,
);
