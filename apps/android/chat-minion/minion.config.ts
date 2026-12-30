import { defineMinionConfig } from 'minion-js/config';

export default defineMinionConfig({
    framework: 'react',
    entry: '../../windows/chat-minion/src/main.tsx',
    applicationId: 'dev.minionbench.chat',
    screenOrientation: 'portrait',
    routing: true,
    plugins: { audio: true, haptics: true },
    androidConfig: { versionName: '1.0.0', abiFilters: ['arm64-v8a'] },
});
