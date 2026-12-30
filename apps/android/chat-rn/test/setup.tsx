jest.mock('react-native-worklets', () => require('react-native-worklets/src/mock'));
jest.mock('react-native-reanimated', () => {
    const scroller = Object.assign(() => {}, { current: null });

    // the ref of the mock cannot be called, the real one can
    return { ...require('react-native-reanimated/mock'), useAnimatedRef: () => scroller };
});
jest.mock('react-native-keyboard-controller', () =>
    require('react-native-keyboard-controller/jest'),
);
jest.mock(
    'react-native-safe-area-context',
    () => require('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-native-clipboard/clipboard', () => ({ setString: jest.fn() }));
jest.mock('../src/utils/layout', () => ({
    ...jest.requireActual('../src/utils/layout'),
    measure: async () => ({ x: 0, y: 0, width: 260, height: 195 }),
}));
jest.mock('../src/specs/NativeChatHost', () => ({
    getConstants: () => ({ isSilent: true }),
    readAsset: async (path: string) =>
        require('node:fs').readFileSync(`android/app/src/main/assets/${path}`, 'utf8'),
    setNavigationBar: jest.fn(),
}));
jest.mock('react-native-video', () => ({ __esModule: true, default: 'Video', ViewType: {} }));
require('@shopify/flash-list/jestSetup');

Object.assign(globalThis, {
    WebSocket: class {
        addEventListener() {}
        removeEventListener() {}
    },
});
