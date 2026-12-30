use gpui::{
    AnyElement, Bounds, ContentMask, Context, Corners, Div, Entity, InteractiveElement,
    IntoElement, MouseButton, MouseDownEvent, ParentElement, Pixels, Rgba, SharedString,
    StatefulInteractiveElement, Styled, TextRun, Window, canvas, div, fill, point,
    prelude::FluentBuilder, px, size,
};

use crate::{
    data::{Content, Link, Message, Photo, Video, Voice, name_of, person},
    grouping::describe_message,
    images::remote_image,
    message_list::MessageList,
    theme::Palette,
    time::{format_date, format_duration, format_time},
    ui::{TextStyles, icon},
    voice_player::VoicePlayer,
};

const SIDE_MARGIN: f32 = 16.;
const GROUP_INDENT: f32 = 40.;
const MAX_BUBBLE_WIDTH: f32 = 480.;
const BUBBLE_PADDING: f32 = 12.;
const MEDIA_SIZE: f32 = 320.;
const MEDIA_RADIUS: f32 = 14.;
const WAVE_WIDTH: f32 = 192.;
const BAR_WIDTH: f32 = 2.;
const BAR_STEP: f32 = 4.;

pub fn fit(width: f32, height: f32, maximum_width: f32, maximum_height: f32) -> (f32, f32) {
    let scale = (maximum_width / width).min(maximum_height / height);

    (width * scale, height * scale)
}

fn measure(text: &SharedString, window: &Window) -> Pixels {
    let style = window.text_style();
    let widths = text.split('\n').map(|line| {
        let run = TextRun {
            len: line.len(),
            font: style.font(),
            color: style.color,
            background_color: None,
            underline: None,
            strikethrough: None,
        };

        window
            .text_system()
            .shape_line(line.to_string().into(), px(14.), &[run], None)
            .width()
    });

    widths.fold(px(0.), Pixels::max)
}

fn pill() -> Div {
    div()
        .absolute()
        .bottom(px(8.))
        .flex()
        .items_center()
        .gap(px(4.))
        .h(px(20.))
        .px(px(8.))
        .rounded(px(10.))
        .bg(gpui::rgba(0x00000080))
        .text_color(gpui::rgb(0xffffff))
        .small_text()
}

fn time_line(message: &Message, palette: &Palette) -> Div {
    div()
        .self_end()
        .small_text()
        .text_color(palette.muted)
        .child(format_time(message.time))
}

fn link_card(link: &Link, palette: &Palette) -> impl IntoElement {
    div()
        .flex()
        .items_center()
        .gap(px(8.))
        .w(px(320.))
        .max_w_full()
        .h(px(88.))
        .mt(px(6.))
        .p(px(8.))
        .rounded(px(8.))
        .bg(palette.inset)
        .child(remote_image(&link.image, 6.).flex_none().size(px(72.)))
        .child(
            div()
                .flex_1()
                .min_w_0()
                .child(div().truncate().name_text().child(link.title.clone()))
                .child(
                    div()
                        .truncate()
                        .text_color(palette.muted)
                        .child(link.description.clone()),
                )
                .child(
                    div()
                        .truncate()
                        .small_text()
                        .text_color(palette.muted)
                        .child(link.site.clone()),
                ),
        )
}

fn render_wave(
    wave: Vec<f32>,
    player: Entity<VoicePlayer>,
    index: usize,
    muted: Rgba,
    accent: Rgba,
) -> impl IntoElement {
    canvas(
        |_, _, _| (),
        move |bounds, _, window, cx| {
            let player = player.read(cx);
            let played = bounds.size.width * player.fraction(index).unwrap_or(0.);
            let paint_bars = |window: &mut Window, color: Rgba| {
                for (bar, &level) in wave.iter().enumerate() {
                    let origin = bounds.origin
                        + point(
                            px(bar as f32 * BAR_STEP),
                            (bounds.size.height - px(level)) / 2.,
                        );
                    let bar = Bounds::new(origin, size(px(BAR_WIDTH), px(level)));
                    window.paint_quad(fill(bar, color));
                }
            };
            paint_bars(window, muted);

            // the mask cuts the played part within a bar
            let mask = ContentMask {
                bounds: Bounds::new(bounds.origin, size(played, bounds.size.height)),
            };
            window.with_content_mask(Some(mask), |window| paint_bars(window, accent));

            if player.is_playing(index) {
                window.request_animation_frame();
            }
        },
    )
    .w(px(WAVE_WIDTH))
    .h_full()
}

impl MessageList {
    pub(crate) fn render_message(
        &mut self,
        index: usize,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) -> AnyElement {
        let palette = Palette::of(cx);
        let message = self.messages[index].clone();
        let grouping = describe_message(&self.messages, index, self.is_group);
        let is_own = message.author == 0;
        let indent = if self.is_group && !is_own {
            GROUP_INDENT
        } else {
            0.
        };
        let space = f32::from(self.width()) - 2. * SIDE_MARGIN - indent;
        let maximum = space.min(MAX_BUBBLE_WIDTH);
        let has_name = grouping.has_name;
        let content = div()
            .flex()
            .flex_col()
            .max_w(px(maximum))
            .ml(px(indent))
            .when(is_own, |content| content.ml_auto())
            .when(message.has_bubble(), |content| {
                let bubble = content
                    .px(px(BUBBLE_PADDING))
                    .py(px(8.))
                    .rounded(px(18.))
                    .when(self.is_wrapped(index, maximum, window), |bubble| {
                        bubble.w(px(maximum))
                    });

                if is_own {
                    bubble.rounded_br(px(4.)).bg(palette.outgoing)
                } else {
                    bubble.rounded_bl(px(4.)).bg(palette.incoming)
                }
            })
            .when(has_name, |content| {
                content.child(
                    div()
                        .truncate()
                        .author_text(&palette)
                        .child(name_of(message.author)),
                )
            });
        let content = self.render_content(content, index, &message, maximum, &palette, cx);
        let text = message.text();
        let content = content.on_mouse_down(
            MouseButton::Right,
            cx.listener(move |this, event: &MouseDownEvent, window, cx| {
                this.open_menu(text.clone(), event.position, window, cx);
            }),
        );

        div()
            .id(("message", index))
            .w_full()
            .px(px(SIDE_MARGIN))
            .pt(px(grouping.gap))
            .when(grouping.starts_day, |row| {
                row.child(
                    div().flex().justify_center().py(px(12.)).child(
                        div()
                            .h(px(24.))
                            .px(px(10.))
                            .flex()
                            .items_center()
                            .rounded(px(12.))
                            .bg(palette.background)
                            .text_color(palette.muted)
                            .small_text()
                            .child(format_date(message.time)),
                    ),
                )
            })
            .child(
                div()
                    .relative()
                    .flex()
                    .when(grouping.has_avatar, |line| {
                        line.child(
                            remote_image(&person(message.author).avatar, 16.)
                                .absolute()
                                .top_0()
                                .left_0()
                                .size(px(32.)),
                        )
                    })
                    .child(content),
            )
            .into_any_element()
    }

    // a text of several lines makes its bubble as wide as possible
    fn is_wrapped(&mut self, index: usize, maximum: f32, window: &Window) -> bool {
        let text = self.messages[index].text();
        let width = *self
            .text_widths
            .entry(index)
            .or_insert_with(|| measure(&text, window));

        width > px(maximum - 2. * BUBBLE_PADDING)
    }

    fn render_content(
        &self,
        content: Div,
        index: usize,
        message: &Message,
        maximum: f32,
        palette: &Palette,
        cx: &Context<Self>,
    ) -> Div {
        match &message.content {
            Content::Text { text } => content
                .child(text.clone())
                .child(time_line(message, palette)),
            Content::Emoji { text } => content
                .child(
                    div()
                        .text_size(px(40.))
                        .line_height(px(48.))
                        .child(text.clone()),
                )
                .child(time_line(message, palette)),
            Content::Reply { text, reply_to } => content
                .child(self.render_quote(*reply_to, palette, cx))
                .child(text.clone())
                .child(time_line(message, palette)),
            Content::Link { text, link } => content
                .child(text.clone())
                .child(
                    div()
                        .truncate()
                        .text_color(palette.accent)
                        .child(link.url.clone()),
                )
                .child(link_card(link, palette))
                .child(time_line(message, palette)),
            Content::Photo { photo } => {
                content.child(self.render_photo(photo, message, index, maximum, cx))
            }
            Content::Sticker { sticker } => content
                .child(remote_image(&sticker.file, 0.).size(px(160.)))
                .child(time_line(message, palette)),
            Content::Video { video } => {
                content.child(self.render_video(video, message, index, maximum, cx))
            }
            Content::Voice { voice } => content
                .child(self.render_voice(voice, index, palette, cx))
                .child(
                    div()
                        .flex()
                        .justify_between()
                        .small_text()
                        .text_color(palette.muted)
                        .child(format_duration(voice.seconds))
                        .child(time_line(message, palette)),
                ),
        }
    }

    fn render_quote(
        &self,
        reply_to: usize,
        palette: &Palette,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        let original = &self.messages[reply_to - 1];

        div()
            .id("quote")
            .relative()
            .flex()
            .flex_col()
            .justify_center()
            .overflow_hidden()
            .h(px(44.))
            .mb(px(6.))
            .pl(px(11.))
            .pr(px(8.))
            .rounded(px(6.))
            .bg(palette.inset)
            .on_click(cx.listener(move |this, _, _, cx| this.show_message(reply_to - 1, cx)))
            .child(
                div()
                    .absolute()
                    .left_0()
                    .top_0()
                    .bottom_0()
                    .w(px(3.))
                    .rounded_l(px(3.))
                    .bg(palette.accent),
            )
            .child(
                div()
                    .truncate()
                    .author_text(palette)
                    .child(name_of(original.author)),
            )
            .child(div().truncate().child(original.summary()))
    }

    fn render_photo(
        &self,
        photo: &Photo,
        message: &Message,
        index: usize,
        maximum: f32,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        let list = cx.entity();
        let (width, height) = fit(
            photo.width,
            photo.height,
            MEDIA_SIZE.min(maximum),
            MEDIA_SIZE,
        );

        div()
            .id("photo")
            .relative()
            .w(px(width))
            .h(px(height))
            .on_click(cx.listener(move |this, _, window, cx| this.open_photo(index, window, cx)))
            .child(remote_image(&photo.file, MEDIA_RADIUS).size_full())
            .child(
                canvas(
                    move |bounds, _, cx| {
                        list.update(cx, |list, _| list.photo_places.insert(index, bounds));
                    },
                    |_, _, _, _| (),
                )
                .absolute()
                .size_full(),
            )
            .child(pill().right(px(8.)).child(format_time(message.time)))
    }

    fn render_video(
        &self,
        video: &Video,
        message: &Message,
        index: usize,
        maximum: f32,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        let videos = self.videos.clone();
        let has_frame = videos.read(cx).frame(index).is_some();
        let opened = video.clone();
        let (width, height) = fit(
            video.width,
            video.height,
            MEDIA_SIZE.min(maximum),
            MEDIA_SIZE,
        );

        div()
            .id("video")
            .relative()
            .w(px(width))
            .h(px(height))
            .on_click(cx.listener(move |this, _, window, cx| {
                this.open_video(index, opened.clone(), window, cx);
            }))
            .when(!has_frame, |media| {
                media.child(remote_image(&video.poster, MEDIA_RADIUS).size_full())
            })
            .child(
                canvas(
                    {
                        let video = video.clone();

                        move |bounds, window, cx| {
                            videos.update(cx, |videos, cx| {
                                videos.place(index, &video, bounds, window, cx)
                            })
                        }
                    },
                    |bounds, frame, window, _| {
                        if let Some(frame) = frame {
                            let radii = Corners::all(px(MEDIA_RADIUS));
                            window
                                .paint_image(bounds, bounds, radii, frame, 0, false)
                                .ok();
                        }
                    },
                )
                .absolute()
                .top_0()
                .left_0()
                .size_full(),
            )
            .child(
                pill()
                    .left(px(8.))
                    .child(format_duration(video.seconds))
                    .child(icon("volume-x", 14., gpui::rgb(0xffffff))),
            )
            .child(pill().right(px(8.)).child(format_time(message.time)))
    }

    fn render_voice(
        &self,
        voice: &Voice,
        index: usize,
        palette: &Palette,
        cx: &Context<Self>,
    ) -> impl IntoElement + use<> {
        let player = self.voice.clone();
        let is_playing = player.read(cx).is_playing(index);
        let file = voice.file.clone();
        let seconds = voice.seconds;
        let button = div()
            .id("play")
            .flex_none()
            .size(px(40.))
            .flex()
            .items_center()
            .justify_center()
            .rounded_full()
            .bg(palette.accent)
            .on_click(cx.listener(move |this, _, _, cx| {
                this.voice.update(cx, |player, cx| {
                    player.toggle(index, file.clone(), seconds, cx);
                });
            }))
            .child(icon(
                if is_playing { "pause" } else { "play" },
                20.,
                palette.on_accent,
            ));

        div()
            .flex()
            .gap(px(12.))
            .w(px(260.))
            .h(px(40.))
            .child(button)
            .child(render_wave(
                voice.wave.clone(),
                player,
                index,
                palette.muted,
                palette.accent,
            ))
    }
}
