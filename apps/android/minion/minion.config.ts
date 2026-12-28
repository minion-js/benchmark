import { defineMinionConfig } from 'minion-js/config';

export default defineMinionConfig({
    framework: 'react',
    entry: 'src/main.tsx',
    applicationId: 'dev.minionbench.minion',
    activity: 'dev.minionbench.minion.MainActivity',
    androidConfig: {
        minSdk: 24,
        targetSdk: 35,
        versionCode: 1,
        versionName: '1.0',
        abiFilters: ['arm64-v8a']
    },
    routing: true,
    scheme: ['bench']
});
