import { StyleSheet, Text, View } from 'react-native';

import { Dialog } from '../../components/Sheet';
import { ShieldAlert } from '../../components/icons';
import { t } from '../../i18n';
import { useSettings } from '../../store/useSettings';
import { font, useTheme } from '../../theme';

export function AdultContentDialog({
  visible,
  onClose,
  onConfirmed,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirmed?: () => void;
}) {
  const { c } = useTheme();
  const set = useSettings(s => s.set);

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      actions={[
        { label: t("I'm under 18"), variant: 'secondary', onPress: onClose },
        {
          label: t("I'm 18 or older"),
          variant: 'primary',
          onPress: () => {
            set({ ageConfirmed: true, showNsfw: true });
            onClose();
            onConfirmed?.();
          },
        },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: c.dangerSoft }]}>
        <ShieldAlert size={26} color={c.danger} />
      </View>
      <Text style={[font.heading, { color: c.text }]}>{t('Sensitive content')}</Text>
      <Text style={[font.body, { color: c.textSecondary }]}>
        {t('By continuing, you confirm that you are 18 or older, or an adult under the law where you live.')}
      </Text>
      <Text style={[font.caption, { color: c.muted }]}>
        {t("If you're under 18, please leave this section. You can turn off 18+ content at any time in Settings.")}
      </Text>
    </Dialog>
  );
}

const styles = StyleSheet.create({
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
