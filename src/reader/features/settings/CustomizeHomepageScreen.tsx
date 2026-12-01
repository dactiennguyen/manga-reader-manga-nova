import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import {
  BookOpen,
  Bookmark,
  ChevronDown,
  ChevronUp,
  Globe,
  History,
  Pencil,
  Plus,
  RotateCcw,
  ScrollText,
  Trash2,
  Zap,
  type LucideIcon,
} from '../../components/icons';
import {
  Button,
  Divider,
  Header,
  IconButton,
  ListItem,
  Screen,
  Section,
  Stepper,
  StudioSwitch,
  confirm,
  toast,
} from '../../components/ui';
import { displayUrl } from '../../lib/url';
import { useBrowser, type QuickAccessItem } from '../../store/useBrowser';
import { HOME_WIDGET_LIMITS, useSettings, type HomeWidget, type HomeWidgetId } from '../../store/useSettings';
import { font, space, useTheme } from '../../theme';
import { Favicon } from '../../components/Favicon';
import { ShortcutDialog } from './ShortcutDialog';

const WIDGET_INFO: Record<HomeWidgetId, { title: string; icon: LucideIcon }> = {
  quickAccess: { title: 'Truy cập nhanh', icon: Zap },
  continueReading: { title: 'Đọc tiếp', icon: History },
  mediaSites: { title: 'Site truyện đã lưu', icon: Globe },
  mangaBookmarks: { title: 'Truyện tranh đã lưu', icon: BookOpen },
  novelBookmarks: { title: 'Tiểu thuyết đã lưu', icon: ScrollText },
  webBookmarks: { title: 'Trang đã đánh dấu', icon: Bookmark },
};

/** Home shows the story widgets; the browser's start page shows the web ones (and the saved sites). */
const WIDGET_GROUPS: { title: string; footer: string; ids: readonly HomeWidgetId[] }[] = [
  {
    title: 'Trang chủ',
    footer: 'Các mục trên tab Trang chủ, theo thứ tự này.',
    ids: ['continueReading', 'mediaSites', 'mangaBookmarks', 'novelBookmarks'],
  },
  // Saved sites also show on the browser's start page, with the setting above: listing them twice would let a
  // move in one group reorder the other.
  {
    title: 'Trang bắt đầu của trình duyệt',
    footer: 'Hiện khi mở trình duyệt hoặc tab mới, cùng Site truyện đã lưu theo cài đặt ở trên.',
    ids: ['quickAccess', 'webBookmarks'],
  },
];

const MIN_ITEMS = HOME_WIDGET_LIMITS[0];
const MAX_ITEMS = HOME_WIDGET_LIMITS[HOME_WIDGET_LIMITS.length - 1];
const ITEM_STEP = 5;

export function CustomizeHomepageScreen() {
  const { c } = useTheme();
  const { homeWidgets, updateHomeWidget, moveHomeWidget, resetHomeWidgets } = useSettings(
    useShallow(s => ({
      homeWidgets: s.homeWidgets,
      updateHomeWidget: s.updateHomeWidget,
      moveHomeWidget: s.moveHomeWidget,
      resetHomeWidgets: s.resetHomeWidgets,
    })),
  );
  const { quickAccess, removeQuickAccess, resetQuickAccess } = useBrowser(
    useShallow(s => ({
      quickAccess: s.quickAccess,
      removeQuickAccess: s.removeQuickAccess,
      resetQuickAccess: s.resetQuickAccess,
    })),
  );
  const [editing, setEditing] = useState<QuickAccessItem | 'new' | null>(null);

  const resetWidgets = async () => {
    const ok = await confirm('Khôi phục mặc định', 'Thứ tự, trạng thái bật/tắt, thu gọn và số mục của widget sẽ về mặc định.', {
      confirmText: 'Khôi phục',
    });
    if (ok) {
      resetHomeWidgets();
      toast('Đã khôi phục widget mặc định');
    }
  };

  const resetShortcuts = async () => {
    const ok = await confirm('Khôi phục lối tắt mặc định', 'Các lối tắt bạn đã thêm hoặc sửa sẽ bị thay thế.', {
      confirmText: 'Khôi phục',
      destructive: true,
    });
    if (ok) {
      resetQuickAccess();
      toast('Đã khôi phục lối tắt mặc định');
    }
  };

  const removeShortcut = async (item: QuickAccessItem) => {
    const ok = await confirm('Xoá lối tắt', `Xoá “${item.title}” khỏi Truy cập nhanh?`, {
      confirmText: 'Xoá',
      destructive: true,
    });
    if (ok) {
      removeQuickAccess(item.id);
    }
  };

  return (
    <Screen>
      <Header title="Tuỳ chỉnh trang chủ" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {WIDGET_GROUPS.map(group => {
          const list = homeWidgets.filter(w => group.ids.includes(w.id));
          return (
            <Section key={group.title} title={group.title} footer={group.footer}>
              {list.map((widget, index) => (
                <View key={widget.id}>
                  {index > 0 && <Divider />}
                  <WidgetRow
                    widget={widget}
                    first={index === 0}
                    last={index === list.length - 1}
                    onToggle={enabled => updateHomeWidget(widget.id, { enabled })}
                    onLimit={limit => updateHomeWidget(widget.id, { limit })}
                    onMove={delta => moveHomeWidget(widget.id, delta, group.ids)}
                  />
                </View>
              ))}
            </Section>
          );
        })}
        <Button
          title="Khôi phục widget mặc định"
          icon={RotateCcw}
          variant="ghost"
          onPress={resetWidgets}
          style={styles.inlineButton}
        />

        <Section title="Lối tắt Truy cập nhanh" footer="Lối tắt hiện trên trang bắt đầu của trình duyệt.">
          {quickAccess.length === 0 && (
            <Text style={[font.body, styles.emptyText, { color: c.muted }]}>Chưa có lối tắt nào.</Text>
          )}
          {quickAccess.map((item, index) => (
            <View key={item.id}>
              {index > 0 && <Divider inset={64} />}
              <ListItem
                title={item.title}
                subtitle={displayUrl(item.url)}
                left={<Favicon url={item.url} size={34} tile />}
                onPress={() => setEditing(item)}
                right={
                  <View style={styles.rowActions}>
                    <IconButton
                      icon={Pencil}
                      size={18}
                      color={c.muted}
                      onPress={() => setEditing(item)}
                      accessibilityLabel={`Sửa ${item.title}`}
                    />
                    <IconButton
                      icon={Trash2}
                      size={18}
                      color={c.muted}
                      onPress={() => removeShortcut(item)}
                      accessibilityLabel={`Xoá ${item.title}`}
                    />
                  </View>
                }
              />
            </View>
          ))}
          <Divider />
          <ListItem title="Thêm lối tắt" icon={Plus} iconColor={c.accent} onPress={() => setEditing('new')} />
        </Section>
        <Button
          title="Khôi phục lối tắt mặc định"
          icon={RotateCcw}
          variant="ghost"
          onPress={resetShortcuts}
          style={styles.inlineButton}
        />
      </ScrollView>

      <ShortcutDialog
        visible={editing !== null}
        item={editing === 'new' || editing === null ? undefined : editing}
        onClose={() => setEditing(null)}
      />
    </Screen>
  );
}

function WidgetRow({
  widget,
  first,
  last,
  onToggle,
  onLimit,
  onMove,
}: {
  widget: HomeWidget;
  first: boolean;
  last: boolean;
  onToggle: (enabled: boolean) => void;
  onLimit: (limit: number) => void;
  onMove: (delta: -1 | 1) => void;
}) {
  const { c } = useTheme();
  const info = WIDGET_INFO[widget.id];
  const Icon = info.icon;
  return (
    <View style={styles.widget}>
      <View style={styles.widgetHead}>
        <Icon size={20} color={widget.enabled ? c.accent : c.muted} />
        <Text style={[font.body, styles.flex, { color: c.text }]} numberOfLines={2}>
          {info.title}
        </Text>
        <StudioSwitch value={widget.enabled} onValueChange={onToggle} label={`Hiện ${info.title}`} />
      </View>
      <View style={[styles.widgetLimit, !widget.enabled && styles.dimmed]} pointerEvents={widget.enabled ? 'auto' : 'none'}>
        <Stepper value={widget.limit} min={MIN_ITEMS} max={MAX_ITEMS} step={ITEM_STEP} onChange={onLimit} />
        <Text style={[font.caption, styles.flex, { color: c.muted }]}>mục</Text>
        <IconButton
          icon={ChevronUp}
          size={20}
          disabled={first}
          onPress={() => onMove(-1)}
          accessibilityLabel={`Đưa ${info.title} lên`}
        />
        <IconButton
          icon={ChevronDown}
          size={20}
          disabled={last}
          onPress={() => onMove(1)}
          accessibilityLabel={`Đưa ${info.title} xuống`}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: space.lg, gap: space.lg },
  flex: { flex: 1 },
  widget: { paddingHorizontal: space.lg, paddingVertical: space.sm, gap: space.xs },
  widgetHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  widgetLimit: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: 28 },
  dimmed: { opacity: 0.4 },
  rowActions: { flexDirection: 'row' },
  inlineButton: { alignSelf: 'center', marginTop: -space.xs },
  emptyText: { padding: space.lg },
});
