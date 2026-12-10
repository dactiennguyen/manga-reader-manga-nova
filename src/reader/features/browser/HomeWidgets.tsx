import { Children, useCallback, useMemo, useState, type ReactNode, type Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppNavigation } from '../../app/routes';
import { MangaGridItem } from '../../components/MangaCard';
import { Dialog, Sheet } from '../../components/Sheet';
import {
  ChevronDown,
  ChevronUp,
  Ellipsis,
  Globe,
  Info,
  ListOrdered,
  Pencil,
  Plus,
  RotateCw,
  ShieldAlert,
  Trash2,
  type LucideIcon,
} from '../../components/icons';
import { Button, IconButton, ListItem } from '../../components/ui';
import { Skeleton } from '../../components/motion';
import { t, tn } from '../../i18n';
import { isChallengeError } from '../../lib/http';
import { displayUrl } from '../../lib/url';
import { getEngine, hasEngine, type ContentType, type SourceConfig } from '../../sources';
import { getProgress } from '../../store/progress';
import { useBrowser, type QuickAccessItem } from '../../store/useBrowser';
import { useHistory, type ReadingEntry } from '../../store/useHistory';
import { sortBookmarks, useLibrary } from '../../store/useLibrary';
import { HOME_WIDGET_LIMITS, useAllowNsfw, useSettings, type HomeWidget } from '../../store/useSettings';
import { sourceIn, useSource, useSources, withCatalog } from '../../store/useSources';
import { font, radius, space, useTheme } from '../../theme';
import { Favicon } from '../../components/Favicon';
import { OptionSheet, type Option } from '../settings/OptionSheet';
import { ShortcutDialog } from '../settings/ShortcutDialog';
import { usePagedList } from '../catalog/usePagedList';
import type { ViewRef } from './Tour';

const GRID_COLUMNS = 5;

const limitOptions = (): Option<number>[] =>
  HOME_WIDGET_LIMITS.map(n => ({ value: n, label: tn(n, '{count} item', '{count} items') }));

const gridFill = (count: number, limit: number) => {
  if (count >= limit) {
    return 0;
  }
  const rest = count % GRID_COLUMNS;
  return rest ? GRID_COLUMNS - rest : 1;
};


export function WidgetSection({
  widget,
  title,
  help,
  onTitlePress,
  flush,
  actions,
  children,
  ref,
}: {
  widget: HomeWidget;
  title: string;
  help: string;
  onTitlePress?: () => void;
  flush?: boolean;
  /** Extra rows at the top of the section's ⋯ sheet. */
  actions?: { icon: LucideIcon; title: string; subtitle?: string; onPress: () => void }[];
  children: ReactNode;
  ref?: Ref<ViewRef>;
}) {
  const { c } = useTheme();
  const updateHomeWidget = useSettings(s => s.updateHomeWidget);
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const collapsed = !!widget.collapsed;
  const fromMenu = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  // Studio section: a heading, "See all" when the section has its own screen, and one ⋯ for the rest.
  return (
    <View ref={ref} collapsable={false} style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text numberOfLines={1} accessibilityRole="header" style={[font.heading, styles.sectionTitle, { color: c.text }]}>
          {title}
        </Text>
        {onTitlePress && !collapsed && (
          <Pressable
            onPress={onTitlePress}
            accessibilityRole="button"
            accessibilityLabel={t('See all {title}', { title })}
            hitSlop={8}
            style={({ pressed }) => [styles.seeAll, pressed && styles.pressed]}
          >
            <Text style={[font.label, { color: c.accent }]}>{t('See all')}</Text>
          </Pressable>
        )}
        <IconButton
          icon={collapsed ? ChevronDown : Ellipsis}
          size={20}
          color={c.textSecondary}
          onPress={collapsed ? () => updateHomeWidget(widget.id, { collapsed: false }) : () => setMenuOpen(true)}
          accessibilityLabel={collapsed ? t('Expand {title}', { title }) : t('{title} options', { title })}
        />
      </View>
      {!collapsed && <View style={[styles.box, flush && styles.flush, { backgroundColor: c.surface }]}>{children}</View>}

      <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={title}>
        {actions?.map(action => (
          <ListItem
            key={action.title}
            icon={action.icon}
            title={action.title}
            subtitle={action.subtitle}
            onPress={fromMenu(action.onPress)}
          />
        ))}
        <ListItem icon={Info} title={t('About')} onPress={fromMenu(() => setHelpOpen(true))} />
        <ListItem
          icon={ListOrdered}
          title={t('Items shown')}
          subtitle={tn(widget.limit, '{count} item', '{count} items')}
          onPress={fromMenu(() => setLimitOpen(true))}
        />
        <ListItem
          icon={ChevronUp}
          title={t('Collapse')}
          onPress={fromMenu(() => updateHomeWidget(widget.id, { collapsed: true }))}
        />
      </Sheet>
      <Dialog
        visible={helpOpen}
        onClose={() => setHelpOpen(false)}
        title={title}
        message={help}
        actions={[{ label: t('Got it'), onPress: () => setHelpOpen(false), variant: 'secondary' }]}
      />
      <OptionSheet
        visible={limitOpen}
        onClose={() => setLimitOpen(false)}
        title={t('Items shown')}
        subtitle={t('Choose how many items this widget shows.')}
        options={limitOptions()}
        value={widget.limit}
        onSelect={limit => updateHomeWidget(widget.id, { limit })}
      />
    </View>
  );
}

function EmptyHint({ text, action }: { text: string; action?: { label: string; onPress: () => void } }) {
  const { c } = useTheme();
  return (
    <View style={styles.empty}>
      <Text style={[font.body, { color: c.textSecondary }]}>{text}</Text>
      {action && <Button title={action.label} variant="secondary" onPress={action.onPress} style={styles.emptyButton} />}
    </View>
  );
}

function TileGrid({ children }: { children: ReactNode }) {
  const cells = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < cells.length; i += GRID_COLUMNS) {
    rows.push(cells.slice(i, i + GRID_COLUMNS));
  }
  return (
    <View>
      {rows.map((row, i) => (
        <View key={i} style={styles.gridRow}>
          {row}
          {Array.from({ length: GRID_COLUMNS - row.length }, (_, j) => (
            <View key={`pad-${j}`} style={styles.tile} />
          ))}
        </View>
      ))}
    </View>
  );
}

type AddTileProps = { label: string; onPress: () => void };

function addTiles(count: number, props: AddTileProps) {
  return Array.from({ length: count }, (_, i) => <AddTile key={`add-${i}`} {...props} />);
}

function AddTile({ label, onPress }: AddTileProps) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
    >
      <View style={[styles.iconTile, styles.addTile, { borderColor: c.border }]}>
        <Plus size={22} color={c.muted} />
      </View>
    </Pressable>
  );
}

type SourceInfo = { name: string; headers: Record<string, string> };

function useSourceInfo(): (sourceId: string) => SourceInfo | undefined {
  const sources = useSources(s => s.sources);
  return useMemo(() => {
    const map = new Map<string, SourceInfo>();
    for (const src of withCatalog(sources)) {
      map.set(src.id, { name: src.name, headers: getEngine(src.engine).imageHeaders(src) });
    }
    return (sourceId: string) => map.get(sourceId);
  }, [sources]);
}

const typeLabelOf = (content: ContentType) => (content === 'novel' ? 'N' : 'M');


export function QuickAccessWidget({ widget, onOpenUrl }: { widget: HomeWidget; onOpenUrl: (url: string) => void }) {
  const { c } = useTheme();
  const items = useBrowser(s => s.quickAccess);
  const [selected, setSelected] = useState<QuickAccessItem | null>(null);
  const [editing, setEditing] = useState<QuickAccessItem | 'new' | null>(null);
  const shown = items.slice(0, widget.limit);

  return (
    <WidgetSection
      widget={widget}
      title={t('Quick access')}
      help={t(
        'Shortcuts to the websites you open often. Tap the + tile to add a shortcut, long-press a shortcut to edit or delete it.',
      )}
    >
      {shown.length ? (
        <TileGrid>
          {shown.map(item => (
            <Pressable
              key={item.id}
              onPress={() => onOpenUrl(item.url)}
              onLongPress={() => setSelected(item)}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: c.surfaceAlt }]}>
                <Favicon url={item.url} label={item.title} size={26} />
              </View>
              <Text numberOfLines={1} style={[styles.tileLabel, { color: c.textSecondary }]}>
                {item.title}
              </Text>
            </Pressable>
          ))}
          {addTiles(gridFill(shown.length, widget.limit), {
            label: t('Add shortcut'),
            onPress: () => setEditing('new'),
          })}
        </TileGrid>
      ) : (
        <EmptyHint
          text={t('You have no websites in Quick access yet. Tap the button below to start adding websites.')}
          action={{ label: t('Add website'), onPress: () => setEditing('new') }}
        />
      )}

      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected?.title} subtitle={selected ? displayUrl(selected.url) : undefined}>
        <ListItem
          icon={Pencil}
          title={t('Edit')}
          onPress={() => {
            setEditing(selected);
            setSelected(null);
          }}
        />
        <ListItem
          icon={Trash2}
          title={t('Delete')}
          destructive
          onPress={() => {
            if (selected) {
              useBrowser.getState().removeQuickAccess(selected.id);
            }
            setSelected(null);
          }}
        />
      </Sheet>

      <ShortcutDialog
        visible={editing !== null}
        item={editing === 'new' || editing === null ? undefined : editing}
        onClose={() => setEditing(null)}
      />
    </WidgetSection>
  );
}


export function ContinueReadingWidget({ widget }: { widget: HomeWidget }) {
  const navigation = useAppNavigation();
  const reading = useHistory(s => s.reading);
  const sources = useSources(s => s.sources);
  const allowNsfw = useAllowNsfw();
  const sourceInfo = useSourceInfo();
  const limit = widget.limit;

  const items = useMemo(() => {
    const visible: { entry: ReadingEntry; source: SourceConfig }[] = [];
    for (const entry of reading) {
      const source = sourceIn(sources, entry.sourceId);
      if (source && (!source.nsfw || allowNsfw)) {
        visible.push({ entry, source });
      }
      if (visible.length >= limit) {
        break;
      }
    }
    return visible;
  }, [reading, sources, allowNsfw, limit]);

  if (!items.length) {
    return null;
  }

  const open = (entry: ReadingEntry) => {
    const last = getProgress(entry.key).last;
    const position = last && last.chapterUrl === entry.chapterUrl ? last.page : undefined;
    const base = { sourceId: entry.sourceId, mangaUrl: entry.mangaUrl, chapterUrl: entry.chapterUrl };
    if (entry.content === 'novel') {
      navigation.navigate('NovelReader', { ...base, paragraph: position });
    } else {
      navigation.navigate('Reader', { ...base, page: position });
    }
  };

  return (
    <WidgetSection
      widget={widget}
      title={t('Continue reading')}
      help={t(
        'Stories you are partway through, most recent first. Tap to continue where you stopped, long-press to open the story page.',
      )}
      onTitlePress={() => navigation.navigate('History', { tab: 'reading' })}
      flush
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
        {items.map(({ entry }) => {
          const info = sourceInfo(entry.sourceId);
          return (
            <View key={entry.key} style={styles.coverCard}>
              <MangaGridItem
                title={entry.title}
                subtitle={entry.chapterName}
                cover={entry.cover}
                headers={info?.headers}
                siteLabel={info?.name}
                typeLabel={typeLabelOf(entry.content)}
                onPress={() => open(entry)}
                onLongPress={() =>
                  navigation.navigate('MangaDetail', {
                    sourceId: entry.sourceId,
                    url: entry.mangaUrl,
                    title: entry.title,
                    cover: entry.cover,
                  })
                }
              />
            </View>
          );
        })}
      </ScrollView>
    </WidgetSection>
  );
}


/**
 * The newest stories on one saved site (MangaDex unless the user picks another), so the start page shows
 * something to read on the first launch, before anything is saved.
 */
export function SourceFeedWidget({ widget }: { widget: HomeWidget }) {
  const stored = useSources(s => s.sources);
  const homeSourceId = useSettings(s => s.homeSourceId);
  const set = useSettings(s => s.set);
  const chosen = useSource(homeSourceId);
  const [picking, setPicking] = useState(false);
  // A site whose addon was removed cannot load, so it falls back like a deleted one.
  const pinned = useMemo(() => stored.filter(s => s.enabled && !s.nsfw && hasEngine(s.engine)), [stored]);
  const source = chosen && !chosen.nsfw && hasEngine(chosen.engine) ? chosen : pinned[0];
  const options = useMemo<Option<string>[]>(
    () =>
      (source && !pinned.some(s => s.id === source.id) ? [source, ...pinned] : pinned).map(s => ({
        value: s.id,
        label: s.name,
      })),
    [source, pinned],
  );

  if (!source) {
    return null;
  }

  return (
    <>
      <FeedSection
        key={source.id}
        widget={widget}
        source={source}
        onPickSource={options.length > 1 ? () => setPicking(true) : undefined}
      />
      <OptionSheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t('Source for Latest updates')}
        subtitle={t('Choose from your saved story sites.')}
        options={options}
        value={source.id}
        onSelect={id => set({ homeSourceId: id })}
      />
    </>
  );
}

function FeedSection({
  widget,
  source,
  onPickSource,
}: {
  widget: HomeWidget;
  source: SourceConfig;
  onPickSource?: () => void;
}) {
  const { c } = useTheme();
  const navigation = useAppNavigation();
  const engine = getEngine(source.engine);
  const sort = engine.sorts.some(s => s.id === 'latest') ? 'latest' : engine.sorts[0]?.id ?? 'latest';
  const listKey = JSON.stringify(['startFeed', source.id, source.engine, source.lang, source.options ?? null, sort]);
  const fetchPage = useCallback((page: number) => engine.list(source, sort, page), [engine, source, sort]);
  const list = usePagedList(listKey, fetchPage);
  const headers = useMemo(() => engine.imageHeaders(source), [engine, source]);
  const items = list.items.slice(0, widget.limit);
  const challenge = list.status === 'error' && isChallengeError(list.error) ? list.error : undefined;

  let body;
  if (list.status === 'error') {
    body = (
      <View style={styles.empty}>
        <Text style={[font.body, { color: c.textSecondary }]}>
          {challenge
            ? t('{source} needs verification in the browser before you can see its stories.', { source: source.name })
            : t("Couldn't load stories from {source}.", { source: source.name })}
        </Text>
        <View style={styles.feedActions}>
          {challenge && (
            <Button
              title={t('Verify')}
              icon={ShieldAlert}
              variant="secondary"
              small
              onPress={() => navigation.push('Verify', { url: challenge.url })}
            />
          )}
          <Button title={t('Retry')} icon={RotateCw} variant="secondary" small onPress={list.reload} />
        </View>
      </View>
    );
  } else if (list.status !== 'ready') {
    body = (
      <View style={styles.hList} accessibilityLabel={t('Loading stories from {source}', { source: source.name })}>
        <View style={styles.skeletonRow}>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={styles.coverCard}>
              <Skeleton style={styles.skeletonCover} />
              <Skeleton style={styles.skeletonLine} />
            </View>
          ))}
        </View>
      </View>
    );
  } else if (!items.length) {
    body = (
      <View style={styles.empty}>
        <Text style={[font.body, { color: c.textSecondary }]}>
          {t('{source} returned no stories.', { source: source.name })}
        </Text>
      </View>
    );
  } else {
    body = (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
        {items.map(item => (
          <View key={item.url} style={styles.coverCard}>
            <MangaGridItem
              title={item.title}
              cover={item.cover}
              headers={headers}
              onPress={() =>
                navigation.navigate('MangaDetail', {
                  sourceId: source.id,
                  url: item.url,
                  title: item.title,
                  cover: item.cover,
                })
              }
            />
          </View>
        ))}
      </ScrollView>
    );
  }

  return (
    <WidgetSection
      widget={widget}
      title={t('New on {source}', { source: source.name })}
      help={t(
        'Stories just updated on a site you saved. Tap See all to filter by genre or search that site, change the site in the ⋯ menu.',
      )}
      onTitlePress={() => navigation.navigate('Catalog', { sourceId: source.id })}
      flush={list.status === 'ready' && items.length > 0}
      actions={
        onPickSource
          ? [{ icon: Globe, title: t('Change source'), subtitle: source.name, onPress: onPickSource }]
          : undefined
      }
    >
      {body}
    </WidgetSection>
  );
}


export function MediaSitesWidget({ widget, tourRef }: { widget: HomeWidget; tourRef?: Ref<ViewRef> }) {
  const { c } = useTheme();
  const navigation = useAppNavigation();
  const sources = useSources(s => s.sources);
  const allowNsfw = useAllowNsfw();
  const limit = widget.limit;
  const visible = useMemo(
    () => sources.filter(s => s.enabled && (!s.nsfw || allowNsfw)).slice(0, limit),
    [sources, allowNsfw, limit],
  );
  const addSite = () => navigation.navigate('Addons', { tab: 'sites' });

  return (
    <WidgetSection
      ref={tourRef}
      widget={widget}
      title={t('Saved story sites')}
      help={t(
        'Story sites you pinned from the supported site list. Tap a site to see its stories, tap the + tile to pin more sites.',
      )}
      onTitlePress={() => navigation.navigate('Bookmarks', { tab: 'sites' })}
    >
      {visible.length ? (
        <TileGrid>
          {visible.map(src => (
            <Pressable
              key={src.id}
              onPress={() => navigation.navigate('Catalog', { sourceId: src.id })}
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: c.surfaceAlt }]}>
                <Favicon url={src.baseUrl} label={src.name} size={26} />
                <View style={[styles.siteType, { backgroundColor: c.badgeType, borderColor: c.bg }]}>
                  <Text style={styles.siteTypeText}>{typeLabelOf(src.content)}</Text>
                </View>
              </View>
              <Text numberOfLines={1} style={[styles.tileLabel, { color: c.textSecondary }]}>
                {src.name}
              </Text>
            </Pressable>
          ))}
          {addTiles(gridFill(visible.length, limit), { label: t('Add site'), onPress: addSite })}
        </TileGrid>
      ) : (
        <EmptyHint
          text={t('No story sites pinned yet. Choose sites from the supported site list to pin them here.')}
          action={{ label: t('Choose sites'), onPress: addSite }}
        />
      )}
    </WidgetSection>
  );
}


export function BookmarksWidget({ widget, content }: { widget: HomeWidget; content: ContentType }) {
  const navigation = useAppNavigation();
  const bookmarks = useLibrary(s => s.bookmarks);
  const sort = useLibrary(s => s.sort);
  const allowNsfw = useAllowNsfw();
  const sourceInfo = useSourceInfo();
  const limit = widget.limit;
  const list = useMemo(
    () =>
      sortBookmarks(
        Object.values(bookmarks).filter(b => b.content === content),
        sort,
      ).slice(0, limit),
    [bookmarks, content, sort, limit],
  );
  const novel = content === 'novel';
  const findMore = () => navigation.navigate('MangaSearch');
  // An empty novel shelf says nothing the manga shelf does not already say.
  if (novel && !list.length) {
    return null;
  }

  return (
    <WidgetSection
      widget={widget}
      title={novel ? t('Saved novels') : t('Saved manga')}
      help={
        novel
          ? t(
              'Novels you bookmarked. A mark on the cover corner shows new or unread chapters. Open a story page and tap bookmark to add it here.',
            )
          : t(
              'Manga you bookmarked. A mark on the cover corner shows new or unread chapters. Open a story page and tap bookmark to add it here.',
            )
      }
      onTitlePress={() => navigation.navigate('Bookmarks', { tab: 'media' })}
      flush={list.length > 0}
    >
      {list.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {list.map(b => {
            const info = sourceInfo(b.sourceId);
            return (
              <View key={b.key} style={styles.coverCard}>
                <MangaGridItem
                  title={b.title}
                  subtitle={
                    b.newChapters
                      ? tn(b.newChapters, '{count} new chapter', '{count} new chapters')
                      : b.unread
                        ? t('{count} unread', { count: b.unread })
                        : undefined
                  }
                  cover={b.cover}
                  headers={info?.headers}
                  siteLabel={info?.name}
                  ribbon={b.newChapters ? 'new' : b.unread ? 'unread' : undefined}
                  blur={!!b.nsfw && !allowNsfw}
                  onPress={() =>
                    navigation.navigate('MangaDetail', { sourceId: b.sourceId, url: b.url, title: b.title, cover: b.cover })
                  }
                />
              </View>
            );
          })}
        </ScrollView>
      ) : (
        <EmptyHint
          text={
            novel
              ? t('No novels saved yet. Open a story page and tap bookmark to follow new chapters.')
              : t('No stories saved yet. Open a story page and tap bookmark to follow new chapters.')
          }
          action={{ label: t('Find stories'), onPress: findMore }}
        />
      )}
    </WidgetSection>
  );
}


export function WebBookmarksWidget({ widget, onOpenUrl }: { widget: HomeWidget; onOpenUrl: (url: string) => void }) {
  const navigation = useAppNavigation();
  const bookmarks = useBrowser(s => s.webBookmarks);
  const shown = bookmarks.slice(0, widget.limit);

  return (
    <WidgetSection
      widget={widget}
      title={t('Bookmarked pages')}
      help={t(
        'Web pages you bookmarked, newest first. While viewing a page, open the ⋮ menu and tap the star to add it here.',
      )}
      onTitlePress={() => navigation.navigate('Bookmarks', { tab: 'web' })}
      flush={shown.length > 0}
    >
      {shown.length ? (
        shown.map(b => (
          <ListItem
            key={b.id}
            left={<Favicon url={b.url} label={b.title} size={22} />}
            title={b.title || displayUrl(b.url)}
            subtitle={displayUrl(b.url)}
            onPress={() => onOpenUrl(b.url)}
          />
        ))
      ) : (
        <EmptyHint text={t('No bookmarked pages yet. While viewing a page, open the ⋮ menu and tap the star.')} />
      )}
    </WidgetSection>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  section: { gap: space.xs },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.lg, paddingRight: space.xs },
  sectionTitle: { flex: 1 },
  seeAll: { minHeight: 48, justifyContent: 'center', paddingHorizontal: space.xs },
  // A Studio card: a surface one step lighter than the page, no outline.
  box: {
    marginHorizontal: space.lg,
    borderRadius: radius.lg,
    padding: space.sm,
  },
  flush: { padding: 0, overflow: 'hidden' },
  empty: { padding: space.sm, gap: space.md },
  emptyButton: { alignSelf: 'stretch' },
  gridRow: { flexDirection: 'row' },
  tile: { flex: 1, minWidth: 0, alignItems: 'center', gap: 6, paddingHorizontal: 3, paddingVertical: space.xs },
  iconTile: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTile: { borderWidth: 1.5, borderStyle: 'dashed' },
  tileLabel: { alignSelf: 'stretch', fontSize: 12, textAlign: 'center' },
  hList: { padding: space.xs },
  coverCard: { width: 108 },
  feedActions: { flexDirection: 'row', gap: space.sm },
  skeletonRow: { flexDirection: 'row' },
  skeletonCover: { margin: space.xs, aspectRatio: 2 / 3, borderRadius: radius.md },
  skeletonLine: { marginHorizontal: space.xs, height: 12, width: '70%', borderRadius: radius.sm },
  siteType: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 17,
    height: 17,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  siteTypeText: { color: '#fff', fontSize: 10, fontFamily: 'Inter-Bold' },
});
