import { defineMinionConfig } from 'minion-js/config';

export default defineMinionConfig({
    framework: 'react',
    entry: 'src/main.tsx',
    applicationId: 'dev.minionbench.chat',
    routing: true,
    plugins: { audio: true, window: true },
    windowsConfig: {
        displayName: 'Chat Minion',
        version: '1.0.0',
        architectures: ['x64'],
        window: { width: 1200, height: 800, minWidth: 720, minHeight: 480 },
        identity: { publisher: 'CN=Benchmark' },
    },
});
