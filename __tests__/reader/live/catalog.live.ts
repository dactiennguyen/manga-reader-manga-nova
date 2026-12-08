import * as fs from 'fs';
import * as path from 'path';

import { errorMessage, getUserAgent, isChallengeError } from '../../../src/reader/lib/http';
import { getEngine, hasEngine } from '../../../src/reader/sources';
import { catalogSite, catalogSources } from '../../../src/reader/sources/catalog';
import type { ChapterContent, Engine, MangaDetail, SourceConfig } from '../../../src/reader/sources/types';

/**
 * Opens every site the app lists (Nguồn › Site được hỗ trợ) the way a reader would:
 * latest list → a story → one chapter → one image, then search and genres.
 *
 *   npm run test:live                      every site
 *   ONLY=mangadex,madara npm run test:live by engine or host
 *
 * Writes output/catalog-live.csv and prints a summary.
 */

const ROOT = path.resolve(__dirname, '../../..');
const OUTPUT = path.join(ROOT, 'output/catalog-live.csv');
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 8);
const SITE_TIMEOUT = 150_000;

type Result = {
  ok: boolean;
  step: string;
  engine: string;
  id: string;
  name: string;
  lang: string;
  content: string;
  note: string;
  listCount: number;
  chapterCount: number;
  pageCount: number;
  image: string;
  search: string;
  genres: string;
  title: string;
  error: string;
};

const COLUMNS: (keyof Result)[] = [
  'ok', 'step', 'engine', 'id', 'name', 'lang', 'content', 'note', 'listCount', 'chapterCount', 'pageCount',
  'image', 'search', 'genres', 'title', 'error',
];

function csvCell(value: unknown): string {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`timeout ${label}`)), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function checkImage(uri: string, headers: Record<string, string> = {}): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const res = await fetch(uri, {
      headers: { 'User-Agent': getUserAgent(), Accept: 'image/avif,image/webp,image/*,*/*;q=0.8', ...headers },
      signal: controller.signal,
    });
    const type = res.headers.get('content-type') ?? '';
    const body = await res.arrayBuffer();
    if (!res.ok) {
      return `http ${res.status}`;
    }
    if (!type.startsWith('image/') && !/octet-stream/.test(type)) {
      return `type ${type || '?'}`;
    }
    return body.byteLength > 512 ? 'ok' : `tiny ${body.byteLength}`;
  } catch (error) {
    return `err ${errorMessage(error)}`;
  } finally {
    clearTimeout(timer);
  }
}

function sizeOf(content: ChapterContent): number {
  return content.kind === 'images' ? content.pages.length : content.paragraphs.length;
}

function searchWord(title: string): string {
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3);
  return words.sort((a, b) => b.length - a.length)[0] ?? title;
}

async function readOneChapter(engine: Engine, src: SourceConfig, detail: MangaDetail, r: Result): Promise<void> {
  const chapters = detail.chapters;
  const candidates = [...new Set([chapters[0], chapters[chapters.length - 1], chapters[Math.floor(chapters.length / 2)]])];
  let chapterError: unknown;
  for (const chapter of candidates) {
    try {
      r.step = 'chapter';
      const content = await engine.chapter(src, chapter.url);
      r.pageCount = sizeOf(content);
      if (!r.pageCount) {
        throw new Error('chương không có nội dung');
      }
      if (content.kind === 'text') {
        r.image = 'text';
        return;
      }
      r.step = 'image';
      const page = content.pages[Math.floor(content.pages.length / 2)];
      r.image = await checkImage(page.uri, { ...engine.imageHeaders(src), ...page.headers });
      if (r.image === 'ok') {
        return;
      }
      throw new Error(`ảnh: ${r.image}`);
    } catch (error) {
      chapterError = error;
    }
  }
  throw chapterError;
}

async function runSite(src: SourceConfig, note: string): Promise<Result> {
  const r: Result = {
    ok: false,
    step: 'engine',
    engine: src.engine,
    id: src.id,
    name: src.name,
    lang: src.lang,
    content: src.content,
    note,
    listCount: 0,
    chapterCount: 0,
    pageCount: 0,
    image: '',
    search: '',
    genres: '',
    title: '',
    error: '',
  };
  if (!hasEngine(src.engine)) {
    r.error = `không có addon ${src.engine}`;
    return r;
  }
  const engine = getEngine(src.engine);
  try {
    r.step = 'list';
    const list = await engine.list(src, 'latest', 1);
    r.listCount = list.items.length;
    if (!list.items.length) {
      throw new Error('danh sách rỗng');
    }
    let detail: MangaDetail | undefined;
    let lastError: unknown;
    for (const item of list.items.slice(0, 3)) {
      try {
        r.step = 'detail';
        const d = await engine.detail(src, item.url);
        r.title = d.title;
        r.chapterCount = d.chapters.length;
        if (!d.title) {
          throw new Error('trang truyện không có tên');
        }
        if (!d.chapters.length) {
          throw new Error('không có chương');
        }
        await readOneChapter(engine, src, d, r);
        detail = d;
        break;
      } catch (error) {
        lastError = error;
      }
    }
    if (!detail) {
      throw lastError ?? new Error('không đọc được trang truyện');
    }
    r.ok = true;
    r.step = 'done';
    await Promise.all([
      engine
        .search(src, searchWord(detail.title), 1)
        .then(p => (r.search = String(p.items.length)))
        .catch(e => (r.search = `err ${errorMessage(e)}`)),
      engine
        .genres(src)
        .then(g => (r.genres = String(g.length)))
        .catch(e => (r.genres = `err ${errorMessage(e)}`)),
    ]);
  } catch (error) {
    r.error = (isChallengeError(error) ? '[cloudflare] ' : '') + errorMessage(error);
  }
  return r;
}

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        out[index] = await fn(items[index]);
      }
    }),
  );
  return out;
}

test('every catalog site reads end to end', async () => {
  const only = process.env.ONLY?.split(',').map(s => s.trim()).filter(Boolean);
  const sites = catalogSources().filter(
    s => !only?.length || only.some(o => s.engine === o || s.id.includes(o)),
  );
  let done = 0;
  const results = await pool(sites, CONCURRENCY, async src => {
    const note = catalogSite(src.id)?.note ?? '';
    const result = await withTimeout(runSite(src, note), SITE_TIMEOUT, src.id).catch<Result>(error => ({
      ok: false, step: 'timeout', engine: src.engine, id: src.id, name: src.name, lang: src.lang,
      content: src.content, note, listCount: 0, chapterCount: 0, pageCount: 0, image: '', search: '',
      genres: '', title: '', error: errorMessage(error),
    }));
    done++;
    process.stdout.write(
      `[${done}/${sites.length}] ${result.ok ? '✓' : '✗'} ${src.id} ${result.ok ? '' : `${result.step}: ${result.error}`}\n`,
    );
    return result;
  });

  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  const rows = [...results].sort((a, b) => Number(b.ok) - Number(a.ok) || a.engine.localeCompare(b.engine));
  fs.writeFileSync(OUTPUT, `${[COLUMNS.join(','), ...rows.map(r => COLUMNS.map(c => csvCell(r[c])).join(','))].join('\n')}\n`);

  const byEngine = new Map<string, { ok: number; total: number }>();
  for (const r of results) {
    const e = byEngine.get(r.engine) ?? { ok: 0, total: 0 };
    e.total++;
    e.ok += Number(r.ok);
    byEngine.set(r.engine, e);
  }
  const lines = [
    `Đọc trọn luồng: ${results.filter(r => r.ok).length}/${results.length} site`,
    ...[...byEngine].sort(([a], [b]) => a.localeCompare(b)).map(([k, e]) => `  ${k.padEnd(14)} ${e.ok}/${e.total}`),
    '',
    ...rows.filter(r => !r.ok).map(r => `  ✗ ${r.id} [${r.engine}${r.note ? `, ${r.note}` : ''}] ${r.step}: ${r.error}`),
  ];
  process.stdout.write(`\n${lines.join('\n')}\n\nĐã ghi ${path.relative(ROOT, OUTPUT)}\n`);
  expect(results.length).toBe(sites.length);
});
