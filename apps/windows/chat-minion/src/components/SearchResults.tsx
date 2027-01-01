import { Pressable, ScrollView, View, VirtualizedList } from 'minion-js';
import type { ReactNode } from 'react';

import { getName, type Message } from '../utils/data.ts';
import { formatDate } from '../utils/format.ts';
import { useTheme } from '../utils/theme.ts';
import { useBarInsets } from '../utils/useBarInsets.ts';
import { WHEEL_STEP } from '../utils/wheel.ts';
import { AppText } from './AppText.tsx';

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
    onSelect: (id: number) => void;
};

export const SearchResults = ({ results, query, onSelect }: SearchResultsProps) => {
    const { colors } = useTheme();
    const { left, right } = useBarInsets();

    return (
        <ScrollView
            wheelStep={WHEEL_STEP}
            style={{
                position: 'absolute',
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
                backgroundColor: colors.background,
            }}
        >
            <VirtualizedList
                itemKeys={results.map(({ message }) => message.id)}
                itemSize={ROW_HEIGHT}
                renderItem={(index) => {
                    const { message, text } = results[index];

                    return (
                        <Pressable
                            onPress={() => onSelect(message.id)}
                            style={({ hovered, pressed }) => ({
                                height: ROW_HEIGHT,
                                paddingLeft: 12 + left,
                                paddingRight: 12 + right,
                                paddingVertical: 12,
                                justifyContent: 'center',
                                backgroundColor: hovered || pressed ? colors.hover : undefined,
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
                    );
                }}
            />
        </ScrollView>
    );
};
