import { defineConfig } from 'minion-js/config';

export default defineConfig({
    framework: 'react',
    entry: 'src/main.tsx',
    id: 'dev.minionbench.desktop',
    name: 'Benchmark',
    windows: {
        version: '1.0.0',
        architectures: ['x64'],
        identity: {
            publisher: 'CN=Benchmark'
        }
    }
});
