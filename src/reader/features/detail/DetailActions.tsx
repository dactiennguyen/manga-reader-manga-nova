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
        accessibilityLabel={bookmarked ? 'Đã lưu bookmark' : 'Thêm vào bookmark'}
        label={bookmarked ? 'Đã lưu' : 'Lưu'}
        style={styles.barItem}
      />
      <ToolButton
        icon={Download}
        disabled={locked || !hasChapters}
        onPress={onDownload}
        accessibilityLabel="Tải chương"
        label="Tải"
        style={styles.barItem}
      />
      <ToolButton
        icon={AutoStories}
        disabled={locked || !hasChapters}
        onPress={onUpdateProgress}
        accessibilityLabel="Cập nhật tiến độ đọc"
        label="Tiến độ"
        style={styles.barItem}
      />
      <ToolButton
        icon={ascending ? ArrowUpNarrowWide : ArrowDownWideNarrow}
        disabled={locked || !hasChapters}
        onPress={onToggleOrder}
        accessibilityLabel={ascending ? 'Xếp chương mới trước' : 'Xếp chương cũ trước'}
        label={ascending ? 'Cũ trước' : 'Mới trước'}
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
      <ListItem icon={Globe} title="Xem trang web gốc" onPress={() => go(onOpenWeb)} />
      <ListItem icon={Share2} title="Chia sẻ" onPress={() => go(onShare)} />
      <ListItem icon={LayoutGrid} title={`Catalog ${sourceName}`} onPress={() => go(onCatalog)} />
      <ListItem icon={Settings2} title="Cài đặt nguồn" onPress={() => go(onSourceSettings)} />
      <Divider />
      <ListItem
        icon={AutoStories}
        title="Cập nhật tiến độ đọc"
        subtitle="Đánh dấu nhiều chương đã đọc hoặc chưa đọc"
        disabled={!hasChapters}
        onPress={() => go(onUpdateProgress)}
      />
      <ListItem
        icon={Search}
        title="Tìm trên nguồn khác"
        subtitle="Tìm truyện này trên các site đã thêm"
        disabled={!mangaTitle}
        onPress={() => go(() => navigation.navigate('MangaSearch', { query: mangaTitle }))}
      />
      <Divider />
      <ListItem icon={Bookmark} title="Bookmark" onPress={() => go(() => navigation.navigate('Bookmarks'))} />
      <ListItem icon={History} title="Lịch sử" onPress={() => go(() => navigation.navigate('History'))} />
      <ListItem icon={Download} title="Tải xuống" onPress={() => go(() => navigation.navigate('Downloads'))} />
      <ListItem icon={Settings} title="Cài đặt" onPress={() => go(() => navigation.navigate('Settings'))} />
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
