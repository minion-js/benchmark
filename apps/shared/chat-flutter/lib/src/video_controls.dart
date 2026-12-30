import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import 'format.dart';
import 'sound.dart';
import 'theme.dart';
import 'widgets.dart';

const _step = Duration(seconds: 10);
const _volumeStep = 0.1;
const _hideAfter = Duration(seconds: 2);
const _initialVolume = 0.5;

/// A video in full screen. Starts with half of the volume.
class FullScreenVideo extends StatefulWidget {
  const FullScreenVideo({required this.player, required this.child, super.key});

  final VideoPlayerController player;
  final Widget child;

  @override
  State<FullScreenVideo> createState() => _FullScreenVideoState();
}

class _FullScreenVideoState extends State<FullScreenVideo> {
  double _volume = _initialVolume;
  bool _isMuted = false;
  bool _hasControls = false;
  Offset _tap = Offset.zero;
  Timer? _timer;

  VideoPlayerController get _player => widget.player;

  @override
  void initState() {
    super.initState();
    _applyVolume();
  }

  void _applyVolume() => _player.setVolume(_isMuted ? 0 : audible(_volume));

  void _changeVolume(double volume) {
    setState(() {
      _volume = volume.clamp(0, 1);
      _isMuted = false;
    });
    _applyVolume();
  }

  void _toggleMuted() {
    setState(() => _isMuted = !_isMuted);
    _applyVolume();
  }

  void _togglePlaying() => _player.value.isPlaying ? _player.pause() : _player.play();

  void _seekBy(Duration change) => _player.seekTo(_player.value.position + change);

  void _showControls() {
    if (!_hasControls) setState(() => _hasControls = true);

    _timer?.cancel();
    _timer = Timer(_hideAfter, () => setState(() => _hasControls = false));
  }

  void _handleDoubleTap() {
    final third = context.size!.width / 3;

    if (_tap.dx < third) _seekBy(-_step);
    if (_tap.dx > 2 * third) _seekBy(_step);
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => CallbackShortcuts(
    bindings: {
      const SingleActivator(LogicalKeyboardKey.space): _togglePlaying,
      const SingleActivator(LogicalKeyboardKey.arrowRight): () => _seekBy(_step),
      const SingleActivator(LogicalKeyboardKey.arrowLeft): () => _seekBy(-_step),
      const SingleActivator(LogicalKeyboardKey.arrowUp): () => _changeVolume(_volume + _volumeStep),
      const SingleActivator(LogicalKeyboardKey.arrowDown): () =>
          _changeVolume(_volume - _volumeStep),
      const SingleActivator(LogicalKeyboardKey.keyM): _toggleMuted,
      const SingleActivator(LogicalKeyboardKey.escape): () => Navigator.pop(context),
    },
    child: Focus(
      autofocus: true,
      child: MouseRegion(
        cursor: _hasControls ? MouseCursor.defer : SystemMouseCursors.none,
        onHover: isAndroid ? null : (_) => _showControls(),
        child: Material(
          color: Colors.black,
          child: Stack(
            fit: StackFit.expand,
            children: [
              GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: isAndroid ? _showControls : null,
                onDoubleTapDown: isAndroid ? (tap) => _tap = tap.localPosition : null,
                onDoubleTap: isAndroid ? _handleDoubleTap : null,
                child: Center(child: widget.child),
              ),
              if (_hasControls)
                Align(alignment: Alignment.bottomCenter, child: _buildControls(context)),
            ],
          ),
        ),
      ),
    ),
  );

  Widget _buildControls(BuildContext context) => Container(
    height: 72 + MediaQuery.paddingOf(context).bottom,
    padding: EdgeInsets.fromLTRB(16, 0, 16, MediaQuery.paddingOf(context).bottom),
    color: const Color(0x99000000),
    child: DefaultTextStyle(
      style: ChatText.body.copyWith(
        color: ChatColors.onAccent,
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
      child: ValueListenableBuilder(
        valueListenable: _player,
        builder: (context, value, _) => Row(
          spacing: 12,
          children: [
            ChatIconButton(
              icon: value.isPlaying ? Icons.pause : Icons.play_arrow_outlined,
              label: value.isPlaying ? 'Pause' : 'Play',
              color: ChatColors.onAccent,
              onPressed: _togglePlaying,
            ),
            Text(formatDuration(value.position.inSeconds)),
            Expanded(
              child: _Bar(
                share: value.duration == Duration.zero
                    ? 0
                    : value.position.inMicroseconds / value.duration.inMicroseconds,
                onShare: (share) => _player.seekTo(value.duration * share),
              ),
            ),
            Text(formatDuration(value.duration.inSeconds)),
            // Android has its volume keys
            if (!isAndroid) ...[
              ChatIconButton(
                icon: _isMuted ? Icons.volume_off_outlined : Icons.volume_up_outlined,
                label: _isMuted ? 'Unmute' : 'Mute',
                color: ChatColors.onAccent,
                onPressed: _toggleMuted,
              ),
              SizedBox(
                width: 96,
                child: _Bar(share: _isMuted ? 0 : _volume, onShare: _changeVolume),
              ),
            ],
            ChatIconButton(
              icon: Icons.fullscreen_exit,
              label: 'Leave full screen',
              color: ChatColors.onAccent,
              onPressed: () => Navigator.pop(context),
            ),
          ],
        ),
      ),
    ),
  );
}

class _Bar extends StatelessWidget {
  const _Bar({required this.share, required this.onShare});

  final double share;
  final ValueChanged<double> onShare;

  @override
  Widget build(BuildContext context) => GestureDetector(
    behavior: HitTestBehavior.opaque,
    onTapUp: (tap) => onShare(tap.localPosition.dx / context.size!.width),
    child: SizedBox(
      height: 40,
      child: Center(
        child: ClipRRect(
          borderRadius: BorderRadius.circular(2),
          child: Container(
            height: 4,
            color: const Color(0x4DFFFFFF),
            alignment: Alignment.centerLeft,
            child: FractionallySizedBox(
              widthFactor: share.clamp(0, 1),
              heightFactor: 1,
              child: ColoredBox(color: ChatColors.of(context).accent),
            ),
          ),
        ),
      ),
    ),
  );
}
