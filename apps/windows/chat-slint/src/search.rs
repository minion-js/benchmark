use std::ops::Range;

use crate::data::Message;

const CONTEXT_LENGTH: usize = 20;

#[derive(Debug, PartialEq)]
pub struct Part {
    pub text: String,
    pub is_match: bool,
}

/// Indexes of the messages that contain the query, newest first.
pub fn filter(messages: &[Message], query: &str) -> Vec<usize> {
    if query.is_empty() {
        return Vec::new();
    }

    let query = query.to_lowercase();

    (0..messages.len())
        .rev()
        .filter(|&index| messages[index].text().to_lowercase().contains(&query))
        .collect()
}

/// Places of the query in the text. Lower case can have another length, so characters are compared.
fn find_matches(text: &str, query: &str) -> Vec<Range<usize>> {
    let query: Vec<char> = query.to_lowercase().chars().collect();
    let letters: Vec<(char, Range<usize>)> = text
        .char_indices()
        .flat_map(|(start, letter)| {
            letter
                .to_lowercase()
                .map(move |lower| (lower, start..start + letter.len_utf8()))
        })
        .collect();
    let mut matches = Vec::new();
    let mut position = 0;

    while position + query.len() <= letters.len() {
        let end = position + query.len();

        if letters[position..end]
            .iter()
            .map(|(letter, _)| letter)
            .eq(&query)
        {
            matches.push(letters[position].1.start..letters[end - 1].1.end);
            position = end;
        } else {
            position += 1;
        }
    }

    matches
}

/// One line of a result, split at its matches.
pub fn highlight(text: &str, query: &str) -> Vec<Part> {
    let matches = find_matches(text, query);
    let first = matches[0].start;
    let mut position = 0;
    let mut parts = Vec::new();
    let mut push = |text: &str, is_match| {
        if !text.is_empty() {
            parts.push(Part {
                text: text.into(),
                is_match,
            });
        }
    };

    if text[..first].chars().count() > CONTEXT_LENGTH {
        let (earliest, _) = text[..first]
            .char_indices()
            .rev()
            .nth(CONTEXT_LENGTH)
            .unwrap();
        position = text[earliest..first]
            .find(' ')
            .map_or(first, |space| earliest + space + 1);
        push("…", false);
    }

    for Range { start, end } in matches {
        push(&text[position..start], false);
        push(&text[start..end], true);
        position = end;
    }

    push(&text[position..], false);

    parts
}

#[cfg(test)]
mod tests {
    use super::*;

    fn line(text: &str, query: &str) -> String {
        highlight(text, query)
            .iter()
            .map(|part| {
                if part.is_match {
                    format!("[{}]", part.text)
                } else {
                    part.text.clone()
                }
            })
            .collect()
    }

    #[test]
    fn marks_every_match_without_case() {
        assert_eq!(
            line("Harbour and harbour", "harbour"),
            "[Harbour] and [harbour]"
        );
    }

    #[test]
    fn cuts_at_most_twenty_characters_before_the_match() {
        assert_eq!(
            line(
                "Please bring the camera to the old harbour tonight",
                "harbour"
            ),
            "…camera to the old [harbour] tonight"
        );
    }

    #[test]
    fn keeps_a_short_start() {
        assert_eq!(line("Down at the harbour", "HAR"), "Down at the [har]bour");
    }
}
