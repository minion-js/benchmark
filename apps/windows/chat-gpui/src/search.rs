use std::ops::Range;

use crate::data::Message;

const CONTEXT_LENGTH: usize = 20;

pub struct Excerpt {
    pub text: String,
    pub matches: Vec<Range<usize>>,
}

pub fn filter_messages(messages: &[Message], query: &str) -> Vec<usize> {
    if query.is_empty() {
        return vec![];
    }

    let query = query.to_lowercase();

    (0..messages.len())
        .rev()
        .filter(|&i| messages[i].text().to_lowercase().contains(&query))
        .collect()
}

// matches as byte ranges of the original text, whose lower case can have another length
fn find_matches(text: &str, query: &str) -> Vec<Range<usize>> {
    let mut lower = String::new();
    let mut origins = vec![];

    for (start, letter) in text.char_indices() {
        for part in letter.to_lowercase() {
            lower.push(part);
            origins.resize(lower.len(), start..start + letter.len_utf8());
        }
    }

    lower
        .match_indices(&query.to_lowercase())
        .map(|(start, found)| origins[start].start..origins[start + found.len() - 1].end)
        .collect()
}

pub fn excerpt(text: &str, query: &str) -> Excerpt {
    let matches = find_matches(text, query);
    let first = matches[0].start;
    let is_cut = text[..first].chars().count() > CONTEXT_LENGTH;

    if !is_cut {
        return Excerpt {
            text: text.into(),
            matches,
        };
    }

    // the space before the first word that starts within the context
    let earliest = text[..first]
        .char_indices()
        .rev()
        .nth(CONTEXT_LENGTH)
        .unwrap()
        .0;
    let start = text[earliest..first]
        .find(' ')
        .map_or(first, |space| earliest + space + 1);
    let shift = |position: usize| position - start + '…'.len_utf8();

    Excerpt {
        text: format!("…{}", &text[start..]),
        matches: matches
            .iter()
            .map(|m| shift(m.start)..shift(m.end))
            .collect(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn check(text: &str, query: &str, expected: &str, found: &[&str]) {
        let result = excerpt(text, query);
        assert_eq!(result.text, expected);
        assert_eq!(
            result
                .matches
                .iter()
                .map(|m| &result.text[m.clone()])
                .collect::<Vec<_>>(),
            found
        );
    }

    #[test]
    fn cuts_at_a_word() {
        check("The Harbour", "harbour", "The Harbour", &["Harbour"]);
        check(
            "Yesterday evening we walked to the harbour, harbour",
            "harbour",
            "…we walked to the harbour, harbour",
            &["harbour", "harbour"],
        );
        check("İİ 👋 harbour", "HARBOUR", "İİ 👋 harbour", &["harbour"]);
    }
}
