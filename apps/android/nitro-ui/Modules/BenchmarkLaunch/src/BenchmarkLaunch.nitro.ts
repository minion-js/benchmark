import { Android, iOS, type HybridObject } from 'nitro-core';

export * from '#nitro/BenchmarkLaunch';

@iOS({ language: 'swift', implementation: { className: 'HybridBenchmarkLaunch' } })
@Android({ language: 'kotlin', implementation: { className: 'HybridBenchmarkLaunch' } })
export declare class BenchmarkLaunch extends HybridObject {
    public constructor();
    scenario(): string;
}
