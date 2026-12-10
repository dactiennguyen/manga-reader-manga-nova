import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  AutoStories,
  Bookmark,
  Download,
  Globe,
  History,
  LayoutGrid,
  Search,
  Settings,
  Settings2,
  Share2,
} from '../../components/icons';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppNavigation } from '../../app/routes';
import { Sheet } from '../../components/Sheet';
import type { LucideIcon } from '../../components/icons';
import { Pop } from '../../components/motion';
import { Divider, ListItem } from '../../components/ui';
import { t } from '../../i18n';
import { displayUrl } from '../../lib/url';
import { font, useTheme } from '../../theme';

export function ToolButton({
  icon: Icon,
  onPress,
  filled,
  color,
  disabled,
  accessibilityLabel,
  label,
  style,
}: {
  icon: LucideIcon;
  onPress: () => void;
  filled?: boolean;
  color?: string;
  disabled?: boolean;
  accessibilityLabel: string;
  /** A short caption under the icon, as in a Studio action bar. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const tint = color ?? c.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      android_ripple={{ color: c.border, borderless: true, radius: 24 }}
      style={[styles.tool, disabled && styles.disabled, style]}
    >
      <Pop on={!!filled}>
        <Icon size={label ? 22 : 24} color={tint} fill={filled ? tint : 'none'} />
      </Pop>
      {!!label && (
        <Text numberOfLines={1} style={[font.caption, styles.toolLabel, { color: tint }]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function DetailBottomBar({
  bookmarked,
  ascending,
  locked,
  hasChapters,
  onBookmark,
  onDownload,
  onUpdateProgress,
  onToggleOrder,
}: {
  bookmarked: boolean;
  ascending: boolean;
  locked: boolean;
  hasChapters: boolean;
  onBookmark: () => void;
  onDownload: () => void;
  onUpdateProgress: () => void;
  onToggleOrder: () => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.bar, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: insets.bottom }]}
    >
      <ToolButton
        icon={Bookmark}
        filled={bookmarked}
        color={bookmarked ? c.accent : undefined}
        disabled={locked}
        onPress={onBookmark}
        accessibilityLabel={bookmarked ? t('Bookmarked') : t('Add to bookmarks')}
        label={bookmarked ? t('Saved') : t('Save')}
        style={styles.barItem}
      />
      <ToolButton
        icon={Download}
        disabled={locked || !hasChapters}
        onPress={onDownload}
        accessibilityLabel={t('Download chapters')}
        label={t('Download')}
        style={styles.barItem}
      />
      <ToolButton
        icon={AutoStories}
        disabled={locked || !hasChapters}
        onPress={onUpdateProgress}
        accessibilityLabel={t('Update reading progress')}
        label={t('Progress')}
        style={styles.barItem}
      />
      <ToolButton
        icon={ascending ? ArrowUpNarrowWide : ArrowDownWideNarrow}
        disabled={locked || !hasChapters}
        onPress={onToggleOrder}
        accessibilityLabel={ascending ? t('Show newest chapters first') : t('Show oldest chapters first')}
        label={ascending ? t('Oldest first') : t('Newest first')}
        style={styles.barItem}
      />
    </View>
  );
}

export function DetailMenu({
  visible,
  onClose,
  url,
  sourceName,
  mangaTitle,
  hasChapters,
  onOpenWeb,
  onShare,
  onCatalog,
  onSourceSettings,
  onUpdateProgress,
}: {
  visible: boolean;
  onClose: () => void;
  url: string;
  sourceName: string;
  mangaTitle?: string;
  hasChapters: boolean;
  onOpenWeb: () => void;
  onShare: () => void;
  onCatalog: () => void;
  onSourceSettings: () => void;
  onUpdateProgress: () => void;
}) {
  const navigation = useAppNavigation();
  const go = (action: () => void) => {
    onClose();
    action();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={displayUrl(url)}>
      <ListItem icon={Globe} title={t('View original page')} onPress={() => go(onOpenWeb)} />
      <ListItem icon={Share2} title={t('Share')} onPress={() => go(onShare)} />
      <ListItem icon={LayoutGrid} title={`Catalog ${sourceName}`} onPress={() => go(onCatalog)} />
      <ListItem icon={Settings2} title={t('Source settings')} onPress={() => go(onSourceSettings)} />
      <Divider />
      <ListItem
        icon={AutoStories}
        title={t('Update reading progress')}
        subtitle={t('Mark many chapters as read or unread')}
        disabled={!hasChapters}
        onPress={() => go(onUpdateProgress)}
      />
      <ListItem
        icon={Search}
        title={t('Search other sources')}
        subtitle={t('Find this story on the sites you added')}
        disabled={!mangaTitle}
        onPress={() => go(() => navigation.navigate('MangaSearch', { query: mangaTitle }))}
      />
      <Divider />
      <ListItem icon={Bookmark} title={t('Bookmarks')} onPress={() => go(() => navigation.navigate('Bookmarks'))} />
      <ListItem icon={History} title={t('History')} onPress={() => go(() => navigation.navigate('History'))} />
      <ListItem icon={Download} title={t('Downloads')} onPress={() => go(() => navigation.navigate('Downloads'))} />
      <ListItem icon={Settings} title={t('Settings')} onPress={() => go(() => navigation.navigate('Settings'))} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  tool: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  barItem: { flex: 1, height: 64, gap: 2 },
  toolLabel: { fontFamily: 'Inter-Medium' },
});
