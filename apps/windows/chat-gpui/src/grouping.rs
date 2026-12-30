use crate::{data::Message, time::day_of};

const SAME_AUTHOR_GAP: f32 = 4.;
const OTHER_AUTHOR_GAP: f32 = 12.;

pub struct Grouping {
    pub starts_day: bool,
    pub has_avatar: bool,
    pub has_name: bool,
    pub gap: f32,
}

pub fn describe_message(messages: &[Message], index: usize, is_group: bool) -> Grouping {
    let message = &messages[index];
    let previous = index.checked_sub(1).map(|i| &messages[i]);
    let starts_day = previous.is_none_or(|p| day_of(p.time) != day_of(message.time));
    let starts_run = starts_day || previous.is_none_or(|p| p.author != message.author);
    let has_avatar = is_group && starts_run && message.author != 0;

    Grouping {
        starts_day,
        has_avatar,
        has_name: has_avatar && message.has_bubble(),
        gap: if starts_day {
            0.
        } else if starts_run {
            OTHER_AUTHOR_GAP
        } else {
            SAME_AUTHOR_GAP
        },
    }
}
