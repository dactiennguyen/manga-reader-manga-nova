/* eslint-env jest */
// Reanimated needs its native worklets runtime, which Jest has not got. The reader's motion kit (src/reader/
// components/motion.tsx) and the screens that use it get plain views here, and every animation lands at once.
const { Image, View } = require('react-native');

const shared = value => ({ value, get: () => value, set: () => {} });
const now = value => value;
const builder = () => {
  const b = new Proxy({}, { get: (_, key) => (key === 'build' ? () => () => ({}) : () => b) });
  return b;
};

module.exports = {
  __esModule: true,
  default: { View, Image, createAnimatedComponent: component => component },
  ReduceMotion: { System: 'system', Always: 'always', Never: 'never' },
  useReducedMotion: () => true,
  useSharedValue: shared,
  useAnimatedStyle: style => style(),
  interpolateColor: (_value, _input, output) => output[0],
  withTiming: now,
  withSpring: now,
  withRepeat: now,
  withSequence: (...values) => values[values.length - 1],
  FadeIn: builder(),
  FadeInDown: builder(),
  ZoomIn: builder(),
};
