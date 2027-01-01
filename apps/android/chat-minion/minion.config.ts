import { defineConfig } from 'minion-js/config';

export default defineConfig({
    framework: 'react',
    entry: '../../windows/chat-minion/src/main.tsx',
    id: 'dev.minionbench.chat',
    routing: true,
    plugins: { audio: true, haptics: true },
    android: { versionName: '1.0.0', abiFilters: ['arm64-v8a'], screenOrientation: 'portrait' },
});
