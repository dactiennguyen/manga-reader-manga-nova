import { t } from '../../i18n';
import { getEngine } from '../../sources';
import type { ChapterContent, SourceConfig } from '../../sources/types';
import { loadOfflineChapter } from '../downloads/downloader';


const MAX_ENTRIES = 6;
const cache = new Map<string, Promise<ChapterContent>>();

const cacheKey = (mangaKey: string, chapterUrl: string) => `${mangaKey}#${chapterUrl}`;

async function fetchChapter(
  src: SourceConfig,
  mangaKey: string,
  chapterUrl: string,
): Promise<ChapterContent> {
  const content =
    (await loadOfflineChapter(mangaKey, chapterUrl)) ??
    (await getEngine(src.engine).chapter(src, chapterUrl));
  if (content.kind === 'images' && content.pages.length === 0) {
    throw new Error(t('This chapter has no pages.'));
  }
  if (content.kind === 'text' && content.paragraphs.length === 0) {
    throw new Error(t('This chapter has no content.'));
  }
  return content;
}

export function loadChapter(
  src: SourceConfig,
  mangaKey: string,
  chapterUrl: string,
): Promise<ChapterContent> {
  const id = cacheKey(mangaKey, chapterUrl);
  const hit = cache.get(id);
  if (hit) {
    cache.delete(id);
    cache.set(id, hit);
    return hit;
  }
  const task = fetchChapter(src, mangaKey, chapterUrl);
  cache.set(id, task);
  task.catch(() => {
    if (cache.get(id) === task) {
      cache.delete(id);
    }
  });
  while (cache.size > MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    cache.delete(oldest);
  }
  return task;
}

export function prefetchChapter(src: SourceConfig, mangaKey: string, chapterUrl: string): void {
  loadChapter(src, mangaKey, chapterUrl).catch(() => {});
}

export function dropChapter(mangaKey: string, chapterUrl: string): void {
  cache.delete(cacheKey(mangaKey, chapterUrl));
}
