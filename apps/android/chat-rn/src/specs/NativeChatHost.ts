import { type TurboModule, TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
    readonly getConstants: () => { isSilent: boolean };
    readonly readAsset: (path: string) => Promise<string>;
    readonly setNavigationBar: (isHidden: boolean, isDark: boolean) => void;
}

export default TurboModuleRegistry.getEnforcing<Spec>('ChatHost');
