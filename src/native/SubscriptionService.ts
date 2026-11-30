import { Platform } from 'react-native';
import * as Iap from 'react-native-iap';
import type { EventSubscription, Purchase, PurchaseError } from 'react-native-iap';
import { PRO_PRODUCT_IDS } from '../core/pro/plans';

/** A Pro plan as the App Store sells it to this person: localised price, in their currency. */
export type StorePlan = {
  productId: string;
  displayPrice: string;
  price: number | null;
  currency: string;
};

/** What the App Store says about Pro right now. */
export type ProStatus = {
  active: boolean;
  productId: string | null;
  /** When the current paid period ends. */
  expiresAt: number | null;
};

export type PurchaseOutcome = 'purchased' | 'pending' | 'cancelled' | 'failed';

const NOT_PRO: ProStatus = { active: false, productId: null, expiresAt: null };

/**
 * Every App Store call for Manga Nova Pro goes through here. react-native-iap runs on StoreKit 2.
 * iOS only on this branch: elsewhere `isAvailable` is false and every method does nothing.
 *
 * react-native-iap reports purchases on listeners, also for renewals and purchases that finish after
 * the app restarts. This class owns those listeners, finishes each transaction, and settles the
 * pending `purchase` call. It holds no app state: `initialize` takes a callback for every new status.
 *
 * StoreKit 2 verifies each transaction on the device, so there is no server.
 * In Xcode, the Run scheme uses ios/Manganova/Manganova.storekit to buy without App Store Connect.
 */
export class SubscriptionService {
  /** Pro is sold on the App Store only, for now. */
  static readonly isAvailable = Platform.OS === 'ios';

  private static connecting: Promise<boolean> | null = null;
  private static connected = false;
  private static subscriptions: EventSubscription[] = [];
  private static onStatus: ((status: ProStatus) => void) | null = null;
  private static settlePurchase: ((outcome: PurchaseOutcome) => void) | null = null;

  /**
   * Connects to the App Store, listens for purchases and reports the current status.
   * Safe to call more than once. Resolves false when the store is not reachable.
   */
  static initialize(onStatus?: (status: ProStatus) => void): Promise<boolean> {
    if (!SubscriptionService.isAvailable) return Promise.resolve(false);
    if (onStatus) SubscriptionService.onStatus = onStatus;
    SubscriptionService.connecting ??= SubscriptionService.connect();
    return SubscriptionService.connecting;
  }

  /** The three plans with store prices, longest first. Empty when the store has none or is offline. */
  static async fetchPlans(): Promise<StorePlan[]> {
    if (!(await SubscriptionService.initialize())) return [];
    try {
      const products = await Iap.fetchProducts({ skus: [...PRO_PRODUCT_IDS], type: 'subs' });
      const list = (Array.isArray(products) ? products : []) as Array<{
        id: string;
        displayPrice: string;
        price?: number | null;
        currency: string;
      }>;
      return PRO_PRODUCT_IDS.flatMap(id => {
        const product = list.find(item => item.id === id);
        return product
          ? [{ productId: product.id, displayPrice: product.displayPrice, price: product.price ?? null, currency: product.currency }]
          : [];
      });
    } catch {
      return [];
    }
  }

  /**
   * Opens the App Store purchase sheet for one plan and waits for the result.
   * 'pending' means the store finishes it later (Ask to Buy, a slow card): the listener then reports
   * the new status by itself.
   */
  static async purchase(productId: string): Promise<PurchaseOutcome> {
    if (SubscriptionService.settlePurchase || !(await SubscriptionService.initialize())) return 'failed';
    return new Promise<PurchaseOutcome>(resolve => {
      SubscriptionService.settlePurchase = resolve;
      Iap.requestPurchase({ type: 'subs', request: { apple: { sku: productId } } }).catch((error: unknown) =>
        SubscriptionService.finishPurchase(SubscriptionService.outcomeOf(error)),
      );
    });
  }

  /** Syncs this Apple Account's purchases again, for "Restore purchases". */
  static async restore(): Promise<ProStatus> {
    if (!(await SubscriptionService.initialize())) return NOT_PRO;
    try {
      await Iap.restorePurchases();
    } catch {
      // Still read what the store has.
    }
    return SubscriptionService.refresh();
  }

  /** Reads the active subscription from the App Store and reports it. */
  static async refresh(): Promise<ProStatus> {
    if (!SubscriptionService.connected) return NOT_PRO;
    try {
      const active = await Iap.getActiveSubscriptions([...PRO_PRODUCT_IDS]);
      const current = active.find(item => item.isActive && PRO_PRODUCT_IDS.includes(item.productId));
      const status: ProStatus = current
        ? { active: true, productId: current.productId, expiresAt: current.expirationDateIOS ?? null }
        : NOT_PRO;
      SubscriptionService.onStatus?.(status);
      return status;
    } catch {
      return NOT_PRO;
    }
  }

  /** Opens the App Store's subscriptions page to change or cancel the plan. */
  static async manage(): Promise<void> {
    try {
      await Iap.deepLinkToSubscriptions({});
    } catch {
      // Nothing to do: the store page did not open.
    }
  }

  private static async connect(): Promise<boolean> {
    try {
      await Iap.initConnection();
    } catch {
      SubscriptionService.connecting = null;
      return false;
    }
    SubscriptionService.subscriptions = [
      Iap.purchaseUpdatedListener(purchase => {
        SubscriptionService.handlePurchase(purchase).catch(() => undefined);
      }),
      Iap.purchaseErrorListener(error => SubscriptionService.finishPurchase(SubscriptionService.outcomeOf(error))),
    ];
    SubscriptionService.connected = true;
    SubscriptionService.refresh().catch(() => undefined);
    return true;
  }

  private static async handlePurchase(purchase: Purchase): Promise<void> {
    if (!PRO_PRODUCT_IDS.includes(purchase.productId)) return;
    if (purchase.purchaseState === 'pending') {
      SubscriptionService.finishPurchase('pending');
      return;
    }
    if (purchase.purchaseState !== 'purchased') return;
    try {
      await Iap.finishTransaction({ purchase, isConsumable: false });
    } catch {
      // StoreKit hands an unfinished transaction back on the next launch.
    }
    await SubscriptionService.refresh();
    SubscriptionService.finishPurchase('purchased');
  }

  private static outcomeOf(error: unknown): PurchaseOutcome {
    const code = (error as Partial<PurchaseError> | null)?.code as string | undefined;
    return code === 'user-cancelled' ? 'cancelled' : 'failed';
  }

  private static finishPurchase(outcome: PurchaseOutcome): void {
    const settle = SubscriptionService.settlePurchase;
    SubscriptionService.settlePurchase = null;
    settle?.(outcome);
  }
}
