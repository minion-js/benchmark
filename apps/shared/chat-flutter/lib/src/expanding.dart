import 'package:flutter/widgets.dart';

import 'theme.dart';

Rect? _rectOf(GlobalKey key) {
  final box = key.currentContext?.findRenderObject() as RenderBox?;

  return box == null ? null : box.localToGlobal(Offset.zero) & box.size;
}

/// Opens a photo or video from its place in the list to the whole window.
class ExpandingRoute extends PageRoute<void> {
  ExpandingRoute({
    required this.origin,
    required this.sizeOf,
    required this.moving,
    required this.builder,
    this.returnsTo,
  });

  /// Where it was opened from.
  final GlobalKey origin;

  /// Where it goes back to, when that place is still there.
  final GlobalKey Function()? returnsTo;
  final Size Function() sizeOf;

  /// What is shown on the way.
  final WidgetBuilder moving;
  final WidgetBuilder builder;

  @override
  bool get maintainState => true;
  @override
  Color? get barrierColor => null;
  @override
  String? get barrierLabel => null;
  @override
  Duration get transitionDuration => const Duration(milliseconds: 250);

  Rect _place = Rect.zero;

  @override
  Widget buildPage(BuildContext context, Animation<double> _, Animation<double> _) =>
      builder(context);

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> _,
    Widget child,
  ) {
    if (animation.isCompleted) return child;

    _place = _rectOf(returnsTo?.call() ?? origin) ?? _rectOf(origin) ?? _place;

    final window = MediaQuery.sizeOf(context);
    final full = Alignment.center.inscribe(
      applyBoxFit(BoxFit.contain, sizeOf(), window).destination,
      Offset.zero & window,
    );
    final progress = curve.transform(animation.value);

    return Stack(
      children: [
        Positioned.fill(
          child: Opacity(
            opacity: progress,
            child: const ColoredBox(color: Color(0xFF000000)),
          ),
        ),
        Positioned.fromRect(
          rect: Rect.lerp(_place, full, progress)!,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(14 * (1 - progress)),
            child: moving(context),
          ),
        ),
        // keeps its state, but shows nothing yet
        Offstage(child: child),
      ],
    );
  }
}
