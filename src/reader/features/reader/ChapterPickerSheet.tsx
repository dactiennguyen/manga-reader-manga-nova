import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View, type ListRenderItemInfo } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Sheet } from '../../components/Sheet';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Download, ListOrdered } from '../../components/icons';
import { EmptyState, IconButton } from '../../components/ui';
import { t, tn } from '../../i18n';
import type { Chapter } from '../../sources/types';
import { useProgress } from '../../store/progress';
import { useDownloads, type DownloadTask } from '../../store/useDownloads';
import { font, space, useTheme } from '../../theme';
import { chapterMeta } from '../detail/chapters';
import { findChapterIndex } from './useReaderData';

const ROW_HEIGHT = 60;

type Props = {
  visible: boolean;
  onClose: () => void;
  chapters: readonly Chapter[];
  currentUrl: string;
  mangaKey: string;
  onPick: (chapter: Chapter) => void;
};

let rememberedAscending = false;

export function ChapterPickerSheet({ visible, onClose, chapters, currentUrl, mangaKey, onPick }: Props) {
  const [ascending, setAscending] = useState(rememberedAscending);
  const ordered = useMemo(() => (ascending ? [...chapters].reverse() : chapters), [chapters, ascending]);
  const toggleOrder = () => {
    rememberedAscending = !ascending;
    setAscending(rememberedAscending);
  };
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('Pick a chapter')}
      subtitle={
        chapters.length
          ? ascending
            ? tn(chapters.length, '{count} chapter · Old → new', '{count} chapters · Old → new')
            : tn(chapters.length, '{count} chapter · New → old', '{count} chapters · New → old')
          : undefined
      }
      scroll={false}
      right={
        chapters.length > 1 ? (
          <IconButton
            icon={ascending ? ArrowUpNarrowWide : ArrowDownWideNarrow}
            onPress={toggleOrder}
            accessibilityLabel={ascending ? t('Show newest chapters first') : t('Show oldest chapters first')}
          />
        ) : undefined
      }
    >
      {chapters.length ? (
        <ChapterList
          key={ascending ? 'asc' : 'desc'}
          chapters={ordered}
          currentUrl={currentUrl}
          mangaKey={mangaKey}
          onPick={onPick}
        />
      ) : (
        <EmptyState
          icon={ListOrdered}
          title={t('No chapter list yet')}
          message={t("Couldn't load this story's chapter list. Try opening the story page again.")}
          style={styles.empty}
        />
      )}
    </Sheet>
  );
}

function downloadedUrls(tasks: Record<string, DownloadTask>, mangaKey: string): string[] {
  return Object.values(tasks)
    .filter(task => task.mangaKey === mangaKey && task.status === 'done')
    .map(task => task.chapterUrl);
}

function ChapterList({
  chapters,
  currentUrl,
  mangaKey,
  onPick,
}: Omit<Props, 'visible' | 'onClose'>) {
  const { height } = useWindowDimensions();
  const { read } = useProgress(mangaKey);
  const downloaded = useDownloads(useShallow(state => downloadedUrls(state.tasks, mangaKey)));
  const downloadedSet = useMemo(() => new Set(downloaded), [downloaded]);
  const currentIndex = useMemo(() => findChapterIndex(chapters, currentUrl), [chapters, currentUrl]);

  const listHeight = Math.min(chapters.length * ROW_HEIGHT, height * 0.65);
  const visibleRows = Math.max(1, Math.floor(listHeight / ROW_HEIGHT));
  const initialIndex =
    currentIndex > 0
      ? Math.max(0, Math.min(currentIndex - Math.floor(visibleRows / 2), chapters.length - visibleRows))
      : 0;

  const getItemLayout = useCallback(
    (_: ArrayLike<Chapter> | null | undefined, index: number) => ({
      length: ROW_HEIGHT,
      offset: ROW_HEIGHT * index,
      index,
    }),
    [],
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Chapter>) => (
      <ChapterRow
        chapter={item}
        current={index === currentIndex}
        read={!!read[item.url]}
        downloaded={downloadedSet.has(item.url)}
        onPick={onPick}
      />
    ),
    [currentIndex, read, downloadedSet, onPick],
  );

  return (
    <FlatList
      style={{ height: listHeight }}
      data={chapters}
      renderItem={renderItem}
      keyExtractor={(item, index) => `${index}:${item.url}`}
      getItemLayout={getItemLayout}
      initialScrollIndex={initialIndex}
      initialNumToRender={visibleRows + 4}
    />
  );
}

const ChapterRow = memo(function ChapterRowView({
  chapter,
  current,
  read,
  downloaded,
  onPick,
}: {
  chapter: Chapter;
  current: boolean;
  read: boolean;
  downloaded: boolean;
  onPick: (chapter: Chapter) => void;
}) {
  const { c } = useTheme();
  const meta = chapterMeta(chapter);
  return (
    <Pressable
      onPress={() => onPick(chapter)}
      android_ripple={{ color: c.border }}
      style={[styles.row, current && { backgroundColor: c.accentSoft }]}
    >
      <View style={[styles.rowText, read && !current && styles.dim]}>
        <Text numberOfLines={1} style={[font.body, current && styles.bold, { color: current ? c.accent : c.text }]}>
          {chapter.name}
        </Text>
        {!!meta && (
          <Text numberOfLines={1} style={[font.caption, { color: c.muted }]}>
            {meta}
          </Text>
        )}
      </View>
      {current && <Text style={[font.caption, styles.bold, { color: c.accent }]}>{t('Reading')}</Text>}
      {downloaded && <Download size={18} color={c.success} />}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  empty: { flex: 0, paddingVertical: space.xl * 2 },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  rowText: { flex: 1, gap: 2 },
  dim: { opacity: 0.45 },
  bold: { fontFamily: 'Inter-Bold' },
});
