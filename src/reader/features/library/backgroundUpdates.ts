import { PermissionsAndroid, Platform } from 'react-native';

// The background update worker (NativeLibraryTasks + UpdateCheckWorker.kt) is not in the Manganova APK yet,
// so background checks are reported as unsupported and the setting stays hidden.
const NativeLibraryTasks = null as null | {
  scheduleUpdateCheck(intervalHours: number): void;
  cancelUpdateCheck(): void;
  runUpdateCheckNow(): void;
  showNotification(id: number, title: string, text: string): void;
};
import { t, tn } from '../../i18n';
import { setWebUserAgent } from '../../lib/http';
import { configureSources } from '../../sources/runtime';
import { useBrowser } from '../../store/useBrowser';
import { useLibrary } from '../../store/useLibrary';
import { useSettings } from '../../store/useSettings';
import { checkLibraryUpdates, type UpdateCheckResult } from './updates';


export const BACKGROUND_TASK = 'CheckLibraryUpdates';
const INTERVAL_HOURS = 6;
const NOTIFICATION_ID = 1001;

export const backgroundUpdatesSupported = !!NativeLibraryTasks;

export function applyUpdateSchedule(enabled: boolean): void {
  if (!NativeLibraryTasks) {
    return;
  }
  if (enabled) {
    NativeLibraryTasks.scheduleUpdateCheck(INTERVAL_HOURS);
  } else {
    NativeLibraryTasks.cancelUpdateCheck();
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) {
    return true;
  }
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) {
    return true;
  }
  return (await PermissionsAndroid.request(permission)) === PermissionsAndroid.RESULTS.GRANTED;
}

export function notificationText(result: UpdateCheckResult): { title: string; text: string } {
  const shown = result.titles.slice(0, 3).join(', ');
  const rest = result.titles.length - 3;
  return {
    title:
      result.newChapters === 1
        ? t('1 new chapter from 1 story')
        : tn(result.updated, '{chapters} new chapters from {count} story', '{chapters} new chapters from {count} stories', {
            chapters: result.newChapters,
          }),
    text: rest > 0 ? tn(rest, '{titles} and {count} other story', '{titles} and {count} other stories', { titles: shown }) : shown,
  };
}

export async function runBackgroundUpdateCheck(): Promise<void> {
  const settings = useSettings.getState();
  if (!settings.notifyUpdates || !Object.keys(useLibrary.getState().bookmarks).length) {
    return;
  }
  // Same rule as AppRoot: adult (18+) content stays off, whatever the stored settings say.
  configureSources({ allowNsfw: false });
  setWebUserAgent(useBrowser.getState().userAgent);
  const result = await checkLibraryUpdates();
  if (result?.updated) {
    const { title, text } = notificationText(result);
    NativeLibraryTasks?.showNotification(NOTIFICATION_ID, title, text);
  }
}
