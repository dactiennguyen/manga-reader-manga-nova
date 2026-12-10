import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { useAppNavigation } from '../../app/routes';
import { Cover } from '../../components/MangaCard';
import { Sheet } from '../../components/Sheet';
import {
  BookOpen,
  Clock,
  EllipsisVertical,
  Flame,
  History,
  Hourglass,
  Layers,
  RotateCcw,
  Search,
  Timer,
  Trophy,
  type LucideIcon,
} from '../../components/icons';
import {
  EmptyState,
  Header,
  IconButton,
  ListItem,
  Screen,
  Section,
  Segmented,
  confirm,
  toast,
} from '../../components/ui';
import { msg, t, tn } from '../../i18n';
import { getEngine } from '../../sources';
import {
  addDays,
  dayKey,
  dayKeyToDate,
  formatDate,
  formatDuration,
  formatRelative,
  shortDayLabel,
  weekdayShort,
} from '../../lib/time';
import { useHistory, type ReadingEntry } from '../../store/useHistory';
import { useSource } from '../../store/useSources';
import { computeStreak, lastDays, useStats, type DailyStats } from '../../store/useStats';
import { font, radius, space, useTheme } from '../../theme';
import { formatCount } from '../../lib/format';
import { formatMinutesShort } from './format';
import { BarChart, CalendarHeatmap, useChartColors, type BarDatum, type HeatCell } from './StatsCharts';

const RANGE_OPTIONS = [
  { value: 7, label: msg('7 days') },
  { value: 30, label: msg('30 days') },
] as const;

const HEAT_WEEKS = 5;

function shortDate(key: string): string {
  return shortDayLabel(key);
}

function weekdayOf(key: string): string {
  return weekdayShort(dayKeyToDate(key).getDay());
}

function describeDay(key: string, stats: DailyStats): string {
  const parts = [formatDate(dayKeyToDate(key).getTime(), true)];
  parts.push(stats.seconds > 0 ? formatDuration(stats.seconds) : t('not read'));
  if (stats.chapters > 0) {
    parts.push(tn(stats.chapters, '{count} chapter', '{count} chapters'));
  }
  return parts.join(' · ');
}

function heatLevel(stats: DailyStats | undefined): number {
  if (!stats || (stats.seconds < 60 && stats.chapters === 0)) {
    return 0;
  }
  const minutes = stats.seconds / 60;
  if (minutes < 15) {
    return 1;
  }
  if (minutes < 30) {
    return 2;
  }
  if (minutes < 60) {
    return 3;
  }
  return 4;
}

export function ReadingStatsScreen() {
  const navigation = useAppNavigation();
  const { c } = useTheme();
  const stats = useStats(
    useShallow(s => ({
      daily: s.daily,
      totalSeconds: s.totalSeconds,
      totalChapters: s.totalChapters,
      totalSessions: s.totalSessions,
      longestSession: s.longestSession,
      reset: s.reset,
    })),
  );
  const recent = useHistory(s => s.reading);
  const [range, setRange] = useState<7 | 30>(7);
  const [menuOpen, setMenuOpen] = useState(false);

  const streak = useMemo(() => computeStreak(stats.daily), [stats.daily]);
  const isEmpty =
    stats.totalSessions === 0 && stats.totalChapters === 0 && Object.keys(stats.daily).length === 0;

  const resetStats = async () => {
    setMenuOpen(false);
    const ok = await confirm(
      t('Reset stats'),
      t('All reading time, chapter counts and reading streaks will be deleted. Your reading history is kept.'),
      { confirmText: t('Reset'), destructive: true },
    );
    if (ok) {
      stats.reset();
      toast(t('Reading stats reset'));
    }
  };

  return (
    <Screen>
      <Header
        title={t('Reading stats')}
        right={
          <IconButton
            icon={EllipsisVertical}
            color={c.onAppBar}
            onPress={() => setMenuOpen(true)}
            accessibilityLabel={t('Options')}
          />
        }
      />
      {isEmpty ? (
        <EmptyState
          icon={BookOpen}
          title={t('No reading activity yet')}
          message={t('Your reading time, chapters and reading streak are recorded as you read.')}
          action={{ label: t('Find something to read'), icon: Search, onPress: () => navigation.navigate('MangaSearch') }}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <StreakCard current={streak.current} best={streak.best} readToday={streak.readToday} daily={stats.daily} />

          <Section title={t('Overall stats')}>
            <View style={styles.tiles}>
              <StatTile icon={Clock} label={t('Total reading time')} value={formatDuration(stats.totalSeconds)} />
              <StatTile icon={BookOpen} label={t('Chapters read')} value={formatCount(stats.totalChapters)} />
              <StatTile icon={Layers} label={t('Reading sessions')} value={formatCount(stats.totalSessions)} />
              <StatTile icon={Timer} label={t('Longest session')} value={formatDuration(stats.longestSession)} />
              <StatTile
                icon={Hourglass}
                label={t('Average per session')}
                value={formatDuration(stats.totalSessions ? stats.totalSeconds / stats.totalSessions : 0)}
              />
            </View>
          </Section>

          <Section title={t('Reading time by day')}>
            <View style={styles.card}>
              <Segmented
                options={RANGE_OPTIONS.map(o => ({ ...o, label: t(o.label) }))}
                value={range}
                onChange={setRange}
              />
              <ReadingChart daily={stats.daily} days={range} />
              <Text style={[font.caption, { color: c.muted }]}>{t('Tap a bar to see the details for that day.')}</Text>
            </View>
          </Section>

          <Section title={t('Reading calendar, last {weeks} weeks', { weeks: HEAT_WEEKS })}>
            <View style={styles.card}>
              <ReadingHeatmap daily={stats.daily} />
            </View>
          </Section>

          {recent.length > 0 && (
            <Section title={t('Recent activity')}>
              {recent.slice(0, 5).map((entry, index) => (
                <View key={entry.key}>
                  {index > 0 && <View style={[styles.divider, { backgroundColor: c.border }]} />}
                  <RecentItem entry={entry} />
                </View>
              ))}
              <ListItem
                title={t('View all reading history')}
                icon={History}
                chevron
                onPress={() => navigation.navigate('History', { tab: 'reading' })}
              />
            </Section>
          )}
        </ScrollView>
      )}

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={t('Reading stats')}>
        <ListItem
          title={t('Reading history')}
          icon={History}
          onPress={() => {
            setMenuOpen(false);
            navigation.navigate('History', { tab: 'reading' });
          }}
        />
        <ListItem
          title={t('Reset stats')}
          subtitle={t('Delete reading time, chapter counts and streaks')}
          icon={RotateCcw}
          destructive
          disabled={isEmpty}
          onPress={resetStats}
        />
      </Sheet>
    </Screen>
  );
}


function StreakCard({
  current,
  best,
  readToday,
  daily,
}: {
  current: number;
  best: number;
  readToday: boolean;
  daily: Record<string, DailyStats>;
}) {
  const { c } = useTheme();
  const { primary, onPrimary } = useChartColors();
  const week = lastDays(daily, 7);
  const message = readToday
    ? t('You read today — your reading streak is safe!')
    : current > 0
      ? t('Read a chapter to keep your streak!')
      : t('Read a chapter today to start a new streak.');

  return (
    <View style={[styles.streakCard, { backgroundColor: c.surface }]}>
      <View style={styles.streakRow}>
        <View style={styles.streakMain}>
          <View style={[styles.flameBadge, { backgroundColor: readToday ? c.accentSoft : c.surfaceAlt }]}>
            <Flame size={30} color={readToday ? c.accent : c.muted} fill={readToday ? c.accent : 'transparent'} />
          </View>
          <View>
            <Text style={[styles.hero, { color: c.text }]}>
              {current} <Text style={[font.body, { color: c.muted }]}>{tn(current, 'day', 'days')}</Text>
            </Text>
            <Text style={[font.caption, { color: c.muted }]}>{t('Current streak')}</Text>
          </View>
        </View>
        <View style={styles.bestBox}>
          <View style={styles.bestRow}>
            <Trophy size={16} color={c.warning} />
            <Text style={[font.heading, { color: c.text }]}>{best}</Text>
          </View>
          <Text style={[font.caption, { color: c.muted }]}>{t('Longest streak')}</Text>
        </View>
      </View>

      <View style={styles.weekRow}>
        {week.map(({ key, stats }) => {
          const active = heatLevel(stats) > 0;
          const isToday = key === dayKey();
          return (
            <View key={key} style={styles.weekDay}>
              <View
                style={[
                  styles.weekDot,
                  { backgroundColor: active ? primary : c.surfaceAlt },
                  isToday && !active && [styles.weekDotToday, { borderColor: c.muted }],
                ]}
              >
                {active && <Flame size={12} color={onPrimary} />}
              </View>
              <Text style={[styles.weekLabel, { color: isToday ? c.text : c.muted }]}>
                {isToday ? t('Today|short') : weekdayOf(key)}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={[styles.messageBox, { backgroundColor: c.surfaceAlt }]}>
        <Text style={[font.label, { color: c.text }]}>{t('Keep reading!')}</Text>
        <Text style={[font.caption, { color: c.textSecondary }]}>{message}</Text>
      </View>
    </View>
  );
}

function StatTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.surfaceAlt }]}>
      <Icon size={18} color={c.muted} />
      <Text style={[font.caption, { color: c.muted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text style={[styles.tileValue, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}


function ReadingChart({ daily, days }: { daily: Record<string, DailyStats>; days: 7 | 30 }) {
  const { primary } = useChartColors();
  const range = useMemo(() => lastDays(daily, days), [daily, days]);
  const series = useMemo(() => [{ name: t('Minutes read'), color: primary }], [primary]);

  const data = useMemo<BarDatum[]>(
    () =>
      range.map(({ key, stats }, i) => ({
        key,
        axisLabel:
          days === 7 ? weekdayOf(key) : (range.length - 1 - i) % 7 === 0 ? shortDate(key) : '',
        values: [stats.seconds / 60],
        a11yLabel: describeDay(key, stats),
      })),
    [range, days],
  );

  const totalSeconds = range.reduce((sum, d) => sum + d.stats.seconds, 0);
  const activeDays = range.filter(d => d.stats.seconds > 0).length;

  const readout = (selected: BarDatum | undefined) => {
    if (selected) {
      const stats = range.find(d => d.key === selected.key)?.stats;
      return stats ? describeDay(selected.key, stats) : '';
    }
    if (!totalSeconds) {
      return t('No reading time in the last {days} days.', { days });
    }
    return t('Total {total} · avg {average}/day · read on {active}/{days} days', {
      total: formatDuration(totalSeconds),
      average: formatDuration(totalSeconds / days),
      active: activeDays,
      days,
    });
  };

  return (
    <BarChart data={data} series={series} height={150} formatTick={formatMinutesShort} readout={readout} />
  );
}

function ReadingHeatmap({ daily }: { daily: Record<string, DailyStats> }) {
  const weeks = useMemo(() => {
    const today = dayKey();
    const offset = (dayKeyToDate(today).getDay() + 6) % 7;
    const start = addDays(today, -offset - (HEAT_WEEKS - 1) * 7);
    return Array.from({ length: HEAT_WEEKS }, (_, w) => {
      const weekStart = addDays(start, w * 7);
      const cells: HeatCell[] = Array.from({ length: 7 }, (__, d) => {
        const key = addDays(weekStart, d);
        const stats = daily[key];
        return {
          key,
          level: heatLevel(stats),
          future: key > today,
          today: key === today,
          a11yLabel: describeDay(key, stats ?? { seconds: 0, chapters: 0, sessions: 0 }),
        };
      });
      return { label: shortDate(weekStart), cells };
    });
  }, [daily]);

  const readout = (cell: HeatCell | undefined) =>
    cell
      ? describeDay(cell.key, daily[cell.key] ?? { seconds: 0, chapters: 0, sessions: 0 })
      : t('The darker the cell, the longer you read that day (under 15 min, 15–30 min, 30–60 min, over 1 hour).');

  return <CalendarHeatmap weeks={weeks} readout={readout} />;
}


function RecentItemBase({ entry }: { entry: ReadingEntry }) {
  const navigation = useAppNavigation();
  const { c } = useTheme();
  const source = useSource(entry.sourceId);
  const headers = useMemo(() => (source ? getEngine(source.engine).imageHeaders(source) : undefined), [source]);
  return (
    <Pressable
      android_ripple={{ color: c.border }}
      onPress={() =>
        navigation.navigate('MangaDetail', {
          sourceId: entry.sourceId,
          url: entry.mangaUrl,
          title: entry.title,
          cover: entry.cover,
        })
      }
      style={styles.recent}
    >
      <Cover uri={entry.cover} headers={headers} style={styles.recentCover} />
      <View style={styles.recentBody}>
        <Text numberOfLines={1} style={[font.label, { color: c.text }]}>
          {entry.title}
        </Text>
        <Text numberOfLines={1} style={[font.caption, { color: c.textSecondary }]}>
          {entry.chapterName}
        </Text>
        <Text style={[font.caption, { color: c.muted }]}>{formatRelative(entry.at)}</Text>
      </View>
    </Pressable>
  );
}

const RecentItem = memo(RecentItemBase);

const styles = StyleSheet.create({
  content: { paddingVertical: space.lg, gap: space.xl },
  card: { padding: space.lg, gap: space.md },
  streakCard: { marginHorizontal: space.md, borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  streakRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  streakMain: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flameBadge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  hero: { fontSize: 34, fontFamily: 'Inter-Bold', lineHeight: 40 },
  bestBox: { alignItems: 'flex-end', gap: 2 },
  bestRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between' },
  weekDay: { alignItems: 'center', gap: 4, flex: 1 },
  weekDot: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  weekDotToday: { borderWidth: 1.5, borderStyle: 'solid' },
  weekLabel: { fontSize: 11, fontFamily: 'Inter-SemiBold' },
  messageBox: { borderRadius: radius.md, padding: space.md, gap: 2 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', padding: space.sm, gap: space.sm },
  tile: { flexBasis: '47%', flexGrow: 1, borderRadius: radius.md, padding: space.md, gap: 4 },
  tileValue: { fontSize: 20, fontFamily: 'Inter-Bold' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 76 },
  recent: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  recentCover: { width: 44 },
  recentBody: { flex: 1, justifyContent: 'center', gap: 2 },
});
