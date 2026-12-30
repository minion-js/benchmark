import 'package:flutter/widgets.dart';

import '../data.dart';
import '../format.dart';
import '../message_list.dart';
import '../theme.dart';
import '../widgets.dart';
import 'message_content.dart';

const _groupIndent = 40.0;
const _sameAuthorGap = 4.0;
const _otherAuthorGap = 12.0;

final _sideMargin = isAndroid ? 8.0 : 16.0;
final _maximumWidth = isAndroid ? 300.0 : 480.0;

class MessageRow extends StatelessWidget {
  const MessageRow({
    required this.messages,
    required this.index,
    required this.isGroup,
    super.key,
  });

  final List<Message> messages;
  final int index;
  final bool isGroup;

  @override
  Widget build(BuildContext context) {
    final message = messages[index];
    final previous = index == 0 ? null : messages[index - 1];
    final startsDay = previous == null || dayOf(previous.time) != dayOf(message.time);
    final startsRun = startsDay || previous.author != message.author;
    final isIndented = isGroup && !message.isOwn;
    final hasAvatar = isIndented && startsRun;
    final content = MessageContent(
      message: message,
      original: message is ReplyMessage ? messages[message.replyTo - 1] : null,
    );
    void openMenu(Offset position) => MessageListState.of(context).openMenu(message, position);
    final menuTarget = GestureDetector(
      onSecondaryTapDown: isAndroid ? null : (tap) => openMenu(tap.globalPosition),
      onLongPressStart: isAndroid ? (press) => openMenu(press.globalPosition) : null,
      child: message.hasBubble
          ? _Bubble(message: message, hasName: hasAvatar, child: content)
          : content,
    );

    return Padding(
      padding: EdgeInsets.only(
        left: _sideMargin,
        right: _sideMargin,
        top: startsDay
            ? 0
            : startsRun
            ? _otherAuthorGap
            : _sameAuthorGap,
      ),
      child: Column(
        children: [
          if (startsDay) _DayPill(time: message.time),
          Stack(
            children: [
              if (hasAvatar)
                RemoteImage(
                  file: personOf(message.author).avatar,
                  size: const Size.square(32),
                  radius: 16,
                ),
              Padding(
                padding: EdgeInsets.only(left: isIndented ? _groupIndent : 0),
                child: Align(
                  alignment: message.isOwn ? Alignment.topRight : Alignment.topLeft,
                  heightFactor: 1,
                  child: ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: _maximumWidth),
                    child: menuTarget,
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _DayPill extends StatelessWidget {
  const _DayPill({required this.time});

  final int time;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return Container(
      height: 24,
      margin: const EdgeInsets.symmetric(vertical: 12),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: colors.background,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(formatDate(time), style: ChatText.small.copyWith(color: colors.muted)),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message, required this.hasName, required this.child});

  static const _radius = Radius.circular(18);
  static const _edgeRadius = Radius.circular(4);

  final Message message;
  final bool hasName;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: message.isOwn ? colors.outgoing : colors.incoming,
        borderRadius: BorderRadius.only(
          topLeft: _radius,
          topRight: _radius,
          bottomLeft: message.isOwn ? _radius : _edgeRadius,
          bottomRight: message.isOwn ? _edgeRadius : _radius,
        ),
      ),
      child: IntrinsicWidth(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (hasName)
              Text(
                nameOf(message.author),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: ChatText.author.copyWith(color: colors.accent),
              ),
            child,
          ],
        ),
      ),
    );
  }
}
