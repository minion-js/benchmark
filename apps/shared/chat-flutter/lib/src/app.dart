import 'package:material_ui/material_ui.dart';

import 'chat_list.dart';
import 'conversation.dart';
import 'data.dart';
import 'phone_home.dart';
import 'settings.dart';
import 'theme.dart';
import 'widgets.dart';

const _sidebarWidth = 320.0;
const _settingsDuration = Duration(milliseconds: 200);
const _settingsOffset = 24.0;

class ChatApp extends StatefulWidget {
  const ChatApp({super.key});

  @override
  State<ChatApp> createState() => _ChatAppState();
}

class _ChatAppState extends State<ChatApp> {
  ThemeMode _mode = ThemeMode.light;

  @override
  Widget build(BuildContext context) => ThemeChoice(
    mode: _mode,
    onChanged: (mode) => setState(() => _mode = mode),
    child: MaterialApp(
      title: 'Chats',
      debugShowCheckedModeBanner: false,
      theme: themeOf(ChatColors.light, Brightness.light),
      darkTheme: themeOf(ChatColors.dark, Brightness.dark),
      themeMode: _mode,
      themeAnimationStyle: AnimationStyle.noAnimation,
      builder: (context, child) => MediaQuery.withNoTextScaling(child: child!),
      home: isAndroid ? const PhoneHome() : const _WindowsHome(),
    ),
  );
}

class _WindowsHome extends StatefulWidget {
  const _WindowsHome();

  @override
  State<_WindowsHome> createState() => _WindowsHomeState();
}

class _WindowsHomeState extends State<_WindowsHome> with SingleTickerProviderStateMixin {
  Chat? _chat;
  late final _settings = AnimationController(vsync: this, duration: _settingsDuration);
  late final _settingsPosition = CurvedAnimation(parent: _settings, curve: curve);

  void _openChat(Chat chat) {
    setState(() {
      _chat = chat;
      chat.unread = 0;
    });
    _settings.value = 0;
  }

  void _toggleSettings() => setState(() => _settings.toggle());

  @override
  void dispose() {
    _settingsPosition.dispose();
    _settings.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final colors = ChatColors.of(context);
    final chat = _chat;

    return Material(
      color: colors.background,
      child: Row(
        children: [
          SizedBox(
            width: _sidebarWidth,
            child: Column(
              children: [
                Header(
                  left: 12,
                  children: [
                    Expanded(child: Text('Chats', style: ChatText.title)),
                    ChatIconButton(
                      icon: Icons.settings_outlined,
                      label: 'Settings',
                      onPressed: _toggleSettings,
                    ),
                  ],
                ),
                Expanded(
                  child: ChatList(openId: chat?.id, onOpen: _openChat),
                ),
              ],
            ),
          ),
          SizedBox(
            width: 1,
            height: double.infinity,
            child: ColoredBox(color: colors.line),
          ),
          Expanded(
            child: ClipRect(
              child: AnimatedBuilder(
                animation: _settings,
                builder: (context, conversation) => Stack(
                  fit: StackFit.expand,
                  children: [
                    conversation!,
                    if (!_settings.isDismissed)
                      Opacity(
                        opacity: _settingsPosition.value,
                        child: Transform.translate(
                          offset: Offset(_settingsOffset * (1 - _settingsPosition.value), 0),
                          child: Settings(onClose: _toggleSettings),
                        ),
                      ),
                  ],
                ),
                child: ColoredBox(
                  color: colors.canvas,
                  child: chat == null
                      ? Center(
                          child: Text('Select a chat', style: TextStyle(color: colors.muted)),
                        )
                      : Conversation(
                          key: ValueKey(chat.id),
                          chat: chat,
                          isCovered: _settings.isForwardOrCompleted,
                        ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
