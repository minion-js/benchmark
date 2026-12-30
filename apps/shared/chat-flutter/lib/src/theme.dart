import 'dart:io';

import 'package:material_ui/material_ui.dart';

final isAndroid = Platform.isAndroid;

const curve = Cubic(0.2, 0, 0, 1);

class ChatColors extends ThemeExtension<ChatColors> {
  const ChatColors({
    required this.background,
    required this.canvas,
    required this.text,
    required this.muted,
    required this.line,
    required this.hover,
    required this.selected,
    required this.accent,
    required this.incoming,
    required this.outgoing,
    required this.inset,
    required this.placeholder,
    required this.match,
  });

  static const light = ChatColors(
    background: Color(0xFFFFFFFF),
    canvas: Color(0xFFEEF1F4),
    text: Color(0xFF16181B),
    muted: Color(0xFF69717A),
    line: Color(0xFFDDE1E6),
    hover: Color(0xFFF1F3F6),
    selected: Color(0xFFDCE9FF),
    accent: Color(0xFF1F6FEB),
    incoming: Color(0xFFFFFFFF),
    outgoing: Color(0xFFCFE3FF),
    inset: Color.from(alpha: 0.06, red: 22 / 255, green: 24 / 255, blue: 27 / 255),
    placeholder: Color(0xFFD5DAE0),
    match: Color(0xFFFFE066),
  );

  static const dark = ChatColors(
    background: Color(0xFF15171A),
    canvas: Color(0xFF0D0F11),
    text: Color(0xFFF1F3F5),
    muted: Color(0xFF98A1AB),
    line: Color(0xFF292D32),
    hover: Color(0xFF1E2125),
    selected: Color(0xFF1D3357),
    accent: Color(0xFF4C8DFF),
    incoming: Color(0xFF22262B),
    outgoing: Color(0xFF1C4480),
    inset: Color.from(alpha: 0.08, red: 1, green: 1, blue: 1),
    placeholder: Color(0xFF2C3137),
    match: Color(0xFF7A5F00),
  );

  static const onAccent = Color(0xFFFFFFFF);

  static ChatColors of(BuildContext context) => Theme.of(context).extension<ChatColors>()!;

  final Color background;
  final Color canvas;
  final Color text;
  final Color muted;
  final Color line;
  final Color hover;
  final Color selected;
  final Color accent;
  final Color incoming;
  final Color outgoing;
  final Color inset;
  final Color placeholder;
  final Color match;

  @override
  ChatColors copyWith() => this;

  // a theme change is one step
  @override
  ChatColors lerp(ChatColors? other, double t) => t < 1 ? this : other!;
}

TextStyle _style(double size, double lineHeight, FontWeight weight) => TextStyle(
  fontFamily: isAndroid ? 'Roboto' : 'Segoe UI',
  fontFamilyFallback: isAndroid ? null : const ['Segoe UI Emoji'],
  fontSize: size,
  height: lineHeight / size,
  leadingDistribution: TextLeadingDistribution.even,
  fontWeight: weight,
  letterSpacing: 0,
);

final _strong = isAndroid ? FontWeight.w500 : FontWeight.w600;

abstract final class ChatText {
  static final title = isAndroid ? _style(20, 26, _strong) : _style(16, 22, _strong);
  static final name = isAndroid ? _style(16, 22, _strong) : _style(14, 20, _strong);
  static final body = isAndroid ? _style(16, 22, FontWeight.w400) : _style(14, 20, FontWeight.w400);
  static final author = _style(13, 18, _strong);
  static final small = _style(11, 14, FontWeight.w400);
  static final emoji = _style(40, 48, FontWeight.w400);
}

ThemeData themeOf(ChatColors colors, Brightness brightness) => ThemeData(
  brightness: brightness,
  colorScheme: ColorScheme.fromSeed(
    seedColor: colors.accent,
    brightness: brightness,
    primary: colors.accent,
    surface: colors.background,
    onSurface: colors.text,
  ),
  scaffoldBackgroundColor: colors.background,
  textTheme: TextTheme(bodyMedium: ChatText.body.copyWith(color: colors.text)),
  visualDensity: VisualDensity.standard,
  splashFactory: NoSplash.splashFactory,
  extensions: [colors],
);
