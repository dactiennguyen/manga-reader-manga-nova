import { pickOtaBundle } from '../src/native/otaUpdate';

const manifest = {
  bundle_ids: { android: 'com.manganova.manga.reader.org', ios: 'com.manga.nova.manga.reader.org' },
  versions: {
    '1.0.0': { version: 3, android: 'https://x/v3/android-bundle.zip', ios: 'https://x/v3/ios-bundle.zip' },
    '1.1.0': { version: 5, android: 'https://x/v5/android-bundle.zip', ios: 'https://x/v5/ios-bundle.zip' },
  },
};
const android = { os: 'android' as const, bundleId: 'com.manganova.manga.reader.org', version: '1.0.0' };
const ios = { os: 'ios' as const, bundleId: 'com.manga.nova.manga.reader.org', version: '1.1.0' };

describe('pickOtaBundle', () => {
  it('takes the bundle of the running app version and platform', () => {
    expect(pickOtaBundle(manifest, android, 0)).toEqual({ url: 'https://x/v3/android-bundle.zip', version: 3 });
    expect(pickOtaBundle(manifest, ios, 4)).toEqual({ url: 'https://x/v5/ios-bundle.zip', version: 5 });
  });

  it('skips a bundle that is not newer than the one running', () => {
    expect(pickOtaBundle(manifest, android, 3)).toBeNull();
  });

  it('skips a version the manifest does not list', () => {
    expect(pickOtaBundle(manifest, { ...android, version: '2.0.0' }, 0)).toBeNull();
  });

  it('skips a manifest made for another app', () => {
    expect(pickOtaBundle(manifest, { ...android, bundleId: 'com.other.app' }, 0)).toBeNull();
  });
});
