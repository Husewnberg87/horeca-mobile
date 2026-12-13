const preset = require('jest-expo/jest-preset');

// The app is built with React Compiler (app.json), which can move a property read to earlier in a render.
// Tests build it the same way, so that they see the crashes a phone would.
const [pattern, [babelJest, options]] = Object.entries(preset.transform).find(([key]) => key.includes('[jt]sx?'));

module.exports = {
  preset: 'jest-expo',
  transform: { [pattern]: [babelJest, { ...options, caller: { ...options.caller, supportsReactCompiler: true } }] },
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  setupFiles: ['<rootDir>/test/setup.ts', '<rootDir>/test/setup.screens.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/test/backend/'],
};
