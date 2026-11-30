import { useCallback, useEffect, useMemo, useState } from 'react';

import { t } from '../../core/i18n';
import { PRO_PLANS, monthlyPrice, planOfProduct, productId, savingPercent, type ProPlan } from '../../core/pro/plans';
import { SubscriptionService, type StorePlan } from '../../native/SubscriptionService';
import { usePro } from '../../state/usePro';
import { toast } from '../../ui';

export type PaywallPlan = {
  plan: ProPlan;
  store: StorePlan;
  /** "{price}/month" under a longer plan, null for the monthly one. */
  perMonth: string | null;
  saving: number;
};

type Load = 'loading' | 'ready' | 'unavailable';

/** The paywall: store prices for the three plans, the chosen one, and buying or restoring it. */
export function usePaywall() {
  const isPro = usePro(state => state.isPro);
  const currentProductId = usePro(state => state.productId);
  const [load, setLoad] = useState<Load>('loading');
  const [storePlans, setStorePlans] = useState<StorePlan[]>([]);
  const [selected, setSelected] = useState<ProPlan['id']>('yearly');
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);

  const fetchPlans = useCallback(() => {
    setLoad('loading');
    SubscriptionService.fetchPlans().then(list => {
      setStorePlans(list);
      setLoad(list.length > 0 ? 'ready' : 'unavailable');
    });
  }, []);

  useEffect(fetchPlans, [fetchPlans]);

  const plans = useMemo<PaywallPlan[]>(() => {
    const byId = new Map(storePlans.map(item => [item.productId, item]));
    const monthly = byId.get(productId(PRO_PLANS[PRO_PLANS.length - 1]));
    return PRO_PLANS.flatMap(plan => {
      const store = byId.get(productId(plan));
      if (!store) return [];
      const longer = plan.months > 1 && store.price !== null;
      return [
        {
          plan,
          store,
          perMonth: longer ? monthlyPrice(store.price as number, plan.months, store.currency) : null,
          saving: longer && monthly?.price ? savingPercent(store.price as number, plan.months, monthly.price) : 0,
        },
      ];
    });
  }, [storePlans]);

  const chosen = plans.find(item => item.plan.id === selected) ?? plans[0];

  const subscribe = async () => {
    if (!chosen || busy) return;
    setBusy('buy');
    const outcome = await SubscriptionService.purchase(chosen.store.productId);
    setBusy(null);
    switch (outcome) {
      case 'purchased':
        toast(t("You're Pro now. Thank you for supporting Manga Nova!"));
        break;
      case 'pending':
        toast(t('Your purchase is waiting for approval. Pro turns on once the store confirms it.'));
        break;
      case 'failed':
        toast(t("The purchase didn't go through. You weren't charged."));
        break;
      case 'cancelled':
        break;
    }
  };

  const restore = async () => {
    if (busy) return;
    setBusy('restore');
    const status = await SubscriptionService.restore();
    setBusy(null);
    toast(status.active ? t('Pro restored.') : t('No active subscription was found for this account.'));
  };

  const currentPlan = currentProductId ? planOfProduct(currentProductId) : undefined;

  return {
    isPro,
    currentPlan,
    manage: () => SubscriptionService.manage(),
    load,
    retry: fetchPlans,
    plans,
    selected: chosen?.plan.id ?? selected,
    select: setSelected,
    busy,
    subscribe,
    restore,
  };
}
