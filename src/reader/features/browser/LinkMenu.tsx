import Clipboard from '@react-native-clipboard/clipboard';
import { Share } from 'react-native';

import { Sheet } from '../../components/Sheet';
import {
  Copy,
  Download,
  ExternalLink,
  File,
  Image as ImageIcon,
  Layers,
  ScanEye,
  Share2,
  Type,
} from '../../components/icons';
import { Divider, ListItem, toast } from '../../components/ui';
import { t } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { displayUrl } from '../../lib/url';
import { useBrowser } from '../../store/useBrowser';
import { startFileDownload } from '../downloads/fileDownloader';

export type LinkTarget = { href: string; text: string; src: string };

export function LinkMenu({
  target,
  pageUrl,
  incognito,
  onPreview,
  onClose,
}: {
  target: LinkTarget | null;
  pageUrl: string;
  incognito: boolean;
  onPreview?: (url: string) => void;
  onClose: () => void;
}) {
  const href = target?.href ?? '';
  const src = target?.src ?? '';
  const isDataImage = /^data:/i.test(src);
  const isWeb = /^https?:/i.test(href);

  const run = (action: () => void) => () => {
    onClose();
    action();
  };

  const openTab = (url: string, background = false) => {
    useBrowser.getState().newTab(url, { incognito, background });
    if (background) {
      toast(t('Opened in a background tab'));
    }
  };

  const copy = (value: string, message: string) => {
    Clipboard.setString(value);
    toast(message);
  };

  const share = (value: string) => {
    Share.share({ message: value }).catch(() => {});
  };

  const download = async (url: string, image: boolean) => {
    try {
      await startFileDownload(url, { pageUrl, kind: image ? 'image' : undefined });
      toast(
        image ? t('Downloading image. See Downloads › Files & media') : t('Downloading. See Downloads › Files & media'),
      );
    } catch (error) {
      toast(t("Couldn't download: {error}", { error: errorMessage(error) }));
    }
  };

  const title = href ? target?.text || displayUrl(href) : t('Image');
  const subtitle = href ? displayUrl(href) : isDataImage ? undefined : displayUrl(src);

  return (
    <Sheet visible={!!target} onClose={onClose} title={title} subtitle={subtitle}>
      {!!href && (
        <>
          <ListItem icon={ExternalLink} title={t('Open link in new tab')} onPress={run(() => openTab(href))} />
          <ListItem icon={Layers} title={t('Open link in background tab')} onPress={run(() => openTab(href, true))} />
          {isWeb && onPreview && (
            <ListItem icon={ScanEye} title={t('Preview page')} onPress={run(() => onPreview(href))} />
          )}
          <ListItem icon={Copy} title={t('Copy link address')} onPress={run(() => copy(href, t('Link copied')))} />
          {!!target?.text && (
            <ListItem
              icon={Type}
              title={t('Copy link text')}
              onPress={run(() => copy(target.text, t('Text copied')))}
            />
          )}
          <ListItem icon={Share2} title={t('Share link')} onPress={run(() => share(href))} />
          {isWeb && (
            <ListItem icon={File} title={t('Download linked file')} onPress={run(() => download(href, false))} />
          )}
        </>
      )}
      {!!href && !!src && <Divider />}
      {!!src && (
        <>
          {!isDataImage && (
            <>
              <ListItem icon={ImageIcon} title={t('Open image in new tab')} onPress={run(() => openTab(src))} />
              <ListItem
                icon={Copy}
                title={t('Copy image link')}
                onPress={run(() => copy(src, t('Image link copied')))}
              />
              <ListItem icon={Share2} title={t('Share image (link)')} onPress={run(() => share(src))} />
            </>
          )}
          <ListItem icon={Download} title={t('Download image')} onPress={run(() => download(src, true))} />
        </>
      )}
    </Sheet>
  );
}
