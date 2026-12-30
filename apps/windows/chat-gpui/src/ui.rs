use std::sync::LazyLock;

use gpui::{
    App, Div, ElementId, InteractiveElement, IntoElement, ParentElement, Pixels, Rgba, ScrollDelta,
    ScrollEvent, SharedString, Stateful, Styled, Window, div, px, svg,
};
use gpui_component::animation::cubic_bezier;
use windows::Win32::UI::WindowsAndMessaging::{
    SPI_GETWHEELSCROLLLINES, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS, SystemParametersInfoW,
};

use crate::theme::Palette;

pub const HEADER_HEIGHT: f32 = 56.;
pub const LIST_WIDTH: f32 = 320.;

const NOTCH_PIXELS: f32 = 100.;

static WHEEL_LINES: LazyLock<f32> = LazyLock::new(|| {
    let mut lines = 3u32;
    unsafe {
        SystemParametersInfoW(
            SPI_GETWHEELSCROLLLINES,
            0,
            Some((&raw mut lines).cast()),
            SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0),
        )
        .ok();
    }

    lines as f32
});

pub fn curve(progress: f32) -> f32 {
    cubic_bezier(0.2, 0., 0., 1.)(progress)
}

// gpui multiplies the wheel with the lines of the system, one notch has to be 100 px
pub fn wheel_distance(event: &ScrollEvent) -> Pixels {
    match event.delta {
        ScrollDelta::Lines(lines) => px(-lines.y / *WHEEL_LINES * NOTCH_PIXELS),
        ScrollDelta::Pixels(pixels) => -pixels.y,
    }
}

// lies over a list and takes the wheel before the list does
pub fn wheel_area(
    listener: impl Fn(&ScrollEvent, &mut Window, &mut App) + 'static,
) -> impl IntoElement {
    div()
        .absolute()
        .inset_0()
        .on_scroll(move |event, window, cx| {
            cx.stop_propagation();
            listener(event, window, cx);
        })
}

pub trait TextStyles: Styled + Sized {
    fn title_text(self) -> Self {
        self.text_size(px(16.))
            .line_height(px(22.))
            .font_weight(gpui::FontWeight::SEMIBOLD)
    }

    fn name_text(self) -> Self {
        self.font_weight(gpui::FontWeight::SEMIBOLD)
    }

    fn author_text(self, palette: &Palette) -> Self {
        self.text_size(px(13.))
            .line_height(px(18.))
            .font_weight(gpui::FontWeight::SEMIBOLD)
            .text_color(palette.accent)
    }

    fn small_text(self) -> Self {
        self.text_size(px(11.)).line_height(px(14.))
    }
}

impl<T: Styled> TextStyles for T {}

pub fn icon(name: &'static str, size: f32, color: Rgba) -> impl IntoElement {
    svg()
        .path(SharedString::from(format!("icons/{name}.svg")))
        .flex_none()
        .size(px(size))
        .text_color(color)
}

pub fn icon_button(id: impl Into<ElementId>, name: &'static str, color: Rgba) -> Stateful<Div> {
    div()
        .id(id)
        .flex_none()
        .size(px(40.))
        .flex()
        .items_center()
        .justify_center()
        .child(icon(name, 20., color))
}

pub fn header(palette: &Palette) -> Div {
    div()
        .flex_none()
        .flex()
        .items_center()
        .gap(px(12.))
        .h(px(HEADER_HEIGHT))
        // as much as the line below takes
        .pt(px(1.))
        .pl(px(16.))
        .pr(px(8.))
        .border_b_1()
        .border_color(palette.line)
        .bg(palette.background)
}

pub fn badge(count: u32, palette: &Palette) -> Div {
    div()
        .flex_none()
        .min_w(px(20.))
        .h(px(20.))
        .px(px(6.))
        .flex()
        .items_center()
        .justify_center()
        .rounded(px(10.))
        .bg(palette.accent)
        .text_color(palette.on_accent)
        .small_text()
        .child(count.to_string())
}
