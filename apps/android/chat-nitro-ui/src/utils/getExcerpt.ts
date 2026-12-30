const MAX_LEAD = 20;

// starts at a word, at most MAX_LEAD characters before the first match
export const getExcerpt = (text: string, query: string) => {
    const match = text.toLowerCase().indexOf(query);
    const lead = match - MAX_LEAD;

    if (lead <= 0) return text;

    const wordOffset = text.slice(lead - 1, match + 1).search(/\s\S/);

    return `…${text.slice(wordOffset === -1 ? match : lead + wordOffset)}`;
};

export const splitMatches = (text: string, query: string) => {
    const lowerCased = text.toLowerCase();
    const parts: { text: string; isMatch: boolean }[] = [];
    let end = 0;

    for (
        let start = lowerCased.indexOf(query);
        start !== -1;
        start = lowerCased.indexOf(query, end)
    ) {
        if (start > end) parts.push({ text: text.slice(end, start), isMatch: false });

        end = start + query.length;
        parts.push({ text: text.slice(start, end), isMatch: true });
    }

    if (end < text.length) parts.push({ text: text.slice(end), isMatch: false });

    return parts;
};
