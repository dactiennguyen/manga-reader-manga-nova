import { Sheet } from '../../components/Sheet';
import { t } from '../../i18n';
import { NovelSettingsForm } from './NovelSettingsForm';

export function NovelSettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={t('Reading settings')}>
      <NovelSettingsForm />
    </Sheet>
  );
}
