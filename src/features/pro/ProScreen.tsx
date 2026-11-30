import { Image, Linking, ScrollView, View, type ImageSourcePropType } from 'react-native';

import { msg, t } from '../../core/i18n';
import { PRIVACY_URL, TERMS_URL } from '../../core/model/constants';
import { useAppNavigation } from '../../state/navigation';
import { AppBar, ART, ArtBanner, Button, Card, Icon, ICON, Pressable, Screen, Text, toast } from '../../ui';
import { CheckIcon, ProIcon, RestoreIcon, SubscriptionIcon } from '../../ui/icons';
import { usePaywall, type PaywallPlan } from './usePaywall';

const STICKER = 72;

function open(url: string) {
  Linking.openURL(url).catch(() => toast(t("This link can't be opened.")));
}

/** One benefit as a printed tile: the sticker, a title and one line. */
function Benefit({ art, title, detail }: { art: ImageSourcePropType; title: string; detail: string }) {
  return (
    <Card className="flex-1 items-center gap-1 px-3 pb-4 pt-3">
      <Image accessibilityIgnoresInvertColors source={art} className="rounded-md" style={{ width: STICKER, height: STICKER }} />
      <Text variant="label" className="mt-1 text-center">
        {title}
      </Text>
      <Text variant="caption" tone="secondary" className="text-center">
        {detail}
      </Text>
    </Card>
  );
}

const COMPARE: { label: string; free: boolean }[] = [
  { label: msg('All drawing tools'), free: true },
  { label: msg('Export at 1200 px'), free: true },
  { label: msg('Export at 2400 px'), free: false },
  { label: msg('No ads'), free: false },
];

function Mark({ included, pro }: { included: boolean; pro?: boolean }) {
  return (
    <View className="w-14 items-center" accessible accessibilityLabel={included ? t('Included') : t('Not included')}>
      {included ? (
        <Icon icon={CheckIcon} size={ICON.md} color={pro ? 'accent' : 'text-secondary'} weight={pro ? 'bold' : 'regular'} />
      ) : (
        <Text tone="muted">—</Text>
      )}
    </View>
  );
}

/** What stays free and what Pro adds, so nobody thinks drawing itself is paid. */
function Compare() {
  return (
    <Card className="px-4 py-2">
      <View className="flex-row items-center py-2">
        <View className="flex-1" />
        <Text variant="caption" tone="secondary" className="w-14 text-center">
          {t('Free')}
        </Text>
        <View className="w-14 flex-row items-center justify-center gap-1">
          <Icon icon={ProIcon} size={ICON.xs} color="accent" weight="fill" />
          <Text variant="caption" tone="accent">
            {t('Pro')}
          </Text>
        </View>
      </View>
      {COMPARE.map(row => (
        <View key={row.label} className="min-h-11 flex-row items-center border-t border-divider">
          <Text variant="bodySmall" className="flex-1">
            {t(row.label)}
          </Text>
          <Mark included={row.free} />
          <Mark included pro />
        </View>
      ))}
    </Card>
  );
}

function PlanOption({ item, selected, best, onSelect }: { item: PaywallPlan; selected: boolean; best: boolean; onSelect: () => void }) {
  const detail = item.perMonth ? t('{price}/month', { price: item.perMonth }) : t('Billed every month');
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${t(item.plan.label)}, ${item.store.displayPrice}. ${detail}${best ? `. ${t('Best value')}` : ''}`}
      onPress={onSelect}
      className={`min-h-16 flex-row items-center gap-3 rounded-lg px-4 py-3 ${selected ? 'border-2 border-accent bg-raised' : 'border-2 border-transparent bg-surface'}`}
    >
      <View className={`h-6 w-6 items-center justify-center rounded-full ${selected ? 'bg-accent' : 'border-2 border-control-border'}`}>
        {selected && <Icon icon={CheckIcon} size={ICON.xs} color="on-accent" weight="bold" />}
      </View>
      <View className="flex-1 gap-0.5">
        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Text variant="label">{t(item.plan.label)}</Text>
          {item.saving > 0 && (
            <View className="rounded-sm bg-accent/15 px-2 py-0.5">
              <Text variant="caption" tone="accent">
                {t('Save {percent}%', { percent: item.saving })}
              </Text>
            </View>
          )}
        </View>
        <Text variant="caption" tone="secondary">
          {detail}
        </Text>
      </View>
      <View className="items-end gap-1">
        {best && (
          <View className="rounded-sm bg-accent px-2 py-0.5">
            <Text variant="caption" tone="onAccent">
              {t('Best value')}
            </Text>
          </View>
        )}
        <Text variant="heading">{item.store.displayPrice}</Text>
      </View>
    </Pressable>
  );
}

/** Manga Nova Pro: three App Store plans, restore, and the renewal terms Apple requires (guideline 3.1.2). */
export function ProScreen() {
  const navigation = useAppNavigation();
  const paywall = usePaywall();
  const bestId = paywall.plans.reduce<PaywallPlan | null>((best, item) => (item.saving > (best?.saving ?? 0) ? item : best), null)?.plan.id;

  return (
    <Screen padded={false}>
      <AppBar title={t('Manga Nova Pro')} onBack={navigation.goBack} />
      <ScrollView className="flex-1" contentContainerClassName="gap-4 px-4 pb-8 md:px-6">
        <ArtBanner source={ART.proHero} ratio={2}>
          <View className="absolute left-4 top-3 w-1/3 gap-1">
            <View className="flex-row items-center gap-2">
              <Icon icon={ProIcon} size={ICON.lg} color="on-paper" weight="fill" />
              <Text variant="display" tone="onPaper" accessibilityRole="header">
                {t('Pro')}
              </Text>
            </View>
            <Text variant="bodySmall" tone="onPaper">
              {t('Your studio, without interruptions.')}
            </Text>
          </View>
        </ArtBanner>

        <View className="flex-row gap-3">
          <Benefit art={ART.proNoAds} title={t('No ads')} detail={t('Draw, read and export without interruptions.')} />
          <Benefit art={ART.proHd} title={t('High quality export')} detail={t('Pages at 2400 px, sharp enough to print.')} />
        </View>

        {paywall.isPro ? (
          <Card className="gap-3 p-4">
            <View className="flex-row items-center gap-3">
              <Icon icon={ProIcon} size={ICON.lg} color="accent" weight="fill" />
              <View className="flex-1">
                <Text variant="title">{t("You're a Pro member")}</Text>
                {paywall.currentPlan && (
                  <Text variant="caption" tone="secondary">
                    {t('{plan} plan', { plan: t(paywall.currentPlan.label) })}
                  </Text>
                )}
              </View>
            </View>
            <Text variant="bodySmall" tone="secondary">
              {t('Thank you for supporting Manga Nova.')}
            </Text>
            <Button title={t('Manage subscription')} variant="secondary" icon={SubscriptionIcon} onPress={paywall.manage} />
          </Card>
        ) : paywall.load === 'unavailable' ? (
          <Card className="items-center gap-3 p-4">
            <Text tone="secondary" className="text-center">
              {t("Plans can't be loaded right now. Check your connection and try again.")}
            </Text>
            <Button title={t('Try again')} variant="secondary" onPress={paywall.retry} />
          </Card>
        ) : (
          <View accessibilityRole="radiogroup" className="gap-2">
            {paywall.load === 'loading' ? (
              <Card className="items-center p-6">
                <Text tone="secondary">{t('Loading plans…')}</Text>
              </Card>
            ) : (
              paywall.plans.map(item => (
                <PlanOption
                  key={item.plan.id}
                  item={item}
                  selected={item.plan.id === paywall.selected}
                  best={item.plan.id === bestId}
                  onSelect={() => paywall.select(item.plan.id)}
                />
              ))
            )}
            <Button
              title={t('Subscribe')}
              onPress={paywall.subscribe}
              loading={paywall.busy === 'buy'}
              disabled={paywall.load !== 'ready' || paywall.busy !== null}
            />
            <View className="flex-row items-center justify-center gap-1">
              <Icon icon={CheckIcon} size={ICON.xs} color="text-secondary" />
              <Text variant="caption" tone="secondary">
                {t('Cancel anytime')}
              </Text>
            </View>
          </View>
        )}

        <Compare />

        {!paywall.isPro && (
          <Button
            title={t('Restore purchases')}
            variant="ghost"
            icon={RestoreIcon}
            onPress={paywall.restore}
            loading={paywall.busy === 'restore'}
            disabled={paywall.busy !== null}
          />
        )}

        <Text variant="caption" tone="muted">
          {t(
            'Payment is charged to your {account} when you confirm. The subscription renews automatically at the same price unless you cancel it at least 24 hours before the period ends. Manage or cancel it any time in your {account} settings.',
            { account: t('Apple Account') },
          )}
        </Text>
        <View className="flex-row flex-wrap justify-center gap-x-2">
          <Button title={t('Terms of use')} variant="ghost" onPress={() => open(TERMS_URL)} />
          <Button title={t('Privacy policy')} variant="ghost" onPress={() => open(PRIVACY_URL)} />
        </View>
      </ScrollView>
    </Screen>
  );
}
