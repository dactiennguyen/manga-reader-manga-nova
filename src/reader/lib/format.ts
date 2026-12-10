import { getReaderLocale } from '../i18n';

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  const text = value.toFixed(digits);
  return `${getReaderLocale() === 'vi' ? text.replace('.', ',') : text} ${units[unit]}`;
}

export function formatCount(value: number): string {
  const n = Math.round(value);
  const sign = n < 0 ? '-' : '';
  const separator = getReaderLocale() === 'vi' ? '.' : ',';
  return sign + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, separator);
}
