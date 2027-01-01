import { defineConfig } from 'minion-js/config';

export default defineConfig({
    framework: 'react',
    entry: 'src/main.tsx',
    id: 'dev.minionbench.chat',
    name: 'Chat Minion',
    routing: true,
    plugins: { audio: true, window: true },
    windows: {
        version: '1.0.0',
        architectures: ['x64'],
        window: { width: 1200, height: 800, minWidth: 720, minHeight: 480 },
        identity: { publisher: 'CN=Benchmark' },
    },
});
