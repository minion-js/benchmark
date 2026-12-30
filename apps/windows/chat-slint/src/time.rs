use chrono::DateTime;

const DAY_SECONDS: i64 = 86_400;

pub fn day_of(time: i64) -> i64 {
    time.div_euclid(DAY_SECONDS)
}

pub fn format_time(time: i64) -> String {
    DateTime::from_timestamp(time, 0)
        .unwrap()
        .format("%H:%M")
        .to_string()
}

pub fn format_date(time: i64) -> String {
    DateTime::from_timestamp(time, 0)
        .unwrap()
        .format("%-d %B %Y")
        .to_string()
}

pub fn format_duration(seconds: f64) -> String {
    let whole = seconds as u32;

    format!("{}:{:02}", whole / 60, whole % 60)
}
