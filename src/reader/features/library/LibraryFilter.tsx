import { Bookmark, BookOpen, FolderPlus, Globe, ScrollText, Zap, type LucideIcon } from '../../components/icons';
import { Chip, ChipRow } from '../../components/ui';
import { msg, t } from '../../i18n';

export type BookmarkView = 'manga' | 'novel' | 'web' | 'sites' | 'quick';

export type GroupFilter = string | null;

const LIBRARY_OPTIONS: { value: BookmarkView; label: string; icon: LucideIcon }[] = [
  { value: 'manga', label: msg('Manga'), icon: BookOpen },
  { value: 'novel', label: msg('Novel'), icon: ScrollText },
  { value: 'sites', label: msg('Sites'), icon: Globe },
  { value: 'web', label: msg('Web pages'), icon: Bookmark },
  { value: 'quick', label: msg('Quick access'), icon: Zap },
];

/** The library's sections as a row of chips, like the status filter in Manganova's Library. */
export function LibraryChips({ view, onChange }: { view: BookmarkView; onChange: (view: BookmarkView) => void }) {
  return (
    <ChipRow>
      {LIBRARY_OPTIONS.map(option => (
        <Chip
          key={option.value}
          label={t(option.label)}
          icon={option.icon}
          selected={option.value === view}
          onPress={() => option.value !== view && onChange(option.value)}
        />
      ))}
    </ChipRow>
  );
}

/** Groups of saved stories: "All", "No group", each group (hold to rename), then a new group. */
export function GroupChips({ groups }: { groups: LibraryGroups }) {
  return (
    <ChipRow>
      <Chip label={t('All')} count={groups.total} selected={groups.active === null} onPress={() => groups.onSelect(null)} />
      {groups.names.map(name => (
        <Chip
          key={name}
          label={name}
          count={groups.counts[name] ?? 0}
          selected={groups.active === name}
          onPress={() => groups.onSelect(name)}
          onLongPress={() => groups.onEdit(name)}
        />
      ))}
      {groups.names.length > 0 && (
        <Chip
          label={t('No group')}
          count={groups.counts[''] ?? 0}
          selected={groups.active === ''}
          onPress={() => groups.onSelect('')}
        />
      )}
      <Chip label={t('New group')} icon={FolderPlus} onPress={groups.onNew} />
    </ChipRow>
  );
}

export type LibraryGroups = {
  names: string[];
  counts: Record<string, number>;
  total: number;
  active: GroupFilter;
  onSelect: (group: GroupFilter) => void;
  onEdit: (group: string) => void;
  onNew: () => void;
};
