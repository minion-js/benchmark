import { defineConfig } from 'minion-js/config';

export default defineConfig({
    framework: 'react',
    entry: 'src/main.tsx',
    id: 'dev.minionbench.minion',
    android: {
        activity: 'dev.minionbench.minion.MainActivity',
        minSdk: 24,
        targetSdk: 35,
        versionCode: 1,
        versionName: '1.0',
        abiFilters: ['arm64-v8a']
    },
    routing: true,
    scheme: ['bench']
});
