import { toast } from '../../components/ui';
import { t, tn } from '../../i18n';
import { useLibrary } from '../../store/useLibrary';
import { checkLibraryUpdates, useUpdateCheck } from './updates';

export async function runLibraryUpdateCheck(keys?: string[]): Promise<void> {
  if (useUpdateCheck.getState().running) {
    toast(t('Already checking for updates, please wait…'));
    return;
  }
  const count = keys?.length ?? Object.keys(useLibrary.getState().bookmarks).length;
  if (!count) {
    toast(t('No stories to check yet'));
    return;
  }
  await checkLibraryUpdates(keys);
  const result = useUpdateCheck.getState().lastResult;
  if (!result) {
    return;
  }
  const found =
    result.newChapters === 1
      ? t('1 new chapter in 1 story')
      : tn(result.updated, '{chapters} new chapters in {count} story', '{chapters} new chapters in {count} stories', {
          chapters: result.newChapters,
        });
  const parts = [result.newChapters > 0 ? found : t('No new chapters')];
  if (result.failed > 0) {
    parts.push(tn(result.failed, "{count} story couldn't be checked", "{count} stories couldn't be checked"));
  }
  toast(parts.join(' · '));
}
