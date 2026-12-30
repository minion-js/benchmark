import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../data.dart';
import '../theme.dart';
import '../voice_player.dart';

const _barWidth = 2.0;
const _barPitch = 4.0;

class VoiceContent extends StatelessWidget {
  const VoiceContent({required this.message, required this.player, super.key});

  final VoiceMessage message;
  final VoicePlayer player;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return ListenableBuilder(
      listenable: player,
      builder: (context, _) => SizedBox(
        width: 260,
        height: 40,
        child: Row(
          spacing: 12,
          children: [
            GestureDetector(
              onTap: () => player.toggle(message),
              child: Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(color: colors.accent, shape: BoxShape.circle),
                child: Icon(
                  player.isPlaying(message) ? Icons.pause : Icons.play_arrow_outlined,
                  size: 20,
                  color: ChatColors.onAccent,
                ),
              ),
            ),
            Expanded(
              child: RepaintBoundary(
                child: CustomPaint(
                  size: const Size.fromHeight(40),
                  painter: _WavePainter(
                    voice: message.voice,
                    position: player.isCurrent(message) ? player.position : null,
                    colors: colors,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _WavePainter extends CustomPainter {
  _WavePainter({required this.voice, required this.position, required this.colors})
    : super(repaint: position);

  final Voice voice;
  final ValueListenable<Duration>? position;
  final ChatColors colors;

  void _paintBars(Canvas canvas, Size size, Color color) {
    final paint = Paint()..color = color;

    for (final (index, level) in voice.wave.indexed) {
      canvas.drawRect(
        Rect.fromLTWH(index * _barPitch, (size.height - level) / 2, _barWidth, level.toDouble()),
        paint,
      );
    }
  }

  @override
  void paint(Canvas canvas, Size size) {
    _paintBars(canvas, size, colors.muted);

    final position = this.position;

    if (position == null) return;

    final share = position.value.inMicroseconds / Duration.microsecondsPerSecond / voice.seconds;
    canvas.clipRect(Rect.fromLTWH(0, 0, voice.wave.length * _barPitch * share, size.height));
    _paintBars(canvas, size, colors.accent);
  }

  @override
  bool shouldRepaint(_WavePainter oldDelegate) =>
      position != oldDelegate.position || colors != oldDelegate.colors;
}
