import { adsConfigured, canShowInterstitial } from '../src/native/ads';

describe('ads', () => {
  it('stays off while the AppLovin keys are empty', () => {
    expect(adsConfigured()).toBe(false);
  });

  it('waits the full gap between interstitials', () => {
    expect(canShowInterstitial(1000, 0, 2000)).toBe(false);
    expect(canShowInterstitial(2000, 0, 2000)).toBe(true);
  });
});
