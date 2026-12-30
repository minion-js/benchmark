import { List, ListDataSource, type ListItem, View } from 'nitro-ui-renderer';
import { createContext, useContext, useLayoutEffect, useState } from 'react';

import { getName, type Message } from '../utils/data.ts';
import { formatDate } from '../utils/format.ts';
import { getExcerpt, splitMatches } from '../utils/getExcerpt.ts';
import { FILL } from '../utils/metrics.ts';
import { useTheme } from '../utils/theme.ts';
import { AppText } from './AppText.tsx';
import { Touchable } from './Touchable.tsx';

const ROW_HEIGHT = 64;

export type SearchResult = { message: Message; text: string };

type Items = { result: SearchResult };
type SearchContextValue = { query: string; onSelect: (id: number) => void };

const SearchContext = createContext<SearchContextValue>({ query: '', onSelect: () => {} });

const Excerpt = ({ text, query }: { text: string; query: string }) => {
    const { colors } = useTheme();
    const parts = splitMatches(getExcerpt(text, query).replaceAll('\n', ' '), query);

    // a Text has one style, so every part is a view of its own
    return (
        <View layout={{ flexDirection: 'row', overflow: 'hidden' }}>
            {parts.map((part, index) => (
                <AppText
                    key={index}
                    numberOfLines={1}
                    text={part.text}
                    layout={{ flexShrink: index === parts.length - 1 ? 1 : 0 }}
                    style={{ background: part.isMatch ? colors.match : undefined }}
                />
            ))}
        </View>
    );
};

const ResultRow = ({ message, text }: SearchResult) => {
    const { colors } = useTheme();
    const { query, onSelect } = useContext(SearchContext);

    return (
        <Touchable
            pressedColor={colors.hover}
            onPress={() => onSelect(message.id)}
            layout={{ height: ROW_HEIGHT, padding: 12, justifyContent: 'center' }}
        >
            <View layout={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <AppText
                    variant='name'
                    numberOfLines={1}
                    text={getName(message.author)}
                    layout={{ flex: 1 }}
                />
                <AppText variant='small' text={formatDate(message.time)} color={colors.muted} />
            </View>
            <Excerpt text={text} query={query} />
        </Touchable>
    );
};

const renderers = {
    result: ({ item }: { item: ListItem<Items> }) => <ResultRow key={item.key} {...item.data} />,
};

type SearchResultsProps = SearchContextValue & { results: SearchResult[] };

export const SearchResults = ({ results, query, onSelect }: SearchResultsProps) => {
    const { colors } = useTheme();
    const [dataSource] = useState(
        () =>
            new ListDataSource<Items>({
                isContentEqualByType: { result: (first, second) => first.data === second.data },
            }),
    );

    useLayoutEffect(() => {
        dataSource.replaceData(
            results.map((result) => ({
                type: 'result',
                key: String(result.message.id),
                data: result,
                height: ROW_HEIGHT,
            })),
        );
    }, [dataSource, results]);

    return (
        <SearchContext value={{ query, onSelect }}>
            <Touchable layout={FILL} style={{ background: colors.background }}>
                <List
                    dataSource={dataSource}
                    renderers={renderers}
                    estimatedItemSize={ROW_HEIGHT}
                    layout={{ flex: 1 }}
                />
            </Touchable>
        </SearchContext>
    );
};
