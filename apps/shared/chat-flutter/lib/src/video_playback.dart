import 'dart:async';

import 'package:flutter/widgets.dart';

const _rest = Duration(milliseconds: 100);
const _minimumVisible = 0.6;

abstract interface class PlayableVideo {
  /// Null while the row is not laid out.
  Rect? get rect;

  void setPlaying(bool isPlaying);
}

/// Chooses the one video of the conversation that plays.
class VideoPlayback {
  VideoPlayback({required this.areaOf});

  final Rect Function() areaOf;

  /// Positions of videos whose rows were removed, by message.
  final positions = <int, Duration>{};

  final _videos = <PlayableVideo>{};
  PlayableVideo? _playing;

  /// Opened by the user, so it goes on while it is visible.
  PlayableVideo? _opened;
  bool _isStopped = false;
  bool _isFullScreen = false;
  Timer? _timer;

  void add(PlayableVideo video) {
    _videos.add(video);
    handleMove();
  }

  void remove(PlayableVideo video) {
    _videos.remove(video);

    if (_playing == video) _playing = null;
    if (_opened == video) _opened = null;
  }

  void handleMove() {
    if (_isFullScreen) return;
    if (_opened != null && _distanceOf(_opened!) == null) _opened = null;
    if (_playing != null && _distanceOf(_playing!) == null) _play(null);

    _timer?.cancel();
    _timer = Timer(_rest, _choose);
  }

  void setStopped(bool isStopped) {
    if (isStopped == _isStopped) return;

    _isStopped = isStopped;

    if (isStopped) {
      _play(null);
    } else {
      _isFullScreen ? _play(_opened) : handleMove();
    }
  }

  void openFullScreen(PlayableVideo video) {
    _opened = video;
    _isFullScreen = true;
    _play(video);
  }

  void closeFullScreen() => _isFullScreen = false;

  void dispose() => _timer?.cancel();

  /// From the centre of the area, or null when too little is visible.
  double? _distanceOf(PlayableVideo video) {
    final rect = video.rect;

    if (rect == null) return null;

    final area = areaOf();

    if (rect.intersect(area).height < rect.height * _minimumVisible) return null;

    return (rect.center.dy - area.center.dy).abs();
  }

  void _choose() {
    if (_isStopped || _isFullScreen) return;
    if (_opened != null) return _play(_opened);

    PlayableVideo? best;
    var bestDistance = double.infinity;

    for (final video in _videos) {
      final distance = _distanceOf(video);

      if (distance != null && distance < bestDistance) {
        best = video;
        bestDistance = distance;
      }
    }

    _play(best);
  }

  void _play(PlayableVideo? video) {
    if (video == _playing) return;

    _playing?.setPlaying(false);
    _playing = video;
    video?.setPlaying(true);
  }
}
