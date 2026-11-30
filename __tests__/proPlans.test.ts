import { PRO_PLANS, PRO_PRODUCT_IDS, monthlyPrice, planOfProduct, productId, savingPercent } from '../src/core/pro/plans';
import { parsePro } from '../src/state/usePro';

describe('Pro plans', () => {
  it('names products after the bundle id, longest plan first', () => {
    expect(PRO_PRODUCT_IDS).toEqual([
      'com.manga.nova.manga.reader.org.pro.yearly',
      'com.manga.nova.manga.reader.org.pro.6months',
      'com.manga.nova.manga.reader.org.pro.monthly',
    ]);
  });

  it('finds the plan of a product', () => {
    expect(planOfProduct(productId(PRO_PLANS[0]))?.months).toBe(12);
    expect(planOfProduct('com.other.app.pro.yearly')).toBeUndefined();
  });

  it('works out the monthly price and the saving of a longer plan', () => {
    expect(monthlyPrice(14.99, 12, 'USD', 'en-US')).toBe('$1.25');
    expect(monthlyPrice(0, 12, 'USD', 'en-US')).toBeNull();
    expect(savingPercent(14.99, 12, 1.99)).toBe(37);
    expect(savingPercent(8.99, 6, 1.99)).toBe(24);
    expect(savingPercent(1.99, 1, 1.99)).toBe(0);
  });
});

describe('saved Pro status', () => {
  const now = 1_000_000;

  it('keeps Pro until the paid period ends', () => {
    expect(parsePro(JSON.stringify({ isPro: true, productId: 'p', expiresAt: now + 1 }), now).isPro).toBe(true);
    expect(parsePro(JSON.stringify({ isPro: true, productId: 'p', expiresAt: now - 1 }), now).isPro).toBe(false);
    expect(parsePro(JSON.stringify({ isPro: true, productId: 'p', expiresAt: null }), now).isPro).toBe(true);
  });

  it('reads a missing or broken value as free', () => {
    expect(parsePro(null, now).isPro).toBe(false);
    expect(parsePro('{oops', now).isPro).toBe(false);
  });
});
