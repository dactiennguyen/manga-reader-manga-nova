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
  Newspaper,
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
import { msg, t } from '../../i18n';
import { displayUrl } from '../../lib/url';
import { useBrowser, type QuickAccessItem } from '../../store/useBrowser';
import { HOME_WIDGET_LIMITS, useSettings, type HomeWidget, type HomeWidgetId } from '../../store/useSettings';
import { font, space, useTheme } from '../../theme';
import { Favicon } from '../../components/Favicon';
import { ShortcutDialog } from './ShortcutDialog';

const WIDGET_INFO: Record<HomeWidgetId, { title: string; icon: LucideIcon }> = {
  quickAccess: { title: msg('Quick access'), icon: Zap },
  continueReading: { title: msg('Continue reading'), icon: History },
  sourceFeed: { title: msg('Latest updates on a site'), icon: Newspaper },
  mediaSites: { title: msg('Saved story sites'), icon: Globe },
  mangaBookmarks: { title: msg('Saved manga'), icon: BookOpen },
  novelBookmarks: { title: msg('Saved novels'), icon: ScrollText },
  webBookmarks: { title: msg('Bookmarked pages'), icon: Bookmark },
};

/** Home and a new browser tab show the same start page, so there is one list. */
const WIDGET_GROUPS: { title: string; footer: string; ids: readonly HomeWidgetId[] }[] = [
  {
    title: msg('Start page'),
    footer: msg(
      'Shown on the Home tab and every new browser tab, in this order. Continue reading only shows when you have a story in progress.',
    ),
    ids: ['continueReading', 'mediaSites', 'sourceFeed', 'mangaBookmarks', 'novelBookmarks', 'webBookmarks', 'quickAccess'],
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
    const ok = await confirm(
      t('Restore defaults'),
      t('The order, on/off state, collapsed state and number of items of each widget go back to the defaults.'),
      { confirmText: t('Restore') },
    );
    if (ok) {
      resetHomeWidgets();
      toast(t('Default widgets restored'));
    }
  };

  const resetShortcuts = async () => {
    const ok = await confirm(t('Restore default shortcuts'), t("Shortcuts you've added or edited will be replaced."), {
      confirmText: t('Restore'),
      destructive: true,
    });
    if (ok) {
      resetQuickAccess();
      toast(t('Default shortcuts restored'));
    }
  };

  const removeShortcut = async (item: QuickAccessItem) => {
    const ok = await confirm(t('Delete shortcut'), t('Remove “{title}” from Quick access?', { title: item.title }), {
      confirmText: t('Delete'),
      destructive: true,
    });
    if (ok) {
      removeQuickAccess(item.id);
    }
  };

  return (
    <Screen>
      <Header title={t('Customize home page')} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {WIDGET_GROUPS.map(group => {
          const list = homeWidgets.filter(w => group.ids.includes(w.id));
          return (
            <Section key={group.title} title={t(group.title)} footer={t(group.footer)}>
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
          title={t('Restore default widgets')}
          icon={RotateCcw}
          variant="ghost"
          onPress={resetWidgets}
          style={styles.inlineButton}
        />

        <Section
          title={t('Quick access shortcuts')}
          footer={t('Shortcuts to web pages, shown in Quick access when you turn that section on above.')}
        >
          {quickAccess.length === 0 && (
            <Text style={[font.body, styles.emptyText, { color: c.muted }]}>{t('No shortcuts yet.')}</Text>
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
                      accessibilityLabel={t('Edit {title}', { title: item.title })}
                    />
                    <IconButton
                      icon={Trash2}
                      size={18}
                      color={c.muted}
                      onPress={() => removeShortcut(item)}
                      accessibilityLabel={t('Delete {title}', { title: item.title })}
                    />
                  </View>
                }
              />
            </View>
          ))}
          <Divider />
          <ListItem title={t('Add shortcut')} icon={Plus} iconColor={c.accent} onPress={() => setEditing('new')} />
        </Section>
        <Button
          title={t('Restore default shortcuts')}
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
  const title = t(info.title);
  const Icon = info.icon;
  return (
    <View style={styles.widget}>
      <View style={styles.widgetHead}>
        <Icon size={20} color={widget.enabled ? c.accent : c.muted} />
        <Text style={[font.body, styles.flex, { color: c.text }]} numberOfLines={2}>
          {title}
        </Text>
        <StudioSwitch value={widget.enabled} onValueChange={onToggle} label={t('Show {title}', { title })} />
      </View>
      <View style={[styles.widgetLimit, !widget.enabled && styles.dimmed]} pointerEvents={widget.enabled ? 'auto' : 'none'}>
        <Stepper value={widget.limit} min={MIN_ITEMS} max={MAX_ITEMS} step={ITEM_STEP} onChange={onLimit} />
        <Text style={[font.caption, styles.flex, { color: c.muted }]}>{t('items')}</Text>
        <IconButton
          icon={ChevronUp}
          size={20}
          disabled={first}
          onPress={() => onMove(-1)}
          accessibilityLabel={t('Move {title} up', { title })}
        />
        <IconButton
          icon={ChevronDown}
          size={20}
          disabled={last}
          onPress={() => onMove(1)}
          accessibilityLabel={t('Move {title} down', { title })}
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
