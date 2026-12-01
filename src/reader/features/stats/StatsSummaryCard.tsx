import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import {
  BarChart3,
  BookOpen,
  ChevronRight,
  Clock,
  Flame,
  Layers,
  Timer,
  Trophy,
  type LucideIcon,
} from '../../components/icons';
import { formatCount } from '../../lib/format';
import { computeStreak, useStats } from '../../store/useStats';
import { font, radius, space, useTheme } from '../../theme';
import { formatDurationShort } from './format';

type Tile = { icon: LucideIcon; label: string; value: string };

export function StatsSummaryCard({ onPress }: { onPress: () => void }) {
  const { c } = useTheme();
  const stats = useStats(
    useShallow(s => ({
      daily: s.daily,
      totalSeconds: s.totalSeconds,
      totalChapters: s.totalChapters,
      totalSessions: s.totalSessions,
      longestSession: s.longestSession,
    })),
  );
  const streak = useMemo(() => computeStreak(stats.daily), [stats.daily]);

  const rows: Tile[][] = [
    [
      { icon: BookOpen, label: 'Chương', value: formatCount(stats.totalChapters) },
      { icon: Clock, label: 'Thời gian đọc', value: formatDurationShort(stats.totalSeconds) },
      { icon: Layers, label: 'Phiên đọc', value: formatCount(stats.totalSessions) },
    ],
    [
      { icon: Flame, label: 'Chuỗi hiện tại', value: `${streak.current} ngày` },
      { icon: Trophy, label: 'Chuỗi dài nhất', value: `${streak.best} ngày` },
      { icon: Timer, label: 'Phiên dài nhất', value: formatDurationShort(stats.longestSession) },
    ],
  ];

  return (
    <Pressable
      onPress={onPress}
      android_ripple={{ color: c.border }}
      accessibilityRole="button"
      style={[styles.card, { backgroundColor: c.surface }]}
    >
      <View style={styles.header}>
        <BarChart3 size={20} color={c.accent} />
        <Text style={[font.heading, styles.flex, { color: c.text }]}>Thống kê đọc</Text>
        <ChevronRight size={18} color={c.muted} />
      </View>
      {rows.map((row, index) => (
        <View key={index} style={styles.row}>
          {row.map(({ icon: Icon, label, value }) => (
            // Studio: colour comes from ink, so every tile is the same overlay with a coral glyph.
            <View key={label} style={[styles.tile, { backgroundColor: c.surfaceAlt }]}>
              <Icon size={18} color={c.accent} />
              <Text style={[styles.value, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {value}
              </Text>
              <Text style={[font.caption, { color: c.textSecondary }]} numberOfLines={2}>
                {label}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: {
    marginHorizontal: space.md,
    borderRadius: radius.lg,
    overflow: 'hidden',
    padding: space.md,
    gap: space.sm,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.xs },
  row: { flexDirection: 'row', gap: space.sm },
  tile: { flex: 1, borderRadius: radius.md, padding: space.sm + 2, gap: 2 },
  value: { fontSize: 18, fontFamily: 'Inter-Bold', marginTop: space.xs },
});
