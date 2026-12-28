import { useEffect } from 'react';
import { ScrollView, Text, View } from 'minion-js';
import { shown, SmallRow } from '../shared.tsx';

const ROWS = Array.from({ length: 60 }, (_, i) => i);

// Navigation detail: a header and 60 rows (about 240 nodes), all mounted.
export default function Detail() {
    useEffect(() => shown('NAV'), []);

    return (
        <ScrollView style={{ flex: 1, backgroundColor: '#ffffff' }}>
            <View style={{ padding: 16 }}>
                <Text style={{ fontSize: 24, fontWeight: 700, color: '#19232d' }}>Details</Text>
            </View>
            {ROWS.map((i) => (
                <SmallRow key={i} i={i} />
            ))}
        </ScrollView>
    );
}
