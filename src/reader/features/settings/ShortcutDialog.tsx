import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Dialog } from '../../components/Sheet';
import { FieldLabel, TextField, toast } from '../../components/ui';
import { t } from '../../i18n';
import { ensureScheme, getHost, looksLikeUrl } from '../../lib/url';
import { useBrowser, type QuickAccessItem } from '../../store/useBrowser';

export function ShortcutDialog({
  visible,
  item,
  onClose,
}: {
  visible: boolean;
  item?: QuickAccessItem;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');

  useEffect(() => {
    if (visible) {
      setTitle(item?.title ?? '');
      setUrl(item?.url ?? '');
    }
  }, [visible, item]);

  const save = () => {
    const target = url.trim();
    if (!looksLikeUrl(target)) {
      toast(t('Invalid web address'));
      return;
    }
    const fixed = ensureScheme(target);
    const value = { title: title.trim() || getHost(fixed) || fixed, url: fixed };
    const store = useBrowser.getState();
    if (item) {
      store.updateQuickAccess(item.id, value);
    } else {
      store.addQuickAccess(value);
    }
    onClose();
  };

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={item ? t('Edit shortcut') : t('Add shortcut')}
      actions={[
        { label: t('Cancel'), onPress: onClose },
        { label: t('Save'), variant: 'primary', onPress: save, disabled: !url.trim() },
      ]}
    >
      <View>
        <FieldLabel>{t('Name')}</FieldLabel>
        <TextField value={title} onChangeText={setTitle} placeholder={t('e.g. MangaDex')} autoFocus={!item} />
        <FieldLabel>{t('Address')}</FieldLabel>
        <TextField
          value={url}
          onChangeText={setUrl}
          placeholder="https://…"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onSubmitEditing={save}
        />
      </View>
    </Dialog>
  );
}
