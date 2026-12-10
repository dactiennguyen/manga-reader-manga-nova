import { CachesDirectoryPath, readDir, unlink, type ReadDirResItemT } from '@dr.pogodin/react-native-fs';
import CookieManager from '@preeternal/react-native-cookie-manager';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Eraser } from '../../components/icons';
import { Button, Checkbox, Divider, Header, Screen, Section, confirm, toast } from '../../components/ui';
import { msg, t, tn } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { clearDetailCache } from '../../sources/cache';
import { useBrowser } from '../../store/useBrowser';
import { useDownloads } from '../../store/useDownloads';
import { useHistory } from '../../store/useHistory';
import { font, space, useTheme } from '../../theme';
import { removeDownloads } from '../downloads/downloader';
import { formatBytes, formatCount } from '../../lib/format';

type ItemId = 'tabs' | 'web' | 'cookies' | 'cache' | 'reading' | 'searches' | 'downloads';

const ITEMS: { id: ItemId; title: string; description?: string }[] = [
  { id: 'tabs', title: msg('Close all tabs') },
  { id: 'web', title: msg('Browsing history'), description: msg('Web pages you opened in the browser.') },
  { id: 'cookies', title: msg('Cookies & site data'), description: msg('Signs you out of most sites.') },
  {
    id: 'cache',
    title: msg('Cached images & files'),
    description: msg('Frees up space. Some sites may load more slowly next time.'),
  },
  { id: 'reading', title: msg('Reading history|clear data'), description: msg('Stories you read recently.') },
  { id: 'searches', title: msg('Search history'), description: msg('Terms you searched for stories and on the web.') },
  {
    id: 'downloads',
    title: msg('All downloaded chapters'),
    description: msg('Deletes downloaded chapter files and the download list.'),
  },
];

export async function folderSize(path: string, depth = 0): Promise<number> {
  let items: ReadDirResItemT[];
  try {
    items = await readDir(path);
  } catch {
    return 0;
  }
  let total = 0;
  for (const item of items) {
    if (item.isFile()) {
      total += Number(item.size) || 0;
    } else if (item.isDirectory() && depth < 4) {
      total += await folderSize(item.path, depth + 1);
    }
  }
  return total;
}

async function clearCacheFolder(): Promise<void> {
  const items = await readDir(CachesDirectoryPath).catch(() => [] as ReadDirResItemT[]);
  await Promise.all(items.map(item => unlink(item.path).catch(() => {})));
}

export function ClearDataScreen() {
  const { c } = useTheme();
  const tabCount = useBrowser(s => s.tabs.length);
  const webCount = useHistory(s => s.web.length);
  const readingCount = useHistory(s => s.reading.length);
  const searchCount = useHistory(s => s.searches.length + s.webSearches.length);
  const tasks = useDownloads(s => s.tasks);
  const [cacheSize, setCacheSize] = useState<number | null>(null);
  const [checked, setChecked] = useState<Record<ItemId, boolean>>({
    tabs: false,
    web: true,
    cookies: false,
    cache: true,
    reading: false,
    searches: false,
    downloads: false,
  });
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    let alive = true;
    folderSize(CachesDirectoryPath).then(size => alive && setCacheSize(size));
    return () => {
      alive = false;
    };
  }, []);

  const taskList = Object.values(tasks);
  const downloadBytes = taskList.reduce((sum, task) => sum + task.bytes, 0);

  const description: Partial<Record<ItemId, string>> = {
    tabs: tn(tabCount, 'Close {n} open tab', 'Close {n} open tabs', { n: formatCount(tabCount) }),
  };

  const detail: Record<ItemId, string | undefined> = {
    tabs: undefined,
    web: tn(webCount, '{n} item', '{n} items', { n: formatCount(webCount) }),
    cookies: undefined,
    cache: cacheSize === null ? t('Calculating size…') : formatBytes(cacheSize),
    reading: tn(readingCount, '{n} story', '{n} stories', { n: formatCount(readingCount) }),
    searches: tn(searchCount, '{n} search term', '{n} search terms', { n: formatCount(searchCount) }),
    downloads: tn(taskList.length, '{n} chapter · {size}', '{n} chapters · {size}', {
      n: formatCount(taskList.length),
      size: formatBytes(downloadBytes),
    }),
  };

  const selected = ITEMS.filter(item => checked[item.id]);

  const clear = async () => {
    const ok = await confirm(
      t('Clear the selected data?'),
      `${selected.map(item => `• ${t(item.title)}`).join('\n')}\n\n${t('This cannot be undone.')}`,
      { confirmText: t('Clear'), destructive: true },
    );
    if (!ok) {
      return;
    }
    setClearing(true);
    const failures: string[] = [];
    const run = async (id: ItemId, task: () => unknown) => {
      if (!checked[id]) {
        return;
      }
      try {
        await task();
      } catch (error) {
        const title = ITEMS.find(i => i.id === id)?.title;
        failures.push(`${title ? t(title) : id}: ${errorMessage(error)}`);
      }
    };
    const history = useHistory.getState();
    await run('tabs', () => {
      const browser = useBrowser.getState();
      browser.closeAllTabs(true);
      browser.closeAllTabs(false);
    });
    await run('web', () => history.clearWeb());
    await run('reading', () => history.clearReading());
    await run('searches', () => history.clearSearches());
    await run('cookies', async () => {
      await CookieManager.clearAll();
      await CookieManager.flush();
    });
    await run('cache', async () => {
      clearDetailCache();
      await clearCacheFolder();
      setCacheSize(await folderSize(CachesDirectoryPath));
    });
    await run('downloads', () => removeDownloads(Object.values(useDownloads.getState().tasks), true));
    setClearing(false);
    toast(
      failures.length
        ? t("Some items couldn't be cleared — {errors}", { errors: failures.join('; ') })
        : t('Data cleared'),
    );
  };

  return (
    <Screen>
      <Header title={t('Clear data')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Section footer={t("Bookmarks, reading progress, settings and pages saved offline aren't affected.")}>
          {ITEMS.map((item, index) => (
            <View key={item.id}>
              {index > 0 && <Divider inset={space.lg + 34} />}
              <Pressable
                onPress={() => setChecked(current => ({ ...current, [item.id]: !current[item.id] }))}
                android_ripple={{ color: c.border }}
                style={styles.item}
              >
                <Checkbox
                  checked={checked[item.id]}
                  onChange={value => setChecked(current => ({ ...current, [item.id]: value }))}
                />
                <View style={styles.flex}>
                  <Text style={[font.body, { color: c.text }]}>{t(item.title)}</Text>
                  <Text style={[font.caption, { color: c.muted }]}>
                    {description[item.id] ?? (item.description && t(item.description))}
                  </Text>
                  {!!detail[item.id] && (
                    <Text style={[font.caption, styles.detail, { color: c.textSecondary }]}>
                      {detail[item.id]}
                    </Text>
                  )}
                </View>
              </Pressable>
            </View>
          ))}
        </Section>
        <Button
          title={t('Clear data')}
          icon={Eraser}
          variant="danger"
          loading={clearing}
          disabled={!selected.length}
          onPress={clear}
          style={styles.button}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: space.lg, gap: space.xl },
  flex: { flex: 1 },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  detail: { marginTop: 2, fontFamily: 'Inter-SemiBold' },
  button: { marginHorizontal: space.md },
});
