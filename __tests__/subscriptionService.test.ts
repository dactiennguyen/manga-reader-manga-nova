import * as Iap from 'react-native-iap';

type Service = typeof import('../src/native/SubscriptionService').SubscriptionService;

const iap = Iap as unknown as Record<string, jest.Mock>;
const YEARLY = 'com.manga.nova.manga.reader.org.pro.yearly';

function loadService(): Service {
  let service!: Service;
  jest.isolateModules(() => {
    service = require('../src/native/SubscriptionService').SubscriptionService;
  });
  return service;
}

/** The handler the service attached to one react-native-iap listener. */
function listener<T>(name: string): (value: T) => void {
  return iap[name].mock.calls.at(-1)[0];
}

async function settle(): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
  }
}

beforeEach(() => {
  jest.clearAllMocks();
  iap.initConnection.mockResolvedValue(true);
  iap.getActiveSubscriptions.mockResolvedValue([]);
  iap.fetchProducts.mockResolvedValue([
    {
      id: YEARLY,
      displayPrice: '$14.99',
      price: 14.99,
      currency: 'USD',
    },
  ]);
});

describe('SubscriptionService', () => {
  it('reports the active subscription after connecting', async () => {
    iap.getActiveSubscriptions.mockResolvedValue([{ isActive: true, productId: YEARLY, transactionId: '1', transactionDate: 0 }]);
    const onStatus = jest.fn();
    const service = loadService();
    await expect(service.initialize(onStatus)).resolves.toBe(true);
    await settle();
    expect(onStatus).toHaveBeenLastCalledWith({ active: true, productId: YEARLY, expiresAt: null });
  });

  it('reads the store plans', async () => {
    const service = loadService();
    const plans = await service.fetchPlans();
    expect(plans).toEqual([{ productId: YEARLY, displayPrice: '$14.99', price: 14.99, currency: 'USD' }]);
  });

  it('finishes a bought subscription and resolves purchased', async () => {
    const onStatus = jest.fn();
    const service = loadService();
    await service.initialize(onStatus);
    await service.fetchPlans();
    const outcome = service.purchase(YEARLY);
    await settle();
    expect(iap.requestPurchase).toHaveBeenCalledWith(
      { type: 'subs', request: { apple: { sku: YEARLY } } },
    );
    iap.getActiveSubscriptions.mockResolvedValue([{ isActive: true, productId: YEARLY, transactionId: '1', transactionDate: 0 }]);
    const purchase = { productId: YEARLY, purchaseState: 'purchased' };
    listener<typeof purchase>('purchaseUpdatedListener')(purchase);
    await expect(outcome).resolves.toBe('purchased');
    expect(iap.finishTransaction).toHaveBeenCalledWith({ purchase, isConsumable: false });
    expect(onStatus).toHaveBeenLastCalledWith({ active: true, productId: YEARLY, expiresAt: null });
  });

  it('resolves cancelled when the person closes the store sheet', async () => {
    const service = loadService();
    await service.initialize();
    await service.fetchPlans();
    const outcome = service.purchase(YEARLY);
    await settle();
    listener<{ code: string }>('purchaseErrorListener')({ code: 'user-cancelled' });
    await expect(outcome).resolves.toBe('cancelled');
  });

  it('stays free when the store cannot be reached', async () => {
    iap.initConnection.mockRejectedValue(new Error('offline'));
    const service = loadService();
    await expect(service.initialize()).resolves.toBe(false);
    await expect(service.fetchPlans()).resolves.toEqual([]);
    await expect(service.restore()).resolves.toEqual({ active: false, productId: null, expiresAt: null });
  });
});
