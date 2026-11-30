/* eslint-env jest */
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
// The photo picker is native only; under Jest it is closed straight away.
jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(async () => ({ didCancel: true })),
  launchCamera: jest.fn(async () => ({ didCancel: true })),
}));
// OTA updates and their helpers are native only.
jest.mock('react-native-app-core', () => ({
  getCurrentVersion: jest.fn(async () => '0'),
  downloadBundleUri: jest.fn(),
  rollbackToPreviousBundle: jest.fn(),
}));
jest.mock('react-native-blob-util', () => ({}));
jest.mock('react-native-device-info', () => ({
  getBundleId: () => 'com.manganova.manga.reader.org',
  getVersion: () => '1.0.0',
}));
jest.mock('react-native-applovin-max', () => ({
  __esModule: true,
  default: {
    initialize: jest.fn(async () => ({})),
    setPrivacyPolicyUrl: jest.fn(),
    setTermsOfServiceUrl: jest.fn(),
    setTermsAndPrivacyPolicyFlowEnabled: jest.fn(),
  },
  InterstitialAd: {
    isAdReady: jest.fn(async () => false),
    loadAd: jest.fn(),
    showAd: jest.fn(),
    addAdLoadedEventListener: jest.fn(),
    addAdLoadFailedEventListener: jest.fn(),
    addAdHiddenEventListener: jest.fn(),
    addAdFailedToDisplayEventListener: jest.fn(),
  },
}));
