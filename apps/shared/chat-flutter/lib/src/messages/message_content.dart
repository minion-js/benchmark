import 'package:flutter/widgets.dart';

import '../data.dart';
import '../format.dart';
import '../theme.dart';
import '../message_list.dart';
import '../widgets.dart';
import 'video_content.dart';
import 'voice_content.dart';

final _mediaBox = isAndroid ? const Size(260, 320) : const Size(320, 320);
final _cardWidth = isAndroid ? 276.0 : 320.0;

class MessageContent extends StatelessWidget {
  const MessageContent({
    required this.message,
    required this.original,
    super.key,
  });

  final Message message;
  final Message? original;

  @override
  Widget build(BuildContext context) => switch (message) {
    final PhotoMessage message => GestureDetector(
      onTap: () => MessageListState.of(context).openPhoto(message),
      child: MediaFrame(
        key: placeOf(message),
        size: message.photo.size,
        time: message.time,
        builder: (size) => RemoteImage(file: message.photo.file, size: size),
      ),
    ),
    final VideoMessage message => VideoContent(message: message),
    final VoiceMessage message => _Column(
      time: message.time,
      duration: message.voice.seconds,
      children: [VoiceContent(message: message, player: MessageListState.of(context).voice)],
    ),
    StickerMessage(:final file) => _Column(
      time: message.time,
      children: [RemoteImage(file: file, size: const Size.square(160), hasPlaceholder: false)],
    ),
    EmojiMessage(:final text) => _Column(
      time: message.time,
      children: [Text(text, style: ChatText.emoji)],
    ),
    ReplyMessage(:final text) => _Column(
      time: message.time,
      children: [
        _Quote(
          original: original!,
          onTap: () => MessageListState.of(context).showMessage(original!.id - 1),
        ),
        const SizedBox(height: 6),
        Text(text),
      ],
    ),
    LinkMessage(:final text, :final link) => _Column(
      time: message.time,
      children: [Text(text), ..._buildLink(context, link)],
    ),
    _ => _Column(time: message.time, children: [Text(message.text)]),
  };

  List<Widget> _buildLink(BuildContext context, Link link) => [
    Text(
      link.url,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: TextStyle(color: ChatColors.of(context).accent),
    ),
    const SizedBox(height: 6),
    Align(
      alignment: Alignment.centerLeft,
      child: _LinkCard(link: link),
    ),
  ];
}

/// Content above the time of the message.
class _Column extends StatelessWidget {
  const _Column({required this.time, required this.children, this.duration});

  final int time;
  final num? duration;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) => IntrinsicWidth(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ...children,
        DefaultTextStyle(
          style: ChatText.small.copyWith(color: ChatColors.of(context).muted),
          child: Row(
            children: [
              if (duration != null) Text(formatDuration(duration!)),
              const Spacer(),
              Text(formatTime(time)),
            ],
          ),
        ),
      ],
    ),
  );
}

class _Quote extends StatelessWidget {
  const _Quote({required this.original, required this.onTap});

  final Message original;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return GestureDetector(
      onTap: onTap,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(6),
        child: Container(
          height: 44,
          padding: const EdgeInsets.only(left: 8, right: 8),
          decoration: BoxDecoration(
            color: colors.inset,
            border: Border(left: BorderSide(width: 3, color: colors.accent)),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                nameOf(original.author),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: ChatText.author.copyWith(color: colors.accent),
              ),
              Text(original.label, maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
        ),
      ),
    );
  }
}

class _LinkCard extends StatelessWidget {
  const _LinkCard({required this.link});

  final Link link;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return Container(
      width: _cardWidth,
      height: 88,
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(color: colors.inset, borderRadius: BorderRadius.circular(8)),
      child: Row(
        spacing: 8,
        children: [
          RemoteImage(file: link.image, size: const Size.square(72), radius: 6),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  link.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: ChatText.name,
                ),
                Text(
                  link.description,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(color: colors.muted),
                ),
                Text(
                  link.site,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: ChatText.small.copyWith(color: colors.muted),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// The size of a photo or video in the list, when the window is wide enough.
Size shownSizeOf(Size size) => fitSize(size, _mediaBox);

/// Where a photo is in the list.
GlobalKey placeOf(PhotoMessage message) => GlobalObjectKey(message);

/// A photo or video with rounded corners and the time on it.
class MediaFrame extends StatelessWidget {
  const MediaFrame({
    required this.size,
    required this.time,
    required this.builder,
    this.label,
    super.key,
  });

  final Size size;
  final int time;
  final Widget? label;
  final Widget Function(Size size) builder;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final box = Size(
        constraints.maxWidth.clamp(0, _mediaBox.width),
        _mediaBox.height,
      );
      final fitted = fitSize(size, box);

      return SizedBox.fromSize(
        size: fitted,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(14),
          child: Stack(
            children: [
              Positioned.fill(child: builder(fitted)),
              if (label != null) Positioned(left: 8, bottom: 8, child: MediaPill(child: label!)),
              Positioned(right: 8, bottom: 8, child: MediaPill(child: Text(formatTime(time)))),
            ],
          ),
        ),
      );
    },
  );
}

class MediaPill extends StatelessWidget {
  const MediaPill({required this.child, super.key});

  final Widget child;

  @override
  Widget build(BuildContext context) => Container(
    height: 20,
    padding: const EdgeInsets.symmetric(horizontal: 8),
    decoration: BoxDecoration(
      color: const Color(0x80000000),
      borderRadius: BorderRadius.circular(10),
    ),
    alignment: Alignment.center,
    child: DefaultTextStyle(
      style: ChatText.small.copyWith(color: ChatColors.onAccent),
      child: child,
    ),
  );
}
