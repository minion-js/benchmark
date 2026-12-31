import 'package:material_ui/material_ui.dart' hide Badge;

import 'data.dart';
import 'expanding.dart';
import 'message_menu.dart';
import 'messages/message_content.dart';
import 'messages/message_row.dart';
import 'photo_viewer.dart';
import 'theme.dart';
import 'video_playback.dart';
import 'voice_player.dart';
import 'widgets.dart';

const _nearEnd = 80.0;
const _endPadding = 12.0;
const _enterDuration = Duration(milliseconds: 180);
const _enterOffset = 12.0;

class MessageList extends StatefulWidget {
  const MessageList({
    required this.messages,
    required this.isGroup,
    required this.isCovered,
    super.key,
  });

  final List<Message> messages;
  final bool isGroup;
  final bool isCovered;

  @override
  State<MessageList> createState() => MessageListState();
}

/// Two lists that grow away from a fixed point: older messages upwards and newer ones downwards.
/// So a new message never moves what is on screen.
class MessageListState extends State<MessageList> {
  static MessageListState of(BuildContext context) =>
      context.findAncestorStateOfType<MessageListState>()!;

  final voice = VoicePlayer();
  late final playback = VideoPlayback(areaOf: _findArea);
  late final _lifecycle = AppLifecycleListener(onStateChange: (_) => _updateStopped());
  final _newer = GlobalKey();
  final _firstNewer = GlobalKey();
  final _entering = <int>{};

  /// Index of the first message below the fixed point.
  late int _start = _messages.length;

  /// Where the fixed point is at offset 0: 1 is the bottom of the list, 0.5 its middle.
  double _anchor = 1;
  var _scroll = ScrollController(initialScrollOffset: _endPadding);
  int _newCount = 0;

  List<Message> get _messages => widget.messages;

  @override
  void initState() {
    super.initState();
    _lifecycle;
  }

  @override
  void didUpdateWidget(MessageList oldWidget) {
    super.didUpdateWidget(oldWidget);
    _updateStopped();
  }

  void _updateStopped() {
    final state = WidgetsBinding.instance.lifecycleState;
    final isHidden = state == AppLifecycleState.hidden || state == AppLifecycleState.paused;
    playback.setStopped(widget.isCovered || isHidden);
  }

  Rect _findArea() {
    final box = context.findRenderObject()! as RenderBox;

    return box.localToGlobal(Offset.zero) & box.size;
  }

  void add(Message message, {required bool follow}) {
    final isNearEnd = _scroll.position.extentAfter <= _nearEnd;

    if (!isNearEnd && follow) _showEnd();

    setState(() {
      _messages.add(message);

      if (isNearEnd || follow) {
        _entering.add(message.id);
      } else {
        _newCount++;
      }
    });

    if (isNearEnd) _scroll.jumpTo(_scroll.position.maxScrollExtent);
  }

  void showMessage(int index) {
    // anchored in the middle, the message stays there when the keyboard closes
    _restartAt(index, anchor: 0.5);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final center = _firstNewer.currentContext!.size!.height / 2;

      if (center >= _scroll.position.maxScrollExtent) {
        _showEnd();
      } else if (_scroll.position.minScrollExtent == 0) {
        _restartAt(0, anchor: 0);
      } else {
        _scroll.jumpTo(center);
      }
    });
  }

  void _showEnd() => _restartAt(_messages.length, anchor: 1, offset: _endPadding);

  void _restartAt(int start, {required double anchor, double offset = 0}) {
    final previous = _scroll;
    WidgetsBinding.instance.addPostFrameCallback((_) => previous.dispose());
    setState(() {
      _start = start;
      _anchor = anchor;
      _scroll = ScrollController(initialScrollOffset: offset);
    });
  }

  bool _handleScroll(ScrollNotification notification) {
    playback.handleMove();

    if (_newCount > 0 && notification.metrics.extentAfter <= _nearEnd) {
      setState(() => _newCount = 0);
    }

    return false;
  }

  void openMenu(Message message, Offset position) =>
      Navigator.push(context, MessageMenu(message: message, position: position));

  void openPhoto(PhotoMessage opened) {
    final photos = _messages.whereType<PhotoMessage>().toList();
    var current = opened;

    Navigator.push(
      context,
      ExpandingRoute(
        origin: placeOf(opened),
        returnsTo: () => placeOf(current),
        sizeOf: () => current.photo.size,
        moving: (_) => FittedBox(
          fit: BoxFit.fill,
          child: RemoteImage(file: current.photo.file, size: shownSizeOf(current.photo.size)),
        ),
        builder: (_) => PhotoViewer(
          photos: [for (final message in photos) message.photo],
          initialPage: photos.indexOf(opened),
          onPage: (page) => current = photos[page],
        ),
      ),
    );
  }

  @override
  void dispose() {
    _lifecycle.dispose();
    playback.dispose();
    voice.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Widget _buildRow(int index) {
    final message = _messages[index];
    final row = MessageRow(
      messages: _messages,
      index: index,
      isGroup: widget.isGroup,
    );

    return _entering.contains(message.id)
        ? _Entering(
            key: ValueKey(message.id),
            onEnd: () => _entering.remove(message.id),
            child: row,
          )
        : KeyedSubtree(key: index == _start ? _firstNewer : ValueKey(message.id), child: row);
  }

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      NotificationListener(
        onNotification: _handleScroll,
        child: CustomScrollView(
          key: ValueKey(_scroll),
          controller: _scroll,
          physics: const _StayAtEnd(),
          anchor: _anchor,
          center: _newer,
          slivers: [
            SliverList.builder(
              itemCount: _start,
              itemBuilder: (context, index) => _buildRow(_start - 1 - index),
            ),
            SliverPadding(
              key: _newer,
              padding: const EdgeInsets.only(bottom: _endPadding),
              sliver: SliverList.builder(
                itemCount: _messages.length - _start,
                itemBuilder: (context, index) => _buildRow(_start + index),
              ),
            ),
          ],
        ),
      ),
      if (_newCount > 0)
        Positioned(
          right: 16,
          bottom: 16,
          child: _NewMessagesButton(count: _newCount, onPressed: _jumpToEnd),
        ),
    ],
  );

  void _jumpToEnd() {
    _newCount = 0;
    _showEnd();
  }
}

/// A list that shows its end keeps showing it when it grows or gets smaller.
class _StayAtEnd extends ScrollPhysics {
  const _StayAtEnd({super.parent});

  @override
  _StayAtEnd applyTo(ScrollPhysics? ancestor) => _StayAtEnd(parent: buildParent(ancestor));

  @override
  double adjustPositionForNewDimensions({
    required ScrollMetrics oldPosition,
    required ScrollMetrics newPosition,
    required bool isScrolling,
    required double velocity,
  }) => newPosition.pixels > oldPosition.maxScrollExtent - 1
      ? newPosition.maxScrollExtent
      : super.adjustPositionForNewDimensions(
          oldPosition: oldPosition,
          newPosition: newPosition,
          isScrolling: isScrolling,
          velocity: velocity,
        );
}

/// Moves in from below while its place opens, so that the other messages move up.
class _Entering extends StatelessWidget {
  const _Entering({required this.onEnd, required this.child, super.key});

  final VoidCallback onEnd;
  final Widget child;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder(
    tween: Tween<double>(begin: 0, end: 1),
    duration: _enterDuration,
    curve: curve,
    onEnd: onEnd,
    builder: (context, value, child) => Align(
      alignment: Alignment.bottomCenter,
      heightFactor: value,
      child: Opacity(
        opacity: value,
        child: Transform.translate(offset: Offset(0, _enterOffset * (1 - value)), child: child),
      ),
    ),
    child: child,
  );
}

class _NewMessagesButton extends StatelessWidget {
  const _NewMessagesButton({required this.count, required this.onPressed});

  final int count;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return GestureDetector(
      onTap: onPressed,
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: colors.background,
              border: Border.all(color: colors.line),
              shape: BoxShape.circle,
            ),
            child: Icon(Icons.arrow_downward, size: 20, color: colors.muted),
          ),
          Positioned(bottom: 30, child: Badge(count: count)),
        ],
      ),
    );
  }
}
