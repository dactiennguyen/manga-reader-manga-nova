import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, SectionList, StyleSheet, Text, View } from 'react-native';

import { useAppNavigation, type RootStackParamList } from '../../app/routes';
import { Favicon } from '../../components/Favicon';
import { ChevronDown, Pin, Plus, Puzzle, Search, TriangleAlert, X } from '../../components/icons';
import {
  Button,
  Chip,
  ChipRow,
  Divider,
  EmptyState,
  Header,
  IconButton,
  Screen,
  SearchField,
  Segmented,
} from '../../components/ui';
import { msg, t } from '../../i18n';
import { getHost } from '../../lib/url';
import { languageName, useEngineSummaries } from '../../sources';
import { CATALOG_NOTES, catalogSite, catalogSources } from '../../sources/catalog';
import type { ContentType, EngineId, SourceConfig } from '../../sources/types';
import { useSources } from '../../store/useSources';
import { font, radius, space, useTheme } from '../../theme';
import { AddonsTab } from './AddonsTab';
import { LanguageSheet } from './LanguageSheet';

type Tab = 'sites' | 'addons';

const TABS: { value: Tab; label: string }[] = [
  { value: 'sites', label: msg('Sites') },
  { value: 'addons', label: msg('Addons') },
];

const CONTENT_FILTERS: { value: ContentType; label: string }[] = [
  { value: 'manga', label: msg('Manga') },
  { value: 'novel', label: msg('Novel') },
];

const CONTENT_NAME: Record<ContentType, string> = { manga: msg('Manga'), novel: msg('Novel') };

/** "Sources": the sites the app reads in its own layout, and the addons that read them. */
export function AddonsScreen() {
  const navigation = useAppNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'Addons'>>();
  const { c } = useTheme();
  const [tab, setTab] = useState<Tab>(route.params?.tab ?? 'sites');
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState('');

  useEffect(() => {
    if (route.params?.tab) {
      setTab(route.params.tab);
    } else if (route.params?.engine) {
      setTab('sites');
    }
  }, [route.params?.tab, route.params?.engine]);

  const closeSearch = useCallback(() => {
    setSearching(false);
    setText('');
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!searching) {
        return;
      }
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        closeSearch();
        return true;
      });
      return () => sub.remove();
    }, [searching, closeSearch]),
  );

  const showSites = tab === 'sites';

  return (
    <Screen>
      {searching && showSites ? (
        <Header onBack={closeSearch}>
          <SearchField
            value={text}
            onChangeText={setText}
            onClear={() => setText('')}
            autoFocus
            placeholder={t('Search sites by name or domain')}
            style={[styles.headerSearch, { backgroundColor: c.appBarField }]}
            inputStyle={{ color: c.onAppBar }}
          />
        </Header>
      ) : (
        <Header
          title={t('Sources|screen')}
          right={
            showSites ? (
              <>
                <IconButton
                  icon={Search}
                  color={c.onAppBar}
                  onPress={() => setSearching(true)}
                  accessibilityLabel={t('Search sites')}
                />
                <IconButton
                  icon={Plus}
                  color={c.onAppBar}
                  onPress={() => navigation.navigate('AddSite')}
                  accessibilityLabel={t('Add site')}
                />
              </>
            ) : undefined
          }
        />
      )}

      {!searching && (
        <View style={styles.tabs}>
          <Segmented options={TABS.map(o => ({ ...o, label: t(o.label) }))} value={tab} onChange={setTab} />
        </View>
      )}

      {showSites ? <SitesTab query={searching ? text : ''} onClearQuery={closeSearch} /> : <AddonsTab />}
    </Screen>
  );
}

function SitesTab({ query, onClearQuery }: { query: string; onClearQuery: () => void }) {
  const navigation = useAppNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'Addons'>>();
  const engineParam = route.params?.engine;
  const { c } = useTheme();
  const stored = useSources(s => s.sources);
  const engines = useEngineSummaries();
  const customEngines = engines.filter(e => e.allowCustomSites);
  const updateSource = useSources(s => s.updateSource);
  const sources = useMemo(() => {
    const byId = new Map(catalogSources().map(s => [s.id, s]));
    for (const s of stored) {
      byId.set(s.id, s);
    }
    return [...byId.values()].filter(s => !s.nsfw);
  }, [stored]);
  const [engineFilter, setEngineFilter] = useState<EngineId | null>(engineParam ?? null);
  const [content, setContent] = useState<ContentType | null>(null);
  const [lang, setLang] = useState<string | null>(null);
  const [langOpen, setLangOpen] = useState(false);

  useEffect(() => {
    if (engineParam) {
      setEngineFilter(engineParam);
    }
  }, [engineParam]);

  const engineLabel = engineFilter ? engines.find(e => e.id === engineFilter)?.label ?? engineFilter : null;
  const languages = useMemo(
    () =>
      [...new Set(sources.filter(s => !engineFilter || s.engine === engineFilter).map(s => s.lang))].sort((a, b) =>
        languageName(a).localeCompare(languageName(b)),
      ),
    [sources, engineFilter],
  );
  const activeLang = lang && languages.includes(lang) ? lang : null;
  const q = query.trim().toLowerCase();
  const filtered = !!engineFilter || !!content || !!activeLang || !!q;

  const sections = useMemo(() => {
    const shown = sources
      .filter(
        s =>
          (!engineFilter || s.engine === engineFilter) &&
          (!content || s.content === content) &&
          (!activeLang || s.lang === activeLang) &&
          (!q || s.name.toLowerCase().includes(q) || s.id.includes(q)),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
    const pinned = shown.filter(s => s.enabled);
    const rest = shown.filter(s => !s.enabled);
    return [
      ...(pinned.length ? [{ key: 'pinned', title: t('Pinned · {count}', { count: pinned.length }), data: pinned }] : []),
      ...(rest.length
        ? [
            {
              key: 'rest',
              title: pinned.length
                ? t('Other sites · {count}', { count: rest.length })
                : t('All sites · {count}', { count: rest.length }),
              data: rest,
            },
          ]
        : []),
    ];
  }, [sources, engineFilter, content, activeLang, q]);

  const addSite = useCallback(
    (engine?: EngineId) => navigation.navigate('AddSite', engine ? { engine } : undefined),
    [navigation],
  );
  const openSource = useCallback(
    (source: SourceConfig) => navigation.navigate('Catalog', { sourceId: source.id }),
    [navigation],
  );
  const openSettings = useCallback(
    (source: SourceConfig) => navigation.navigate('SourceSettings', { sourceId: source.id }),
    [navigation],
  );
  const togglePin = useCallback(
    (source: SourceConfig) => updateSource(source.id, { enabled: !source.enabled }),
    [updateSource],
  );
  const clearFilters = () => {
    setEngineFilter(null);
    setContent(null);
    setLang(null);
    onClearQuery();
  };

  const empty = sources.length ? (
    <View style={styles.noMatch}>
      <Text style={[font.body, styles.center, { color: c.muted }]}>{t('No sites match the filters.')}</Text>
      {filtered && <Button title={t('Clear filters')} variant="ghost" small onPress={clearFilters} />}
    </View>
  ) : (
    <EmptyState
      icon={Puzzle}
      title={t('No sites yet')}
      message={t("Add the domain of a site that uses a supported theme to read it in the app's own layout.")}
      action={{ label: t('Add site'), icon: Plus, onPress: () => addSite() }}
    />
  );

  const footer = (
    <View style={[styles.addCard, { backgroundColor: c.surface }]}>
      <Text style={[font.heading, { color: c.text }]}>{t('Site not on the list?')}</Text>
      <Text style={[font.caption, { color: c.textSecondary }]}>
        {t(
          'A site that shares its theme with one of the addons below can be added by its domain. Pin a site to show it on Home and in the Library; long-press a site to rename it or change its folder.',
        )}
      </Text>
      <View style={styles.engines}>
        {customEngines.map(engine => (
          <Chip key={engine.id} icon={Plus} label={engine.label} onPress={() => addSite(engine.id)} />
        ))}
      </View>
    </View>
  );

  return (
    <>
      <ChipRow>
        {!!engineLabel && <Chip icon={X} label={engineLabel} selected onPress={() => setEngineFilter(null)} />}
        <DropdownChip
          label={activeLang ? languageName(activeLang) : t('All languages')}
          selected={!!activeLang}
          onPress={() => setLangOpen(true)}
        />
        {CONTENT_FILTERS.map(option => (
          <Chip
            key={option.value}
            label={t(option.label)}
            selected={content === option.value}
            onPress={() => setContent(current => (current === option.value ? null : option.value))}
          />
        ))}
      </ChipRow>

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        renderSectionHeader={({ section }) => (
          <Text accessibilityRole="header" style={[font.heading, styles.sectionTitle, { color: c.text, backgroundColor: c.bg }]}>
            {section.title}
          </Text>
        )}
        renderItem={({ item, index, section }) => (
          <View
            style={[
              styles.cardRow,
              { backgroundColor: c.surface },
              index === 0 && styles.cardTop,
              index === section.data.length - 1 && styles.cardBottom,
            ]}
          >
            {index > 0 && <Divider inset={72} />}
            <SourceRow source={item} onOpen={openSource} onSettings={openSettings} onTogglePin={togglePin} />
          </View>
        )}
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={empty}
        // Also under "no match": that is when someone looks for a site that is not listed yet.
        ListFooterComponent={sources.length ? footer : undefined}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
      />

      <LanguageSheet
        visible={langOpen}
        onClose={() => setLangOpen(false)}
        value={activeLang ?? ''}
        codes={languages}
        allLabel={t('All languages')}
        title={t('Site language')}
        onSelect={code => setLang(code || null)}
      />
    </>
  );
}

function DropdownChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { c } = useTheme();
  const fg = selected ? c.onAccent : c.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('Language: {label}', { label })}
      style={({ pressed }) => [
        styles.dropdown,
        { backgroundColor: selected ? c.accent : c.surfaceAlt },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[font.label, { color: fg }]}>{label}</Text>
      <ChevronDown size={16} color={fg} />
    </Pressable>
  );
}

const SourceRow = memo(function SourceRowItem({
  source,
  onOpen,
  onSettings,
  onTogglePin,
}: {
  source: SourceConfig;
  onOpen: (source: SourceConfig) => void;
  onSettings: (source: SourceConfig) => void;
  onTogglePin: (source: SourceConfig) => void;
}) {
  const { c } = useTheme();
  const note = catalogSite(source.id)?.note;
  return (
    <Pressable
      onPress={() => onOpen(source)}
      onLongPress={() => onSettings(source)}
      accessibilityRole="button"
      accessibilityHint={t('Long-press to open source settings')}
      android_ripple={{ color: c.border }}
      style={styles.row}
    >
      <Favicon url={source.baseUrl} label={source.name} size={44} tile />
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[font.heading, { color: c.text }]}>
          {source.name}
        </Text>
        <Text numberOfLines={1} style={[font.caption, { color: c.textSecondary }]}>
          {getHost(source.baseUrl)} · {languageName(source.lang)}
          {source.content === 'novel' ? ` · ${t(CONTENT_NAME.novel)}` : ''}
        </Text>
        {note && (
          <View style={styles.noteRow}>
            <TriangleAlert size={14} color={c.warning} />
            <Text numberOfLines={1} style={[font.caption, styles.flex, { color: c.warning }]}>
              {t(CATALOG_NOTES[note])}
            </Text>
          </View>
        )}
      </View>
      <IconButton
        icon={Pin}
        filled={source.enabled}
        color={source.enabled ? c.accent : c.muted}
        onPress={() => onTogglePin(source)}
        accessibilityLabel={source.enabled ? t('Unpin {name}', { name: source.name }) : t('Pin {name}', { name: source.name })}
      />
    </Pressable>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.8 },
  headerSearch: { marginRight: space.sm },
  tabs: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 36,
    paddingLeft: space.md,
    paddingRight: space.sm,
    borderRadius: radius.sm,
  },
  list: { flexGrow: 1, paddingBottom: space.xl },
  sectionTitle: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm },
  cardRow: { marginHorizontal: space.lg, overflow: 'hidden' },
  cardTop: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg },
  cardBottom: { borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 72,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
  },
  noteRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  noMatch: { alignItems: 'center', gap: space.md, padding: space.xl },
  addCard: { gap: space.sm, marginHorizontal: space.lg, marginTop: space.xl, padding: space.lg, borderRadius: radius.lg },
  engines: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.xs },
});
