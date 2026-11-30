import { Platform } from 'react-native';
import AppLovinMAX, { InterstitialAd } from 'react-native-applovin-max';
import { PRIVACY_URL, TERMS_URL } from '../core/model/constants';
import { APPLOVIN_INTERSTITIAL_ID, APPLOVIN_SDK_KEY, INTERSTITIAL_MIN_GAP_MS } from './adKeys';

const MAX_RETRY_DELAY_MS = 64 * 1000;

let ready = false;
let retryAttempt = 0;
let lastShownAt = 0;

function interstitialId(): string {
  return Platform.OS === 'ios' ? APPLOVIN_INTERSTITIAL_ID.ios : APPLOVIN_INTERSTITIAL_ID.android;
}

/** Whether ads can run at all: an SDK key and an interstitial unit for this platform. */
export function adsConfigured(): boolean {
  return APPLOVIN_SDK_KEY !== '' && interstitialId() !== '';
}

/** True when the gap since launch or the last interstitial has passed. */
export function canShowInterstitial(now: number, shownAt: number, gapMs = INTERSTITIAL_MIN_GAP_MS): boolean {
  return now - shownAt >= gapMs;
}

/**
 * Starts AppLovin MAX and preloads one interstitial. Does nothing without keys.
 * AppLovin's consent flow shows the GDPR prompt where it applies and, on iOS, the tracking prompt,
 * before the first ad loads.
 */
export async function initAds(): Promise<void> {
  if (!adsConfigured() || ready) return;
  // The first interstitial waits a full gap after launch, so nobody meets an ad on opening the app.
  lastShownAt = Date.now();
  try {
    AppLovinMAX.setPrivacyPolicyUrl(PRIVACY_URL);
    AppLovinMAX.setTermsOfServiceUrl(TERMS_URL);
    AppLovinMAX.setTermsAndPrivacyPolicyFlowEnabled(true);
    await AppLovinMAX.initialize(APPLOVIN_SDK_KEY);
  } catch {
    return;
  }
  const adUnitId = interstitialId();
  InterstitialAd.addAdLoadedEventListener(() => {
    retryAttempt = 0;
  });
  InterstitialAd.addAdLoadFailedEventListener(() => {
    // Back off 2, 4, 8 … 64 seconds, as AppLovin recommends.
    retryAttempt += 1;
    setTimeout(() => InterstitialAd.loadAd(adUnitId), Math.min(2 ** retryAttempt * 1000, MAX_RETRY_DELAY_MS));
  });
  InterstitialAd.addAdHiddenEventListener(() => InterstitialAd.loadAd(adUnitId));
  InterstitialAd.addAdFailedToDisplayEventListener(() => InterstitialAd.loadAd(adUnitId));
  ready = true;
  InterstitialAd.loadAd(adUnitId);
}

/**
 * Shows the preloaded interstitial at a natural break, such as a finished export.
 * Never call it while someone is drawing. Skips quietly when no ad is ready or the gap has not passed.
 */
export async function showInterstitialAtBreak(placement: string): Promise<void> {
  if (!ready || !canShowInterstitial(Date.now(), lastShownAt)) return;
  const adUnitId = interstitialId();
  try {
    if (!(await InterstitialAd.isAdReady(adUnitId))) return;
    lastShownAt = Date.now();
    InterstitialAd.showAd(adUnitId, placement);
  } catch {
    return;
  }
}
