module.exports = {
  preset: 'jest-expo/android',
  resolver: 'react-native-reanimated/jest/resolver.js',
  roots: ['<rootDir>/src'],
  setupFiles: ['<rootDir>/test/setup.ts'],
};
