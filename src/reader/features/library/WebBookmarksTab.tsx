import Clipboard from '@react-native-clipboard/clipboard';
import { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { openInBrowser, useAppNavigation } from '../../app/routes';
import { Dialog, Sheet } from '../../components/Sheet';
import { Bookmark, Copy, EllipsisVertical, Pencil, SearchX, SquarePlus, Trash2 } from '../../components/icons';
import {
  EmptyState,
  FieldLabel,
  IconButton,
  ListItem,
  SearchField,
  TextField,
  confirm,
  toast,
} from '../../components/ui';
import { t } from '../../i18n';
import { formatDate } from '../../lib/time';
import { displayUrl, ensureScheme, looksLikeUrl } from '../../lib/url';
import { useBrowser, type WebBookmark } from '../../store/useBrowser';
import { font, space, useTheme } from '../../theme';
import { Favicon } from '../../components/Favicon';
import { useDockList } from '../../components/ContextDock';

function WebBookmarkRowBase({
  item,
  onOpen,
  onMenu,
}: {
  item: WebBookmark;
  onOpen: (item: WebBookmark) => void;
  onMenu: (item: WebBookmark) => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => onOpen(item)}
      onLongPress={() => onMenu(item)}
      android_ripple={{ color: c.border }}
      style={styles.row}
    >
      <Favicon url={item.url} size={36} tile />
      <View style={styles.body}>
        <Text numberOfLines={1} style={[font.body, { color: c.text }]}>
          {item.title || displayUrl(item.url)}
        </Text>
        <Text numberOfLines={1} style={[font.caption, { color: c.muted }]}>
          {displayUrl(item.url)}
        </Text>
      </View>
      <IconButton
        icon={EllipsisVertical}
        size={18}
        color={c.muted}
        onPress={() => onMenu(item)}
        accessibilityLabel={t('Options')}
      />
    </Pressable>
  );
}

const WebBookmarkRow = memo(WebBookmarkRowBase);

export function WebBookmarksTab() {
  const dock = useDockList();
  const navigation = useAppNavigation();
  const { webBookmarks, updateWebBookmark, removeWebBookmarks } = useBrowser(
    useShallow(s => ({
      webBookmarks: s.webBookmarks,
      updateWebBookmark: s.updateWebBookmark,
      removeWebBookmarks: s.removeWebBookmarks,
    })),
  );
  const [query, setQuery] = useState('');
  const [menu, setMenu] = useState<WebBookmark | null>(null);
  const [editing, setEditing] = useState<WebBookmark | null>(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? webBookmarks.filter(b => b.title.toLowerCase().includes(q) || b.url.toLowerCase().includes(q))
      : webBookmarks;
  }, [webBookmarks, query]);

  const open = useCallback((item: WebBookmark) => openInBrowser(navigation, item.url), [navigation]);
  const showMenu = useCallback((item: WebBookmark) => setMenu(item), []);

  const startEdit = (item: WebBookmark) => {
    setMenu(null);
    setTitle(item.title);
    setUrl(item.url);
    setEditing(item);
  };

  const saveEdit = () => {
    if (!editing) {
      return;
    }
    if (!looksLikeUrl(url.trim())) {
      toast(t('Invalid web address'));
      return;
    }
    updateWebBookmark(editing.id, { title: title.trim(), url: ensureScheme(url.trim()) });
    setEditing(null);
  };

  const remove = async (item: WebBookmark) => {
    setMenu(null);
    const ok = await confirm(
      t('Delete bookmark'),
      t('Delete “{title}” from bookmarked pages?', { title: item.title || displayUrl(item.url) }),
      { confirmText: t('Delete'), destructive: true },
    );
    if (ok) {
      removeWebBookmarks([item.id]);
    }
  };

  if (!webBookmarks.length) {
    return (
      <EmptyState
        icon={Bookmark}
        title={t('No bookmarked pages yet|library')}
        message={t("You haven't bookmarked any web pages. Open a page in the browser and choose “Bookmark this page” in the menu to save it here.")}
      />
    );
  }

  return (
    <View style={styles.flex}>
      <View style={styles.search}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          onClear={() => setQuery('')}
          placeholder={t('Filter by title or address…')}
        />
      </View>
      {items.length ? (
        <FlatList
          data={items}
          keyExtractor={item => item.id}
          renderItem={({ item }) => <WebBookmarkRow item={item} onOpen={open} onMenu={showMenu} />}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.list, { paddingBottom: dock.bottom }]}
          onScroll={dock.onScroll}
          scrollEventThrottle={16}
        />
      ) : (
        <EmptyState icon={SearchX} title={t('No results|bookmarks')} message={t('Try another keyword.')} />
      )}

      <Sheet
        visible={menu !== null}
        onClose={() => setMenu(null)}
        title={menu?.title || (menu ? displayUrl(menu.url) : undefined)}
        subtitle={menu ? t('Bookmarked on {date}', { date: formatDate(menu.addedAt) }) : undefined}
      >
        {menu && (
          <>
            <ListItem
              title={t('Open in new tab')}
              icon={SquarePlus}
              onPress={() => {
                setMenu(null);
                open(menu);
              }}
            />
            <ListItem title={t('Edit')} icon={Pencil} onPress={() => startEdit(menu)} />
            <ListItem
              title={t('Copy address')}
              icon={Copy}
              onPress={() => {
                Clipboard.setString(menu.url);
                setMenu(null);
                toast(t('Address copied'));
              }}
            />
            <ListItem title={t('Delete')} icon={Trash2} destructive onPress={() => remove(menu)} />
          </>
        )}
      </Sheet>

      <Dialog
        visible={editing !== null}
        onClose={() => setEditing(null)}
        title={t('Edit bookmarked page')}
        actions={[
          { label: t('Cancel'), onPress: () => setEditing(null) },
          { label: t('Save'), variant: 'primary', onPress: saveEdit, disabled: !url.trim() },
        ]}
      >
        <View>
          <FieldLabel>{t('Title')}</FieldLabel>
          <TextField value={title} onChangeText={setTitle} placeholder={t('Page title')} />
          <FieldLabel>{t('Address')}</FieldLabel>
          <TextField
            value={url}
            onChangeText={setUrl}
            placeholder="https://…"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onSubmitEditing={saveEdit}
          />
        </View>
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: { paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xs },
  list: { paddingBottom: space.xl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    minHeight: 62,
  },
  body: { flex: 1, gap: 2 },
});
