jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
// The tests check what the user reads and does. With less motion, no test waits for an animation.
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  useReducedMotion: () => true,
}));
// A computer has no graphics chip for the tests. The 3D view is there, but it draws nothing.
jest.mock('expo-gl', () => ({ GLView: () => null }));
