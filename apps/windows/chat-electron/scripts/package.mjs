// Usage: node scripts/package.mjs <data folder> <output folder> <folder with the Electron zip>
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { flipFuses, FuseV1Options, FuseVersion } from '@electron/fuses';
import { packager } from '@electron/packager';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const DATA = ['people.json', 'chats.json', 'messages'];
const [dataFolder, outputFolder, electronZipDir] = process.argv
    .slice(2)
    .map((folder) => path.resolve(folder));
const root = path.resolve(import.meta.dirname, '..');
const stage = path.join(outputFolder, 'stage');
const { name, version, main, devDependencies } = JSON.parse(
    await readFile(path.join(root, 'package.json'), 'utf8'),
);

await rm(stage, { recursive: true, force: true });
await build({
    root,
    configFile: false,
    base: './',
    plugins: [react()],
    build: { outDir: path.join(stage, 'dist/renderer'), target: 'esnext', emptyOutDir: true },
});
await build({
    root,
    configFile: false,
    build: {
        outDir: path.join(stage, 'dist/main'),
        ssr: true,
        target: 'esnext',
        minify: true,
        emptyOutDir: true,
        rolldownOptions: {
            input: { main: 'electron/main.ts', preload: 'electron/preload.ts' },
            external: ['electron'],
            output: { format: 'cjs', entryFileNames: '[name].cjs' },
        },
    },
});

await mkdir(path.join(stage, 'dist/renderer/data'));
await Promise.all(
    DATA.map((entry) =>
        cp(path.join(dataFolder, entry), path.join(stage, 'dist/renderer/data', entry), {
            recursive: true,
        }),
    ),
);
await writeFile(path.join(stage, 'package.json'), JSON.stringify({ name, version, main }));

const [folder] = await packager({
    dir: stage,
    out: outputFolder,
    name,
    platform: 'win32',
    arch: 'x64',
    electronVersion: devDependencies.electron,
    electronZipDir,
    asar: true,
    overwrite: true,
});

await flipFuses(path.join(folder, `${name}.exe`), {
    version: FuseVersion.V1,
    [FuseV1Options.RunAsNode]: false,
    [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
    [FuseV1Options.EnableNodeCliInspectArguments]: false,
    [FuseV1Options.OnlyLoadAppFromAsar]: true,
});
console.log(folder);
