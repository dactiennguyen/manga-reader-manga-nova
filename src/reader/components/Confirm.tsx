import { useSyncExternalStore } from 'react';

import { t } from '../i18n';
import { Dialog } from './Sheet';
import { confirmStore } from './ui';

/** Draws the question from confirm() as a Studio dialog. Mounted once, in AppRoot. */
export function ConfirmHost() {
  const current = useSyncExternalStore(confirmStore.subscribe, confirmStore.get);
  return (
    <Dialog
      visible={!!current}
      onClose={() => confirmStore.answer(false)}
      title={current?.title}
      message={current?.message}
      actions={[
        {
          label: current?.options.cancelText ?? t('Cancel'),
          onPress: () => confirmStore.answer(false),
          variant: 'ghost',
        },
        {
          label: current?.options.confirmText ?? 'OK',
          onPress: () => confirmStore.answer(true),
          variant: current?.options.destructive ? 'danger' : 'primary',
        },
      ]}
    />
  );
}
