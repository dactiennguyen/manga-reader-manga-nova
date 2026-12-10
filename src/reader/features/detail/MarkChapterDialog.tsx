import Clipboard from '@react-native-clipboard/clipboard';
import { Share } from 'react-native';

import { Sheet } from '../../components/Sheet';
import {
  CheckCheck,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  ScanEye,
  Share2,
  Undo2,
} from '../../components/icons';
import { Divider, ListItem, toast } from '../../components/ui';
import { msg, t, tn } from '../../i18n';
import { displayUrl } from '../../lib/url';
import type { Chapter } from '../../sources/types';
import { markChaptersRead, useProgress } from '../../store/progress';
import { useChapterDownload, type DownloadTask } from '../../store/useDownloads';
import { refreshUnread } from '../library/updates';
import { chapterMeta } from './chapters';

export type ChapterTarget = { chapter: Chapter; index: number };

const DOWNLOAD_LABEL: Record<DownloadTask['status'], string> = {
  queued: msg('Waiting to download'),
  downloading: msg('Downloading'),
  paused: msg('Paused'),
  done: msg('Download complete'),
  error: msg('Download failed — tap to retry'),
};

export function MarkChapterDialog({
  visible,
  onClose,
  target,
  chapters,
  mangaKey,
  onDownload,
  onOpenWeb,
  onOpenTab,
  onPreview,
}: {
  visible: boolean;
  onClose: () => void;
  target?: ChapterTarget;
  chapters: Chapter[];
  mangaKey: string;
  onDownload: (chapter: Chapter) => void;
  onOpenWeb: (chapter: Chapter) => void;
  onOpenTab: (chapter: Chapter) => void;
  onPreview: (chapter: Chapter) => void;
}) {
  const progress = useProgress(mangaKey);
  const task = useChapterDownload(mangaKey, target?.chapter.url ?? '');
  if (!target) {
    return null;
  }
  const { chapter, index } = target;
  const read = !!progress.read[chapter.url];
  const older = chapters.slice(index + 1);
  const newer = chapters.slice(0, index);

  const mark = (list: Chapter[], value: boolean, message: string) => {
    markChaptersRead(
      mangaKey,
      list.map(ch => ch.url),
      value,
    );
    refreshUnread(mangaKey);
    toast(message);
    onClose();
  };

  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  const canDownload = !task || task.status === 'error';

  return (
    <Sheet visible={visible} onClose={onClose} title={chapter.name} subtitle={chapterMeta(chapter) || undefined}>
      <ListItem
        icon={read ? EyeOff : Eye}
        title={read ? t('Mark as unread') : t('Mark as read')}
        onPress={() => mark([chapter], !read, read ? t('Marked as unread') : t('Marked as read'))}
      />
      <ListItem
        icon={CheckCheck}
        title={t('Mark all earlier chapters as read')}
        subtitle={
          older.length
            ? tn(older.length, '{count} chapter older than this one', '{count} chapters older than this one')
            : t('No older chapters')
        }
        disabled={!older.length}
        onPress={() =>
          mark(older, true, tn(older.length, 'Marked {count} chapter as read', 'Marked {count} chapters as read'))
        }
      />
      <ListItem
        icon={Undo2}
        title={t('Mark all later chapters as unread')}
        subtitle={
          newer.length
            ? tn(newer.length, '{count} chapter newer than this one', '{count} chapters newer than this one')
            : t('No newer chapters')
        }
        disabled={!newer.length}
        onPress={() =>
          mark(newer, false, tn(newer.length, 'Marked {count} chapter as unread', 'Marked {count} chapters as unread'))
        }
      />
      <Divider />
      <ListItem
        icon={Download}
        title={t('Download this chapter')}
        subtitle={task ? t(DOWNLOAD_LABEL[task.status]) : t('Read offline without a connection')}
        disabled={!canDownload}
        onPress={run(() => onDownload(chapter))}
      />
      <Divider />
      <ListItem icon={Globe} title={t('Open chapter on the web')} onPress={run(() => onOpenWeb(chapter))} />
      <ListItem icon={ExternalLink} title={t('Open in new tab')} onPress={run(() => onOpenTab(chapter))} />
      <ListItem icon={ScanEye} title={t('Preview pages')} onPress={run(() => onPreview(chapter))} />
      <Divider />
      <ListItem
        icon={Copy}
        title={t('Copy link')}
        subtitle={displayUrl(chapter.url)}
        onPress={run(() => {
          Clipboard.setString(chapter.url);
          toast(t('Link copied'));
        })}
      />
      <ListItem
        icon={Share2}
        title={t('Share link')}
        onPress={run(() => {
          Share.share({ message: chapter.url }).catch(() => {});
        })}
      />
    </Sheet>
  );
}
