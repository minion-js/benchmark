import { useEffect } from 'react';
import { CenterButton, mark } from '../shared.tsx';
import { router } from '../router.ts';

// Navigation home: one centered button that opens the detail page.
export default function Home() {
    useEffect(() => mark('nav'), []);

    return <CenterButton label="Open details" onPress={() => router.goto('/detail')} />;
}
