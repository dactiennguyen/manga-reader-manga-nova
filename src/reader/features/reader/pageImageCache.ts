import { useEffect } from 'react';
import { Image } from 'react-native';

import { withUserAgent } from '../../lib/http';
import type { Page } from '../../sources/types';


const MAX_RATIOS = 3000;
const MAX_PREFETCHED = 500;

const ratios = new Map<string, number>();
const prefetched = new Set<string>();
const measuring = new Set<string>();
type ReloadListener = (failedOnly: boolean) => void;
// Pages Android decoded too small (see PageImage) and that are small enough to decode at full size.
const fullSize = new Set<string>();
const MAX_FULL_BYTES = 60 * 1024 * 1024;

export function wantsFullSize(uri: string): boolean {
  return fullSize.has(uri);
}

/** Records the real size of a page. True when it should now load at full size: it fits in memory and is new. */
export function rememberPageSize(uri: string, width: number, height: number): boolean {
  if (fullSize.has(uri) || width * height * 4 > MAX_FULL_BYTES) {
    return false;
  }
  if (fullSize.size >= MAX_PREFETCHED) {
    fullSize.clear();
  }
  fullSize.add(uri);
  return true;
}

const reloadListeners = new Map<string, Set<ReloadListener>>();

export function getPageRatio(uri: string): number | undefined {
  return ratios.get(uri);
}

export function rememberPageRatio(uri: string, ratio: number): void {
  if (!Number.isFinite(ratio) || ratio <= 0) {
    return;
  }
  ratios.delete(uri);
  ratios.set(uri, ratio);
  if (ratios.size > MAX_RATIOS) {
    const oldest = ratios.keys().next().value;
    if (oldest !== undefined) {
      ratios.delete(oldest);
    }
  }
}

function hasHeaders(page: Page): boolean {
  return !!page.headers && Object.keys(page.headers).length > 0;
}

export function preloadPages(pages: readonly Page[], from: number, count: number, measure: boolean): void {
  const end = Math.min(pages.length, from + count);
  for (let i = Math.max(0, from); i < end; i++) {
    const page = pages[i];
    if (page.uri.startsWith('file://')) {
      continue;
    }
    if (!hasHeaders(page)) {
      if (prefetched.has(page.uri)) {
        continue;
      }
      prefetched.add(page.uri);
      if (prefetched.size > MAX_PREFETCHED) {
        prefetched.clear();
      }
      Image.prefetch(page.uri).catch(() => prefetched.delete(page.uri));
    } else if (measure && page.headers && !ratios.has(page.uri) && !measuring.has(page.uri)) {
      const { uri } = page;
      measuring.add(uri);
      Image.getSizeWithHeaders(uri, withUserAgent(page.headers))
        .then(size => rememberPageRatio(uri, size.height / size.width))
        .catch(() => {})
        .finally(() => measuring.delete(uri));
    }
  }
}

export function requestPageReload(uri: string): void {
  reloadListeners.get(uri)?.forEach(listener => listener(false));
}

export function retryFailedPages(): void {
  reloadListeners.forEach(listeners => listeners.forEach(listener => listener(true)));
}

export function usePageReload(uri: string, onReload: ReloadListener): void {
  useEffect(() => {
    const listeners = reloadListeners.get(uri) ?? new Set<ReloadListener>();
    reloadListeners.set(uri, listeners);
    listeners.add(onReload);
    return () => {
      listeners.delete(onReload);
      if (!listeners.size) {
        reloadListeners.delete(uri);
      }
    };
  }, [uri, onReload]);
}
