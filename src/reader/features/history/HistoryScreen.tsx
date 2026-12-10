import { useRoute, type RouteProp } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';

import { openInBrowser, useAppNavigation, type RootStackParamList } from '../../app/routes';
import { Dialog, Sheet } from '../../components/Sheet';
import { BookOpen, Globe, SearchX, Trash2 } from '../../components/icons';
import {
  Checkbox,
  Chip,
  ChipRow,
  EmptyState,
  Header,
  IconButton,
  ListItem,
  Screen,
  SearchField,
  confirm,
  toast,
} from '../../components/ui';
import { t } from '../../i18n';
import { dayKey, dayKeyToDate, groupByDay } from '../../lib/time';
import { getEngine } from '../../sources';
import { clearAllProgress, getProgress } from '../../store/progress';
import { useHistory, type ReadingEntry, type WebEntry } from '../../store/useHistory';
import { useLibrary } from '../../store/useLibrary';
import { useAllowNsfw } from '../../store/useSettings';
import { getSource, useSources, withCatalog } from '../../store/useSources';
import { font, space, useTheme } from '../../theme';
import { refreshUnread } from '../library/updates';
import { ReadingHistoryItem, WebHistoryItem } from './HistoryItems';
import { useDockList } from '../../components/ContextDock';

type Tab = 'reading' | 'web';

const HOUR_MS = 60 * 60 * 1000;

export function HistoryScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'History'>>();
  const { c } = useTheme();
  const tabParam = route.params?.tab;
  const [tab, setTab] = useState<Tab>(tabParam ?? 'reading');
  const [query, setQuery] = useState('');
  const [clearReadingOpen, setClearReadingOpen] = useState(false);
  const [clearWebOpen, setClearWebOpen] = useState(false);
  const readingCount = useHistory(s => s.reading.length);
  const webCount = useHistory(s => s.web.length);
  const hasItems = tab === 'reading' ? readingCount > 0 : webCount > 0;

  const changeTab = useCallback((next: Tab) => {
    setTab(next);
    setQuery('');
  }, []);

  useEffect(() => {
    if (tabParam) {
      changeTab(tabParam);
    }
  }, [tabParam, changeTab]);

  return (
    <Screen>
      <Header
        title={t('History')}
        right={
          <IconButton
            icon={Trash2}
            color={c.onAppBar}
            disabled={!hasItems}
            onPress={() => (tab === 'reading' ? setClearReadingOpen(true) : setClearWebOpen(true))}
            accessibilityLabel={tab === 'reading' ? t('Clear reading history') : t('Clear browsing history')}
          />
        }
      />
      <ChipRow>
        <Chip
          label={t('Reading|history tab')}
          icon={BookOpen}
          count={readingCount}
          selected={tab === 'reading'}
          onPress={() => changeTab('reading')}
        />
        <Chip
          label={t('Browsing')}
          icon={Globe}
          count={webCount}
          selected={tab === 'web'}
          onPress={() => changeTab('web')}
        />
      </ChipRow>
      {hasItems && (
        <View style={styles.search}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            onClear={() => setQuery('')}
            placeholder={tab === 'reading' ? t('Filter by story or chapter…') : t('Filter by title or address…')}
          />
        </View>
      )}
      {tab === 'reading' ? <ReadingHistory query={query} /> : <WebHistory query={query} />}

      <ClearReadingDialog visible={clearReadingOpen} onClose={() => setClearReadingOpen(false)} />
      <ClearWebSheet visible={clearWebOpen} onClose={() => setClearWebOpen(false)} />
    </Screen>
  );
}

function SectionHeader({ title }: { title: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.sectionHeader, { backgroundColor: c.bg }]}>
      <Text accessibilityRole="header" style={[font.heading, { color: c.text }]}>
        {title}
      </Text>
    </View>
  );
}

function NoMatch() {
  return <EmptyState icon={SearchX} title={t('No results found')} message={t('Try another search term.')} />;
}

function ReadingHistory({ query }: { query: string }) {
  const dock = useDockList();
  const navigation = useAppNavigation();
  const reading = useHistory(s => s.reading);
  const removeReading = useHistory(s => s.removeReading);
  const sources = useSources(s => s.sources);
  const allowNsfw = useAllowNsfw();

  const sourceInfo = useMemo(() => {
    const map: Record<string, { headers: Record<string, string>; nsfw: boolean }> = {};
    for (const src of withCatalog(sources)) {
      map[src.id] = { headers: getEngine(src.engine).imageHeaders(src), nsfw: src.nsfw };
    }
    return map;
  }, [sources]);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? reading.filter(e => e.title.toLowerCase().includes(q) || e.chapterName.toLowerCase().includes(q))
      : reading;
    return groupByDay(list, e => e.at);
  }, [reading, query]);

  const open = useCallback(
    (entry: ReadingEntry) => {
      if (!getSource(entry.sourceId)) {
        toast(t("This story's source was removed. Add the site again in Addon to keep reading."));
        return;
      }
      const last = getProgress(entry.key).last;
      const position = last && last.chapterUrl === entry.chapterUrl ? last.page : undefined;
      const base = { sourceId: entry.sourceId, mangaUrl: entry.mangaUrl, chapterUrl: entry.chapterUrl };
      if (entry.content === 'novel') {
        navigation.navigate('NovelReader', { ...base, paragraph: position });
      } else {
        navigation.navigate('Reader', { ...base, page: position });
      }
    },
    [navigation],
  );

  const openDetail = useCallback(
    (entry: ReadingEntry) =>
      navigation.navigate('MangaDetail', {
        sourceId: entry.sourceId,
        url: entry.mangaUrl,
        title: entry.title,
        cover: entry.cover,
      }),
    [navigation],
  );

  const remove = useCallback((entry: ReadingEntry) => removeReading([entry.key]), [removeReading]);

  if (!reading.length) {
    return (
      <EmptyState
        icon={BookOpen}
        title={t('No history yet')}
        message={t('Stories you read show up here so you can pick up where you left off.')}
      />
    );
  }
  if (!sections.length) {
    return <NoMatch />;
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={item => item.key}
      renderSectionHeader={({ section }) => <SectionHeader title={section.title} />}
      renderItem={({ item }) => (
        <ReadingHistoryItem
          entry={item}
          headers={sourceInfo[item.sourceId]?.headers}
          blur={!!sourceInfo[item.sourceId]?.nsfw && !allowNsfw}
          onOpen={open}
          onOpenDetail={openDetail}
          onRemove={remove}
        />
      )}
      stickySectionHeadersEnabled
      keyboardShouldPersistTaps="handled"
      initialNumToRender={12}
      windowSize={9}
      contentContainerStyle={[styles.list, { paddingBottom: dock.bottom }]}
      onScroll={dock.onScroll}
      scrollEventThrottle={16}
    />
  );
}

function ClearReadingDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [withProgress, setWithProgress] = useState(false);
  const clear = () => {
    useHistory.getState().clearReading();
    if (withProgress) {
      clearAllProgress();
      for (const key of Object.keys(useLibrary.getState().bookmarks)) {
        refreshUnread(key);
      }
    }
    onClose();
    setWithProgress(false);
    toast(t('Reading history cleared'));
  };
  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={t('Clear reading history')}
      message={t('All of your reading history will be deleted.')}
      actions={[
        { label: t('Cancel'), onPress: onClose },
        { label: t('Clear'), variant: 'danger', onPress: clear },
      ]}
    >
      <Checkbox
        checked={withProgress}
        onChange={setWithProgress}
        label={t('Also clear reading progress (including bookmarked stories)')}
      />
    </Dialog>
  );
}

function WebHistory({ query }: { query: string }) {
  const dock = useDockList();
  const navigation = useAppNavigation();
  const web = useHistory(s => s.web);
  const removeWeb = useHistory(s => s.removeWeb);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? web.filter(e => e.title.toLowerCase().includes(q) || e.url.toLowerCase().includes(q)) : web;
    return groupByDay(list, e => e.at);
  }, [web, query]);

  const open = useCallback((entry: WebEntry) => openInBrowser(navigation, entry.url), [navigation]);
  const remove = useCallback((entry: WebEntry) => removeWeb([{ url: entry.url, at: entry.at }]), [removeWeb]);

  if (!web.length) {
    return (
      <EmptyState
        icon={Globe}
        title={t('No history yet')}
        message={t("Pages you open in the browser show up here. Incognito tabs aren't recorded.")}
      />
    );
  }
  if (!sections.length) {
    return <NoMatch />;
  }

  return (
    <SectionList
      sections={sections}
      keyExtractor={item => `${item.at}|${item.url}`}
      renderSectionHeader={({ section }) => <SectionHeader title={section.title} />}
      renderItem={({ item }) => <WebHistoryItem entry={item} onOpen={open} onRemove={remove} />}
      stickySectionHeadersEnabled
      keyboardShouldPersistTaps="handled"
      initialNumToRender={16}
      windowSize={9}
      contentContainerStyle={[styles.list, { paddingBottom: dock.bottom }]}
      onScroll={dock.onScroll}
      scrollEventThrottle={16}
    />
  );
}

function ClearWebSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const clear = async (question: string, since?: number) => {
    onClose();
    const ok = await confirm(t('Clear browsing history'), question, {
      confirmText: t('Clear'),
      destructive: true,
    });
    if (ok) {
      useHistory.getState().clearWeb(since);
      toast(t('Browsing history cleared'));
    }
  };
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('Clear browsing history')}
      subtitle={t('Choose a time range')}
    >
      <ListItem
        title={t('Last hour')}
        onPress={() => clear(t('Clear browsing history from the last hour?'), Date.now() - HOUR_MS)}
      />
      <ListItem
        title={t('Today')}
        onPress={() => clear(t("Clear today's browsing history?"), dayKeyToDate(dayKey()).getTime())}
      />
      <ListItem title={t('All time')} destructive onPress={() => clear(t('Clear all browsing history?'))} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  search: { paddingHorizontal: space.lg, paddingBottom: space.xs },
  sectionHeader: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.sm },
  list: { paddingBottom: space.xl },
});
