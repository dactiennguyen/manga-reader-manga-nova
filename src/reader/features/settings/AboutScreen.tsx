import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { BookOpen, Globe, Lock, Puzzle, Scale, Type } from '../../components/icons';
import { Divider, Header, ListItem, Screen, Section } from '../../components/ui';
import { t } from '../../i18n';
import { font, radius, space, useTheme } from '../../theme';
import packageJson from '../../../../package.json';

const FONTS = ['Bellota', 'Charm', 'Lato', 'Merriweather', 'Patrick Hand', 'Quicksand'];

const LIBRARIES: { name: string; license: string }[] = [
  { name: 'React Native', license: 'MIT' },
  { name: 'React Navigation', license: 'MIT' },
  { name: 'react-native-webview', license: 'MIT' },
  { name: 'Zustand', license: 'MIT' },
  { name: 'react-native-mmkv', license: 'MIT' },
  { name: 'FlashList', license: 'MIT' },
  { name: 'cheerio', license: 'MIT' },
  { name: 'Phosphor Icons', license: 'MIT' },
  { name: '@dr.pogodin/react-native-fs', license: 'MIT' },
  { name: '@react-native-documents/picker', license: 'MIT' },
  { name: 'react-native-cookie-manager', license: 'MIT' },
  { name: 'react-native-vision-camera', license: 'MIT' },
  { name: '@react-native-clipboard/clipboard', license: 'MIT' },
];

export function AboutScreen() {
  const { c } = useTheme();
  return (
    <Screen>
      <Header title={t('About')} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={[styles.logo, { backgroundColor: c.primaryContainer }]}>
            <BookOpen size={36} color={c.onPrimaryContainer} />
          </View>
          <Text style={[font.title, { color: c.text }]}>Manga Nova</Text>
          <Text style={[font.caption, { color: c.muted }]}>
            {t('Version {version}', { version: packageJson.version })}
          </Text>
        </View>

        <Section title={t('How the app works')}>
          <Paragraph icon={<Globe size={20} color={c.accent} />}>
            {t('The app is a web browser. You open any story site just as you would in a regular browser.')}
          </Paragraph>
          <Divider inset={52} />
          <Paragraph icon={<Puzzle size={20} color={c.accent} />}>
            {t(
              "For sites added to addons, the addon reads that site's own content (story lists, chapters, images) and shows it again in the app's clean layout, with bookmarks, history, chapter downloads and reading stats.",
            )}
          </Paragraph>
        </Section>

        <Section title={t('Content')}>
          <Paragraph>
            {t(
              "The app doesn't own, store or distribute any story content. All content belongs to the source sites and the copyright holders; the app only shows what those sites publish openly on the web. Please support the authors and official publishers when you can.",
            )}
          </Paragraph>
        </Section>

        <Section title={t('Privacy')}>
          <Paragraph icon={<Lock size={20} color={c.success} />}>
            {t(
              "The app shows an ad from time to time when you move on to the next chapter. The ad network (AppLovin) may use your device's advertising ID; the app itself uses no analytics. Bookmarks, history, settings and downloaded chapters are only stored on your device — use Backup & restore to move them to another device.",
            )}
          </Paragraph>
        </Section>

        <Section
          title={t('Font licenses')}
          footer={t("The full license text is in FONT-LICENSES.txt, in the app's font folder.")}
        >
          <ListItem
            title={FONTS.join(', ')}
            subtitle={t('SIL Open Font License 1.1 — used in the novel reader')}
            icon={Type}
            titleLines={2}
          />
        </Section>

        <Section title={t('Open source libraries')}>
          {LIBRARIES.map((lib, index) => (
            <View key={lib.name}>
              {index > 0 && <Divider inset={52} />}
              <ListItem
                title={lib.name}
                icon={Scale}
                right={<Text style={[font.caption, { color: c.muted }]}>{lib.license}</Text>}
              />
            </View>
          ))}
        </Section>
      </ScrollView>
    </Screen>
  );
}

function Paragraph({ icon, children }: { icon?: ReactNode; children: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.paragraph}>
      {icon}
      <Text style={[font.body, styles.paragraphText, { color: c.textSecondary }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: space.lg, gap: space.xl },
  hero: { alignItems: 'center', gap: space.xs, paddingVertical: space.md },
  logo: {
    width: 76,
    height: 76,
    borderRadius: radius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  paragraph: { flexDirection: 'row', gap: space.md + 2, padding: space.lg },
  paragraphText: { flex: 1, lineHeight: 22 },
});
