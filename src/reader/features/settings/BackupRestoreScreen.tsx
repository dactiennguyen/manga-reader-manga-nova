import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { CircleAlert, Download, FileUp, Upload } from '../../components/icons';
import { Button, Checkbox, Header, Screen, Section, confirm, toast } from '../../components/ui';
import { msg, t } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { formatDate, formatTime } from '../../lib/time';
import { font, radius, space, useTheme } from '../../theme';
import { formatCount } from '../../lib/format';
import {
  applyBackup,
  exportBackupFile,
  pickBackupFile,
  summarizeBackup,
  type BackupData,
  type RestoreOptions,
} from './backup';

const BACKED_UP = [
  msg('Bookmarked stories, bookmark groups and reading progress'),
  msg('Reading history, browsing history and search history'),
  msg('Story sites you added to addons'),
  msg('Bookmarked web pages and quick access shortcuts'),
  msg('App settings, viewer settings and novel reading settings'),
  msg('Reading stats and reading streak'),
];

const NOT_BACKED_UP = msg('Not included: open tabs, downloaded chapters and pages saved offline.');

export function BackupRestoreScreen() {
  const { c } = useTheme();
  const [exporting, setExporting] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pending, setPending] = useState<{ data: BackupData; fileName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<RestoreOptions>({
    clearExisting: false,
    overwriteSettings: false,
    overwriteStats: false,
  });
  const [restoring, setRestoring] = useState(false);

  const backup = async () => {
    setExporting(true);
    try {
      if (await exportBackupFile()) {
        toast(t('Data backed up'));
      }
    } catch (e) {
      toast(t('Backup failed: {error}', { error: errorMessage(e) }));
    } finally {
      setExporting(false);
    }
  };

  const chooseFile = async () => {
    setPicking(true);
    setError(null);
    try {
      const result = await pickBackupFile();
      if (result) {
        setPending(result);
        setOptions({ clearExisting: false, overwriteSettings: false, overwriteStats: false });
      }
    } catch (e) {
      setPending(null);
      setError(errorMessage(e));
    } finally {
      setPicking(false);
    }
  };

  const restore = async () => {
    if (!pending) {
      return;
    }
    if (options.clearExisting) {
      const ok = await confirm(
        t('Delete existing data?'),
        t(
          'Your current bookmarks, history, reading progress, added sites and shortcuts will be replaced by the data in the backup.',
        ),
        { confirmText: t('Delete and restore'), destructive: true },
      );
      if (!ok) {
        return;
      }
    }
    setRestoring(true);
    try {
      applyBackup(pending.data, options);
      setPending(null);
      toast(t('Data restored'));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRestoring(false);
    }
  };

  const summary = pending ? summarizeBackup(pending.data) : null;
  const toggle = (key: keyof RestoreOptions) => (value: boolean) =>
    setOptions(current => ({ ...current, [key]: value }));

  return (
    <Screen>
      <Header title={t('Backup & restore')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title={t('Back up data')} footer={t(NOT_BACKED_UP)}>
          <View style={styles.card}>
            <Text style={[font.label, { color: c.text }]}>{t('What gets backed up?')}</Text>
            {BACKED_UP.map(item => (
              <View key={item} style={styles.bullet}>
                <View style={[styles.dot, { backgroundColor: c.accent }]} />
                <Text style={[font.body, styles.flex, { color: c.textSecondary }]}>{t(item)}</Text>
              </View>
            ))}
            <Text style={[font.caption, { color: c.muted }]}>
              {t(
                'Your data is exported as a JSON file. You choose where to save it (device storage, Google Drive…) in the next step.',
              )}
            </Text>
            <Button title={t('Create backup file')} icon={Download} loading={exporting} onPress={backup} />
          </View>
        </Section>

        <Section title={t('Restore data')}>
          <View style={styles.card}>
            <Text style={[font.body, { color: c.textSecondary }]}>
              {t('Choose a backup file (.json) made by this app to bring your data back.')}
            </Text>
            <Button
              title={pending ? t('Choose another file') : t('Choose backup file')}
              icon={FileUp}
              variant={pending ? 'secondary' : 'primary'}
              loading={picking}
              onPress={chooseFile}
            />
            {!!error && (
              <View style={[styles.error, { backgroundColor: c.dangerSoft }]}>
                <CircleAlert size={18} color={c.danger} />
                <Text style={[font.body, styles.flex, { color: c.danger }]}>{error}</Text>
              </View>
            )}
          </View>
        </Section>

        {pending && summary && (
          <Section title={t('Backup contents')}>
            <View style={styles.card}>
              <Text style={[font.label, { color: c.text }]} numberOfLines={1}>
                {pending.fileName}
              </Text>
              {summary.createdAt > 0 && (
                <Text style={[font.caption, { color: c.muted }]}>
                  {t('Created at {time}, {date}', {
                    time: formatTime(summary.createdAt),
                    date: formatDate(summary.createdAt, true),
                  })}
                </Text>
              )}
              <View style={styles.grid}>
                <SummaryItem label={t('Bookmarks')} value={summary.bookmarks} />
                <SummaryItem label={t('Groups')} value={summary.groups} />
                <SummaryItem label={t('Reading progress')} value={summary.progress} />
                <SummaryItem label={t('Reading history')} value={summary.reading} />
                <SummaryItem label={t('Web history')} value={summary.web} />
                <SummaryItem label={t('Searches')} value={summary.searches} />
                <SummaryItem label={t('Added sites')} value={summary.sources} />
                <SummaryItem label={t('Bookmarked pages')} value={summary.webBookmarks} />
                <SummaryItem label={t('Shortcuts')} value={summary.quickAccess} />
              </View>
              <Text style={[font.caption, { color: c.muted }]}>
                {summary.hasSettings ? t('Has app settings') : t('No app settings')} ·{' '}
                {summary.hasStats ? t('has reading stats') : t('no reading stats')}
              </Text>

              <View style={[styles.divider, { backgroundColor: c.border }]} />
              <Checkbox
                checked={options.clearExisting}
                onChange={toggle('clearExisting')}
                label={t('Delete existing data before restoring')}
              />
              <Checkbox
                checked={options.overwriteSettings}
                onChange={toggle('overwriteSettings')}
                label={t('Overwrite current settings')}
              />
              <Checkbox
                checked={options.overwriteStats}
                onChange={toggle('overwriteStats')}
                label={t('Overwrite reading stats')}
              />
              <Text style={[font.caption, { color: c.muted }]}>
                {options.clearExisting
                  ? t('Bookmarks, history and reading progress on this device will be fully replaced.')
                  : t(
                      'Data will be merged: items already on this device are kept, new items from the backup are added.',
                    )}{' '}
                {options.overwriteStats
                  ? t('Reading stats will be taken from the backup.')
                  : t('Reading stats keep the larger value for each day.')}
              </Text>

              <View style={styles.actions}>
                <Button title={t('Cancel')} variant="secondary" onPress={() => setPending(null)} style={styles.flex} />
                <Button
                  title={t('Restore')}
                  icon={Upload}
                  loading={restoring}
                  onPress={restore}
                  style={styles.flex}
                />
              </View>
            </View>
          </Section>
        )}
      </ScrollView>
    </Screen>
  );
}

function SummaryItem({ label, value }: { label: string; value: number }) {
  const { c } = useTheme();
  return (
    <View style={[styles.summaryItem, { backgroundColor: c.surfaceAlt }]}>
      <Text style={[font.heading, { color: value ? c.text : c.muted }]}>{formatCount(value)}</Text>
      <Text style={[font.caption, { color: c.muted }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: space.lg, gap: space.xl },
  flex: { flex: 1 },
  card: { padding: space.lg, gap: space.md },
  bullet: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 8 },
  error: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  summaryItem: { flexBasis: '30%', flexGrow: 1, borderRadius: radius.md, padding: space.sm, gap: 2 },
  divider: { height: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', gap: space.sm },
});
