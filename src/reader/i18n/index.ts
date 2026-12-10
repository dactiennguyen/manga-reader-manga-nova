import { useSettings, type LanguageChoice } from '../store/useSettings';
import viBrowser from './vi/browser.json';
import viCommon from './vi/common.json';
import viDetail from './vi/detail.json';
import viLibrary from './vi/library.json';
import viReader from './vi/reader.json';
import viSettings from './vi/settings.json';

/**
 * The reader app's interface text. It is written in English in the code, and the English text is the key:
 * `t('Clear history')`. Vietnamese is in ./vi, one JSON file per part of the app, merged here. A missing
 * entry falls back to English, and __tests__/reader/i18nCatalog.test.ts fails when one is missing.
 *
 * Manganova (the maker app) has its own catalog in src/core/i18n, with ten languages. The reader app has two.
 */

export type ReaderLocale = 'en' | 'vi';

export type { LanguageChoice };

export const READER_LOCALES: readonly ReaderLocale[] = ['en', 'vi'];

/** Shown in their own language, so they are not translated. */
export const READER_LOCALE_NAME: Record<ReaderLocale, string> = { en: 'English', vi: 'Tiếng Việt' };

const VI: Record<string, string> = Object.assign(
  Object.create(null) as Record<string, string>,
  viCommon,
  viBrowser,
  viDetail,
  viLibrary,
  viReader,
  viSettings,
);

function deviceLocale(): ReaderLocale {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('vi') ? 'vi' : 'en';
  } catch {
    return 'en';
  }
}

export function resolveReaderLocale(choice: LanguageChoice | undefined): ReaderLocale {
  if (choice === 'vi' || choice === 'en') {
    return choice;
  }
  return choice === 'system' ? deviceLocale() : 'en';
}

/** The language in use now. Read on every call, so text outside React follows a change at once. */
export function getReaderLocale(): ReaderLocale {
  return resolveReaderLocale(useSettings.getState().language);
}

/** The language in use, re-rendering the caller when it changes. AppRoot keys the screens on it. */
export function useReaderLocale(): ReaderLocale {
  return resolveReaderLocale(useSettings(s => s.language));
}

/** The BCP 47 tag of the language in use, for dates, numbers, sorting and speech. */
export function localeTag(locale: ReaderLocale = getReaderLocale()): string {
  return locale === 'vi' ? 'vi-VN' : 'en-US';
}

type Params = Record<string, string | number>;

function fill(text: string, params?: Params): string {
  return params
    ? text.replace(/\{(\w+)\}/g, (whole, name: string) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : whole,
      )
    : text;
}

/** `'Open|verb'` is "Open" as a verb: the part after `|` only tells two meanings of one English text apart. */
function plain(text: string): string {
  const mark = text.lastIndexOf('|');
  return mark > 0 ? text.slice(0, mark) : text;
}

/**
 * Translates interface text. `{name}` in the text is replaced from `params`. When one English text needs two
 * translations, add a context after `|`: `t('Open|verb')` shows "Open" in English.
 */
export function t(text: string, params?: Params): string {
  const translated = getReaderLocale() === 'vi' ? VI[text] : undefined;
  return fill(translated ?? plain(text), params);
}

/** For a count: `tn(pages, '{count} page', '{count} pages')`. `{count}` is filled in for you. */
export function tn(count: number, one: string, other: string, params?: Params): string {
  return t(count === 1 ? one : other, { count, ...params });
}

/**
 * Marks text defined outside a component, where the language is not known yet:
 * `const TABS = [{ label: msg('Chapters') }]`, then `t(tab.label)` when it is drawn.
 */
export function msg(text: string): string {
  return text;
}

/** The Vietnamese catalog, for the catalog test. */
export const VI_CATALOG: Readonly<Record<string, string>> = VI;
