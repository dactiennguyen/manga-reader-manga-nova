import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { History, X } from '../../components/icons';
import { confirm, Divider, IconButton } from '../../components/ui';
import { t } from '../../i18n';
import { useHistory } from '../../store/useHistory';
import { font, radius, space, useTheme } from '../../theme';

export function RecentSearches({
  filter = '',
  onPick,
  empty,
  limit,
  embedded,
}: {
  filter?: string;
  onPick: (query: string) => void;
  empty?: ReactNode;
  limit?: number;
  embedded?: boolean;
}) {
  const { c } = useTheme();
  const searches = useHistory(s => s.searches);
  const removeSearch = useHistory(s => s.removeSearch);
  const clearSearches = useHistory(s => s.clearSearches);

  const q = filter.trim().toLowerCase();
  const shown = (q ? searches.filter(s => s.toLowerCase().includes(q)) : searches).slice(0, limit);

  if (!searches.length) {
    return <>{empty}</>;
  }

  const clearAll = async () => {
    const ok = await confirm(t('Clear recent searches?'), t('All saved story search terms will be deleted.'), {
      confirmText: t('Clear'),
      destructive: true,
    });
    if (ok) {
      clearSearches('manga');
    }
  };

  const content = (
    <>
      <Text style={[font.overline, styles.title, { color: c.muted }]}>{t('Recent searches|stories')}</Text>
      <View style={[styles.card, { backgroundColor: c.surface }]}>
        {shown.map((query, index) => (
          <View key={query}>
            {index > 0 && <Divider inset={52} />}
            <Pressable
              onPress={() => onPick(query)}
              android_ripple={{ color: c.border }}
              style={styles.row}
            >
              <History size={18} color={c.muted} />
              <Text numberOfLines={1} style={[font.body, styles.flex, { color: c.text }]}>
                {query}
              </Text>
              <IconButton
                icon={X}
                size={18}
                color={c.muted}
                onPress={() => removeSearch(query, 'manga')}
                accessibilityLabel={t('Remove "{query}"', { query })}
              />
            </Pressable>
          </View>
        ))}
        {!shown.length && (
          <Text style={[font.body, styles.none, { color: c.muted }]}>{t('No matching search terms.')}</Text>
        )}
      </View>
      <Pressable onPress={clearAll} hitSlop={8} style={styles.clear}>
        <Text style={[font.label, { color: c.danger }]}>{t('Clear recent searches')}</Text>
      </Pressable>
    </>
  );
  return embedded ? (
    <View style={styles.content}>{content}</View>
  ) : (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      {content}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingVertical: space.lg, gap: space.sm },
  title: { paddingHorizontal: space.lg + 2 },
  card: { marginHorizontal: space.md, borderRadius: radius.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md + 2,
    minHeight: 50,
    paddingLeft: space.lg,
    paddingRight: space.xs,
  },
  none: { padding: space.lg },
  clear: { alignSelf: 'center', padding: space.md },
});
