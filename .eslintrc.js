const layer = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

const group = (names, message) => ({ group: names, message });

const MANGANOVA_ONLY = ['core', 'core/**', 'data', 'data/**', 'state', 'state/**', 'render', 'render/**', 'features/**', 'app/**', 'assets/**'];
const READER_RULE = 'The reader app only reaches Manganova through src/ui (shared Studio style), src/native, src/mode and the shared QR camera.';

module.exports = {
  root: true,
  extends: '@react-native',
  ignorePatterns: ['android/', 'docs/', 'dist/', 'src/uniwind-types.d.ts', 'src/reader/addons/builtin.generated.ts'],
  overrides: [
    // Two apps share the APK (see App.tsx and src/mode/appMode.ts). Manganova never imports the reader.
    {
      files: ['src/**'],
      excludedFiles: ['src/reader/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          { patterns: [group(['**/reader', '**/reader/**'], 'Manganova and the reader app stay separate; only App.tsx picks one.')] },
        ],
      },
    },
    // The reader app reaches Manganova only through src/ui (it wears the Studio style), src/native, src/mode and the shared QR camera.
    layer(['src/reader/*/*.{ts,tsx}'], [group(MANGANOVA_ONLY.map(dir => `../../${dir}`), READER_RULE)]),
    layer(['src/reader/*/*/*.{ts,tsx}'], [group(MANGANOVA_ONLY.map(dir => `../../../${dir}`), READER_RULE)]),
    { files: ['src/reader/lib/base64.ts', 'src/reader/lib/id.ts', 'src/reader/lib/sha256.ts'], rules: { 'no-bitwise': 'off' } },
    { files: ['src/reader/addons/registry.ts', '__tests__/reader/browserScripts.test.ts'], rules: { 'no-new-func': 'off' } },
    { files: ['__tests__/reader/browserScripts.test.ts'], rules: { 'no-script-url': 'off' } },
    layer(
      ['src/core/**'],
      [
        group(['react', 'react-native', 'react-native-*', '@shopify/*', 'zustand'], 'core stays plain TypeScript.'),
        group(['**/data/*', '**/state/*', '**/ui/*', '**/ui', '**/render/*', '**/features/*', '**/native/*', '**/app/*'], 'core imports core only.'),
      ],
    ),
    layer(['src/data/**'], [group(['**/state/useStory', '**/ui', '**/ui/*', '**/features/*', '**/render/*'], 'data must not reach upward.')]),
    layer(['src/render/**'], [group(['**/state/*', '**/data/*', '**/ui', '**/ui/*', '**/features/*'], 'render imports core only.')]),
    layer(['src/state/**'], [group(['**/data/*', '@op-engineering/op-sqlite', '**/ui', '**/ui/*', '**/features/*'], 'state reaches data through ports.')]),
    layer(['src/ui/**'], [group(['**/state/*', '**/data/*', '**/render/*', '**/features/*'], 'ui knows nothing about the app.')]),
    {
      files: ['src/features/**'],
      rules: {
        'no-restricted-imports': [
          'error',
          { patterns: [group(['**/data/*', '@op-engineering/op-sqlite', '**/app/*'], 'features go through state.')] },
        ],
        'no-restricted-syntax': [
          'error',
          {
            selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
            message: 'Use a token from global.css. Drawing palettes live in src/core.',
          },
          { selector: "Property[key.name='fontFamily']", message: 'Use <Text variant>.' },
          { selector: "Property[key.name='fontSize'][value.type='Literal']", message: 'Use <Text variant>.' },
        ],
      },
    },
  ],
};
