import { msg } from '../i18n';

/**
 * Manga Nova Pro: high quality (2400 px) export. It also keeps ads off, once the app shows them.
 * Three auto-renewing App Store plans, no free trial. Google Play is built on another branch.
 * Product ids follow the bundle id and never change: the App Store keeps an id forever, even after it is deleted.
 */
export type ProPlanId = 'monthly' | 'sixMonths' | 'yearly';

export type ProPlan = {
  id: ProPlanId;
  months: number;
  label: string;
  /** The suffix after the bundle id in the product id. */
  suffix: string;
};

export const IOS_BUNDLE_ID = 'com.manga.nova.manga.reader.org';

/** Longest first: the order on the paywall and the level order in the App Store subscription group. */
export const PRO_PLANS: readonly ProPlan[] = [
  { id: 'yearly', months: 12, label: msg('12 months'), suffix: 'pro.yearly' },
  { id: 'sixMonths', months: 6, label: msg('6 months'), suffix: 'pro.6months' },
  { id: 'monthly', months: 1, label: msg('1 month'), suffix: 'pro.monthly' },
];

export function productId(plan: ProPlan): string {
  return `${IOS_BUNDLE_ID}.${plan.suffix}`;
}

export const PRO_PRODUCT_IDS: readonly string[] = PRO_PLANS.map(productId);

export function planOfProduct(id: string): ProPlan | undefined {
  return PRO_PLANS.find(plan => productId(plan) === id);
}

/** The price per month, in the store's currency, for "{price}/month" under a longer plan. */
export function monthlyPrice(price: number, months: number, currency: string, locale?: string): string | null {
  if (!(price > 0) || months < 1 || !currency) return null;
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(price / months);
  } catch {
    return null;
  }
}

/** How much a longer plan saves against paying monthly, as a whole percent, or 0. */
export function savingPercent(price: number, months: number, monthly: number): number {
  if (!(price > 0) || !(monthly > 0) || months <= 1) return 0;
  return Math.max(0, Math.floor((1 - price / (monthly * months)) * 100));
}
