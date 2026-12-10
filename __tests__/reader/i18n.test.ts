import { resolveReaderLocale, t, tn } from '../../src/reader/i18n';
import { formatBytes, formatCount } from '../../src/reader/lib/format';
import { formatDate, formatRelative, shortDayLabel } from '../../src/reader/lib/time';
import { DEFAULT_SETTINGS, useSettings } from '../../src/reader/store/useSettings';

describe('reader language', () => {
  afterEach(() => useSettings.getState().reset());

  it('starts in English', () => {
    expect(DEFAULT_SETTINGS.language).toBe('en');
    expect(t('Settings')).toBe('Settings');
    expect(tn(3, '{count} minute ago', '{count} minutes ago')).toBe('3 minutes ago');
  });

  it('switches every text to Vietnamese at once', () => {
    useSettings.getState().set({ language: 'vi' });
    expect(t('Settings')).toBe('Cài đặt');
    expect(formatRelative(Date.now() - 3 * 60_000)).toBe('3 phút trước');
  });

  it('shows the English text without its context, and keeps a text with no entry', () => {
    expect(t('Open|verb')).toBe('Open');
    useSettings.getState().set({ language: 'vi' });
    expect(t('Not in the catalog')).toBe('Not in the catalog');
  });

  it('formats dates and numbers for the language', () => {
    const time = new Date(2026, 11, 8, 10, 0).getTime();
    expect(formatDate(time, true)).toBe('Tue, Dec 8, 2026');
    expect(shortDayLabel('2026-11-12')).toBe('Nov 12');
    expect(formatCount(12345)).toBe('12,345');
    expect(formatBytes(1536)).toBe('1.5 KB');
    useSettings.getState().set({ language: 'vi' });
    expect(formatDate(time, true)).toBe('T3, 08/12/2026');
    expect(shortDayLabel('2026-11-12')).toBe('12/11');
    expect(formatCount(12345)).toBe('12.345');
    expect(formatBytes(1536)).toBe('1,5 KB');
  });

  it('falls back to English for an unknown choice', () => {
    expect(resolveReaderLocale(undefined)).toBe('en');
  });
});
