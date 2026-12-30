import 'package:material_ui/material_ui.dart' hide Badge;

import 'data.dart';
import 'format.dart';
import 'theme.dart';
import 'widgets.dart';

const _rowHeight = 72.0;

class ChatList extends StatelessWidget {
  const ChatList({required this.onOpen, this.openId, super.key});

  final ValueChanged<Chat> onOpen;
  final int? openId;

  @override
  Widget build(BuildContext context) => ListView.builder(
    padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom),
    itemExtent: _rowHeight,
    itemCount: chats.length,
    itemBuilder: (context, index) => _ChatRow(
      chat: chats[index],
      isOpen: chats[index].id == openId,
      onOpen: onOpen,
    ),
  );
}

class _ChatRow extends StatelessWidget {
  const _ChatRow({required this.chat, required this.isOpen, required this.onOpen});

  final Chat chat;
  final bool isOpen;
  final ValueChanged<Chat> onOpen;

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return HoverRow(
      color: isOpen ? colors.selected : null,
      onTap: () => onOpen(chat),
      child: Stack(
        children: [
          Positioned(
            left: _rowHeight,
            right: 0,
            bottom: 0,
            height: 1,
            child: ColoredBox(color: colors.line),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              spacing: 12,
              children: [
                RemoteImage(file: chat.avatar, size: const Size.square(48), radius: 24),
                Expanded(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Row(
                        spacing: 8,
                        children: [
                          Expanded(
                            child: Text(
                              chat.title,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: ChatText.name,
                            ),
                          ),
                          Text(
                            formatTime(chat.time),
                            style: ChatText.small.copyWith(color: colors.muted),
                          ),
                        ],
                      ),
                      Row(
                        spacing: 8,
                        children: [
                          Expanded(
                            child: Text(
                              chat.preview,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(color: colors.muted),
                            ),
                          ),
                          if (chat.unread > 0) Badge(count: chat.unread),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
