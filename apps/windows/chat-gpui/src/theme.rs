use gpui::{App, Global, Hsla, Rgba, Window, WindowAppearance, rgb, rgba};
use gpui_component::{Theme, ThemeMode};

#[derive(Clone, Copy, PartialEq)]
pub enum ThemeChoice {
    System,
    Light,
    Dark,
}

impl ThemeChoice {
    pub const ALL: [Self; 3] = [Self::System, Self::Light, Self::Dark];

    pub fn label(self) -> &'static str {
        match self {
            Self::System => "System",
            Self::Light => "Light",
            Self::Dark => "Dark",
        }
    }
}

#[derive(Clone, Copy)]
pub struct Palette {
    pub background: Rgba,
    pub canvas: Rgba,
    pub text: Rgba,
    pub muted: Rgba,
    pub line: Rgba,
    pub hover: Rgba,
    pub selected: Rgba,
    pub accent: Rgba,
    pub on_accent: Rgba,
    pub incoming: Rgba,
    pub outgoing: Rgba,
    pub inset: Rgba,
    pub placeholder: Rgba,
    pub highlight: Rgba,
}

impl Global for Palette {}

impl Palette {
    pub fn of(cx: &App) -> Self {
        *cx.global::<Self>()
    }

    fn light() -> Self {
        Self {
            background: rgb(0xffffff),
            canvas: rgb(0xeef1f4),
            text: rgb(0x16181b),
            muted: rgb(0x69717a),
            line: rgb(0xdde1e6),
            hover: rgb(0xf1f3f6),
            selected: rgb(0xdce9ff),
            accent: rgb(0x1f6feb),
            on_accent: rgb(0xffffff),
            incoming: rgb(0xffffff),
            outgoing: rgb(0xcfe3ff),
            inset: rgba(0x16181b0f),
            placeholder: rgb(0xd5dae0),
            highlight: rgb(0xffe066),
        }
    }

    fn dark() -> Self {
        Self {
            background: rgb(0x15171a),
            canvas: rgb(0x0d0f11),
            text: rgb(0xf1f3f5),
            muted: rgb(0x98a1ab),
            line: rgb(0x292d32),
            hover: rgb(0x1e2125),
            selected: rgb(0x1d3357),
            accent: rgb(0x4c8dff),
            on_accent: rgb(0xffffff),
            incoming: rgb(0x22262b),
            outgoing: rgb(0x1c4480),
            inset: rgba(0xffffff14),
            placeholder: rgb(0x2c3137),
            highlight: rgb(0x7a5f00),
        }
    }
}

pub fn apply_theme(choice: ThemeChoice, window: &mut Window, cx: &mut App) {
    let is_dark = match choice {
        ThemeChoice::System => matches!(
            window.appearance(),
            WindowAppearance::Dark | WindowAppearance::VibrantDark
        ),
        ThemeChoice::Light => false,
        ThemeChoice::Dark => true,
    };
    let palette = if is_dark {
        Palette::dark()
    } else {
        Palette::light()
    };
    let mode = if is_dark {
        ThemeMode::Dark
    } else {
        ThemeMode::Light
    };

    Theme::change(mode, None, cx);

    let theme = Theme::global_mut(cx);
    theme.font_family = "Segoe UI".into();
    theme.colors.foreground = palette.text.into();
    theme.colors.caret = palette.text.into();
    theme.colors.muted_foreground = palette.muted.into();
    theme.colors.selection = Hsla::from(palette.accent).opacity(0.3);
    Theme::sync_base(cx);
    cx.set_global(palette);
    window.refresh();
}
