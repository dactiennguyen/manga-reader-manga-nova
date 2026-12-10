import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Dialog, Sheet } from '../../components/Sheet';
import { Check, FolderPlus, SquareCheck, SquareDashed, SquareMinus, Trash2 } from '../../components/icons';
import { Button, Divider, TextField, confirm, toast } from '../../components/ui';
import { t, tn } from '../../i18n';
import { useLibrary, type GroupChanges } from '../../store/useLibrary';
import { font, space, useTheme } from '../../theme';

export type CheckState = 'checked' | 'mixed' | 'unchecked';

const CHECK_ICONS = { checked: SquareCheck, mixed: SquareMinus, unchecked: SquareDashed };

export function GroupCheck({ label, state, onPress }: { label: string; state: CheckState; onPress: () => void }) {
  const { c } = useTheme();
  const Icon = CHECK_ICONS[state];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: state === 'mixed' ? 'mixed' : state === 'checked' }}
      android_ripple={{ color: c.border }}
      style={styles.check}
    >
      <Icon size={24} color={state === 'unchecked' ? c.muted : c.accent} />
      <Text numberOfLines={1} style={[font.body, styles.flex, { color: c.text }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function NewGroupField({
  value,
  onChangeText,
  onCreate,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onCreate: () => void;
}) {
  return (
    <View style={styles.create}>
      <TextField
        value={value}
        onChangeText={onChangeText}
        placeholder={t('Create a new group')}
        icon={FolderPlus}
        style={styles.flex}
        returnKeyType="done"
        onSubmitEditing={onCreate}
      />
      <Button title={t('Create')} small disabled={!value.trim()} onPress={onCreate} />
    </View>
  );
}

const nextState = (shown: CheckState, initial: CheckState): CheckState =>
  shown === 'checked' ? 'unchecked' : shown === 'unchecked' && initial === 'mixed' ? 'mixed' : 'checked';

export function GroupSheet({
  visible,
  onClose,
  keys,
  onApply,
}: {
  visible: boolean;
  onClose: () => void;
  keys: string[];
  onApply: (changes: GroupChanges) => void;
}) {
  const { c } = useTheme();
  const groups = useLibrary(s => s.groups);
  const bookmarks = useLibrary(s => s.bookmarks);
  const addGroup = useLibrary(s => s.addGroup);
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const [name, setName] = useState('');

  useEffect(() => {
    if (visible) {
      setName('');
      setChanges({});
    }
  }, [visible]);

  const initial = useMemo(() => {
    const states: Record<string, CheckState> = {};
    for (const group of groups) {
      const count = keys.filter(key => bookmarks[key]?.groups.includes(group)).length;
      states[group] = !count ? 'unchecked' : count === keys.length ? 'checked' : 'mixed';
    }
    return states;
  }, [groups, keys, bookmarks]);

  const shown = (group: string): CheckState =>
    group in changes ? (changes[group] ? 'checked' : 'unchecked') : initial[group];

  const cycle = (group: string) => {
    const next = nextState(shown(group), initial[group]);
    setChanges(current => {
      const updated = { ...current };
      if (next === initial[group]) {
        delete updated[group];
      } else {
        updated[group] = next === 'checked';
      }
      return updated;
    });
  };

  const create = () => {
    const value = name.trim();
    if (!value) {
      return;
    }
    addGroup(value);
    setChanges(current => ({ ...current, [value]: true }));
    setName('');
  };

  const apply = () => {
    const pending = name.trim();
    const add = Object.keys(changes).filter(group => changes[group]);
    const remove = Object.keys(changes).filter(group => !changes[group]);
    if (pending && !add.includes(pending)) {
      add.push(pending);
    }
    onClose();
    if (add.length || remove.length) {
      onApply({ add, remove });
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('Set groups')}
      subtitle={tn(keys.length, '{count} story selected', '{count} stories selected')}
    >
      {groups.map(group => (
        <GroupCheck key={group} label={group} state={shown(group)} onPress={() => cycle(group)} />
      ))}
      {groups.length > 0 && <Divider />}
      <NewGroupField value={name} onChangeText={setName} onCreate={create} />
      <Text style={[font.caption, styles.note, { color: c.muted }]}>{t('Only the groups you change are applied.')}</Text>
      <View style={styles.actions}>
        <Button title={t('Cancel')} variant="secondary" onPress={onClose} style={styles.flex} />
        <Button title={t('Apply')} icon={Check} onPress={apply} style={styles.flex} />
      </View>
    </Sheet>
  );
}

export function NewGroupDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const addGroup = useLibrary(s => s.addGroup);
  const groups = useLibrary(s => s.groups);
  const [name, setName] = useState('');

  useEffect(() => {
    if (visible) {
      setName('');
    }
  }, [visible]);

  const save = () => {
    const value = name.trim();
    if (!value) {
      return;
    }
    if (groups.includes(value)) {
      toast(t('This group already exists'));
      return;
    }
    addGroup(value);
    onClose();
  };

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={t('New group')}
      message={t('Groups split your bookmarks by topic, e.g. “Reading”, “Read later”.')}
      actions={[
        { label: t('Cancel'), onPress: onClose },
        { label: t('Create'), variant: 'primary', onPress: save, disabled: !name.trim() },
      ]}
    >
      <TextField value={name} onChangeText={setName} placeholder={t('Group name')} autoFocus onSubmitEditing={save} />
    </Dialog>
  );
}

export function EditGroupDialog({
  group,
  onClose,
  onRemoved,
}: {
  group: string | null;
  onClose: () => void;
  onRemoved?: (group: string) => void;
}) {
  const renameGroup = useLibrary(s => s.renameGroup);
  const removeGroup = useLibrary(s => s.removeGroup);
  const groups = useLibrary(s => s.groups);
  const [name, setName] = useState('');

  useEffect(() => {
    setName(group ?? '');
  }, [group]);

  const save = () => {
    const value = name.trim();
    if (!group || !value) {
      return;
    }
    if (value !== group && groups.includes(value)) {
      toast(t('A group with this name already exists'));
      return;
    }
    renameGroup(group, value);
    onClose();
  };

  const remove = async () => {
    if (!group) {
      return;
    }
    const ok = await confirm(
      t('Delete group'),
      t('Delete the group “{name}”? Its stories stay in your bookmarks.', { name: group }),
      { confirmText: t('Delete'), destructive: true },
    );
    if (ok) {
      removeGroup(group);
      onClose();
      onRemoved?.(group);
    }
  };

  return (
    <Dialog
      visible={group !== null}
      onClose={onClose}
      title={t('Edit group')}
      actions={[
        { label: t('Cancel'), onPress: onClose },
        { label: t('Save'), variant: 'primary', onPress: save, disabled: !name.trim() },
      ]}
    >
      <TextField value={name} onChangeText={setName} placeholder={t('Group name')} onSubmitEditing={save} />
      <Button title={t('Delete group')} icon={Trash2} variant="danger" small onPress={remove} style={styles.remove} />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: space.lg },
  create: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.lg },
  note: { paddingHorizontal: space.lg },
  actions: { flexDirection: 'row', gap: space.sm, padding: space.lg },
  remove: { alignSelf: 'flex-start' },
});
