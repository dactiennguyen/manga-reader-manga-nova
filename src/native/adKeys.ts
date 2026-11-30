/**
 * AppLovin MAX keys, from the AppLovin dashboard.
 * - SDK key: Account → Keys.
 * - Ad unit ids: MAX → Mediation → Manage → Ad Units, one Interstitial unit per platform.
 *
 * While the SDK key or this platform's ad unit is empty, ads stay off: the SDK is not even initialised.
 * Ads are native, so turning them on needs a new store build, not an OTA update.
 */
export const APPLOVIN_SDK_KEY: string = '';

export const APPLOVIN_INTERSTITIAL_ID: { android: string; ios: string } = {
  android: '',
  ios: '',
};

/** The shortest time between two interstitials, and after launch before the first one. */
export const INTERSTITIAL_MIN_GAP_MS = 3 * 60 * 1000;
