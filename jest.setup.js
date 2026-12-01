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
// The store is native only. Each test sets the answers it needs.
jest.mock('react-native-iap', () => ({
  initConnection: jest.fn(async () => true),
  endConnection: jest.fn(async () => true),
  fetchProducts: jest.fn(async () => []),
  requestPurchase: jest.fn(async () => null),
  finishTransaction: jest.fn(async () => undefined),
  getActiveSubscriptions: jest.fn(async () => []),
  restorePurchases: jest.fn(async () => undefined),
  deepLinkToSubscriptions: jest.fn(async () => undefined),
  purchaseUpdatedListener: jest.fn(() => ({ remove: jest.fn() })),
  purchaseErrorListener: jest.fn(() => ({ remove: jest.fn() })),
}));


// ---- Reader app (src/reader): native modules it uses, as mocked in manga-reader-manga-android. ----
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    const map = new Map();
    return {
      set: (key, value) => map.set(key, value),
      getString: key => (typeof map.get(key) === 'string' ? map.get(key) : undefined),
      getNumber: key => (typeof map.get(key) === 'number' ? map.get(key) : undefined),
      getBoolean: key => (typeof map.get(key) === 'boolean' ? map.get(key) : undefined),
      contains: key => map.has(key),
      remove: key => map.delete(key),
      getAllKeys: () => [...map.keys()],
      clearAll: () => map.clear(),
    };
  },
}));

jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  const WebView = React.forwardRef((props, ref) => {
    React.useImperativeHandle(ref, () => ({
      reload: jest.fn(),
      goBack: jest.fn(),
      goForward: jest.fn(),
      stopLoading: jest.fn(),
      injectJavaScript: jest.fn(),
      requestFocus: jest.fn(),
    }));
    return React.createElement(View, { testID: props.testID });
  });
  return { __esModule: true, default: WebView, WebView };
});

jest.mock('@dr.pogodin/react-native-fs', () => ({
  DocumentDirectoryPath: '/doc',
  CachesDirectoryPath: '/cache',
  DownloadDirectoryPath: '/download',
  TemporaryDirectoryPath: '/tmp',
  exists: jest.fn(async () => false),
  mkdir: jest.fn(async () => {}),
  readFile: jest.fn(async () => ''),
  writeFile: jest.fn(async () => {}),
  unlink: jest.fn(async () => {}),
  readDir: jest.fn(async () => []),
  stat: jest.fn(async () => ({ size: 0 })),
  copyFile: jest.fn(async () => {}),
  stopDownload: jest.fn(),
  scanFile: jest.fn(async () => []),
  downloadFile: jest.fn(() => ({
    jobId: 1,
    promise: Promise.resolve({ jobId: 1, statusCode: 200, bytesWritten: 0 }),
  })),
}));

jest.mock('@preeternal/react-native-cookie-manager', () => ({
  __esModule: true,
  default: {
    clearAll: jest.fn(async () => true),
    get: jest.fn(async () => ({})),
    getAsArray: jest.fn(async () => []),
    clearByName: jest.fn(async () => true),
    flush: jest.fn(async () => {}),
  },
}));

jest.mock('@react-native-clipboard/clipboard', () => ({
  __esModule: true,
  default: { setString: jest.fn(), getString: jest.fn(async () => '') },
}));

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(async () => []),
  keepLocalCopy: jest.fn(async () => []),
  saveDocuments: jest.fn(async () => []),
  types: { json: 'application/json', allFiles: '*/*' },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: () => false,
}));

// The reader's QR screen uses Manganova's ScanCamera, which pulls in vision-camera (Nitro) and Skia on import.
jest.mock('./src/features/nearby/scan/ScanCamera', () => ({
  ScanCamera: () => null,
  useBackCamera: () => null,
}));
