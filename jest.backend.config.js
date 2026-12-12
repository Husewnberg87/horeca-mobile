// Real requests to the local backend, so no React Native test preset (it replaces fetch).
process.env.EXPO_PUBLIC_API_URL ??= 'http://localhost:8080/api/v1';

// These tests create accounts and data, so they must never reach a shared server.
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(process.env.EXPO_PUBLIC_API_URL)) {
  throw new Error('Backend tests only run against a local backend.');
}

module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/backend/**/*.test.ts'],
  transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: ['babel-preset-expo'] }] },
  // babel-preset-expo reads EXPO_PUBLIC_ variables through this ES module.
  transformIgnorePatterns: ['/node_modules/(?!expo/virtual/)'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  setupFiles: ['<rootDir>/test/setup.ts'],
};
