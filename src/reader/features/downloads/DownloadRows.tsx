import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Cover } from '../../components/MangaCard';
import { CircleCheck, Pause, Play, RotateCcw, Trash2 } from '../../components/icons';
import { IconButton, ProgressBar } from '../../components/ui';
import { t, tn } from '../../i18n';
import { formatBytes } from '../../lib/format';
import type { ContentType } from '../../sources/types';
import type { DownloadStatus, DownloadTask } from '../../store/useDownloads';
import { font, radius, space, useTheme, type Palette } from '../../theme';

export type DownloadGroup = {
  mangaKey: string;
  sourceId: string;
  mangaUrl: string;
  title: string;
  cover?: string;
  content: ContentType;
  tasks: DownloadTask[];
  doneCount: number;
  errorCount: number;
  bytes: number;
  progress: number;
  status: DownloadStatus;
  latest: number;
};

export function groupTasks(tasks: DownloadTask[]): DownloadGroup[] {
  const map = new Map<string, DownloadTask[]>();
  for (const task of tasks) {
    const list = map.get(task.mangaKey);
    if (list) {
      list.push(task);
    } else {
      map.set(task.mangaKey, [task]);
    }
  }
  const groups: DownloadGroup[] = [];
  for (const [mangaKey, list] of map) {
    list.sort(
      (a, b) =>
        (a.chapterNumber ?? Number.MAX_SAFE_INTEGER) - (b.chapterNumber ?? Number.MAX_SAFE_INTEGER) ||
        a.createdAt - b.createdAt,
    );
    const has = (status: DownloadStatus) => list.some(task => task.status === status);
    const status: DownloadStatus = has('downloading')
      ? 'downloading'
      : has('queued')
        ? 'queued'
        : has('error')
          ? 'error'
          : has('paused')
            ? 'paused'
            : 'done';
    const first = list[0];
    groups.push({
      mangaKey,
      sourceId: first.sourceId,
      mangaUrl: first.mangaUrl,
      title: first.mangaTitle,
      cover: list.find(task => task.cover)?.cover,
      content: first.content,
      tasks: list,
      doneCount: list.filter(task => task.status === 'done').length,
      errorCount: list.filter(task => task.status === 'error').length,
      bytes: list.reduce((sum, task) => sum + task.bytes, 0),
      progress:
        list.reduce(
          (sum, task) => sum + (task.status === 'done' ? 1 : task.total > 0 ? task.done / task.total : 0),
          0,
        ) / list.length,
      status,
      latest: Math.max(...list.map(task => task.createdAt)),
    });
  }
  return groups.sort((a, b) => b.latest - a.latest);
}

export function isActive(task: DownloadTask): boolean {
  return task.status === 'queued' || task.status === 'downloading';
}

export function isResumable(task: DownloadTask): boolean {
  return task.status === 'paused' || task.status === 'error';
}

function statusColor(status: DownloadStatus, c: Palette): string {
  switch (status) {
    case 'done':
      return c.success;
    case 'downloading':
      return c.accent;
    case 'error':
      return c.danger;
    case 'paused':
      return c.warning;
    default:
      return c.muted;
  }
}

export function groupSummary(group: DownloadGroup): string {
  const total = group.tasks.length;
  switch (group.status) {
    case 'done':
      return tn(total, '{count} chapter downloaded · {size}', '{count} chapters downloaded · {size}', {
        size: formatBytes(group.bytes),
      });
    case 'downloading':
    case 'queued':
      return t('Downloading {done}/{total} chapters…', { done: group.doneCount, total });
    case 'paused':
      return t('Paused · {done}/{total} chapters', { done: group.doneCount, total });
    default:
      return tn(
        group.errorCount,
        '{count} chapter failed · {done}/{total} downloaded',
        '{count} chapters failed · {done}/{total} downloaded',
        { done: group.doneCount, total },
      );
  }
}


const RING = 36;
const RING_STROKE = 3;

function ProgressRing({ value, color, track }: { value: number; color: string; track: string }) {
  const r = (RING - RING_STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  const center = RING / 2;
  return (
    <Svg width={RING} height={RING} style={styles.ring}>
      <Circle cx={center} cy={center} r={r} stroke={track} strokeWidth={RING_STROKE} fill="none" />
      <Circle
        cx={center}
        cy={center}
        r={r}
        stroke={color}
        strokeWidth={RING_STROKE}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${circumference}`}
        strokeDashoffset={circumference * (1 - Math.min(1, Math.max(0, value)))}
        transform={`rotate(-90 ${center} ${center})`}
      />
    </Svg>
  );
}


function DownloadMangaRowBase({
  group,
  headers,
  blur,
  onOpen,
  onLongPress,
  onPause,
  onResume,
}: {
  group: DownloadGroup;
  headers?: Record<string, string>;
  blur?: boolean;
  onOpen: (group: DownloadGroup) => void;
  onLongPress: (group: DownloadGroup) => void;
  onPause: (group: DownloadGroup) => void;
  onResume: (group: DownloadGroup) => void;
}) {
  const { c } = useTheme();
  const active = group.status === 'downloading' || group.status === 'queued';

  let trailing;
  if (group.status === 'done') {
    trailing = (
      <View style={styles.trailing}>
        <CircleCheck size={24} color={c.textSecondary} />
      </View>
    );
  } else if (active) {
    trailing = (
      <Pressable
        onPress={() => onPause(group)}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('Pause, {percent}% downloaded', { percent: Math.round(group.progress * 100) })}
        style={styles.trailing}
      >
        <ProgressRing value={group.progress} color={c.accent} track={c.surfaceAlt} />
        <Pause size={14} color={c.text} fill={c.text} />
      </Pressable>
    );
  } else {
    const error = group.status === 'error';
    trailing = (
      <IconButton
        icon={error ? RotateCcw : Play}
        color={error ? c.danger : c.text}
        onPress={() => onResume(group)}
        accessibilityLabel={error ? t('Retry failed chapters') : t('Resume download')}
      />
    );
  }

  return (
    <Pressable
      onPress={() => onOpen(group)}
      onLongPress={() => onLongPress(group)}
      android_ripple={{ color: c.border }}
      accessibilityHint={t('See downloaded chapters')}
      style={styles.row}
    >
      <Cover uri={group.cover} headers={headers} blur={blur} style={styles.cover} />
      <View style={styles.flex}>
        <Text numberOfLines={2} style={[styles.title, { color: c.text }]}>
          {group.title}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.summary, { color: group.status === 'error' ? c.danger : c.textSecondary }]}
        >
          {groupSummary(group)}
        </Text>
      </View>
      {trailing}
    </Pressable>
  );
}

export const DownloadMangaRow = memo(DownloadMangaRowBase);


function ChapterRowBase({
  task,
  onOpen,
  onPause,
  onResume,
  onRemove,
}: {
  task: DownloadTask;
  onOpen: (task: DownloadTask) => void;
  onPause: (task: DownloadTask) => void;
  onResume: (task: DownloadTask) => void;
  onRemove: (task: DownloadTask) => void;
}) {
  const { c } = useTheme();
  const color = statusColor(task.status, c);
  const pages = task.total > 0 ? `${task.done}/${task.total}` : '';
  const status = {
    queued: t('Queued'),
    downloading: pages ? t('Downloading {pages} pages', { pages }) : t('Getting the page list…'),
    paused: pages ? t('Paused · {pages}', { pages }) : t('Paused|status'),
    done: t('Downloaded · {size}', { size: formatBytes(task.bytes) }),
    error: t('Error'),
  }[task.status];
  const showBar = task.status !== 'done' && task.status !== 'error' && task.total > 0;

  return (
    <Pressable onPress={() => onOpen(task)} android_ripple={{ color: c.border }} style={styles.chapter}>
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[font.body, { color: c.text }]}>
          {task.chapterName}
        </Text>
        <Text numberOfLines={2} style={[font.caption, { color: task.status === 'done' ? c.muted : color }]}>
          {status}
          {task.status === 'error' && task.error ? `: ${task.error}` : ''}
        </Text>
        {showBar && <ProgressBar value={task.done / task.total} color={color} />}
      </View>
      {task.status === 'done' && <CircleCheck size={18} color={c.muted} style={styles.chapterCheck} />}
      {isActive(task) && (
        <IconButton icon={Pause} size={18} onPress={() => onPause(task)} accessibilityLabel={t('Pause')} />
      )}
      {task.status === 'paused' && (
        <IconButton icon={Play} size={18} onPress={() => onResume(task)} accessibilityLabel={t('Resume')} />
      )}
      {task.status === 'error' && (
        <IconButton icon={RotateCcw} size={18} onPress={() => onResume(task)} accessibilityLabel={t('Try again')} />
      )}
      <IconButton
        icon={Trash2}
        size={18}
        color={c.muted}
        onPress={() => onRemove(task)}
        accessibilityLabel={t('Delete chapter')}
      />
    </Pressable>
  );
}

export const ChapterRow = memo(ChapterRowBase);

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 3 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingVertical: space.sm,
  },
  cover: { width: 56, height: 76, borderRadius: radius.sm },
  title: { fontSize: 15, fontFamily: 'Inter-Bold' },
  summary: { fontSize: 14 },
  trailing: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', top: (44 - RING) / 2, left: (44 - RING) / 2 },
  chapter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    paddingVertical: space.sm,
    minHeight: 56,
  },
  chapterCheck: { marginHorizontal: space.xs },
});
