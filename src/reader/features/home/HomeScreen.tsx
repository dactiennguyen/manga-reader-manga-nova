import { Pressable, StyleSheet, Text, View } from 'react-native';

import { openInBrowser, useAppNavigation } from '../../app/routes';
import { TabCountButton } from '../../components/AddressBarParts';
import { useDockList } from '../../components/ContextDock';
import { Globe, Puzzle } from '../../components/icons';
import { Header, IconButton, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { useBrowser } from '../../store/useBrowser';
import { font, radius, space, useTheme } from '../../theme';
import { HomePage } from '../browser/HomePage';

/**
 * The first tab is the start page, as in a manga browser: a web address field on top, then the saved sites,
 * the newest stories on one of them, and the shelves. Every site and link opens in the browser or the app's
 * own catalog from here.
 */
export function HomeScreen() {
  const navigation = useAppNavigation();
  const { c } = useTheme();
  // Count the tabs the browser will show: those in the same mode (normal or incognito) as the active tab.
  const tabCount = useBrowser(s => {
    const incognito = !!s.tabs.find(item => item.id === s.activeTabId)?.incognito;
    return s.tabs.reduce((n, item) => (!!item.incognito === incognito ? n + 1 : n), 0);
  });
  const dock = useDockList();

  const openTabs = () => {
    navigation.push('Browser');
    navigation.push('Tabs');
  };

  return (
    <Screen>
      <Header
        title="Manga Nova"
        right={
          <>
            <IconButton
              icon={Puzzle}
              color={c.onAppBar}
              onPress={() => navigation.navigate('Addons', { tab: 'sites' })}
              accessibilityLabel={t('Sources and addons')}
            />
            <TabCountButton count={tabCount} onPress={openTabs} />
          </>
        }
      />
      <View style={[styles.bar, { backgroundColor: c.appBar }]}>
        <Pressable
          onPress={() => navigation.push('Browser', { focus: true })}
          accessibilityRole="search"
          accessibilityLabel={t('Search the web or type an address')}
          android_ripple={{ color: c.border }}
          style={({ pressed }) => [styles.field, { backgroundColor: c.appBarField }, pressed && styles.pressed]}
        >
          <Globe size={20} color={c.textSecondary} />
          <Text numberOfLines={1} style={[font.body, styles.flex, { color: c.muted }]}>
            {t('Search the web or type an address')}
          </Text>
        </Pressable>
      </View>
      <HomePage
        brand={false}
        onOpenUrl={url => openInBrowser(navigation, url)}
        bottomSpace={dock.bottom}
        onScroll={dock.onScroll}
        style={styles.flex}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  bar: { paddingHorizontal: space.lg, paddingBottom: space.md },
  field: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
