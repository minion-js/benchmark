import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';

import 'data.dart';
import 'sound.dart';

/// Plays one voice message at a time. Belongs to the open chat, so rows can come and go.
class VoicePlayer extends ChangeNotifier {
  VoicePlayer() {
    _player.positionUpdater = FramePositionUpdater(getPosition: _player.getCurrentPosition);
    _player.onPositionChanged.listen((position) => this.position.value = position);
    _player.onPlayerComplete.listen((_) => _reset());
  }

  final _player = AudioPlayer();
  final position = ValueNotifier(Duration.zero);

  VoiceMessage? _message;
  bool _isPlaying = false;

  bool isCurrent(VoiceMessage message) => identical(message, _message);

  bool isPlaying(VoiceMessage message) => _isPlaying && isCurrent(message);

  void toggle(VoiceMessage message) {
    if (!isCurrent(message)) {
      _message = message;
      _isPlaying = true;
      position.value = Duration.zero;
      _player.play(UrlSource('$server/${message.voice.file}'), volume: audible(1));
    } else {
      _isPlaying = !_isPlaying;
      _isPlaying ? _player.resume() : _player.pause();
    }

    notifyListeners();
  }

  void _reset() {
    _message = null;
    _isPlaying = false;
    position.value = Duration.zero;
    notifyListeners();
  }

  @override
  void dispose() {
    _player.dispose();
    position.dispose();
    super.dispose();
  }
}
