import 'package:chat/src/app.dart';
import 'package:chat/src/conversation.dart';
import 'package:chat/src/data.dart';
import 'package:chat/src/message_list.dart';
import 'package:chat/src/messages/message_row.dart';
import 'package:chat/src/settings.dart';
import 'package:chat/src/theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

const _count = 200;

Future<void> _pumpConversation(WidgetTester tester) async {
  final chat = Chat({
    'id': 5,
    'title': 'Chat',
    'avatar': '',
    'isGroup': false,
    'preview': '',
    'time': 0,
    'unread': 0,
  });
  // the messages are read from a file
  await tester.runAsync(() async {
    await tester.pumpWidget(
      MaterialApp(
        theme: themeOf(ChatColors.light, Brightness.light),
        home: Material(child: Conversation(chat: chat)),
      ),
    );
    await Future<void>.delayed(const Duration(seconds: 1));
  });
  await tester.pump();
  // no server, no avatar
  tester.takeException();
}

Future<MessageListState> _pumpList(WidgetTester tester) async {
  final list = GlobalKey<MessageListState>();
  await tester.pumpWidget(
    MaterialApp(
      theme: themeOf(ChatColors.light, Brightness.light),
      home: MessageList(
        key: list,
        messages: [
          for (var id = 1; id <= _count; id++)
            TextMessage(id: id, author: 0, time: id * 60, text: 'Message $id'),
        ],
        isGroup: false,
        isCovered: false,
      ),
    ),
  );

  return list.currentState!;
}

Rect _rowAt(WidgetTester tester, int index) => tester.getRect(
  find.byWidgetPredicate((widget) => widget is MessageRow && widget.index == index),
);

void main() {
  testWidgets('settings on their own page change the theme', (tester) async {
    chats = [];
    await tester.pumpWidget(const ChatApp());
    final navigator = tester.state<NavigatorState>(find.byType(Navigator));
    navigator.push(
      MaterialPageRoute<void>(
        builder: (_) => Material(child: Settings(onClose: navigator.pop)),
      ),
    );
    await tester.pumpAndSettle();
    await tester.tap(find.text('Dark'));
    await tester.pumpAndSettle();

    expect(Theme.brightnessOf(tester.element(find.byType(Settings))), Brightness.dark);
  });

  testWidgets('search takes the focus from the composer', (tester) async {
    // wide, because the box of a missing avatar is large in tests
    tester.view.physicalSize = const Size(3600, 1800);
    addTearDown(tester.view.reset);
    await _pumpConversation(tester);
    await tester.tap(find.byType(TextField));
    await tester.pump();
    await tester.tap(find.byIcon(Icons.search));
    await tester.pump();
    await tester.pump();

    final search = find.byWidgetPredicate(
      (widget) => widget is TextField && widget.decoration!.hintText == 'Search',
    );
    final input = find.descendant(of: search, matching: find.byType(EditableText));
    expect(tester.widget<EditableText>(input).focusNode.hasFocus, isTrue);
  });

  testWidgets('a jump centres the message, also when the keyboard closes', (tester) async {
    final list = await _pumpList(tester);
    addTearDown(tester.view.reset);
    tester.view.physicalSize = const Size(2400, 1000);
    await tester.pump();
    list.showMessage(100);
    await tester.pump();
    await tester.pump();
    expect(_rowAt(tester, 100).center.dy, moreOrLessEquals(1000 / 3 / 2, epsilon: 1));

    tester.view.physicalSize = const Size(2400, 1800);
    await tester.pump();
    expect(_rowAt(tester, 100).center.dy, moreOrLessEquals(300, epsilon: 1));
  });

  testWidgets('a jump near an end leaves no gap', (tester) async {
    final list = await _pumpList(tester);
    list.showMessage(_count - 2);
    await tester.pumpAndSettle();
    expect(_rowAt(tester, _count - 1).bottom, moreOrLessEquals(588, epsilon: 1));

    list.showMessage(1);
    await tester.pumpAndSettle();
    expect(_rowAt(tester, 0).top, greaterThanOrEqualTo(0));
    expect(_rowAt(tester, 0).top, lessThan(60));
  });
}
