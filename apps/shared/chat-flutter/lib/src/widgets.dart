import 'package:material_ui/material_ui.dart';

import 'data.dart';
import 'theme.dart';

const headerHeight = 56.0;

class ChatIconButton extends StatelessWidget {
  const ChatIconButton({
    required this.icon,
    required this.label,
    required this.onPressed,
    this.color,
    super.key,
  });

  final IconData icon;
  final String label;
  final VoidCallback onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: label,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onPressed,
      child: SizedBox.square(
        dimension: 40,
        child: Icon(icon, size: 20, color: color ?? ChatColors.of(context).muted),
      ),
    ),
  );
}

/// A row that is marked under the pointer on Windows and while it is pressed on Android.
class HoverRow extends StatefulWidget {
  const HoverRow({required this.onTap, required this.child, this.color, super.key});

  final VoidCallback onTap;
  final Widget child;
  final Color? color;

  @override
  State<HoverRow> createState() => _HoverRowState();
}

class _HoverRowState extends State<HoverRow> {
  bool _isMarked = false;

  void _mark(bool isMarked) => setState(() => _isMarked = isMarked);

  @override
  Widget build(BuildContext context) => MouseRegion(
    onEnter: isAndroid ? null : (_) => _mark(true),
    onExit: isAndroid ? null : (_) => _mark(false),
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: widget.onTap,
      onTapDown: isAndroid ? (_) => _mark(true) : null,
      onTapUp: isAndroid ? (_) => _mark(false) : null,
      onTapCancel: isAndroid ? () => _mark(false) : null,
      child: ColoredBox(
        color: widget.color ?? (_isMarked ? ChatColors.of(context).hover : Colors.transparent),
        child: widget.child,
      ),
    ),
  );
}

class Header extends StatelessWidget {
  const Header({required this.children, this.left = 16, super.key});

  final List<Widget> children;

  /// Left padding on Windows. Android always has 12.
  final double left;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return Container(
      height: headerHeight,
      padding: EdgeInsets.only(left: isAndroid ? 12 : left, right: 8),
      decoration: BoxDecoration(
        color: colors.background,
        border: Border(bottom: BorderSide(color: colors.line)),
      ),
      child: Row(spacing: 12, children: children),
    );
  }
}

class Badge extends StatelessWidget {
  const Badge({required this.count, super.key});

  final int count;

  @override
  Widget build(BuildContext context) => Container(
    height: 20,
    constraints: const BoxConstraints(minWidth: 20),
    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
    decoration: BoxDecoration(
      color: ChatColors.of(context).accent,
      borderRadius: BorderRadius.circular(10),
    ),
    child: Text(
      '$count',
      textAlign: TextAlign.center,
      style: ChatText.small.copyWith(color: ChatColors.onAccent),
    ),
  );
}

/// An image of the server, decoded at the size it is shown.
class RemoteImage extends StatelessWidget {
  const RemoteImage({
    required this.file,
    required this.size,
    this.radius = 0,
    this.hasPlaceholder = true,
    super.key,
  });

  final String file;
  final Size size;
  final double radius;

  final bool hasPlaceholder;

  @override
  Widget build(BuildContext context) {
    final scale = MediaQuery.devicePixelRatioOf(context);

    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: ColoredBox(
        color: hasPlaceholder ? ChatColors.of(context).placeholder : Colors.transparent,
        child: Image.network(
          '$server/$file',
          width: size.width,
          height: size.height,
          cacheHeight: (size.height * scale).ceil(),
          fit: BoxFit.cover,
          filterQuality: FilterQuality.medium,
        ),
      ),
    );
  }
}

Size fitSize(Size size, Size box) => applyBoxFit(BoxFit.contain, size, box).destination;
