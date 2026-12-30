module.exports = {
    preset: '@react-native/jest-preset',
    resolver: '<rootDir>/test/resolver.js',
    setupFiles: ['react-native-gesture-handler/jestSetup'],
    setupFilesAfterEnv: ['<rootDir>/test/setup.tsx'],
    transformIgnorePatterns: [
        'node_modules/(?!(@react-native|react-native|@react-navigation|@shopify|react-native-.*)/)',
    ],
};
