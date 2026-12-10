import { getReaderLocale, t, tn } from '../i18n';

const DAY_MS = 24 * 60 * 60 * 1000;

export function dayKey(time: number = Date.now()): string {
  const d = new Date(time);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function dayKeyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, days: number): string {
  const date = dayKeyToDate(key);
  date.setDate(date.getDate() + days);
  return dayKey(date.getTime());
}

export function dayLabel(time: number, now: number = Date.now()): string {
  const key = dayKey(time);
  if (key === dayKey(now)) {
    return t('Today');
  }
  if (key === dayKey(now - DAY_MS)) {
    return t('Yesterday');
  }
  return formatDate(time, true);
}

const WEEKDAYS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A short weekday name in the language in use: 'Mon' or 'T2'. `day` is 0 for Sunday, as `Date.getDay()`. */
export function weekdayShort(day: number): string {
  return (getReaderLocale() === 'vi' ? WEEKDAYS_VI : WEEKDAYS_EN)[day];
}

/** '08/12/2026' in Vietnamese, 'Dec 8, 2026' in English; with the weekday in front when asked. */
export function formatDate(time: number, withWeekday = false): string {
  const d = new Date(time);
  const date =
    getReaderLocale() === 'vi'
      ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
      : `${MONTHS_EN[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  return withWeekday ? `${weekdayShort(d.getDay())}, ${date}` : date;
}

/** A day key as a short axis label: '12/11' in Vietnamese, 'Nov 12' in English. */
export function shortDayLabel(key: string): string {
  const [, m, d] = key.split('-');
  return getReaderLocale() === 'vi' ? `${d}/${m}` : `${MONTHS_EN[Number(m) - 1]} ${Number(d)}`;
}

export function formatTime(time: number): string {
  const d = new Date(time);
  return `${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes(),
  ).padStart(2, '0')}`;
}

export function formatRelative(time: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - time);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) {
    return t('just now');
  }
  if (minutes < 60) {
    return tn(minutes, '{count} minute ago', '{count} minutes ago');
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return tn(hours, '{count} hour ago', '{count} hours ago');
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return tn(days, '{count} day ago', '{count} days ago');
  }
  return formatDate(time);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) {
    return m > 0 ? t('{h} h {m} min', { h, m }) : t('{h} h', { h });
  }
  if (m > 0) {
    return t('{m} min', { m });
  }
  return t('{s} s', { s });
}

export function groupByDay<T>(
  items: readonly T[],
  getTime: (item: T) => number,
): { title: string; key: string; data: T[] }[] {
  const groups = new Map<string, { title: string; key: string; data: T[] }>();
  for (const item of items) {
    const time = getTime(item);
    const key = dayKey(time);
    let group = groups.get(key);
    if (!group) {
      group = { title: dayLabel(time), key, data: [] };
      groups.set(key, group);
    }
    group.data.push(item);
  }
  return [...groups.values()];
}

export { DAY_MS };
