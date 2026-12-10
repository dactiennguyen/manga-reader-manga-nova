import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Dialog } from '../../components/Sheet';
import { Ban, Clock, CloudDownload, EyeOff, Link, List, RotateCcw, ShieldBan } from '../../components/icons';
import {
  Button,
  Divider,
  FieldLabel,
  Header,
  ListItem,
  Screen,
  Section,
  SwitchRow,
  TextField,
  confirm,
  toast,
} from '../../components/ui';
import { msg, t } from '../../i18n';
import { builtinListSize, updateBlockLists } from '../../lib/adblock';
import { errorMessage } from '../../lib/http';
import { addDays, dayKey, dayKeyToDate, formatDate, formatRelative, shortDayLabel } from '../../lib/time';
import { looksLikeUrl } from '../../lib/url';
import {
  DEFAULT_ADS_LIST_URL,
  DEFAULT_TRACKERS_LIST_URL,
  totalsLast30Days,
  useAdblock,
} from '../../store/useAdblock';
import { useSettings } from '../../store/useSettings';
import { font, radius, space, useTheme } from '../../theme';
import { formatCount } from '../../lib/format';
import { BarChart, useChartColors, type BarDatum } from '../stats/StatsCharts';

type ListKind = 'ads' | 'trackers';

const LIST_META: Record<ListKind, { title: string; defaultUrl: string }> = {
  ads: { title: msg('Ad list URL'), defaultUrl: DEFAULT_ADS_LIST_URL },
  trackers: { title: msg('Tracker list URL'), defaultUrl: DEFAULT_TRACKERS_LIST_URL },
};

export function AdblockSettingsScreen() {
  const { c } = useTheme();
  const settings = useSettings(
    useShallow(s => ({
      adblock: s.adblock,
      trackingProtection: s.trackingProtection,
      blockPopups: s.blockPopups,
      set: s.set,
    })),
  );
  const adblock = useAdblock(
    useShallow(s => ({
      daily: s.daily,
      adsListUrl: s.adsListUrl,
      trackersListUrl: s.trackersListUrl,
      adsCount: s.adsCount,
      trackersCount: s.trackersCount,
      updatedAt: s.updatedAt,
      setListUrls: s.setListUrls,
      resetStats: s.resetStats,
    })),
  );
  const [updating, setUpdating] = useState(false);
  const [editing, setEditing] = useState<ListKind | null>(null);
  const [draft, setDraft] = useState('');

  const totals = useMemo(() => totalsLast30Days(adblock.daily), [adblock.daily]);
  const builtin = useMemo(() => builtinListSize(), []);

  const update = async () => {
    setUpdating(true);
    try {
      const counts = await updateBlockLists();
      toast(
        t('Updated: {ads} ad domains, {trackers} tracker domains', {
          ads: formatCount(counts.ads),
          trackers: formatCount(counts.trackers),
        }),
      );
    } catch (error) {
      toast(t('Update failed: {error}', { error: errorMessage(error) }));
    } finally {
      setUpdating(false);
    }
  };

  const openEditor = (kind: ListKind) => {
    setDraft(kind === 'ads' ? adblock.adsListUrl : adblock.trackersListUrl);
    setEditing(kind);
  };

  const saveUrl = () => {
    if (!editing) {
      return;
    }
    const url = draft.trim();
    if (!/^https?:\/\//i.test(url) || !looksLikeUrl(url)) {
      toast(t('Invalid URL. It must start with http:// or https://'));
      return;
    }
    adblock.setListUrls(editing === 'ads' ? { adsListUrl: url } : { trackersListUrl: url });
    setEditing(null);
    toast(t('URL saved. Tap “Update lists” to download the new version.'));
  };

  const resetStats = async () => {
    const ok = await confirm(t('Reset stats'), t('The number of blocked ads and trackers goes back to 0.'), {
      confirmText: t('Reset'),
      destructive: true,
    });
    if (ok) {
      adblock.resetStats();
      toast(t('Blocking stats reset'));
    }
  };

  const downloaded = adblock.adsCount + adblock.trackersCount > 0;

  return (
    <Screen>
      <Header title={t('Ad blocking')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Section>
          <SwitchRow
            title={t('Turn on ad blocking')}
            subtitle={t('Block ad redirects, popups and frames')}
            icon={ShieldBan}
            value={settings.adblock}
            onValueChange={value => settings.set({ adblock: value })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Tracking protection')}
            subtitle={t('Block third-party trackers and analytics scripts')}
            icon={EyeOff}
            value={settings.trackingProtection}
            onValueChange={value => settings.set({ trackingProtection: value })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Block popups')}
            subtitle={t('Stop pages from opening new windows or tabs on their own')}
            icon={Ban}
            value={settings.blockPopups}
            onValueChange={value => settings.set({ blockPopups: value })}
          />
        </Section>

        <Section title={t('Blocked in the last 30 days')}>
          <View style={styles.statsCard}>
            <View style={styles.tiles}>
              <View style={[styles.tile, { backgroundColor: c.surfaceAlt }]}>
                <Text style={[font.caption, { color: c.muted }]}>{t('Ads')}</Text>
                <Text style={[styles.tileValue, { color: c.text }]}>{formatCount(totals.ads)}</Text>
              </View>
              <View style={[styles.tile, { backgroundColor: c.surfaceAlt }]}>
                <Text style={[font.caption, { color: c.muted }]}>{t('Trackers')}</Text>
                <Text style={[styles.tileValue, { color: c.text }]}>{formatCount(totals.trackers)}</Text>
              </View>
            </View>
            <BlockChart daily={adblock.daily} totals={totals} />
          </View>
        </Section>

        <Section
          title={t('Block lists')}
          footer={t('The built-in list is always used. Downloaded lists add more domains from community servers.')}
        >
          <ListItem
            title={t('Built-in list')}
            subtitle={t('{ads} ad domains · {trackers} tracker domains', {
              ads: formatCount(builtin.ads),
              trackers: formatCount(builtin.trackers),
            })}
            icon={List}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Downloaded lists')}
            subtitle={
              downloaded
                ? t('{ads} ad domains · {trackers} tracker domains', {
                    ads: formatCount(adblock.adsCount),
                    trackers: formatCount(adblock.trackersCount),
                  })
                : t('Full lists not downloaded yet')
            }
            icon={CloudDownload}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Last updated')}
            subtitle={
              adblock.updatedAt
                ? `${formatDate(adblock.updatedAt)} (${formatRelative(adblock.updatedAt)})`
                : t('Not updated yet')
            }
            icon={Clock}
          />
          <View style={styles.buttonRow}>
            <Button
              title={updating ? t('Updating…') : t('Update lists')}
              icon={CloudDownload}
              loading={updating}
              onPress={update}
            />
          </View>
        </Section>

        <Section title={t('List sources')}>
          <ListItem
            title={t(LIST_META.ads.title)}
            subtitle={adblock.adsListUrl}
            icon={Link}
            chevron
            onPress={() => openEditor('ads')}
          />
          <Divider inset={52} />
          <ListItem
            title={t(LIST_META.trackers.title)}
            subtitle={adblock.trackersListUrl}
            icon={Link}
            chevron
            onPress={() => openEditor('trackers')}
          />
        </Section>

        <Section>
          <ListItem title={t('Reset stats')} icon={RotateCcw} destructive onPress={resetStats} />
        </Section>

        <Text style={[font.caption, styles.note, { color: c.muted }]}>
          {t(
            "How it works: the app blocks redirects and popups to ad domains, removes ad frames (iframes, scripts, images) from domains on the lists and hides common ad areas with CSS. WebView can't block every sub-request at the network level, so some ads may still load before they are removed. If a page shows errors, turn off ad blocking for that tab from the browser menu.",
          )}
        </Text>
      </ScrollView>

      <Dialog
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? t(LIST_META[editing].title) : undefined}
        message={t('Each line of the file is one domain. The hosts format (0.0.0.0 domain) works too.')}
        actions={[
          {
            label: t('Restore default'),
            variant: 'ghost',
            onPress: () => {
              if (editing) {
                setDraft(LIST_META[editing].defaultUrl);
              }
            },
          },
          { label: t('Cancel'), onPress: () => setEditing(null) },
          { label: t('Save'), variant: 'primary', onPress: saveUrl, disabled: !draft.trim() },
        ]}
      >
        <FieldLabel>URL</FieldLabel>
        <TextField
          value={draft}
          onChangeText={setDraft}
          onClear={() => setDraft('')}
          placeholder="https://…"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          multiline
        />
      </Dialog>
    </Screen>
  );
}

function BlockChart({
  daily,
  totals,
}: {
  daily: Record<string, { ads: number; trackers: number }>;
  totals: { ads: number; trackers: number };
}) {
  const { primary, secondary } = useChartColors();
  const series = useMemo(
    () => [
      { name: t('Ads'), color: primary },
      { name: t('Trackers'), color: secondary },
    ],
    [primary, secondary],
  );
  const data = useMemo<BarDatum[]>(() => {
    const today = dayKey();
    return Array.from({ length: 30 }, (_, i) => {
      const key = addDays(today, i - 29);
      const day = daily[key] ?? { ads: 0, trackers: 0 };
      return {
        key,
        axisLabel: (29 - i) % 7 === 0 ? shortDayLabel(key) : '',
        values: [day.ads, day.trackers],
        a11yLabel: t('{date}: {ads} ads, {trackers} trackers', {
          date: formatDate(dayKeyToDate(key).getTime()),
          ads: day.ads,
          trackers: day.trackers,
        }),
      };
    });
  }, [daily]);

  const readout = (selected: BarDatum | undefined) => {
    if (selected) {
      const [ads, trackers] = selected.values;
      return t('{date}: {ads} ads · {trackers} trackers', {
        date: formatDate(dayKeyToDate(selected.key).getTime()),
        ads: formatCount(ads),
        trackers: formatCount(trackers),
      });
    }
    return totals.ads + totals.trackers
      ? t('Tap a bar to see how many were blocked that day.')
      : t('Nothing blocked in the last 30 days.');
  };

  return <BarChart data={data} series={series} height={110} readout={readout} formatTick={formatCount} />;
}

const styles = StyleSheet.create({
  content: { paddingVertical: space.lg, gap: space.xl },
  statsCard: { padding: space.lg, gap: space.lg },
  tiles: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, borderRadius: radius.md, padding: space.md, gap: 2 },
  tileValue: { fontSize: 22, fontFamily: 'Inter-Bold' },
  buttonRow: { padding: space.lg, paddingTop: space.sm },
  note: { paddingHorizontal: space.lg + 2, lineHeight: 18 },
});
