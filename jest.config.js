module.exports = {
  projects: [
    {
      // Pure TypeScript: no React Native runtime, so the whole core runs in a couple of seconds.
      displayName: 'core',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/core/**/*.test.ts'],
      // The build scripts are ES modules (.mjs), shared with the tests.
      transform: { '\\.[cm]?[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
      transformIgnorePatterns: ['/node_modules/(?!(ts-fsrs|fzstd|fflate)/)'],
      moduleNameMapper: { '^@/assets/(.*)$': '<rootDir>/assets/$1', '^@/(.*)$': '<rootDir>/src/$1' },
    },
  ],
};
