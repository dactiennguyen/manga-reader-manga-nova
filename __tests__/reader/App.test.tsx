import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../../App';
import { setAppMode } from '../../src/mode/appMode';
import { useSettings } from '../../src/reader/store/useSettings';

// The reader wears Manganova's Studio components (src/ui), mocked here the way Manganova's own screen tests do.
jest.mock('react-native-reanimated', () => require('./helpers/reanimated'));
jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'));
jest.mock('uniwind', () => ({
  useCSSVariable: () => '#000000',
  ScopedTheme: ({ children }: { children: unknown }) => children,
  Uniwind: { setTheme: () => {} },
}));


beforeEach(() => {
  setAppMode('reader');
  // Checked in Vietnamese, which also exercises the translations.
  useSettings.getState().set({ language: 'vi' });
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

test('ở mode reader, khởi động vào trình duyệt với trang chủ', async () => {
  let renderer!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(async () => {
    renderer = ReactTestRenderer.create(<App />);
  });

  const texts = renderer.root
    .findAll(node => typeof node.props.children === 'string')
    .map(node => node.props.children as string);
  expect(texts).toContain('Manga Nova');

  await ReactTestRenderer.act(async () => {
    renderer.unmount();
  });
  // The whole app loads here; under a full parallel run that alone can pass Jest's 5 second default.
}, 20000);
