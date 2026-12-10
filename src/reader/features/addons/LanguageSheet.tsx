import { Sheet } from '../../components/Sheet';
import { Radio } from '../../components/ui';
import { t } from '../../i18n';
import { languageName, SITE_LANGUAGES } from '../../sources';

export function LanguageSheet({
  visible,
  onClose,
  value,
  onSelect,
  title = t('Choose a language'),
  codes,
  allLabel,
}: {
  visible: boolean;
  onClose: () => void;
  value: string;
  onSelect: (code: string) => void;
  title?: string;
  codes?: string[];
  allLabel?: string;
}) {
  const options = codes ?? SITE_LANGUAGES.map(l => l.code);
  const known = !value || options.includes(value);
  const pick = (code: string) => {
    onSelect(code);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {!!allLabel && <Radio selected={!value} label={allLabel} onPress={() => pick('')} />}
      {!known && <Radio selected label={value} description={t('Current language code')} onPress={onClose} />}
      {options.map(code => (
        <Radio
          key={code}
          selected={code === value}
          label={languageName(code)}
          description={code}
          onPress={() => pick(code)}
        />
      ))}
    </Sheet>
  );
}
