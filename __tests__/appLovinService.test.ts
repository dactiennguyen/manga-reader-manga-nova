import { InterstitialAd } from 'react-native-applovin-max';

type Service = typeof import('../src/native/AppLovinService').AppLovinService;

const ad = InterstitialAd as unknown as Record<string, jest.Mock>;
const GAP = 1000;

/** A fresh service, with AppLovin keys filled in or left empty. */
function loadService(configured: boolean): Service {
  let service!: Service;
  jest.isolateModules(() => {
    jest.doMock('../src/native/adKeys', () => ({
      APPLOVIN_SDK_KEY: configured ? 'sdk-key' : '',
      APPLOVIN_INTERSTITIAL_ID: { android: configured ? 'unit-a' : '', ios: configured ? 'unit-i' : '' },
      INTERSTITIAL_MIN_GAP_MS: GAP,
    }));
    service = require('../src/native/AppLovinService').AppLovinService;
  });
  return service;
}

/** The handler the service attached for one AppLovin event. */
function listener(name: string): () => void {
  return ad[name].mock.calls.at(-1)[0];
}

/** Lets the awaits inside showInterstitial run, so the ad is on screen before an event arrives. */
async function settle(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: 0 });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('AppLovinService', () => {
  it('stays off while the keys are empty', async () => {
    const service = loadService(false);
    expect(service.isConfigured()).toBe(false);
    await expect(service.initialize()).resolves.toBe(false);
    await expect(service.showInterstitial('export_done')).resolves.toBe(false);
    expect(ad.loadAd).not.toHaveBeenCalled();
  });

  it('initialises once and preloads an interstitial', async () => {
    const service = loadService(true);
    const [first, second] = await Promise.all([service.initialize(), service.initialize()]);
    expect(first && second).toBe(true);
    expect(service.isInitialized()).toBe(true);
    expect(ad.loadAd).toHaveBeenCalledTimes(1);
  });

  it('waits a full gap after launch before the first ad', async () => {
    const service = loadService(true);
    await service.initialize();
    ad.isAdReady.mockResolvedValue(true);
    await expect(service.showInterstitial('export_done')).resolves.toBe(false);
    expect(ad.showAd).not.toHaveBeenCalled();
  });

  it('resolves true once the shown ad closes, then loads the next one', async () => {
    const service = loadService(true);
    await service.initialize();
    listener('addAdLoadedEventListener')();
    ad.isAdReady.mockResolvedValue(true);
    jest.setSystemTime(GAP);
    const shown = service.showInterstitial('export_done');
    await settle();
    expect(ad.showAd).toHaveBeenCalledWith(expect.any(String), 'export_done');
    listener('addAdHiddenEventListener')();
    await expect(shown).resolves.toBe(true);
    expect(ad.loadAd).toHaveBeenCalledTimes(2);
  });

  it('resolves false when the ad fails to display', async () => {
    const service = loadService(true);
    await service.initialize();
    listener('addAdLoadedEventListener')();
    ad.isAdReady.mockResolvedValue(true);
    jest.setSystemTime(GAP);
    const shown = service.showInterstitial('export_done');
    await settle();
    listener('addAdFailedToDisplayEventListener')();
    await expect(shown).resolves.toBe(false);
  });

  it('retries a failed load with a growing delay', async () => {
    const service = loadService(true);
    await service.initialize();
    listener('addAdLoadFailedEventListener')();
    jest.advanceTimersByTime(1999);
    expect(ad.loadAd).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(ad.loadAd).toHaveBeenCalledTimes(2);
  });

  it('measures the gap between interstitials', () => {
    const service = loadService(false);
    expect(service.gapPassed(999, 0, GAP)).toBe(false);
    expect(service.gapPassed(1000, 0, GAP)).toBe(true);
  });
});
