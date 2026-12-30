import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'theme.dart';
import 'widgets.dart';

const _labels = {
  ThemeMode.system: 'System',
  ThemeMode.light: 'Light',
  ThemeMode.dark: 'Dark',
};

class ThemeChoice extends InheritedWidget {
  const ThemeChoice({required this.mode, required this.onChanged, required super.child, super.key});

  static ThemeChoice of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ThemeChoice>()!;

  final ThemeMode mode;
  final ValueChanged<ThemeMode> onChanged;

  @override
  bool updateShouldNotify(ThemeChoice oldWidget) => mode != oldWidget.mode;
}

class Settings extends StatelessWidget {
  const Settings({required this.onClose, super.key});

  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final choice = ThemeChoice.of(context);
    final colors = ChatColors.of(context);

    return CallbackShortcuts(
      bindings: {const SingleActivator(LogicalKeyboardKey.escape): onClose},
      child: Focus(
        autofocus: true,
        child: ColoredBox(
          color: colors.background,
          child: RadioGroup(
            groupValue: choice.mode,
            onChanged: (mode) => choice.onChanged(mode!),
            child: Column(
              children: [
                Header(
                  left: 8,
                  children: [
                    ChatIconButton(icon: Icons.arrow_back, label: 'Back', onPressed: onClose),
                    Expanded(child: Text('Settings', style: ChatText.title)),
                  ],
                ),
                for (final MapEntry(key: mode, value: label) in _labels.entries)
                  GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: () => choice.onChanged(mode),
                    child: Container(
                      height: 56,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      child: Row(
                        spacing: 12,
                        children: [
                          SizedBox.square(
                            dimension: 20,
                            child: Radio(
                              value: mode,
                              fillColor: WidgetStateProperty.resolveWith(
                                (states) => states.contains(WidgetState.selected)
                                    ? colors.accent
                                    : colors.muted,
                              ),
                            ),
                          ),
                          Text(label),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
