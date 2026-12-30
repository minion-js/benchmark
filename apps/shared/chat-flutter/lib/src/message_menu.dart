import 'dart:math';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'data.dart';
import 'theme.dart';
import 'widgets.dart';

const _size = Size(200, 170);
const _items = ['Reply', 'Copy', 'Forward', 'Delete'];

class MessageMenu extends PopupRoute<void> {
  MessageMenu({required this.message, required this.position});

  final Message message;
  final Offset position;

  @override
  Color? get barrierColor => null;
  @override
  bool get barrierDismissible => true;
  @override
  String get barrierLabel => 'Close menu';
  @override
  Duration get transitionDuration => const Duration(milliseconds: 150);
  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 100);

  void _choose(BuildContext context, String item) {
    if (item == 'Copy' && message.text.isNotEmpty) {
      Clipboard.setData(ClipboardData(text: message.text));
    }

    Navigator.pop(context);
  }

  @override
  Widget buildPage(BuildContext context, Animation<double> _, Animation<double> _) {
    final colors = ChatColors.of(context);
    final window = MediaQuery.sizeOf(context);
    final left = min(position.dx, window.width - _size.width);
    final top = min(position.dy, window.height - _size.height);

    return Stack(
      children: [
        Positioned(
          left: left,
          top: top,
          width: _size.width,
          height: _size.height,
          child: ScaleTransition(
            scale: animation!.drive(_MenuScale(() => animation!.status)),
            alignment: Alignment(
              (position.dx - left) / _size.width * 2 - 1,
              (position.dy - top) / _size.height * 2 - 1,
            ),
            child: Material(
              type: MaterialType.transparency,
              child: Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: colors.background,
                  border: Border.all(color: colors.line),
                  borderRadius: BorderRadius.circular(8),
                  boxShadow: const [
                    BoxShadow(offset: Offset(0, 8), blurRadius: 24, color: Color(0x33000000)),
                  ],
                ),
                child: Column(
                  children: [
                    for (final item in _items)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: HoverRow(
                          onTap: () => _choose(context, item),
                          child: Container(
                            height: 40,
                            padding: const EdgeInsets.symmetric(horizontal: 12),
                            alignment: Alignment.centerLeft,
                            child: Text(item, style: TextStyle(color: colors.text)),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> _,
    Widget child,
  ) => FadeTransition(
    opacity: CurvedAnimation(parent: animation, curve: curve, reverseCurve: Curves.linear),
    child: child,
  );
}

/// Grows while the menu opens and keeps its size while it closes.
class _MenuScale extends Animatable<double> {
  _MenuScale(this.statusOf);

  final AnimationStatus Function() statusOf;

  @override
  double transform(double t) =>
      statusOf() == AnimationStatus.reverse ? 1 : 0.9 + 0.1 * curve.transform(t);
}
