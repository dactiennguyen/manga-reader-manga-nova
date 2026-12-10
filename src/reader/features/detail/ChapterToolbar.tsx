import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ArrowDownUp, ChartPie, Info } from '../../components/icons';
import { Chip, ChipRow } from '../../components/ui';
import { t, tn } from '../../i18n';
import { font, radius, space, useTheme } from '../../theme';

export function ChapterToolbar({
  count,
  unread,
  ascending,
  onToggleOrder,
  groups,
  activeGroup,
  onSelectGroup,
  onSummary,
}: {
  count: number;
  unread: number;
  ascending: boolean;
  onToggleOrder: () => void;
  groups: { name: string; count: number }[];
  activeGroup: string | null;
  onSelectGroup: (group: string | null) => void;
  onSummary: () => void;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.wrap, { borderBottomColor: c.border }]}>
      <View style={styles.row}>
        <Pressable
          onPress={onSummary}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('Chapter summary')}
          style={({ pressed }) => [styles.summary, pressed && styles.pressed]}
        >
          <Text style={[font.label, { color: c.text }]}>{tn(count, '{count} chapter', '{count} chapters')}</Text>
          <ChartPie size={15} color={c.muted} />
        </Pressable>
        {unread > 0 && (
          <View style={[styles.unread, { backgroundColor: c.accentSoft }]}>
            <Text style={[font.caption, styles.bold, { color: c.accent }]}>{t('{count} unread', { count: unread })}</Text>
          </View>
        )}
        <View style={styles.flex} />
        <Pressable
          onPress={onToggleOrder}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('Reverse chapter order')}
          style={({ pressed }) => [styles.order, pressed && styles.pressed]}
        >
          <ArrowDownUp size={14} color={c.textSecondary} />
          <Text style={[font.caption, styles.bold, { color: c.textSecondary }]}>
            {ascending ? t('Old → new') : t('New → old')}
          </Text>
        </Pressable>
      </View>

      {groups.length > 1 && (
        <ChipRow style={styles.groups}>
          <Chip label={t('All')} selected={!activeGroup} onPress={() => onSelectGroup(null)} />
          {groups.map(group => (
            <Chip
              key={group.name}
              label={group.name}
              count={group.count}
              selected={activeGroup === group.name}
              onPress={() => onSelectGroup(group.name)}
            />
          ))}
        </ChipRow>
      )}

      {!!activeGroup && (
        <View style={[styles.notice, { backgroundColor: c.surfaceAlt }]}>
          <Info size={16} color={c.muted} />
          <Text style={[font.caption, styles.flex, { color: c.textSecondary }]}>{t('More chapters from other scanlation groups.')}</Text>
          <Pressable onPress={() => onSelectGroup(null)} hitSlop={8}>
            <Text style={[font.caption, styles.bold, { color: c.accent }]}>{t('Show all chapters')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bold: { fontFamily: 'Inter-Bold' },
  wrap: { paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32, paddingHorizontal: space.lg },
  unread: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill },
  order: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 },
  pressed: { opacity: 0.6 },
  groups: { paddingTop: space.sm, paddingBottom: 0 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.md,
  },
});
