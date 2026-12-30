import 'package:flutter/widgets.dart';

import 'theme.dart';

const _rise = 4.0;
const _duration = Duration(milliseconds: 1200);
const _delay = 150 / 1200;

class TypingRow extends StatefulWidget {
  const TypingRow({required this.name, super.key});

  final String name;

  @override
  State<TypingRow> createState() => _TypingRowState();
}

class _TypingRowState extends State<TypingRow> with SingleTickerProviderStateMixin {
  late final _time = AnimationController(vsync: this, duration: _duration)..repeat();

  double _offsetOf(int dot) {
    final progress = (_time.value - dot * _delay) % 1;

    return -_rise * Curves.easeInOut.transform(progress < 0.5 ? progress * 2 : 2 - progress * 2);
  }

  @override
  void dispose() {
    _time.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return Container(
      height: 24,
      padding: const EdgeInsets.symmetric(horizontal: 16),
      color: colors.background,
      child: Row(
        children: [
          Text(
            '${widget.name} is typing',
            style: ChatText.small.copyWith(color: colors.muted),
          ),
          const SizedBox(width: 6),
          RepaintBoundary(
            child: AnimatedBuilder(
              animation: _time,
              builder: (context, _) => Row(
                spacing: 3,
                children: [
                  for (var dot = 0; dot < 3; dot++)
                    Transform.translate(
                      offset: Offset(0, _offsetOf(dot)),
                      child: Container(
                        width: 4,
                        height: 4,
                        decoration: BoxDecoration(color: colors.muted, shape: BoxShape.circle),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
