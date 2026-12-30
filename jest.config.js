module.exports = {
  preset: 'jest-expo',
  // The first test in a file also waits for the whole app to be compiled.
  testTimeout: 30000,
  testMatch: ['<rootDir>/__tests__/**/*.test.ts?(x)'],
  // The icon package ships ES modules by default, which Jest cannot load.
  moduleNameMapper: {
    '^lucide-react-native$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  setupFiles: ['<rootDir>/__tests__/support/setup.ts'],
};
