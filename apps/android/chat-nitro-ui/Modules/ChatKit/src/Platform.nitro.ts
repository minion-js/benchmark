import { Android, type HybridObject } from 'nitro-core';
import type { TextInput, View } from 'nitro-ui-renderer/hybrids';

export * from '#nitro/Platform';

@Android({ language: 'kotlin', implementation: { className: 'HybridPlatform' } })
export declare class Platform extends HybridObject {
    public constructor();
    readAsset(path: string): Promise<string>;
    copyText(text: string): void;
    setBars(isDark: boolean, isHidden: boolean): void;
    isAttached(view: View): boolean;
    setPressedColor(view: View, color: number): void;
    styleInput(input: TextInput, color: number, hintColor: number, cursorColor: number): void;
    clearInput(input: TextInput): void;
    // these three take the view around a List
    getEndDistance(container: View): number;
    scrollListBy(container: View, distance: number): void;
    scrollListToEnd(container: View, duration: number): void;
}
