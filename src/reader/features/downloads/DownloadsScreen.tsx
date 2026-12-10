import { unlink } from '@dr.pogodin/react-native-fs';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { FlashList } from '@shopify/flash-list';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAppNavigation, type RootStackParamList } from '../../app/routes';
import { Favicon } from '../../components/Favicon';
import { Dialog, Sheet } from '../../components/Sheet';
import { SideTabs } from '../../components/SideTabs';
import { BookOpen, Download, FileText, Pause, Play, Trash2 } from '../../components/icons';
import { Button, Checkbox, Chip, ChipRow, EmptyState, Header, IconButton, Screen, confirm, toast } from '../../components/ui';
import { msg, t } from '../../i18n';
import { formatBytes } from '../../lib/format';
import { formatDate } from '../../lib/time';
import { displayUrl } from '../../lib/url';
import { getEngine } from '../../sources';
import type { ContentType } from '../../sources/types';
import { useBrowser, type SavedPage } from '../../store/useBrowser';
import { useDownloads, type DownloadTask } from '../../store/useDownloads';
import { useAllowNsfw } from '../../store/useSettings';
import { getSource, useSources, withCatalog } from '../../store/useSources';
import { font, space, useIsWide, useTheme } from '../../theme';
import {
  ChapterRow,
  DownloadMangaRow,
  groupSummary,
  groupTasks,
  isActive,
  isResumable,
  type DownloadGroup,
} from './DownloadRows';
import { removeDownloads } from './downloader';
import { FileDownloads } from './FileDownloads';

type DownloadView = ContentType | 'web' | 'files';

const VIEW_OPTIONS = [
  { value: 'manga', label: msg('Manga') },
  { value: 'novel', label: msg('Novel') },
  { value: 'web', label: msg('Web pages') },
  { value: 'files', label: msg('Files & media') },
] as const;

type TabParam = NonNullable<RootStackParamList['Downloads']>['tab'];

function viewFromParam(tab: TabParam): DownloadView {
  if (tab === 'pages') {
    return 'web';
  }
  if (tab === 'files') {
    return 'files';
  }
  const tasks = Object.values(useDownloads.getState().tasks);
  return !tasks.some(task => task.content === 'manga') && tasks.some(task => task.content === 'novel') ? 'novel' : 'manga';
}

export function DownloadsScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'Downloads'>>();
  const { c } = useTheme();
  const wide = useIsWide();
  const tabParam = route.params?.tab;
  const [view, setView] = useState<DownloadView>(() => viewFromParam(tabParam));
  const tasks = useDownloads(s => s.tasks);
  const pause = useDownloads(s => s.pause);
  const resume = useDownloads(s => s.resume);
  const viewOptions = useMemo(() => VIEW_OPTIONS.map(option => ({ ...option, label: t(option.label) })), []);

  useEffect(() => {
    if (tabParam) {
      setView(viewFromParam(tabParam));
    }
  }, [tabParam]);

  const scoped = useMemo(
    () => (view === 'web' || view === 'files' ? [] : Object.values(tasks).filter(task => task.content === view)),
    [tasks, view],
  );
  const active = scoped.filter(isActive);
  const resumable = scoped.filter(isResumable);

  const body =
    view === 'files' ? (
      <FileDownloads />
    ) : view === 'web' ? (
      <SavedPages />
    ) : (
      <ChapterDownloads key={view} content={view} tasks={scoped} columns={wide ? 2 : 1} />
    );

  return (
    <Screen>
      <Header
        title={t('Downloads')}
        right={
          <>
            {active.length > 0 && (
              <IconButton
                icon={Pause}
                color={c.onAppBar}
                onPress={() => pause(active.map(task => task.id))}
                accessibilityLabel={t('Pause all')}
              />
            )}
            {resumable.length > 0 && (
              <IconButton
                icon={Play}
                color={c.onAppBar}
                onPress={() => resume(resumable.map(task => task.id))}
                accessibilityLabel={t('Resume all')}
              />
            )}
          </>
        }
      />
      {wide ? (
        <View style={styles.split}>
          <SideTabs value={view} options={viewOptions} onChange={setView} />
          <View style={styles.pane}>{body}</View>
        </View>
      ) : (
        <>
          <ChipRow>
            {viewOptions.map(option => (
              <Chip
                key={option.value}
                label={option.label}
                selected={view === option.value}
                onPress={() => setView(option.value)}
              />
            ))}
          </ChipRow>
          {body}
        </>
      )}
    </Screen>
  );
}


function ChapterDownloads({
  content,
  tasks,
  columns,
}: {
  content: ContentType;
  tasks: DownloadTask[];
  columns: number;
}) {
  const navigation = useAppNavigation();
  const pause = useDownloads(s => s.pause);
  const resume = useDownloads(s => s.resume);
  const sources = useSources(s => s.sources);
  const allowNsfw = useAllowNsfw();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ tasks: DownloadTask[]; title: string } | null>(null);
  const [deleteFiles, setDeleteFiles] = useState(true);

  const groups = useMemo(() => groupTasks(tasks), [tasks]);
  const openGroup = openKey ? groups.find(g => g.mangaKey === openKey) : undefined;

  const sourceInfo = useMemo(() => {
    const map: Record<string, { headers: Record<string, string>; nsfw: boolean }> = {};
    for (const src of withCatalog(sources)) {
      map[src.id] = { headers: getEngine(src.engine).imageHeaders(src), nsfw: src.nsfw };
    }
    return map;
  }, [sources]);

  const openSheet = useCallback((group: DownloadGroup) => setOpenKey(group.mangaKey), []);
  const pauseGroup = useCallback(
    (group: DownloadGroup) => pause(group.tasks.filter(isActive).map(task => task.id)),
    [pause],
  );
  const resumeGroup = useCallback(
    (group: DownloadGroup) => resume(group.tasks.filter(isResumable).map(task => task.id)),
    [resume],
  );
  const askRemoveGroup = useCallback((group: DownloadGroup) => {
    setOpenKey(null);
    setDeleteFiles(true);
    setRemoving({ tasks: group.tasks, title: group.title });
  }, []);
  const askRemoveTask = useCallback((task: DownloadTask) => {
    setDeleteFiles(true);
    setRemoving({ tasks: [task], title: task.chapterName });
  }, []);
  const pauseTask = useCallback((task: DownloadTask) => pause([task.id]), [pause]);
  const resumeTask = useCallback((task: DownloadTask) => resume([task.id]), [resume]);

  const openManga = (group: DownloadGroup) => {
    setOpenKey(null);
    navigation.navigate('MangaDetail', {
      sourceId: group.sourceId,
      url: group.mangaUrl,
      title: group.title,
      cover: group.cover,
    });
  };

  const openChapter = useCallback(
    (task: DownloadTask) => {
      if (task.status !== 'done') {
        toast(t("This chapter hasn't finished downloading. You can still read it online from the story page."));
        return;
      }
      if (!getSource(task.sourceId)) {
        toast(t("This story's source was removed. Add the site again in Addons to read it."));
        return;
      }
      setOpenKey(null);
      const params = { sourceId: task.sourceId, mangaUrl: task.mangaUrl, chapterUrl: task.chapterUrl };
      if (task.content === 'novel') {
        navigation.navigate('NovelReader', params);
      } else {
        navigation.navigate('Reader', params);
      }
    },
    [navigation],
  );

  const confirmRemove = async () => {
    if (!removing) {
      return;
    }
    const target = removing;
    setRemoving(null);
    await removeDownloads(target.tasks, deleteFiles);
    toast(
      target.tasks.length > 1
        ? t('Deleted {count} chapters', { count: target.tasks.length })
        : t('Chapter deleted'),
    );
  };

  if (!groups.length) {
    return (
      <EmptyState
        icon={Download}
        title={t('No chapters yet')}
        message={
          content === 'novel'
            ? t('You can download novel chapters here to read offline. No chapters are downloaded yet.')
            : t('You can download manga chapters here to read offline. No chapters are downloaded yet.')
        }
      />
    );
  }

  const canPause = openGroup?.tasks.some(isActive);
  const canResume = openGroup?.tasks.some(isResumable);

  return (
    <>
      <FlashList
        key={columns}
        data={groups}
        numColumns={columns}
        keyExtractor={group => group.mangaKey}
        renderItem={({ item: group }) => (
          <DownloadMangaRow
            group={group}
            headers={sourceInfo[group.sourceId]?.headers}
            blur={!!sourceInfo[group.sourceId]?.nsfw && !allowNsfw}
            onOpen={openSheet}
            onLongPress={askRemoveGroup}
            onPause={pauseGroup}
            onResume={resumeGroup}
          />
        )}
        contentContainerStyle={styles.list}
      />

      <Sheet
        visible={!!openGroup}
        onClose={() => setOpenKey(null)}
        title={openGroup?.title}
        subtitle={openGroup ? groupSummary(openGroup) : undefined}
        scroll={false}
      >
        {openGroup && (
          <>
            <View style={styles.sheetActions}>
              <Button
                title={t('Open story')}
                icon={BookOpen}
                variant="secondary"
                small
                onPress={() => openManga(openGroup)}
              />
              {canPause && (
                <Button
                  title={t('Pause all')}
                  icon={Pause}
                  variant="ghost"
                  small
                  onPress={() => pauseGroup(openGroup)}
                />
              )}
              {canResume && (
                <Button
                  title={t('Resume all')}
                  icon={Play}
                  variant="ghost"
                  small
                  onPress={() => resumeGroup(openGroup)}
                />
              )}
              <Button
                title={t('Delete all')}
                icon={Trash2}
                variant="danger"
                small
                onPress={() => askRemoveGroup(openGroup)}
              />
            </View>
            <FlatList
              data={openGroup.tasks}
              keyExtractor={task => task.id}
              renderItem={({ item: task }) => (
                <ChapterRow
                  task={task}
                  onOpen={openChapter}
                  onPause={pauseTask}
                  onResume={resumeTask}
                  onRemove={askRemoveTask}
                />
              )}
            />
          </>
        )}
      </Sheet>

      <Dialog
        visible={removing !== null}
        onClose={() => setRemoving(null)}
        title={
          removing && removing.tasks.length > 1
            ? t('Delete {count} chapters?', { count: removing.tasks.length })
            : t('Delete chapter?')
        }
        message={
          removing && removing.tasks.length > 1
            ? t('The chapters of “{title}” will be removed from the download list.', { title: removing.title })
            : t('The chapter will be removed from the download list.')
        }
        actions={[
          { label: t('Cancel'), onPress: () => setRemoving(null) },
          { label: t('Delete'), variant: 'danger', onPress: confirmRemove },
        ]}
      >
        <Checkbox checked={deleteFiles} onChange={setDeleteFiles} label={t('Also delete the downloaded files')} />
      </Dialog>
    </>
  );
}


function SavedPages() {
  const navigation = useAppNavigation();
  const { c } = useTheme();
  const pages = useBrowser(s => s.savedPages);
  const removeSavedPages = useBrowser(s => s.removeSavedPages);

  const remove = async (page: SavedPage) => {
    const ok = await confirm(
      t('Delete saved page'),
      t('Delete “{title}” from this device?', { title: page.title || displayUrl(page.url) }),
      { confirmText: t('Delete'), destructive: true },
    );
    if (ok) {
      await unlink(page.file.replace(/^file:\/\//, '')).catch(() => {});
      removeSavedPages([page.id]);
      toast(t('Saved page deleted'));
    }
  };

  if (!pages.length) {
    return (
      <EmptyState
        icon={FileText}
        title={t('No pages yet')}
        message={t('You can save web pages to view offline (browser menu → Save page). No pages are saved yet.')}
      />
    );
  }

  return (
    <FlatList
      data={pages}
      keyExtractor={page => page.id}
      contentContainerStyle={styles.list}
      renderItem={({ item: page }) => (
        <Pressable
          onPress={() => navigation.navigate('SavedPage', { id: page.id })}
          onLongPress={() => remove(page)}
          android_ripple={{ color: c.border }}
          style={styles.page}
        >
          <Favicon url={page.url} size={40} tile />
          <View style={styles.pageBody}>
            <Text numberOfLines={2} style={[styles.pageTitle, { color: c.text }]}>
              {page.title || displayUrl(page.url)}
            </Text>
            <Text numberOfLines={1} style={[font.caption, { color: c.textSecondary }]}>
              {displayUrl(page.url)}
            </Text>
            <Text style={[font.caption, { color: c.muted }]}>
              {formatDate(page.savedAt)} · {formatBytes(page.size)}
            </Text>
          </View>
          <IconButton
            icon={Trash2}
            size={18}
            color={c.muted}
            onPress={() => remove(page)}
            accessibilityLabel={t('Delete saved page')}
          />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  pane: { flex: 1 },
  list: { paddingVertical: space.xs, paddingBottom: space.xl },
  sheetActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  page: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingVertical: space.sm,
  },
  pageBody: { flex: 1, gap: 2 },
  pageTitle: { fontSize: 15, fontFamily: 'Inter-Bold' },
});
