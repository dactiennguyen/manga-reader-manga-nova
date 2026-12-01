// ESM-only packages must be compiled by Babel when running under Jest.
const ESM_PACKAGES = [
  '(jest-)?react-native',
  '@react-native(-community)?',
  '@react-navigation',
  'react-native-.*',
  '@shopify/.*',
  '@dr.pogodin',
  '@react-native-documents',
  'uniwind',
  'phosphor-react-native',
  '@preeternal',
  '@react-native-clipboard',
];

module.exports = {
  preset: '@react-native/jest-preset',
  setupFiles: ['<rootDir>/jest.setup.js'],
  // Agent worktrees under .claude/ hold whole copies of the repo.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/__tests__/helpers/', '<rootDir>/__tests__/reader/helpers/', '<rootDir>/__tests__/reader/live/', '<rootDir>/.claude/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
  // App.tsx loads global.css for Uniwind; Jest gets an empty module instead.
  moduleNameMapper: { '\\.css$': '<rootDir>/__tests__/helpers/styleStub.js' },
  transformIgnorePatterns: [`node_modules/(?!(${ESM_PACKAGES.join('|')})/)`],
};
