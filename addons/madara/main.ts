import type { CheerioAPI } from 'cheerio/slim';

import {
  cleanText,
  getQueryParam,
  getText,
  harvestMangaLinks,
  HttpError,
  imageSrc,
  paragraphsOf,
  parseChapterNumber,
  parseDate,
  parseHtml,
  pathSegments,
  refererHeaders,
  request,
  resolveUrl,
  runFromHtml,
  textOf,
  trimTrailingSlash,
  uniqBy,
  withQuery,
} from '../../src/reader/addons/sdk';
import type { FetchInput, GetInput, GetURLInput, ListParams, MatchInput, RunInput, Widget } from '../../src/reader/addons/types';
import type {
  Chapter,
  ChapterContent,
  Genre,
  ListPage,
  ListSort,
  MangaDetail,
  MangaItem,
  SourceConfig,
  UrlKind,
} from '../../src/reader/sources/types';


const ORDER_BY: Record<ListSort, string> = {
  latest: 'latest',
  popular: 'views',
  new: 'new-manga',
  rating: 'rating',
  az: 'alphabet',
};

const dirOf = (src: SourceConfig) => src.options?.mangaDir || 'manga';

const pagePath = (page: number) => (page > 1 ? `page/${page}/` : '');

const NSFW_GENRES = /adult|mature|smut|hentai|ecchi|18\+|erotic/i;

function parseListing($: CheerioAPI, base: string, harvestDir?: string): ListPage {
  let items: MangaItem[] = [];
  $(
    'div.page-item-detail, div.c-tabs-item__content, div.manga__item, div.manga-item, .page-listing-item .col-6',
  ).each((_, el) => {
    const $el = $(el);
    const $a = $el
      .find('.post-title a, .manga-title a, h3 a, h4 a, h5 a, .item-summary a')
      .first();
    const href = $a.attr('href');
    if (!href) {
      return;
    }
    const title = cleanText($a.text()) || cleanText($a.attr('title'));
    if (!title) {
      return;
    }
    items.push({
      url: resolveUrl(href, base),
      title,
      cover: imageSrc($el.find('.item-thumb img, .tab-thumb img, .manga__thumb img, img'), base),
      subtitle:
        textOf($el.find('.chapter-item .chapter a, .latest-chap .chapter a, span.chapter a, .list-chapter .chapter a')) ||
        undefined,
    });
  });
  if (!items.length && harvestDir) {
    items = harvestMangaLinks($, base, harvestDir);
  }

  const explicitNext = $(
    '.nav-previous a, .nav-links a.next, a.nextpostslink, .wp-pagenavi a.nextpostslink, a.next.page-numbers, .navigation-ajax #navigation-ajax',
  ).length;
  const hasPager = $('.wp-pagenavi, .nav-links, .navigation-ajax, .nav-previous').length > 0;
  return {
    items: uniqBy(items, item => item.url),
    hasNext: hasPager ? explicitNext > 0 : items.length >= 10,
  };
}

function searchUrl(src: SourceConfig, query: string, page: number, extra: Record<string, string> = {}): string {
  return withQuery(`${src.baseUrl}/${pagePath(page)}?s=${encodeURIComponent(query)}`, {
    post_type: 'wp-manga',
    ...extra,
  });
}

async function listViaSearch(src: SourceConfig, sort: ListSort, page: number): Promise<ListPage> {
  const url = searchUrl(src, '', page, { m_orderby: ORDER_BY[sort] });
  return parseListing(parseHtml(await getText(url)), src.baseUrl);
}

function parseChapters($: CheerioAPI, base: string): Chapter[] {
  return uniqBy(
    $('li.wp-manga-chapter')
      .toArray()
      .map(el => {
        const $el = $(el);
        const $links = $el.find('a').not('.c-new-tag');
        const named = $links.toArray().find(a => cleanText($(a).text()));
        const $a = named ? $(named) : $links.first();
        const name = cleanText($a.text()) || cleanText($a.attr('title'));
        const date =
          textOf($el.find('.chapter-release-date i')) ||
          cleanText($el.find('.chapter-release-date a, a.c-new-tag').attr('title')) ||
          textOf($el.find('.chapter-release-date'));
        return {
          url: resolveUrl($a.attr('href'), base),
          name,
          date: date || undefined,
          time: parseDate(date),
          number: parseChapterNumber(name),
        };
      })
      .filter(ch => ch.url && ch.name),
    ch => ch.url,
  );
}

async function fetchChapters(
  src: SourceConfig,
  url: string,
  $: CheerioAPI,
): Promise<Chapter[]> {
  const inline = parseChapters($, src.baseUrl);
  if (inline.length) {
    return inline;
  }

  try {
    const html = await getText(`${trimTrailingSlash(url)}/ajax/chapters/`, {
      form: {},
      ajax: true,
      referer: url,
    });
    const chapters = parseChapters(parseHtml(html), src.baseUrl);
    if (chapters.length) {
      return chapters;
    }
  } catch {
  }

  const mangaId =
    $('#manga-chapters-holder').attr('data-id') ||
    $('.rating-post-id').attr('value') ||
    $('#wp-manga-current-chap').attr('data-id') ||
    $('input[name="wp-manga-id"]').attr('value');
  if (!mangaId) {
    return [];
  }
  try {
    const html = await getText(`${src.baseUrl}/wp-admin/admin-ajax.php`, {
      form: { action: 'manga_get_chapters', manga: mangaId },
      ajax: true,
      referer: url,
    });
    return parseChapters(parseHtml(html), src.baseUrl);
  } catch {
    return [];
  }
}

function infoRows($: CheerioAPI): Map<string, string> {
  const rows = new Map<string, string>();
  $('.post-content_item, .post-status .post-content_item').each((_, el) => {
    const heading = cleanText($(el).find('.summary-heading').text()).toLowerCase();
    const value = cleanText($(el).find('.summary-content').text());
    if (heading && value) {
      rows.set(heading, value);
    }
  });
  return rows;
}

function findRow(rows: Map<string, string>, pattern: RegExp): string | undefined {
  for (const [heading, value] of rows) {
    if (pattern.test(heading)) {
      return value;
    }
  }
  return undefined;
}

function genreSlug(href: string | undefined): string {
  const segments = pathSegments(href ?? '');
  const idx = segments.indexOf('manga-genre');
  return idx >= 0 ? segments[idx + 1] ?? '' : segments[segments.length - 1] ?? '';
}


async function loadList(site: SourceConfig, url: string, params?: ListParams): Promise<ListPage> {
  if (params?.method === 'search' || getQueryParam(url, 's') !== undefined) {
    return parseListing(parseHtml(await getText(url)), site.baseUrl);
  }
  try {
    const result = parseListing(parseHtml(await getText(url)), site.baseUrl, dirOf(site));
    if (result.items.length || params?.method !== 'list' || params.page > 1) {
      return result;
    }
  } catch (error) {
    if (params?.method !== 'list' || !(error instanceof HttpError) || ![404, 410].includes(error.status)) {
      throw error;
    }
  }
  return listViaSearch(site, params.sort, params.page);
}

async function loadGenres(site: SourceConfig): Promise<Genre[]> {
  const $ = parseHtml(await getText(searchUrl(site, '', 1)));
  let genres: Genre[] = $('.checkbox-group .checkbox, .genres-filter .checkbox')
    .toArray()
    .map(el => ({
      id: $(el).find('input').attr('value') ?? '',
      name: cleanText($(el).find('label').text()),
    }));
  if (!genres.length) {
    genres = $('a[href*="/manga-genre/"]')
      .toArray()
      .map(el => ({
        id: genreSlug($(el).attr('href')),
        name: cleanText($(el).text()).replace(/\s*\(\d+\)$/, ''),
      }));
  }
  return uniqBy(
    genres.filter(g => g.id && g.name),
    g => g.id,
  ).sort((a, b) => a.name.localeCompare(b.name));
}

async function loadDetail(site: SourceConfig, url: string): Promise<MangaDetail> {
  const $ = parseHtml(await getText(url));
  const base = site.baseUrl;
  const $title = $('.post-title h1, .post-title h3, .post-title h2, #manga-title h1').first();
  $title.find('span').remove();
  const rows = infoRows($);
  const genres = uniqBy(
    $('.genres-content a')
      .toArray()
      .map(el => ({ id: genreSlug($(el).attr('href')), name: cleanText($(el).text()) }))
      .filter(g => g.name),
    g => g.id || g.name,
  );
  const descriptionEl = $(
    '.description-summary .summary__content, .summary__content, .manga-excerpt, .manga-summary, .description-summary',
  ).first();
  const description = descriptionEl.find('p').length
    ? descriptionEl
        .find('p')
        .toArray()
        .map(p => cleanText($(p).text()))
        .filter(Boolean)
        .join('\n\n')
    : cleanText(descriptionEl.text());
  const rating = parseFloat(textOf($('#averagerate, .post-total-rating .score, .score')));
  // i18n-ignore: matched on Vietnamese sites
  const alt = findRow(rows, /alt|other name|tên khác|alternativ|otros nombres/);

  return {
    url,
    title: cleanText($title.text()) || cleanText($('meta[property="og:title"]').attr('content')),
    altTitles: alt ? alt.split(/[;,/]\s*/).filter(Boolean) : undefined,
    cover: imageSrc($('.summary_image img'), base) || $('meta[property="og:image"]').attr('content'),
    description: description || undefined,
    status: findRow(rows, /status|trạng thái|estado|statut|durum/), // i18n-ignore: matched on Vietnamese sites
    authors: uniqBy(
      $('.author-content a, .artist-content a')
        .toArray()
        .map(el => cleanText($(el).text()))
        .filter(Boolean),
      a => a,
    ),
    genres,
    rating: Number.isFinite(rating) ? rating : undefined,
    views: findRow(rows, /rank|views|lượt xem/), // i18n-ignore: matched on Vietnamese sites
    chapters: await fetchChapters(site, url, $),
    similar: uniqBy(
      $('.related-reading-wrap, .related-manga .related-reading-content')
        .toArray()
        .map(el => {
          const $a = $(el).find('h5 a, .widget-title a, a').last();
          return {
            url: resolveUrl($a.attr('href'), base),
            title: cleanText($a.text()),
            cover: imageSrc($(el).find('img'), base),
          };
        })
        .filter(item => item.url && item.title && item.url !== url),
      item => item.url,
    ),
    nsfw: $('.manga-title-badges.adult').length > 0 || genres.some(g => NSFW_GENRES.test(g.name)),
  };
}

async function loadChapter(site: SourceConfig, url: string): Promise<ChapterContent> {
  const pageUrl = getQueryParam(url, 'style') ? url : withQuery(url, { style: 'list' });
  const { text: html } = await request(pageUrl, { referer: `${site.baseUrl}/` });
  const $ = parseHtml(html);
  const title = textOf($('#chapter-heading, .wp-manga-chapter-heading, ol.breadcrumb li.active')) || undefined;

  const $text = $('.reading-content .text-left, .reading-content .text-right, .reading-content .entry-content_wrap');
  if (site.content === 'novel' || ($text.length && !$('.reading-content img').length)) {
    const paragraphs = paragraphsOf($, $text.length ? $text.first() : $('.reading-content').first());
    if (paragraphs.length) {
      return { kind: 'text', title, paragraphs };
    }
  }

  let pages = $(
    '.reading-content .page-break img, .reading-content img.wp-manga-chapter-img, .reading-content img, li.blocks-gallery-item img',
  )
    .toArray()
    .map(el => imageSrc($(el), site.baseUrl))
    .filter((uri): uri is string => !!uri && !uri.startsWith('data:') && !uri.includes('/wp-content/themes/'));

  if (!pages.length) {
    const preloaded = html.match(/chapter_preloaded_images\s*=\s*(\[[\s\S]*?\])\s*(?:[;,]|<\/script>)/);
    if (preloaded) {
      try {
        pages = (JSON.parse(preloaded[1].replace(/,\s*\]$/, ']')) as (string | { src?: string })[])
          .map(item => resolveUrl(typeof item === 'string' ? item : item.src, site.baseUrl))
          .filter(Boolean);
      } catch {
      }
    }
  }
  if (!pages.length) {
    if (/chapter_data|wpmangaprotectornonce/.test(html)) {
      throw new Error('The site encrypts the images of this chapter. Open it on the web to read it.');
    }
    throw new Error('No images found in this chapter.');
  }
  const headers = imageHeaders(site);
  return { kind: 'images', title, pages: uniqBy(pages, u => u).map(uri => ({ uri, headers })) };
}

async function resolveMangaUrl(site: SourceConfig, chapterUrl: string, html?: string): Promise<string | undefined> {
  const segments = pathSegments(chapterUrl);
  const dir = dirOf(site);
  if (segments[0] === dir && segments.length >= 3) {
    return `${site.baseUrl}/${dir}/${encodeURIComponent(segments[1])}/`;
  }
  const $ = parseHtml(html ?? (await getText(chapterUrl)));
  const crumbs = $('.breadcrumb li a, ol.breadcrumb a').toArray();
  const href = crumbs.length >= 2 ? $(crumbs[crumbs.length - 1]).attr('href') : undefined;
  return href ? resolveUrl(href, site.baseUrl) : undefined;
}


export function getURL({ site, params }: GetURLInput): string {
  switch (params.method) {
    case 'list':
      return withQuery(`${site.baseUrl}/${dirOf(site)}/${pagePath(params.page)}`, {
        m_orderby: ORDER_BY[params.sort],
      });
    case 'search':
      return searchUrl(site, params.query, params.page);
    case 'genre':
      return withQuery(`${site.baseUrl}/manga-genre/${params.genre.id}/${pagePath(params.page)}`, {
        m_orderby: ORDER_BY[params.sort],
      });
  }
}

export async function fetch({ site, url, method, params }: FetchInput): Promise<Widget> {
  switch (method) {
    case 'list': {
      const page = await loadList(site, url, params);
      return { widget: 'cataloglist', list: page.items, hasNext: page.hasNext };
    }
    case 'detail':
      return { widget: 'catalogdetail', detail: await loadDetail(site, url) };
    case 'chapter':
      return { widget: 'catalogchapter', chapter: await loadChapter(site, url) };
  }
}

export function run(input: RunInput): Promise<Widget> {
  return runFromHtml({ fetch, match }, input);
}

export async function get({ site, method, url, html }: GetInput): Promise<Widget> {
  switch (method) {
    case 'genre':
      return { widget: 'genre', genres: await loadGenres(site) };
    case 'chapter': {
      const mangaUrl = url ?? '';
      const $ = parseHtml(html ?? (await getText(mangaUrl)));
      return { widget: 'chapter', chapters: await fetchChapters(site, mangaUrl, $) };
    }
    case 'manga':
      return { widget: 'manga', url: url ? await resolveMangaUrl(site, url, html) : undefined };
  }
}

export function match({ site, url, html }: MatchInput): UrlKind | null {
  if (getQueryParam(url, 's') !== undefined) {
    return 'list';
  }
  const segments = pathSegments(url);
  if (!segments.length || segments[0] === 'manga-genre' || segments[0] === 'page') {
    return 'list';
  }
  if (segments[0] === dirOf(site)) {
    if (segments.length === 1 || segments[1] === 'page') {
      return 'list';
    }
    return segments.length === 2 ? 'detail' : 'chapter';
  }
  if (html) {
    if (html.includes('reading-content')) {
      return 'chapter';
    }
    if (html.includes('summary_image') || html.includes('manga-chapters-holder')) {
      return 'detail';
    }
    if (html.includes('page-item-detail')) {
      return 'list';
    }
  }
  return null;
}

export function detect(html: string): boolean {
  return /\/themes\/madara|madara-core|wp-manga-chapter|manga_get_chapters|class="[^"]*wp-manga/i.test(html);
}

export function imageHeaders(site: SourceConfig): Record<string, string> {
  return refererHeaders(site);
}
