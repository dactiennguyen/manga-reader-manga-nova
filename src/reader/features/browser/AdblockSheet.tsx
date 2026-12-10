import { StyleSheet, Text, View } from 'react-native';

import { Settings, ShieldCheck, ShieldOff } from '../../components/icons';
import { Divider, ListItem, SwitchRow } from '../../components/ui';
import { t, tn } from '../../i18n';
import { totalsLast30Days, useAdblock } from '../../store/useAdblock';
import { font, radius, space, useTheme } from '../../theme';
import type { BlockStats } from './BrowserWebView';

export type AdblockPanelProps = {
  stats: BlockStats;
  globalEnabled: boolean;
  tabEnabled: boolean;
  onToggleTab: (enabled: boolean) => void;
  onOpenSettings: () => void;
};

export function AdblockPanel({
  stats,
  globalEnabled,
  tabEnabled,
  onToggleTab,
  onOpenSettings,
  compact,
}: AdblockPanelProps & { compact?: boolean }) {
  const { c } = useTheme();
  const daily = useAdblock(s => s.daily);
  const total = totalsLast30Days(daily);
  const active = globalEnabled && tabEnabled;

  return (
    <>
      <View style={[styles.body, compact && styles.bodyCompact]}>
        <Text style={[font.overline, { color: c.muted }]}>{t('Ads and trackers blocked on this page')}</Text>
        <View style={styles.tiles}>
          <StatTile label={t('Ads')} value={active ? stats.ads : 0} />
          <StatTile label={t('Trackers')} value={active ? stats.trackers : 0} />
        </View>
        {!compact && (
          <View style={[styles.total, { backgroundColor: c.primaryContainer }]}>
            <ShieldCheck size={22} color={c.onPrimaryContainer} />
            <View style={styles.flex}>
              <Text style={[font.caption, { color: c.onPrimaryContainer }]}>
                {t('Total blocked in the last 30 days')}
              </Text>
              <Text style={[font.label, { color: c.onPrimaryContainer }]}>
                {`${tn(total.ads, '{count} ad', '{count} ads')} · ${tn(
                  total.trackers,
                  '{count} tracker',
                  '{count} trackers',
                )}`}
              </Text>
            </View>
          </View>
        )}
      </View>
      {!compact && <Divider />}
      {globalEnabled ? (
        <SwitchRow
          icon={compact ? (tabEnabled ? ShieldCheck : ShieldOff) : undefined}
          title={t('Block ads on this tab')}
          subtitle={t('You can turn off ad blocking for this tab if the page does not look right.')}
          value={tabEnabled}
          onValueChange={onToggleTab}
        />
      ) : (
        <ListItem
          icon={compact ? ShieldOff : undefined}
          title={t('Ad blocking is off')}
          subtitle={t('Turn it back on in ad blocking settings to use this.')}
        />
      )}
      <ListItem icon={Settings} title={t('Ad blocking settings')} chevron onPress={onOpenSettings} />
    </>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.surfaceAlt }]}>
      <Text style={[styles.tileValue, { color: c.accent }]}>{value}</Text>
      <Text style={[font.caption, { color: c.muted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.md },
  bodyCompact: { paddingTop: space.md, paddingBottom: space.xs },
  tiles: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, borderRadius: radius.lg, paddingVertical: space.md, paddingHorizontal: space.lg, gap: 2 },
  tileValue: { fontSize: 28, fontFamily: 'Inter-Bold' },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.lg,
    padding: space.md,
  },
});
