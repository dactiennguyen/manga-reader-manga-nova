import { Sheet } from '../../components/Sheet';
import { Film, Music } from '../../components/icons';
import { ListItem, toast } from '../../components/ui';
import { t, tn } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { displayUrl } from '../../lib/url';
import { fileNameFromUrl, startFileDownload } from '../downloads/fileDownloader';
import type { MediaItem } from './scripts';

export type MediaFound = { pageUrl: string; items: MediaItem[] };

export function MediaSheet({ found, onClose }: { found: MediaFound | null; onClose: () => void }) {
  const download = async (item: MediaItem) => {
    onClose();
    try {
      await startFileDownload(item.url, { pageUrl: found?.pageUrl, kind: item.kind });
      toast(t('Downloading. See Downloads › Files & media'));
    } catch (error) {
      toast(t("Couldn't download: {error}", { error: errorMessage(error) }));
    }
  };

  return (
    <Sheet
      visible={!!found}
      onClose={onClose}
      title={t('Download videos on the page')}
      subtitle={found ? tn(found.items.length, 'Found {count} media file', 'Found {count} media files') : undefined}
    >
      {found?.items.map(item => (
        <ListItem
          key={item.url}
          icon={item.kind === 'audio' ? Music : Film}
          title={fileNameFromUrl(item.url, item.kind)}
          subtitle={item.label ? `${item.label} · ${displayUrl(item.url)}` : displayUrl(item.url)}
          onPress={() => download(item)}
        />
      ))}
    </Sheet>
  );
}
