import { Platform } from 'react-native';
import AppLovinMAX, { InterstitialAd } from 'react-native-applovin-max';
import { PRIVACY_URL, TERMS_URL } from '../core/model/constants';
import { APPLOVIN_INTERSTITIAL_ID, APPLOVIN_SDK_KEY, INTERSTITIAL_MIN_GAP_MS } from './adKeys';

const MAX_RETRY_DELAY_MS = 64 * 1000;

/**
 * Every AppLovin MAX call in the app goes through here.
 *
 * AppLovin keeps one listener per ad event for the whole app, so this class owns them all. It attaches
 * them once and settles each `showInterstitial` call itself. Without keys in adKeys.ts every method
 * does nothing, and the SDK is never initialised.
 *
 * ```ts
 * await AppLovinService.initialize();          // once, after boot
 * AppLovinService.loadInterstitial();          // optional: initialize already preloads one
 * await AppLovinService.showInterstitial('export_done');
 * ```
 */
export class AppLovinService {
  private static initializing: Promise<boolean> | null = null;
  private static initialized = false;
  private static loading = false;
  private static retryAttempt = 0;
  private static retryTimer: ReturnType<typeof setTimeout> | null = null;
  private static lastShownAt = 0;
  /** Settles the interstitial on screen: true once it closes, false if it could not show. */
  private static settleShown: ((shown: boolean) => void) | null = null;
  /** Whether this person has paid not to see ads. Set once at boot. */
  private static adFree: () => boolean = () => false;

  /** The interstitial ad unit for this platform. */
  static get interstitialId(): string {
    return Platform.OS === 'ios' ? APPLOVIN_INTERSTITIAL_ID.ios : APPLOVIN_INTERSTITIAL_ID.android;
  }

  /** Whether ads can run at all: an SDK key and an interstitial unit for this platform. */
  static isConfigured(): boolean {
    return APPLOVIN_SDK_KEY !== '' && AppLovinService.interstitialId !== '';
  }

  /** Tells the service who sees no ads, such as Manga Nova Pro. Checked before every start and show. */
  static setAdFree(adFree: () => boolean): void {
    AppLovinService.adFree = adFree;
  }

  static isInitialized(): boolean {
    return AppLovinService.initialized;
  }

  /** True when the gap since launch or the last interstitial has passed. */
  static gapPassed(now: number, shownAt: number, gapMs = INTERSTITIAL_MIN_GAP_MS): boolean {
    return now - shownAt >= gapMs;
  }

  /**
   * Starts the SDK, attaches the listeners and preloads one interstitial. Safe to call more than once:
   * later calls share the first one. Resolves false without keys or when the SDK fails to start.
   *
   * AppLovin's consent flow shows the GDPR prompt where it applies and, on iOS, the tracking prompt,
   * before the first ad loads.
   */
  static initialize(): Promise<boolean> {
    // No SDK, and so no consent or tracking prompt, for someone who sees no ads.
    if (!AppLovinService.isConfigured() || AppLovinService.adFree()) return Promise.resolve(false);
    AppLovinService.initializing ??= AppLovinService.start();
    return AppLovinService.initializing;
  }

  /** Loads an interstitial unless one is loading. The SDK keeps one ready ad per unit. */
  static loadInterstitial(): void {
    if (!AppLovinService.initialized || AppLovinService.loading) return;
    if (AppLovinService.retryTimer) {
      clearTimeout(AppLovinService.retryTimer);
      AppLovinService.retryTimer = null;
    }
    AppLovinService.loading = true;
    InterstitialAd.loadAd(AppLovinService.interstitialId);
  }

  static async isInterstitialReady(): Promise<boolean> {
    if (!AppLovinService.initialized) return false;
    try {
      return await InterstitialAd.isAdReady(AppLovinService.interstitialId);
    } catch {
      return false;
    }
  }

  /**
   * Shows the loaded interstitial at a natural break, such as a finished export. Never call it while
   * someone is drawing. Skips when no ad is ready, one is already on screen, or the gap has not passed.
   *
   * @param placement A name for the spot, reported to AppLovin, such as 'export_done'.
   * @returns True after the ad was shown and closed, false when nothing was shown.
   */
  static async showInterstitial(placement: string): Promise<boolean> {
    if (!AppLovinService.initialized || AppLovinService.settleShown || AppLovinService.adFree()) return false;
    if (!AppLovinService.gapPassed(Date.now(), AppLovinService.lastShownAt)) return false;
    if (!(await AppLovinService.isInterstitialReady())) {
      AppLovinService.loadInterstitial();
      return false;
    }
    // Checked again: another call may have started showing during the await.
    if (AppLovinService.settleShown) return false;
    AppLovinService.lastShownAt = Date.now();
    return new Promise<boolean>(resolve => {
      AppLovinService.settleShown = resolve;
      try {
        InterstitialAd.showAd(AppLovinService.interstitialId, placement);
      } catch {
        AppLovinService.finishShow(false);
      }
    });
  }

  private static async start(): Promise<boolean> {
    // The first interstitial waits a full gap after launch, so nobody meets an ad on opening the app.
    AppLovinService.lastShownAt = Date.now();
    try {
      AppLovinMAX.setPrivacyPolicyUrl(PRIVACY_URL);
      AppLovinMAX.setTermsOfServiceUrl(TERMS_URL);
      AppLovinMAX.setTermsAndPrivacyPolicyFlowEnabled(true);
      await AppLovinMAX.initialize(APPLOVIN_SDK_KEY);
    } catch {
      // Lets a later call try again.
      AppLovinService.initializing = null;
      return false;
    }
    AppLovinService.attachListeners();
    AppLovinService.initialized = true;
    AppLovinService.loadInterstitial();
    return true;
  }

  private static attachListeners(): void {
    InterstitialAd.addAdLoadedEventListener(() => {
      AppLovinService.loading = false;
      AppLovinService.retryAttempt = 0;
    });
    InterstitialAd.addAdLoadFailedEventListener(() => {
      AppLovinService.loading = false;
      // Back off 2, 4, 8 … 64 seconds, as AppLovin recommends.
      AppLovinService.retryAttempt += 1;
      const delay = Math.min(2 ** AppLovinService.retryAttempt * 1000, MAX_RETRY_DELAY_MS);
      AppLovinService.retryTimer = setTimeout(() => {
        AppLovinService.retryTimer = null;
        AppLovinService.loadInterstitial();
      }, delay);
    });
    InterstitialAd.addAdHiddenEventListener(() => AppLovinService.finishShow(true));
    InterstitialAd.addAdFailedToDisplayEventListener(() => AppLovinService.finishShow(false));
  }

  /** Settles the pending show and loads the next ad. */
  private static finishShow(shown: boolean): void {
    const settle = AppLovinService.settleShown;
    AppLovinService.settleShown = null;
    settle?.(shown);
    AppLovinService.loadInterstitial();
  }
}
