const resolveWorklets = require('react-native-worklets/jest/resolver.js');

// the start of Reanimated for a phone needs its native module
module.exports = (request, options) => {
    const isStart = request === './initializers' && /reanimated[\\/]src$/.test(options.basedir);
    const extensions = isStart
        ? options.extensions.filter((extension) => !extension.includes('native'))
        : options.extensions;

    return resolveWorklets(request, { ...options, extensions });
};
