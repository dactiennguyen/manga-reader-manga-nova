const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withUniwindConfig } = require('uniwind/metro');

// react-native-app-core requires these inside try/catch for its git update mode, which Manganova does not use.
// Resolving them to an empty module keeps them out of the bundle, and the library falls back on its own.
const UNUSED_BY_APP_CORE = [/^react-native-fs(\/|$)/, /^isomorphic-git(\/|$)/];

const config = mergeConfig(getDefaultConfig(__dirname), {
  resolver: {
    resolveRequest: (context, moduleName, platform) =>
      UNUSED_BY_APP_CORE.some(pattern => pattern.test(moduleName))
        ? { type: 'empty' }
        : context.resolveRequest(context, moduleName, platform),
  },
});

// Must stay the outermost wrapper.
module.exports = withUniwindConfig(config, {
  cssEntryFile: './global.css',
  dtsFile: './src/uniwind-types.d.ts',
});
