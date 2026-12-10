import { toast } from '../../components/ui';
import { t } from '../../i18n';
import { mangaKey } from '../../sources';
import { getCachedDetail } from '../../sources/cache';
import type { MangaItem, SourceConfig } from '../../sources/types';
import { useLibrary } from '../../store/useLibrary';
import { countUnread } from '../library/updates';

export function toggleQuickBookmark(source: SourceConfig, item: MangaItem): void {
  const key = mangaKey(source.id, item.url);
  const library = useLibrary.getState();
  if (library.bookmarks[key]) {
    library.removeBookmarks([key]);
    toast(t('Removed "{title}" from bookmarks', { title: item.title }));
    return;
  }
  const detail = getCachedDetail(key);
  library.addBookmark({
    key,
    sourceId: source.id,
    url: item.url,
    title: item.title,
    cover: item.cover ?? detail?.cover,
    content: source.content,
    nsfw: source.nsfw || detail?.nsfw || undefined,
    chapterCount: detail?.chapters.length,
    latestChapter: detail?.chapters[0]?.name,
    unread: detail ? countUnread(key, detail.chapters) : undefined,
  });
  toast(t('Added "{title}" to bookmarks', { title: item.title }));
}
