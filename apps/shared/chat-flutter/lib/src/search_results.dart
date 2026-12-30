import 'package:flutter/widgets.dart';

import 'data.dart';
import 'format.dart';
import 'theme.dart';
import 'widgets.dart';

const _rowHeight = 64.0;
const _contextLength = 20;

/// Indexes of the messages that contain the query, newest first.
List<int> findMessages(List<Message> messages, String query) {
  final lowerQuery = query.toLowerCase();

  return [
    if (query.isNotEmpty)
      for (var i = messages.length - 1; i >= 0; i--)
        if (messages[i].text.toLowerCase().contains(lowerQuery)) i,
  ];
}

class SearchResults extends StatelessWidget {
  const SearchResults({
    required this.messages,
    required this.results,
    required this.query,
    required this.onOpen,
    super.key,
  });

  final List<Message> messages;
  final List<int> results;
  final String query;
  final ValueChanged<int> onOpen;

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: ChatColors.of(context).background,
    child: ListView.builder(
      padding: EdgeInsets.zero,
      itemExtent: _rowHeight,
      itemCount: results.length,
      itemBuilder: (context, index) => _ResultRow(
        message: messages[results[index]],
        query: query,
        onTap: () => onOpen(results[index]),
      ),
    ),
  );
}

class _ResultRow extends StatelessWidget {
  const _ResultRow({required this.message, required this.query, required this.onTap});

  final Message message;
  final String query;
  final VoidCallback onTap;

  List<TextSpan> _highlight(Color matchColor) {
    final text = message.text;
    final matches = query.toLowerCase().allMatches(text.toLowerCase()).toList();
    final first = matches.first.start;
    final isCut = first > _contextLength;
    var position = 0;

    if (isCut) {
      final space = text.indexOf(' ', first - _contextLength - 1);
      position = space == -1 || space > first ? first : space + 1;
    }

    final spans = [if (isCut) const TextSpan(text: '…')];

    for (final match in matches) {
      spans
        ..add(TextSpan(text: text.substring(position, match.start)))
        ..add(
          TextSpan(
            text: text.substring(match.start, match.end),
            style: TextStyle(backgroundColor: matchColor),
          ),
        );
      position = match.end;
    }

    return spans..add(TextSpan(text: text.substring(position)));
  }

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);

    return HoverRow(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 12),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              spacing: 8,
              children: [
                Expanded(
                  child: Text(
                    nameOf(message.author),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: ChatText.name,
                  ),
                ),
                Text(
                  formatDate(message.time),
                  style: ChatText.small.copyWith(color: colors.muted),
                ),
              ],
            ),
            Text.rich(
              TextSpan(children: _highlight(colors.match)),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }
}
