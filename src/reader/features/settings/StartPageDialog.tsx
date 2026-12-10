import { useEffect, useState } from 'react';

import { Dialog } from '../../components/Sheet';
import { Globe } from '../../components/icons';
import { TextField, toast } from '../../components/ui';
import { t } from '../../i18n';
import { ensureScheme, looksLikeUrl } from '../../lib/url';

export function StartPageDialog({
  visible,
  url,
  onClose,
  onSave,
}: {
  visible: boolean;
  url: string;
  onClose: () => void;
  onSave: (url: string) => void;
}) {
  const [value, setValue] = useState('');

  useEffect(() => {
    if (visible) {
      setValue(url);
    }
  }, [visible, url]);

  const save = () => {
    const target = value.trim();
    if (!looksLikeUrl(target)) {
      toast(t('Invalid web address'));
      return;
    }
    onSave(ensureScheme(target));
    onClose();
  };

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={t('Custom page')}
      message={t('This page opens every time the app starts.')}
      actions={[
        { label: t('Cancel'), onPress: onClose },
        { label: t('Save'), variant: 'primary', onPress: save, disabled: !value.trim() },
      ]}
    >
      <TextField
        icon={Globe}
        value={value}
        onChangeText={setValue}
        onClear={() => setValue('')}
        placeholder="https://…"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        keyboardType="url"
        returnKeyType="done"
        selectTextOnFocus
        onSubmitEditing={save}
      />
    </Dialog>
  );
}
