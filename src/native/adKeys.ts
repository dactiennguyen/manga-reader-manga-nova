/**
 * AppLovin MAX keys, from the AppLovin dashboard.
 * - SDK key: Account → Keys.
 * - Ad unit ids: MAX → Mediation → Manage → Ad Units, one Interstitial unit per platform.
 *
 * While the SDK key or this platform's ad unit is empty, ads stay off: the SDK is not even initialised.
 * Ads are native, so turning them on needs a new store build, not an OTA update.
 *
 * Before filling them for iOS, add NSUserTrackingUsageDescription back to Info.plist and each
 * InfoPlist.strings (the texts are in commit 06535ff). AppLovin's consent flow asks for tracking with
 * it, and App Store Connect refuses a build that has it while App Privacy declares no tracking, so 1.1.0
 * ships without it. Then declare tracking in App Privacy and Advertising in the age rating.
 */
export const APPLOVIN_SDK_KEY: string =
  'o76oOvpIrLCJEhI9iVJm6ZGfW7dLTtygvErJpweFwfnfz2towWZBk000snxdhamHLP9pT5INWM8vr3na-QqOi1';

export const APPLOVIN_INTERSTITIAL_ID: { android: string; ios: string } = {
  android: '65fd408526a972a0',
  ios: '',
};

/** The shortest time between two interstitials, and after launch before the first one. */
export const INTERSTITIAL_MIN_GAP_MS = 3 * 60 * 1000;
