export const minionPackage = 'dev.minionbench.minion';
export const minionActivity = minionPackage + '.MainActivity';

export const minionVariants = ['khr', 'ahb'].map((backend) => ({
    backend,
    name: 'minion-' + backend,
    pkg: minionPackage + '.' + backend,
    apk: 'minion/.deps/benchmark-apks/minion-' + backend + '.apk',
}));
