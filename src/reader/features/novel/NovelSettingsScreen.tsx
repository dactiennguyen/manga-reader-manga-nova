import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { speak, stopSpeech } from '../../../native/speech';
import { RotateCcw, Volume2 } from '../../components/icons';
import { Button, confirm, Header, Screen, toast } from '../../components/ui';
import { localeTag, t } from '../../i18n';
import { DEFAULT_NOVEL_SETTINGS, useSettings } from '../../store/useSettings';
import { font, radius, space } from '../../theme';
import {
  novelTextStyle,
  resolveNovelTheme,
  SAMPLE_PARAGRAPH,
  setNovelTheme,
  useNovelTheme,
} from './novelThemes';
import { NovelSettingsForm } from './NovelSettingsForm';
import { TTS_UNSUPPORTED } from './useTts';

export function NovelSettingsScreen() {
  const novel = useSettings(state => state.novel);
  const setNovel = useSettings(state => state.setNovel);
  const { palette } = useNovelTheme();

  useEffect(() => () => stopSpeech(), []);

  // The sample paragraph is in the interface language, and is read in that language's voice.
  const listen = () => {
    stopSpeech();
    speak(t(SAMPLE_PARAGRAPH), { language: localeTag(), rate: novel.ttsRate, pitch: novel.ttsPitch }).catch(() =>
      toast(t(TTS_UNSUPPORTED)),
    );
  };

  const reset = async () => {
    const ok = await confirm(
      t('Reset reading settings?'),
      t('Font, text size, line spacing, background and voice go back to their defaults.'),
      { confirmText: t('Reset'), destructive: true },
    );
    if (ok) {
      setNovel(DEFAULT_NOVEL_SETTINGS);
      setNovelTheme(resolveNovelTheme(DEFAULT_NOVEL_SETTINGS.theme));
      toast(t('Reading settings reset'));
    }
  };

  return (
    <Screen>
      <Header title={t('Novel reading settings|header')} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.preview, { backgroundColor: palette.bg, borderColor: palette.border }]}>
          <Text style={[font.overline, { color: palette.muted }]}>{t('Preview')}</Text>
          <Text style={novelTextStyle(novel, palette)}>{t(SAMPLE_PARAGRAPH)}</Text>
        </View>
        <NovelSettingsForm />
        <View style={styles.actions}>
          <Button title={t('Try the voice')} icon={Volume2} variant="secondary" onPress={listen} />
          <Button title={t('Reset to defaults')} icon={RotateCcw} variant="secondary" onPress={reset} />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.lg, paddingBottom: space.xl * 2, gap: space.lg },
  preview: {
    marginHorizontal: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: space.sm,
  },
  actions: { marginHorizontal: space.md, gap: space.sm },
});
