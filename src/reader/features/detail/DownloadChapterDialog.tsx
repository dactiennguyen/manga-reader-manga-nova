import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Sheet } from '../../components/Sheet';
import { Download } from '../../components/icons';
import { Button, Radio, toast } from '../../components/ui';
import { t, tn } from '../../i18n';
import type { Chapter } from '../../sources/types';
import { useProgress } from '../../store/progress';
import { downloadId, useDownloads, type DownloadManga } from '../../store/useDownloads';
import { font, space, useTheme } from '../../theme';
import { ChapterPicker, RangeFields, type RangeEnd } from './ChapterRange';

type Mode = 'all' | 'unread' | 'missing' | 'range';

export function DownloadChapterDialog({
  visible,
  onClose,
  manga,
  chapters,
}: {
  visible: boolean;
  onClose: () => void;
  manga: DownloadManga;
  chapters: Chapter[];
}) {
  const { c } = useTheme();
  const { height } = useWindowDimensions();
  const tasks = useDownloads(s => s.tasks);
  const progress = useProgress(manga.mangaKey);
  const ordered = useMemo(() => [...chapters].reverse(), [chapters]);
  const [mode, setMode] = useState<Mode>('all');
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(Math.max(0, ordered.length - 1));
  const [picking, setPicking] = useState<RangeEnd | null>(null);

  const { counts, selected, pending } = useMemo(() => {
    const queuedOrDone = (ch: Chapter) => {
      const status = tasks[downloadId(manga.mangaKey, ch.url)]?.status;
      return !!status && status !== 'error';
    };
    const unread = ordered.filter(ch => !progress.read[ch.url]);
    const missing = ordered.filter(ch => !queuedOrDone(ch));
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    const range = ordered.slice(lo, hi + 1);
    const list = { all: ordered, unread, missing, range }[mode];
    return {
      counts: { all: ordered.length, unread: unread.length, missing: missing.length, range: range.length },
      selected: list,
      pending: list.filter(ch => !queuedOrDone(ch)),
    };
  }, [ordered, tasks, progress.read, manga.mangaKey, mode, from, to]);

  const skipped = selected.length - pending.length;

  const confirmDownload = () => {
    const added = useDownloads.getState().enqueue(manga, pending);
    toast(
      added
        ? tn(added, 'Added {count} chapter to the download queue', 'Added {count} chapters to the download queue')
        : t('These chapters are already in the download queue'),
    );
    onClose();
  };

  if (picking) {
    const choose = (index: number) => {
      if (picking === 'from') {
        setFrom(index);
      } else {
        setTo(index);
      }
      setPicking(null);
    };
    return (
      <Sheet visible={visible} onClose={onClose} scroll={false}>
        <ChapterPicker
          end={picking}
          chapters={ordered}
          value={picking === 'from' ? from : to}
          onBack={() => setPicking(null)}
          onPick={choose}
        />
      </Sheet>
    );
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('Download chapters')} subtitle={manga.mangaTitle} scroll={false}>
      <ScrollView bounces={false} style={{ maxHeight: height * 0.55 }}>
        <Radio
          selected={mode === 'all'}
          label={t('All chapters')}
          description={tn(counts.all, '{count} chapter', '{count} chapters')}
          onPress={() => setMode('all')}
        />
        <Radio
          selected={mode === 'unread'}
          label={t('Unread chapters')}
          description={tn(counts.unread, '{count} chapter', '{count} chapters')}
          onPress={() => setMode('unread')}
        />
        <Radio
          selected={mode === 'missing'}
          label={t('Chapters not downloaded')}
          description={tn(counts.missing, '{count} chapter', '{count} chapters')}
          onPress={() => setMode('missing')}
        />
        <Radio
          selected={mode === 'range'}
          label={t('Choose a range')}
          description={t('Choose the range of chapters to download')}
          onPress={() => setMode('range')}
        />
        {mode === 'range' && ordered.length > 0 && (
          <RangeFields chapters={ordered} from={from} to={to} onPick={setPicking} />
        )}
      </ScrollView>

      <View style={[styles.summary, { borderTopColor: c.border }]}>
        <Text style={[font.label, { color: c.text }]}>
          {tn(pending.length, 'Will download {count} chapter', 'Will download {count} chapters')}
        </Text>
        {skipped > 0 && (
          <Text style={[font.caption, { color: c.muted }]}>
            {tn(
              skipped,
              'Skipping {count} chapter already downloaded or queued',
              'Skipping {count} chapters already downloaded or queued',
            )}
          </Text>
        )}
      </View>
      <View style={styles.actions}>
        <Button title={t('Cancel')} variant="secondary" onPress={onClose} style={styles.flex} />
        <Button
          title={
            pending.length
              ? tn(pending.length, 'Download {count} chapter', 'Download {count} chapters')
              : t('Download')
          }
          icon={Download}
          disabled={!pending.length}
          onPress={confirmDownload}
          style={styles.flex}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  summary: {
    gap: 2,
    marginTop: space.sm,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actions: { flexDirection: 'row', gap: space.sm, padding: space.lg },
});
