import 'dart:io';

import 'package:flutter/widgets.dart';

import 'src/app.dart';
import 'src/data.dart';
import 'src/full_screen.dart';
import 'src/theme.dart';

const _maximumImageBytes = 96 << 20;
const _maximumRequests = 6;

class _LimitedHttp extends HttpOverrides {
  @override
  HttpClient createHttpClient(SecurityContext? context) =>
      super.createHttpClient(context)..maxConnectionsPerHost = _maximumRequests;
}

Future<void> runChatApp({Future<void> Function(bool isFullScreen)? fullScreen}) async {
  WidgetsFlutterBinding.ensureInitialized();

  if (fullScreen != null) setFullScreen = fullScreen;

  // the app draws behind the bars, older Androids do not do that by themselves
  if (isAndroid) await setFullScreen(false);

  HttpOverrides.global = _LimitedHttp();
  PaintingBinding.instance.imageCache.maximumSizeBytes = _maximumImageBytes;

  await loadDirectory();
  runApp(const ChatApp());
}
