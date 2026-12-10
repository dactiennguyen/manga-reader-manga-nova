import Clipboard from '@react-native-clipboard/clipboard';
import type { ReactNode } from 'react';
import { Share } from 'react-native';

import { openInBrowser, useAppNavigation } from '../../app/routes';
import { Sheet } from '../../components/Sheet';
import {
  Bookmark,
  BookOpen,
  CircleHelp,
  Copy,
  Download,
  ExternalLink,
  Globe,
  History,
  RotateCw,
  Settings,
  Share2,
  SlidersHorizontal,
} from '../../components/icons';
import { Divider, ListItem, SwitchRow, toast } from '../../components/ui';
import { msg, t } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { displayUrl } from '../../lib/url';
import type { Chapter, Page } from '../../sources/types';
import { useSettings } from '../../store/useSettings';
import {
  useChapterDownload,
  useDownloads,
  type DownloadManga,
  type DownloadStatus,
} from '../../store/useDownloads';
import { startFileDownload } from '../downloads/fileDownloader';
import { requestPageReload } from './pageImageCache';

type MenuProps = {
  visible: boolean;
  onClose: () => void;
  manga: DownloadManga;
  chapter: Chapter;
  onOpenManga: () => void;
  settings?: { label: string; onPress: () => void };
  onHelp?: () => void;
  toggles?: ReactNode;
};

const DOWNLOAD_STATUS: Record<DownloadStatus, string> = {
  queued: msg('Waiting to download'),
  downloading: msg('Downloading…'),
  paused: msg('Paused. Open Downloads to resume'),
  done: msg('Downloaded, readable offline'),
  error: msg('The last download failed. Tap to try again'),
};

export function ReaderMenuSheet({
  visible,
  onClose,
  manga,
  chapter,
  onOpenManga,
  settings,
  onHelp,
  toggles,
}: MenuProps) {
  const navigation = useAppNavigation();
  const task = useChapterDownload(manga.mangaKey, chapter.url);
  const status = task ? t(DOWNLOAD_STATUS[task.status]) : undefined;
  const canDownload = !task || task.status === 'error';

  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={chapter.name} subtitle={displayUrl(chapter.url)}>
      {settings && <ListItem icon={SlidersHorizontal} title={settings.label} onPress={run(settings.onPress)} />}
      {onHelp && <ListItem icon={CircleHelp} title={t('Tap zones and gestures')} onPress={run(onHelp)} />}
      {toggles}
      <Divider inset={52} />
      <ListItem
        icon={Globe}
        title={t('Open original page on the web')}
        onPress={run(() => openInBrowser(navigation, chapter.url, { original: true }))}
      />
      <ListItem
        icon={Download}
        title={t('Download this chapter')}
        subtitle={status}
        disabled={!canDownload}
        onPress={run(() => {
          const added = useDownloads.getState().enqueue(manga, [chapter]);
          toast(added ? t('Chapter added to downloads') : t('This chapter is already in the download list'));
        })}
      />
      <ListItem
        icon={Share2}
        title={t('Share chapter link')}
        onPress={run(() => {
          Share.share({ message: chapter.url }).catch(() => {});
        })}
      />
      <ListItem icon={BookOpen} title={t('Story page')} subtitle={manga.mangaTitle} onPress={run(onOpenManga)} />
      <Divider inset={52} />
      <ListItem icon={Bookmark} title={t('Bookmarks')} onPress={run(() => navigation.navigate('Bookmarks'))} />
      <ListItem icon={History} title={t('History')} onPress={run(() => navigation.navigate('History'))} />
      <ListItem icon={Download} title={t('Downloads')} onPress={run(() => navigation.navigate('Downloads'))} />
      <ListItem icon={Settings} title={t('Settings')} onPress={run(() => navigation.navigate('Settings'))} />
    </Sheet>
  );
}

type PageMenuProps = {
  page?: Page;
  index: number | null;
  onClose: () => void;
};

export function PageMenuSheet({ page, index, onClose }: PageMenuProps) {
  const navigation = useAppNavigation();
  const local = !!page?.uri.startsWith('file://');

  const run = (action: (target: Page) => void) => () => {
    onClose();
    if (page) {
      action(page);
    }
  };

  return (
    <Sheet
      visible={!!page}
      onClose={onClose}
      title={index !== null ? t('Page {n}', { n: index + 1 }) : undefined}
      subtitle={page && !local ? displayUrl(page.uri) : undefined}
    >
      <ListItem
        icon={Copy}
        title={t('Copy image link')}
        disabled={local}
        onPress={run(target => {
          Clipboard.setString(target.uri);
          toast(t('Image link copied'));
        })}
      />
      <ListItem
        icon={Share2}
        title={t('Share image link')}
        disabled={local}
        onPress={run(target => {
          Share.share({ message: target.uri }).catch(() => {});
        })}
      />
      <ListItem
        icon={ExternalLink}
        title={t('Open image in browser')}
        disabled={local}
        onPress={run(target => openInBrowser(navigation, target.uri))}
      />
      <ListItem
        icon={Download}
        title={t('Save image to device')}
        disabled={local}
        onPress={run(target => {
          startFileDownload(target.uri, { pageUrl: target.headers?.Referer, kind: 'image' })
            .then(() => toast(t('Downloading the image. Find it in Downloads › Files & media')))
            .catch(error => toast(t("Couldn't download the image: {error}", { error: errorMessage(error) })));
        })}
      />
      <ListItem icon={RotateCw} title={t('Reload image')} onPress={run(target => requestPageReload(target.uri))} />
      <Divider />
      <SwitchRow
        title={t('Turn off long-press menu')}
        subtitle={t('You can turn it back on in Viewer settings')}
        value={false}
        onValueChange={disable => {
          if (disable) {
            onClose();
            useSettings.getState().set({ disableLongPressMenu: true });
            toast(t('Image long-press menu turned off'));
          }
        }}
      />
    </Sheet>
  );
}
