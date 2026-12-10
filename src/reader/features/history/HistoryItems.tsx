import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Cover } from '../../components/MangaCard';
import { X } from '../../components/icons';
import { IconButton } from '../../components/ui';
import { t } from '../../i18n';
import { displayUrl } from '../../lib/url';
import { formatTime } from '../../lib/time';
import { useProgress } from '../../store/progress';
import type { ReadingEntry, WebEntry } from '../../store/useHistory';
import { font, radius, space, useTheme } from '../../theme';
import { Favicon } from '../../components/Favicon';

function ReadingHistoryItemBase({
  entry,
  headers,
  blur,
  onOpen,
  onOpenDetail,
  onRemove,
}: {
  entry: ReadingEntry;
  headers?: Record<string, string>;
  blur?: boolean;
  onOpen: (entry: ReadingEntry) => void;
  onOpenDetail: (entry: ReadingEntry) => void;
  onRemove: (entry: ReadingEntry) => void;
}) {
  const { c } = useTheme();
  const progress = useProgress(entry.key);
  const last = progress.last?.chapterUrl === entry.chapterUrl ? progress.last : undefined;
  const at = last ? `${last.page + 1}${last.total ? `/${last.total}` : ''}` : '';
  const position = last
    ? entry.content === 'novel'
      ? t('Paragraph {at}', { at })
      : t('Page {at}', { at })
    : undefined;

  return (
    <Pressable
      onPress={() => onOpen(entry)}
      android_ripple={{ color: c.border }}
      accessibilityHint={t('Continue reading this chapter')}
      style={styles.row}
    >
      <Pressable
        onPress={() => onOpenDetail(entry)}
        hitSlop={4}
        accessibilityLabel={t('Open {title}', { title: entry.title })}
      >
        <Cover uri={entry.cover} headers={headers} blur={blur} style={styles.cover} />
      </Pressable>
      <View style={styles.body}>
        <Text numberOfLines={2} style={[styles.title, { color: c.text }]}>
          {entry.title}
        </Text>
        <Text numberOfLines={1} style={[font.caption, { color: c.textSecondary }]}>
          {entry.chapterName}
        </Text>
        <Text style={[font.caption, { color: c.muted }]}>
          {position ? `${position} · ` : ''}
          {formatTime(entry.at)}
        </Text>
      </View>
      <IconButton
        icon={X}
        size={18}
        color={c.muted}
        onPress={() => onRemove(entry)}
        accessibilityLabel={t('Remove {title} from history', { title: entry.title })}
      />
    </Pressable>
  );
}

export const ReadingHistoryItem = memo(ReadingHistoryItemBase);

function WebHistoryItemBase({
  entry,
  onOpen,
  onRemove,
}: {
  entry: WebEntry;
  onOpen: (entry: WebEntry) => void;
  onRemove: (entry: WebEntry) => void;
}) {
  const { c } = useTheme();
  const short = displayUrl(entry.url);
  return (
    <Pressable onPress={() => onOpen(entry)} android_ripple={{ color: c.border }} style={styles.webRow}>
      <Favicon url={entry.url} size={34} tile />
      <View style={styles.body}>
        <Text numberOfLines={1} style={[font.body, { color: c.text }]}>
          {entry.title || short}
        </Text>
        <Text numberOfLines={1} style={[font.caption, { color: c.muted }]}>
          {formatTime(entry.at)} · {short}
        </Text>
      </View>
      <IconButton
        icon={X}
        size={18}
        color={c.muted}
        onPress={() => onRemove(entry)}
        accessibilityLabel={t('Remove from history')}
      />
    </Pressable>
  );
}

export const WebHistoryItem = memo(WebHistoryItemBase);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingVertical: space.sm,
  },
  webRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    minHeight: 60,
  },
  cover: { width: 52, height: 72, borderRadius: radius.sm },
  title: { fontSize: 15, fontFamily: 'Inter-Bold' },
  body: { flex: 1, gap: 2 },
});
