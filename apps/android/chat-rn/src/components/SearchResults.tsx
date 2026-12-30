import { FlashList } from '@shopify/flash-list';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { getName, type Message } from '../utils/data';
import { formatDate } from '../utils/format';
import { FILL } from '../utils/layout';
import { useTheme } from '../utils/theme';
import { AppText } from './AppText';

const ROW_HEIGHT = 64;
const MAX_LEAD = 20;

export type SearchResult = { message: Message; text: string };

// starts at a word, at most MAX_LEAD characters before the first match
const getExcerpt = (text: string, query: string) => {
    const match = text.toLowerCase().indexOf(query);
    const lead = match - MAX_LEAD;

    if (lead <= 0) return text;

    const wordOffset = text.slice(lead - 1, match + 1).search(/\s\S/);

    return `…${text.slice(wordOffset === -1 ? match : lead + wordOffset)}`;
};

const Excerpt = ({ text, query }: { text: string; query: string }) => {
    const { colors } = useTheme();
    const excerpt = getExcerpt(text, query).replaceAll('\n', ' ');
    const lowerCased = excerpt.toLowerCase();
    const parts: ReactNode[] = [];
    let end = 0;

    for (
        let start = lowerCased.indexOf(query);
        start !== -1;
        start = lowerCased.indexOf(query, end)
    ) {
        parts.push(excerpt.slice(end, start));
        end = start + query.length;
        parts.push(
            <AppText key={start} style={{ backgroundColor: colors.match }}>
                {excerpt.slice(start, end)}
            </AppText>,
        );
    }

    return (
        <AppText numberOfLines={1}>
            {parts}
            {excerpt.slice(end)}
        </AppText>
    );
};

type SearchResultsProps = {
    results: SearchResult[];
    query: string;
    // the height that the keyboard covers
    bottomInset: number;
    onSelect: (id: number) => void;
};

export const SearchResults = ({ results, query, bottomInset, onSelect }: SearchResultsProps) => {
    const { colors } = useTheme();

    return (
        <View style={[FILL, { backgroundColor: colors.background }]}>
            <FlashList
                data={results}
                extraData={query}
                keyExtractor={({ message }) => String(message.id)}
                keyboardShouldPersistTaps='handled'
                contentContainerStyle={{ paddingBottom: bottomInset }}
                renderItem={({ item: { message, text } }) => (
                    <Pressable
                        onPress={() => onSelect(message.id)}
                        style={({ pressed }) => ({
                            height: ROW_HEIGHT,
                            padding: 12,
                            justifyContent: 'center',
                            backgroundColor: pressed ? colors.hover : undefined,
                        })}
                    >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <AppText variant='name' numberOfLines={1} style={{ flex: 1 }}>
                                {getName(message.author)}
                            </AppText>
                            <AppText variant='small' style={{ color: colors.muted }}>
                                {formatDate(message.time)}
                            </AppText>
                        </View>
                        <Excerpt text={text} query={query} />
                    </Pressable>
                )}
            />
        </View>
    );
};
