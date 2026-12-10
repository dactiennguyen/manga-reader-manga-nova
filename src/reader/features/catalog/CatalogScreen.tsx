import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { FlashList } from '@shopify/flash-list';
import {
  Bookmark,
  LayoutGrid,
  Rows3,
  ListFilter,
  Lock,
  RotateCw,
  Search,
  SearchX,
  ShieldAlert,
  Tags,
  X,
} from '../../components/icons';
import { memo, useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BackIcon, FunnelSimpleIcon, LibraryIcon, ListIcon, SearchIcon } from '../../../ui/icons';

import { useAppNavigation, type RootStackParamList } from '../../app/routes';
import { AddonBar } from '../../components/AddressBarParts';
import { DOCK_SPACE, useContextDock, useDockScroll } from '../../components/ContextDock';
import { ErrorView } from '../../components/ErrorView';
import { Cover, gridColumns, MangaGridItem, type CoverRibbon } from '../../components/MangaCard';
import type { LucideIcon } from '../../components/icons';
import {
  Button,
  ChipRow,
  EmptyState,
  Fab,
  Header,
  IconButton,
  LoadingView,
  Screen,
  SearchField,
  TabBar,
} from '../../components/ui';
import { SkeletonGrid } from '../../components/motion';
import { msg, t } from '../../i18n';
import { isChallengeError } from '../../lib/http';
import { getEngine, mangaKey } from '../../sources';
import type { Genre, ListSort, MangaItem, SourceConfig } from '../../sources/types';
import { useHistory } from '../../store/useHistory';
import { useLibrary, type Bookmark as LibraryBookmark } from '../../store/useLibrary';
import { useAllowNsfw, useSettings } from '../../store/useSettings';
import { useSource } from '../../store/useSources';
import { font, radius, space, useIsWide, useTheme } from '../../theme';
import { CatalogFilterSheet } from './CatalogFilterSheet';
import { RecentSearches } from './RecentSearches';
import { toggleQuickBookmark } from './quickBookmark';
import { usePagedList } from './usePagedList';

const SORT_LABEL: Record<ListSort, string> = {
  latest: msg('Latest'),
  popular: msg('Popular'),
  new: msg('New stories'),
  rating: msg('Rating'),
  az: 'A-Z',
};

type CatalogTab = ListSort | 'search';

const FAB_SPACE = 88;

function ribbonOf(bookmark: LibraryBookmark | undefined): CoverRibbon | undefined {
  if (!bookmark) {
    return undefined;
  }
  return bookmark.newChapters ? 'new' : 'unread';
}

export function CatalogScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'Catalog'>>();
  const { sourceId, query, genre } = route.params;
  const source = useSource(sourceId);
  const allowNsfw = useAllowNsfw();
  const navigation = useAppNavigation();

  if (!source) {
    return (
      <Gate
        icon={SearchX}
        heading={t('Source not found')}
        message={t("This source was removed or hasn't been added.")}
        action={{ label: t('Supported sites'), onPress: () => navigation.navigate('Addons') }}
      />
    );
  }
  if (source.nsfw && !allowNsfw) {
    return (
      <Gate
        url={source.baseUrl}
        icon={Lock}
        heading={t('18+ source is locked')}
        message={t('Turn on 18+ content and confirm your age in Settings to view this source.')}
        action={{ label: t('Open Settings'), onPress: () => navigation.navigate('Settings') }}
      />
    );
  }
  return (
    <CatalogBody
      key={`${source.id}|${query ?? ''}|${genre?.id ?? ''}`}
      source={source}
      initialQuery={query}
      initialGenre={genre}
    />
  );
}

function Gate({
  url,
  icon,
  heading,
  message,
  action,
}: {
  url?: string;
  icon: LucideIcon;
  heading: string;
  message: string;
  action: { label: string; onPress: () => void; icon?: LucideIcon };
}) {
  return (
    <Screen edges={url ? ['bottom'] : undefined}>
      {url ? <AddonBar url={url} /> : <Header title="Catalog" />}
      <EmptyState icon={icon} title={heading} message={message} action={action} />
    </Screen>
  );
}

function CatalogBody({
  source,
  initialQuery,
  initialGenre,
}: {
  source: SourceConfig;
  initialQuery?: string;
  initialGenre?: Genre;
}) {
  const navigation = useAppNavigation();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const engine = getEngine(source.engine);
  const layout = useSettings(s => s.catalogLayout);
  const setSettings = useSettings(s => s.set);
  const bookmarks = useLibrary(s => s.bookmarks);
  const addSearch = useHistory(s => s.addSearch);

  const [sort, setSort] = useState<ListSort>(engine.sorts[0]?.id ?? 'latest');
  const [genre, setGenre] = useState<Genre | undefined>(initialGenre);
  const [query, setQuery] = useState(initialQuery?.trim() ?? '');
  const [filter, setFilter] = useState({ visible: false, seq: 0 });
  const [searchInput, setSearchInput] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const searching = searchInput !== null;
  // On a phone, search, filters, the library and the menu sit in the Dock. A tablet keeps the top-bar tools.
  const docked = !useIsWide();
  const filtered = !!query || !!genre;

  const listKey = JSON.stringify([
    source.id,
    source.engine,
    source.lang,
    source.options ?? null,
    query ? ['search', query] : ['list', sort, genre?.id ?? null],
  ]);
  const fetchPage = useCallback(
    (page: number) => {
      if (query) {
        return engine.search(source, query, page);
      }
      if (genre) {
        return engine.byGenre(source, genre, sort, page);
      }
      return engine.list(source, sort, page);
    },
    [engine, source, query, genre, sort],
  );
  const list = usePagedList(listKey, fetchPage);

  const search = useCallback(
    (q: string) => {
      addSearch(q, 'manga');
      setQuery(q);
      setGenre(undefined);
    },
    [addSearch],
  );
  const pickGenre = useCallback((next: Genre) => {
    setGenre(next);
    setQuery('');
  }, []);
  const clearFilters = useCallback(() => {
    setGenre(undefined);
    setQuery('');
  }, []);
  const submitSearch = (raw: string) => {
    const q = raw.trim();
    if (q) {
      search(q);
      setSearchInput(null);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!query || initialQuery) {
        return;
      }
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setQuery('');
        return true;
      });
      return () => sub.remove();
    }, [query, initialQuery]),
  );

  useFocusEffect(
    useCallback(() => {
      if (!searching) {
        return;
      }
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setSearchInput(null);
        return true;
      });
      return () => sub.remove();
    }, [searching]),
  );

  const tabs = useMemo(
    () => engine.sorts.map((s): { key: CatalogTab; label: string } => ({ key: s.id, label: t(SORT_LABEL[s.id]) })),
    [engine],
  );
  const changeTab = useCallback((key: CatalogTab) => {
    if (key === 'search') {
      return;
    }
    setSort(key);
    setQuery('');
  }, []);

  const grid = layout === 'grid';
  const columns = grid ? gridColumns(width) : 1;
  const headers = useMemo(() => engine.imageHeaders(source), [engine, source]);

  const openItem = useCallback(
    (item: MangaItem) =>
      navigation.navigate('MangaDetail', {
        sourceId: source.id,
        url: item.url,
        title: item.title,
        cover: item.cover,
      }),
    [navigation, source.id],
  );
  const toggleItem = useCallback((item: MangaItem) => toggleQuickBookmark(source, item), [source]);

  const renderItem = useCallback(
    ({ item }: { item: MangaItem }) => (
      <CatalogCell
        item={item}
        grid={grid}
        headers={headers}
        ribbon={ribbonOf(bookmarks[mangaKey(source.id, item.url)])}
        onOpen={openItem}
        onToggle={toggleItem}
      />
    ),
    [grid, headers, bookmarks, source.id, openItem, toggleItem],
  );

  const openFilter = () => setFilter(f => ({ visible: true, seq: f.seq + 1 }));
  const goBack = () => {
    if (query && !initialQuery) {
      setQuery('');
    } else {
      navigation.goBack();
    }
  };
  useContextDock(
    docked && !searching
      ? {
          id: 'catalog',
          center: { label: t('Search {site}', { site: source.name }), icon: SearchIcon, onPress: () => setSearchInput(query) },
          items: [
            { key: 'back', label: t('Back'), icon: BackIcon, onPress: goBack },
            {
              key: 'library',
              label: t('Library'),
              icon: LibraryIcon,
              onPress: () => navigation.navigate('Bookmarks', { tab: 'media' }),
            },
            { key: 'filter', label: t('Filter'), icon: FunnelSimpleIcon, selected: filtered, onPress: openFilter },
            { key: 'menu', label: 'Menu', icon: ListIcon, onPress: () => setMenuOpen(true) },
          ],
        }
      : null,
  );
  const onListScroll = useDockScroll();

  let footer = null;
  if (list.loadingMore) {
    footer = (
      <View style={styles.footer}>
        <ActivityIndicator color={c.accent} />
      </View>
    );
  } else if (list.moreError) {
    const challenge = isChallengeError(list.moreError) ? list.moreError : undefined;
    footer = (
      <View style={styles.footer}>
        <Text style={[font.caption, styles.center, { color: c.muted }]}>
          {challenge
            ? t('The next page needs you to verify in the browser.')
            : t("Couldn't load the next page.")}
        </Text>
        <View style={styles.footerActions}>
          {challenge && (
            <Button
              title={t('Verify')}
              icon={ShieldAlert}
              variant="secondary"
              small
              onPress={() => navigation.push('Verify', { url: challenge.url })}
            />
          )}
          <Button title={t('Try again')} icon={RotateCw} small onPress={list.retryMore} />
        </View>
      </View>
    );
  } else if (!list.hasNext && list.items.length > 0) {
    footer = <Text style={[font.caption, styles.end, { color: c.muted }]}>{t('End of the list')}</Text>;
  }

  let emptyMessage = t(
    "The site returned no stories. Pull down to refresh, or check the list folder in the source's settings.",
  );
  if (query) {
    emptyMessage = t('No results for "{query}". Try a shorter search or another title for the story.', { query });
  } else if (genre) {
    emptyMessage = t('No stories in the {genre} genre yet.', { genre: genre.name });
  }

  let content;
  if (list.status === 'error') {
    content = (
      <ErrorView
        error={list.error}
        onRetry={list.reload}
        url={isChallengeError(list.error) ? list.error.url : source.baseUrl}
      />
    );
  } else if (list.status !== 'ready') {
    const label = query ? t('Searching "{query}"…', { query }) : t('Loading stories…');
    content = grid ? (
      <SkeletonGrid columns={columns} rows={4} label={label} style={styles.gridContent} />
    ) : (
      <LoadingView label={label} />
    );
  } else {
    content = (
      <FlashList
        key={`${layout}-${columns}`}
        data={list.items}
        numColumns={columns}
        renderItem={renderItem}
        keyExtractor={item => item.url}
        extraData={bookmarks}
        onEndReached={list.loadMore}
        onEndReachedThreshold={0.8}
        contentContainerStyle={[
          grid ? styles.gridContent : styles.listContent,
          { paddingBottom: docked ? DOCK_SPACE + space.md : FAB_SPACE },
        ]}
        onScroll={docked ? onListScroll : undefined}
        scrollEventThrottle={16}
        ListEmptyComponent={
          <EmptyState
            icon={SearchX}
            title={t('No matching stories')}
            message={emptyMessage}
            style={styles.empty}
          />
        }
        ListFooterComponent={footer}
        refreshControl={
          <RefreshControl
            refreshing={list.refreshing}
            onRefresh={list.refresh}
            colors={[c.accent]}
            tintColor={c.accent}
            progressBackgroundColor={c.surface}
          />
        }
      />
    );
  }

  return (
    <Screen edges={['bottom']}>
      {searching ? (
        <View style={{ paddingTop: insets.top, backgroundColor: c.appBar }}>
          <Header onBack={() => setSearchInput(null)}>
            <SearchField
              value={searchInput}
              onChangeText={setSearchInput}
              onClear={() => setSearchInput('')}
              onSubmitEditing={() => submitSearch(searchInput)}
              placeholder={t('Search {site}', { site: source.name })}
              autoFocus
              style={[styles.headerSearch, { backgroundColor: c.appBarField }]}
              inputStyle={{ color: c.onAppBar }}
            />
          </Header>
        </View>
      ) : (
        <>
          <AddonBar
            url={source.baseUrl}
            menu={docked ? { open: menuOpen, onClose: () => setMenuOpen(false) } : undefined}
          />
          <TabBar
            tabs={tabs}
            value={query ? 'search' : sort}
            onChange={changeTab}
            right={
              <>
                {!docked && (
                  <IconButton
                    icon={Bookmark}
                    onPress={() => navigation.navigate('Bookmarks', { tab: 'media' })}
                    accessibilityLabel={t('Bookmarks')}
                    style={styles.tool}
                  />
                )}
                <IconButton
                  icon={grid ? Rows3 : LayoutGrid}
                  onPress={() => setSettings({ catalogLayout: grid ? 'list' : 'grid' })}
                  accessibilityLabel={grid ? t('Show as list') : t('Show as grid')}
                  style={styles.tool}
                />
                {!docked && (
                  <IconButton
                    icon={ListFilter}
                    active={filtered}
                    onPress={openFilter}
                    accessibilityLabel={t('Search and filter by genre')}
                    style={styles.tool}
                  />
                )}
              </>
            }
          />

          {filtered && (
            <View style={[styles.filters, { borderBottomColor: c.border }]}>
              <ChipRow style={styles.filterChips}>
                {!!query && (
                  <FilterChip
                    icon={Search}
                    label={`"${query}"`}
                    onRemove={() => setQuery('')}
                    accessibilityLabel={t('Clear search')}
                  />
                )}
                {genre && (
                  <FilterChip
                    icon={Tags}
                    label={genre.name}
                    onRemove={() => setGenre(undefined)}
                    accessibilityLabel={t('Clear genre filter')}
                  />
                )}
              </ChipRow>
            </View>
          )}
        </>
      )}

      <View style={styles.flex}>
        {content}
        {searching ? (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
            <RecentSearches
              filter={searchInput}
              onPick={submitSearch}
              empty={
                <EmptyState
                  icon={Search}
                  title={t('Search stories')}
                  message={t('Type a story title and tap search to search {site}.', { site: source.name })}
                />
              }
            />
          </View>
        ) : docked ? null : (
          <Fab
            icon={Search}
            accessibilityLabel={t('Search stories')}
            onPress={() => setSearchInput(query)}
            style={[styles.fab, { backgroundColor: c.accentSoft }]}
          />
        )}
      </View>

      {filter.seq > 0 && (
        <CatalogFilterSheet
          key={filter.seq}
          visible={filter.visible}
          onClose={() => setFilter(f => ({ ...f, visible: false }))}
          source={source}
          query={query}
          genre={genre}
          onSearch={search}
          onGenre={pickGenre}
          onClear={clearFilters}
        />
      )}
    </Screen>
  );
}

function FilterChip({
  icon: Icon,
  label,
  onRemove,
  accessibilityLabel,
}: {
  icon: LucideIcon;
  label: string;
  onRemove: () => void;
  accessibilityLabel: string;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onRemove}
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel}: ${label}`}
      style={({ pressed }) => [styles.filterChip, { backgroundColor: c.primaryContainer, opacity: pressed ? 0.8 : 1 }]}
    >
      <Icon size={14} color={c.onPrimaryContainer} />
      <Text numberOfLines={1} style={[styles.filterLabel, { color: c.onPrimaryContainer }]}>
        {label}
      </Text>
      <X size={14} color={c.onPrimaryContainer} strokeWidth={2.5} />
    </Pressable>
  );
}

const CatalogCell = memo(function CatalogCellItem({
  item,
  grid,
  headers,
  ribbon,
  onOpen,
  onToggle,
}: {
  item: MangaItem;
  grid: boolean;
  headers: Record<string, string>;
  ribbon?: CoverRibbon;
  onOpen: (item: MangaItem) => void;
  onToggle: (item: MangaItem) => void;
}) {
  if (grid) {
    return (
      <MangaGridItem
        title={item.title}
        cover={item.cover}
        headers={headers}
        ribbon={ribbon}
        onPress={() => onOpen(item)}
        onLongPress={() => onToggle(item)}
      />
    );
  }
  return (
    <CatalogRow
      item={item}
      headers={headers}
      saved={!!ribbon}
      onPress={() => onOpen(item)}
      onLongPress={() => onToggle(item)}
    />
  );
});

function CatalogRow({
  item,
  headers,
  saved,
  onPress,
  onLongPress,
}: {
  item: MangaItem;
  headers: Record<string, string>;
  saved: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} android_ripple={{ color: c.border }} style={styles.row}>
      <Cover uri={item.cover} headers={headers} style={styles.rowCover} />
      <View style={styles.rowBody}>
        <Text numberOfLines={2} style={[styles.rowTitle, { color: c.text }]}>
          {item.title}
        </Text>
        {!!item.subtitle && (
          <Text numberOfLines={1} style={[font.caption, { color: c.muted }]}>
            {item.subtitle}
          </Text>
        )}
      </View>
      {saved && (
        <Bookmark size={18} color={c.badgeUnread} fill={c.badgeUnread} accessibilityLabel={t('Bookmarked|story')} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  tool: { width: 40 },
  headerSearch: { marginRight: space.sm, minHeight: 42 },
  fab: { bottom: space.lg },
  filters: { borderBottomWidth: StyleSheet.hairlineWidth },
  filterChips: { paddingVertical: 6 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 28,
    maxWidth: 260,
    paddingHorizontal: 10,
    borderRadius: radius.sm + 2,
  },
  filterLabel: { flexShrink: 1, fontSize: 13, fontFamily: 'Inter-SemiBold' },
  gridContent: { paddingHorizontal: space.xs, paddingTop: space.sm },
  listContent: { paddingTop: space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
  rowCover: { width: 56, borderRadius: radius.sm },
  rowBody: { flex: 1, gap: 4 },
  rowTitle: { fontSize: 14, lineHeight: 19, fontFamily: 'Inter-Bold' },
  empty: { paddingTop: space.xl * 2 },
  footer: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
  footerActions: { flexDirection: 'row', gap: space.sm },
  end: { textAlign: 'center', paddingVertical: space.xl },
});
