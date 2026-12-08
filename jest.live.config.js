// Live checks against the real sites (network needed): `npm run test:live`.
// Kept out of `npm test` because they depend on outside sites and take minutes.
module.exports = {
  testEnvironment: 'node',
  transform: { '^.+\\.(js|ts|tsx)$': 'babel-jest' },
  testMatch: ['<rootDir>/__tests__/reader/live/**/*.live.ts'],
  setupFiles: ['<rootDir>/__tests__/reader/live/setup.js'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
  testTimeout: 60 * 60 * 1000,
};
