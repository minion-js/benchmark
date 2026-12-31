import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'composer.dart';
import 'data.dart';
import 'message_list.dart';
import 'search_results.dart';
import 'stream.dart';
import 'theme.dart';
import 'typing_row.dart';
import 'widgets.dart';

const _streamChat = 1;
const _sentAfterSeconds = 60;

class Conversation extends StatefulWidget {
  const Conversation({required this.chat, this.isCovered = false, this.onBack, super.key});

  final Chat chat;
  final bool isCovered;
  final VoidCallback? onBack;

  @override
  State<Conversation> createState() => _ConversationState();
}

class _ConversationState extends State<Conversation> {
  final _list = GlobalKey<MessageListState>();
  final _searchFocus = FocusNode();
  List<Message>? _messages;
  StreamSubscription<StreamEvent>? _events;
  int? _typing;
  String? _query;
  List<int> _results = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final messages = await loadMessages(widget.chat.id);

    if (!mounted) return;

    setState(() => _messages = messages);

    if (widget.chat.id == _streamChat) _events = stream.listen(_handleEvent);
  }

  void _handleEvent(StreamEvent event) {
    switch (event) {
      case NewMessage(:final message):
        _add(message);
      case Typing(:final author):
        setState(() => _typing = author);
    }
  }

  void _add(Message message, {bool follow = false}) {
    _list.currentState!.add(message, follow: follow);

    if (_query != null) _search(_query!);
  }

  void _send(String text) {
    final last = _messages!.last;
    _add(
      TextMessage(id: last.id + 1, author: 0, time: last.time + _sentAfterSeconds, text: text),
      follow: true,
    );
  }

  void _search(String query) => setState(() {
    _query = query;
    _results = findMessages(_messages!, query);
  });

  void _closeSearch() => setState(() => _query = null);

  void _openResult(int index) {
    _closeSearch();
    _list.currentState!.showMessage(index);
  }

  @override
  void dispose() {
    _events?.cancel();
    _searchFocus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final messages = _messages;
    final typing = _typing;
    final query = _query;

    return PopScope(
      canPop: query == null,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) _closeSearch();
      },
      child: Column(
        children: [
          Header(children: query == null ? _buildTitle() : _buildSearchField(query)),
          Expanded(
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (messages != null)
                  MessageList(
                    key: _list,
                    messages: messages,
                    isGroup: widget.chat.isGroup,
                    isCovered: widget.isCovered || query != null,
                  ),
                if (query != null)
                  SearchResults(
                    // a new query starts at its newest result
                    key: ValueKey(query),
                    messages: messages!,
                    results: _results,
                    query: query,
                    onOpen: _openResult,
                  ),
              ],
            ),
          ),
          if (typing != null) TypingRow(name: nameOf(typing)),
          Composer(onSend: _send),
        ],
      ),
    );
  }

  List<Widget> _buildTitle() => [
    if (widget.onBack != null)
      ChatIconButton(icon: Icons.arrow_back, label: 'Back', onPressed: widget.onBack!),
    RemoteImage(file: widget.chat.avatar, size: const Size.square(32), radius: 16),
    Expanded(
      child: Text(
        widget.chat.title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: ChatText.title,
      ),
    ),
    ChatIconButton(
      icon: Icons.search,
      label: 'Search',
      onPressed: () {
        if (_messages == null) return;

        _search('');
        // autofocus would leave the focus in the composer
        _searchFocus.requestFocus();
      },
    ),
  ];

  List<Widget> _buildSearchField(String query) {
    final colors = ChatColors.of(context);

    return [
      Expanded(
        child: CallbackShortcuts(
          bindings: {const SingleActivator(LogicalKeyboardKey.escape): _closeSearch},
          child: TextField(
            focusNode: _searchFocus,
            onChanged: _search,
            cursorColor: colors.text,
            style: ChatText.body.copyWith(color: colors.text),
            decoration: InputDecoration.collapsed(
              hintText: 'Search',
              hintStyle: ChatText.body.copyWith(color: colors.muted),
            ),
          ),
        ),
      ),
      if (query.isNotEmpty)
        Text(
          '${_results.length} ${_results.length == 1 ? 'result' : 'results'}',
          style: ChatText.small.copyWith(color: colors.muted),
        ),
      ChatIconButton(icon: Icons.close, label: 'Close search', onPressed: _closeSearch),
    ];
  }
}
