import { memo, useCallback, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppNavigation } from '../../app/routes';
import { Globe, Plus, Puzzle } from '../../components/icons';
import { Badge, Button, EmptyState } from '../../components/ui';
import { t, tn } from '../../i18n';
import { getHost } from '../../lib/url';
import { languageName } from '../../sources';
import type { SourceConfig } from '../../sources/types';
import { useAllowNsfw } from '../../store/useSettings';
import { useSources } from '../../store/useSources';
import { font, space, useTheme } from '../../theme';
import { Favicon } from '../../components/Favicon';
import { useDockList } from '../../components/ContextDock';

function SiteRowBase({ source, onOpen }: { source: SourceConfig; onOpen: (source: SourceConfig) => void }) {
  const { c } = useTheme();
  const meta = [
    getHost(source.baseUrl),
    languageName(source.lang),
    source.content === 'novel' ? t('Novel') : t('Manga'),
  ].join(' · ');
  return (
    <Pressable onPress={() => onOpen(source)} android_ripple={{ color: c.border }} style={styles.row}>
      <Favicon url={source.baseUrl} label={source.name} size={40} tile />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <Text numberOfLines={1} style={[font.label, styles.title, { color: c.text }]}>
            {source.name}
          </Text>
          {source.nsfw && <Badge text="18+" color={c.danger} />}
        </View>
        <Text numberOfLines={1} style={[font.caption, { color: c.muted }]}>
          {meta}
        </Text>
      </View>
    </Pressable>
  );
}

const SiteRow = memo(SiteRowBase);

export function MediaSitesTab() {
  const dock = useDockList();
  const navigation = useAppNavigation();
  const { c } = useTheme();
  const sources = useSources(s => s.sources);
  const allowNsfw = useAllowNsfw();

  const visible = useMemo(
    () => sources.filter(s => s.enabled && (allowNsfw || !s.nsfw)).sort((a, b) => a.name.localeCompare(b.name)),
    [sources, allowNsfw],
  );
  const hiddenNsfw = allowNsfw ? 0 : sources.filter(s => s.enabled && s.nsfw).length;

  const open = useCallback(
    (source: SourceConfig) => navigation.navigate('Catalog', { sourceId: source.id }),
    [navigation],
  );

  if (!visible.length) {
    return (
      <EmptyState
        icon={Globe}
        title={t('No sites yet|library')}
        message={
          hiddenNsfw
            ? t('All your pinned sites are 18+ sites, which are hidden. Turn on 18+ content in Settings or pin more sites.')
            : t('No sites pinned yet. Mark a site in the list of supported sites to pin it here.')
        }
        action={{ label: t('Supported sites'), icon: Puzzle, onPress: () => navigation.navigate('Addons') }}
      />
    );
  }


  return (
    <FlatList
      data={visible}
      keyExtractor={item => item.id}
      renderItem={({ item }) => <SiteRow source={item} onOpen={open} />}
      contentContainerStyle={[styles.list, { paddingBottom: dock.bottom }]}
      onScroll={dock.onScroll}
      scrollEventThrottle={16}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={[font.caption, { color: c.muted }]}>
            {hiddenNsfw
              ? tn(
                  hiddenNsfw,
                  'Tap a site to see its stories. ({count} 18+ site hidden)',
                  'Tap a site to see its stories. ({count} 18+ sites hidden)',
                )
              : t('Tap a site to see its stories.')}
          </Text>
          <View style={styles.actions}>
            <Button
              title={t('Supported sites')}
              icon={Puzzle}
              variant="secondary"
              small
              onPress={() => navigation.navigate('Addons')}
            />
            <Button
              title={t('Add site')}
              icon={Plus}
              variant="ghost"
              small
              onPress={() => navigation.navigate('AddSite')}
            />
          </View>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: space.xl },
  header: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  actions: { flexDirection: 'row', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 64 },
  body: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { flexShrink: 1 },
});
