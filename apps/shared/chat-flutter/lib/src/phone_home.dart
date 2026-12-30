import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'chat_list.dart';
import 'conversation.dart';
import 'data.dart';
import 'settings.dart';
import 'theme.dart';
import 'widgets.dart';

/// One screen at a time.
class PhoneHome extends StatefulWidget {
  const PhoneHome({super.key});

  @override
  State<PhoneHome> createState() => _PhoneHomeState();
}

class _PhoneHomeState extends State<PhoneHome> {
  void _open(Widget screen) => Navigator.push(context, _ScreenRoute(screen));

  void _openChat(Chat chat) {
    setState(() => chat.unread = 0);
    _open(Conversation(chat: chat, onBack: () => Navigator.pop(context)));
  }

  @override
  Widget build(BuildContext context) => _Moving(
    child: _Screen(
      hasBottomInset: false,
      child: Column(
        children: [
          Header(
            children: [
              Expanded(child: Text('Chats', style: ChatText.title)),
              ChatIconButton(
                icon: Icons.settings_outlined,
                label: 'Settings',
                onPressed: () => _open(Settings(onClose: () => Navigator.pop(context))),
              ),
            ],
          ),
          Expanded(child: ChatList(onOpen: _openChat)),
        ],
      ),
    ),
  );
}

/// Keeps the content away from the status bar, the navigation bar and the keyboard.
class _Screen extends StatelessWidget {
  const _Screen({required this.child, this.hasBottomInset = true});

  final Widget child;
  final bool hasBottomInset;

  @override
  Widget build(BuildContext context) {
    final icons = Theme.brightnessOf(context) == Brightness.light
        ? Brightness.dark
        : Brightness.light;
    final bars = SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      systemNavigationBarColor: Colors.transparent,
      systemNavigationBarContrastEnforced: false,
      statusBarIconBrightness: icons,
      systemNavigationBarIconBrightness: icons,
    );

    return AnnotatedRegion(
      value: bars,
      child: Material(
        color: ChatColors.of(context).background,
        child: Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
          child: SafeArea(bottom: hasBottomInset, child: child),
        ),
      ),
    );
  }
}

/// Moves to the left while the next screen comes in.
class _Moving extends StatelessWidget {
  const _Moving({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => SlideTransition(
    position: ModalRoute.of(context)!.secondaryAnimation!.drive(
      Tween(begin: Offset.zero, end: const Offset(-0.25, 0)).chain(CurveTween(curve: curve)),
    ),
    child: child,
  );
}

class _ScreenRoute extends PageRoute<void> {
  _ScreenRoute(this.screen);

  final Widget screen;

  @override
  Color? get barrierColor => null;
  @override
  String? get barrierLabel => null;
  @override
  bool get maintainState => true;
  @override
  Duration get transitionDuration => const Duration(milliseconds: 300);

  @override
  Widget buildPage(BuildContext context, Animation<double> _, Animation<double> _) => _Screen(
    child: ColoredBox(color: ChatColors.of(context).canvas, child: screen),
  );

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> _,
    Widget child,
  ) => SlideTransition(
    position: animation.drive(
      Tween(begin: const Offset(1, 0), end: Offset.zero).chain(CurveTween(curve: curve)),
    ),
    child: child,
  );
}
