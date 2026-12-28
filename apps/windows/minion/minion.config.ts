import { defineMinionConfig } from 'minion-js/config';

export default defineMinionConfig({
    framework: 'react',
    entry: 'src/main.tsx',
    applicationId: 'dev.minionbench.desktop',
    windowsConfig: {
        displayName: 'Benchmark',
        version: '1.0.0',
        architectures: ['x64'],
        identity: {
            publisher: 'CN=Benchmark'
        }
    }
});
