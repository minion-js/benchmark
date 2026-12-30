const DAY_SECONDS: i64 = 86_400;
const MONTHS: [&str; 12] = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

pub fn day_of(time: i64) -> i64 {
    time.div_euclid(DAY_SECONDS)
}

pub fn format_time(time: i64) -> String {
    let minutes = time.rem_euclid(DAY_SECONDS) / 60;

    format!("{:02}:{:02}", minutes / 60, minutes % 60)
}

// days since 1970 to a date, from Howard Hinnant's civil_from_days
pub fn format_date(time: i64) -> String {
    let days = day_of(time) + 719_468;
    let era = days.div_euclid(146_097);
    let day_of_era = days.rem_euclid(146_097);
    let year_of_era =
        (day_of_era - day_of_era / 1_460 + day_of_era / 36_524 - day_of_era / 146_096) / 365;
    let day_of_year = day_of_era - (365 * year_of_era + year_of_era / 4 - year_of_era / 100);
    let shifted_month = (5 * day_of_year + 2) / 153;
    let day = day_of_year - (153 * shifted_month + 2) / 5 + 1;
    let month = (shifted_month + 2) % 12;
    let year = year_of_era + era * 400 + i64::from(month < 2);

    format!("{day} {} {year}", MONTHS[month as usize])
}

pub fn format_duration(seconds: f32) -> String {
    let whole = seconds as u32;

    format!("{}:{:02}", whole / 60, whole % 60)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_in_utc() {
        assert_eq!(format_time(1_776_170_470), "12:41");
        assert_eq!(format_date(1_776_170_470), "14 April 2026");
        assert_eq!(format_date(1_709_164_800), "29 February 2024");
        assert_eq!(format_date(1_767_225_600), "1 January 2026");
        assert_eq!(format_duration(60.4), "1:00");
    }
}
