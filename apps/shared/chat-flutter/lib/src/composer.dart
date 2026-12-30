import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'theme.dart';
import 'widgets.dart';

class Composer extends StatefulWidget {
  const Composer({required this.onSend, super.key});

  final ValueChanged<String> onSend;

  @override
  State<Composer> createState() => _ComposerState();
}

class _ComposerState extends State<Composer> {
  final _text = TextEditingController();

  void _send() {
    if (_text.text.trim().isEmpty) return;

    widget.onSend(_text.text);
    _text.clear();
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);
    final field = TextField(
      controller: _text,
      minLines: 1,
      maxLines: 5,
      cursorColor: colors.text,
      style: ChatText.body.copyWith(color: colors.text),
      strutStyle: StrutStyle.fromTextStyle(ChatText.body, forceStrutHeight: true),
      decoration: InputDecoration(
        hintText: 'Write a message',
        hintStyle: ChatText.body.copyWith(color: colors.muted),
        isCollapsed: true,
        filled: true,
        fillColor: colors.canvas,
        hoverColor: Colors.transparent,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(20),
          borderSide: BorderSide.none,
          gapPadding: 0,
        ),
      ),
    );

    return ColoredBox(
      color: colors.background,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 8, 8),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: isAndroid
                  ? field
                  : CallbackShortcuts(
                      bindings: {const SingleActivator(LogicalKeyboardKey.enter): _send},
                      child: field,
                    ),
            ),
            ChatIconButton(icon: Icons.send_outlined, label: 'Send', onPressed: _send),
          ],
        ),
      ),
    );
  }
}
