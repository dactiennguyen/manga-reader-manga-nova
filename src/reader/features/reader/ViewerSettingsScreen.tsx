import { ScrollView, StyleSheet } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Eraser, RotateCcw } from '../../components/icons';
import { Button, confirm, Header, ListItem, Screen, Section, toast } from '../../components/ui';
import { t, tn } from '../../i18n';
import {
  DEFAULT_READER_SETTINGS,
  useReaderSettings,
  type ReaderSettings,
} from '../../store/useReaderSettings';
import { space } from '../../theme';
import { ViewerSettingsForm } from './ViewerSettingsForm';

function defaultsWithoutOverrides(): Partial<Omit<ReaderSettings, 'overrides'>> {
  const defaults: Partial<ReaderSettings> = { ...DEFAULT_READER_SETTINGS };
  delete defaults.overrides;
  return defaults;
}

export function ViewerSettingsScreen() {
  const prefs = useReaderSettings(
    useShallow(state => ({ viewMode: state.viewMode, direction: state.direction, pageGap: state.pageGap })),
  );
  const overrideKeys = useReaderSettings(useShallow(state => Object.keys(state.overrides)));
  const setViewerPrefs = useReaderSettings(state => state.setViewerPrefs);

  const reset = async () => {
    const ok = await confirm(t('Reset viewer settings?'), t('Every option on this screen goes back to its default.'), {
      confirmText: t('Reset'),
      destructive: true,
    });
    if (ok) {
      useReaderSettings.getState().set(defaultsWithoutOverrides());
      toast(t('Viewer settings reset'));
    }
  };

  const clearOverrides = async () => {
    const ok = await confirm(
      t('Clear per-story settings?'),
      tn(
        overrideKeys.length,
        '{count} story using its own view settings will go back to the shared settings.',
        '{count} stories using their own view settings will go back to the shared settings.',
      ),
      { confirmText: t('Clear'), destructive: true },
    );
    if (ok) {
      const { clearOverride } = useReaderSettings.getState();
      overrideKeys.forEach(clearOverride);
      toast(t('Per-story settings cleared'));
    }
  };

  return (
    <Screen>
      <Header title={t('Viewer settings')} />
      <ScrollView contentContainerStyle={styles.content}>
        <ViewerSettingsForm prefs={prefs} onPrefsChange={setViewerPrefs} />
        {overrideKeys.length > 0 && (
          <Section
            title={t('Per-story settings')}
            footer={t('Created when you untick “Apply to all stories” in the viewer settings while reading.')}
          >
            <ListItem
              icon={Eraser}
              title={tn(
                overrideKeys.length,
                'Clear per-story settings of {count} story',
                'Clear per-story settings of {count} stories',
              )}
              onPress={clearOverrides}
            />
          </Section>
        )}
        <Button
          title={t('Reset to defaults')}
          icon={RotateCcw}
          variant="secondary"
          onPress={reset}
          style={styles.reset}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.lg, paddingBottom: space.xl * 2, gap: space.lg },
  reset: { marginHorizontal: space.md },
});
