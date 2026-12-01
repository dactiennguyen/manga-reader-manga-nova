import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAppNavigation } from '../../app/routes';
import { BarChart3, Download, Globe, Puzzle, Search, type LucideIcon } from '../../components/icons';
import { Header, Screen } from '../../components/ui';
import { useSettings, type HomeWidget } from '../../store/useSettings';
import { font, radius, space, useTheme } from '../../theme';
import { BookmarksWidget, ContinueReadingWidget, MediaSitesWidget } from '../browser/HomeWidgets';

type Shortcut = { label: string; icon: LucideIcon; route: 'Browser' | 'Addons' | 'Downloads' | 'ReadingStats' };

const SHORTCUTS: Shortcut[] = [
  { label: 'Trình duyệt', icon: Globe, route: 'Browser' },
  { label: 'Nguồn', icon: Puzzle, route: 'Addons' },
  { label: 'Tải xuống', icon: Download, route: 'Downloads' },
  { label: 'Thống kê', icon: BarChart3, route: 'ReadingStats' },
];

/** The widgets about stories. Web shortcuts and web bookmarks stay on the browser's start page. */
const STORY_WIDGETS = new Set<HomeWidget['id']>(['continueReading', 'mediaSites', 'mangaBookmarks', 'novelBookmarks']);

/** The first tab: search, the main places, then the story widgets in the order set in "Tuỳ chỉnh trang chủ". */
export function HomeScreen() {
  const { c } = useTheme();
  const navigation = useAppNavigation();
  const widgets = useSettings(s => s.homeWidgets);

  const renderWidget = (widget: HomeWidget) => {
    switch (widget.id) {
      case 'continueReading':
        return <ContinueReadingWidget key={widget.id} widget={widget} />;
      case 'mediaSites':
        return <MediaSitesWidget key={widget.id} widget={widget} />;
      case 'mangaBookmarks':
        return <BookmarksWidget key={widget.id} widget={widget} content="manga" />;
      case 'novelBookmarks':
        return <BookmarksWidget key={widget.id} widget={widget} content="novel" />;
      default:
        return null;
    }
  };

  const open = (route: Shortcut['route']) => {
    switch (route) {
      case 'Browser':
        navigation.push('Browser');
        return;
      case 'Addons':
        navigation.navigate('Addons');
        return;
      case 'Downloads':
        navigation.navigate('Downloads');
        return;
      case 'ReadingStats':
        navigation.navigate('ReadingStats');
    }
  };

  return (
    <Screen>
      <Header title="Manganova" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable
          onPress={() => navigation.navigate('MangaSearch')}
          accessibilityRole="button"
          accessibilityLabel="Tìm truyện trên mọi nguồn"
          android_ripple={{ color: c.border }}
          style={({ pressed }) => [
            styles.search,
            { backgroundColor: c.surface, borderColor: c.controlBorder },
            pressed && styles.pressed,
          ]}
        >
          <Search size={20} color={c.textSecondary} />
          <Text numberOfLines={1} style={[font.body, styles.flex, { color: c.muted }]}>
            Tìm truyện trên mọi nguồn
          </Text>
        </Pressable>

        <View style={styles.shortcuts}>
          {SHORTCUTS.map(item => (
            <Pressable
              key={item.route}
              onPress={() => open(item.route)}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              android_ripple={{ color: c.border }}
              style={({ pressed }) => [styles.shortcut, { backgroundColor: c.surface }, pressed && styles.pressed]}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: c.accentSoft }]}>
                <item.icon size={22} color={c.accent} />
              </View>
              <Text numberOfLines={1} style={[font.caption, styles.shortcutLabel, { color: c.text }]}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {widgets.filter(w => w.enabled && STORY_WIDGETS.has(w.id)).map(renderWidget)}

        <Pressable
          onPress={() => navigation.navigate('CustomizeHomepage')}
          accessibilityRole="button"
          hitSlop={4}
          style={({ pressed }) => [styles.customize, pressed && styles.pressed]}
        >
          <Text style={[font.label, { color: c.accent }]}>Tuỳ chỉnh trang chủ</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  content: { paddingTop: space.sm, paddingBottom: space.xl, gap: space.xl },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 52,
    marginHorizontal: space.lg,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  shortcuts: { flexDirection: 'row', gap: space.sm, marginHorizontal: space.lg, marginTop: -space.sm },
  shortcut: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
    paddingHorizontal: space.xs,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  shortcutIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  shortcutLabel: { fontFamily: 'Inter-Medium', textAlign: 'center' },
  customize: { alignSelf: 'center', minHeight: 48, justifyContent: 'center', paddingHorizontal: space.lg },
});
