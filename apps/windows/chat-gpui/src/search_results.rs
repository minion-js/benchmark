use std::rc::Rc;

use gpui::{
    Context, EventEmitter, HighlightStyle, InteractiveElement, IntoElement, ParentElement, Render,
    ScrollStrategy, SharedString, StatefulInteractiveElement, Styled, StyledText,
    UniformListScrollHandle, Window, div, point, px, uniform_list,
};

use crate::{
    data::{Message, name_of},
    search::{excerpt, filter_messages},
    theme::Palette,
    time::format_date,
    ui::{TextStyles, wheel_area, wheel_distance},
};

const ROW_HEIGHT: f32 = 64.;

pub struct OpenResult(pub usize);

struct SearchResult {
    index: usize,
    message: Message,
}

pub struct SearchResults {
    query: SharedString,
    results: Rc<Vec<SearchResult>>,
    scroll: UniformListScrollHandle,
}

impl EventEmitter<OpenResult> for SearchResults {}

impl SearchResults {
    pub fn new() -> Self {
        Self {
            query: SharedString::default(),
            results: Rc::default(),
            scroll: UniformListScrollHandle::new(),
        }
    }

    pub fn search(&mut self, messages: &[Message], query: SharedString, cx: &mut Context<Self>) {
        self.results = Rc::new(
            filter_messages(messages, &query)
                .into_iter()
                .map(|index| SearchResult {
                    index,
                    message: messages[index].clone(),
                })
                .collect(),
        );
        self.query = query;
        // a new query starts at its newest result
        self.scroll.scroll_to_item(0, ScrollStrategy::Top);
        cx.notify();
    }

    pub fn count_label(&self) -> Option<String> {
        let count = self.results.len();
        let unit = if count == 1 { "result" } else { "results" };

        (!self.query.is_empty()).then(|| format!("{count} {unit}"))
    }

    fn render_row(
        &self,
        result: &SearchResult,
        palette: &Palette,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        let SearchResult { index, message } = result;
        let index = *index;
        let found = excerpt(&message.text(), &self.query);
        let style = HighlightStyle {
            background_color: Some(palette.highlight.into()),
            ..Default::default()
        };
        let hover = palette.hover;

        div()
            .id(("result", index))
            .w_full()
            .h(px(ROW_HEIGHT))
            .p(px(12.))
            .hover(move |style| style.bg(hover))
            .on_click(cx.listener(move |_, _, _, cx| cx.emit(OpenResult(index))))
            .child(
                div()
                    .flex()
                    .items_center()
                    .gap(px(8.))
                    .child(
                        div()
                            .flex_1()
                            .min_w_0()
                            .truncate()
                            .name_text()
                            .child(name_of(message.author)),
                    )
                    .child(
                        div()
                            .flex_none()
                            .small_text()
                            .text_color(palette.muted)
                            .child(format_date(message.time)),
                    ),
            )
            .child(
                div().truncate().child(
                    StyledText::new(found.text)
                        .with_highlights(found.matches.into_iter().map(|range| (range, style))),
                ),
            )
    }
}

impl Render for SearchResults {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let palette = Palette::of(cx);
        let view = cx.entity().entity_id();
        let scroll = self.scroll.clone();

        div()
            .size_full()
            .relative()
            .bg(palette.background)
            .child(
                uniform_list(
                    "results",
                    self.results.len(),
                    cx.processor(
                        move |this: &mut Self, range: std::ops::Range<usize>, _, cx| {
                            range
                                .map(|row| this.render_row(&this.results[row], &palette, cx))
                                .collect::<Vec<_>>()
                        },
                    ),
                )
                .track_scroll(&self.scroll)
                .size_full(),
            )
            .child(wheel_area(move |event, _, cx| {
                let handle = &scroll.0.borrow().base_handle;
                let top = handle.offset().y - wheel_distance(event);
                handle.set_offset(point(px(0.), top.clamp(-handle.max_offset().y, px(0.))));
                cx.notify(view);
            }))
    }
}
