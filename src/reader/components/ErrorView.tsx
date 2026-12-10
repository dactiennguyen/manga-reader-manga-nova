import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useRef } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { openInBrowser, useAppNavigation } from '../app/routes';
import { t } from '../i18n';
import { errorMessage, isChallengeError } from '../lib/http';
import { font, space, useTheme } from '../theme';
import { CloudOff, Globe, RotateCw, ShieldAlert } from './icons';
import { Button } from './ui';

export function ErrorView({
  error,
  onRetry,
  url,
  style,
}: {
  error: unknown;
  onRetry?: () => void;
  url?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const navigation = useAppNavigation();
  const challenge = isChallengeError(error);
  const target = url ?? (challenge ? error.url : undefined);
  const Icon = challenge ? ShieldAlert : CloudOff;
  const verifying = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (verifying.current) {
        verifying.current = false;
        onRetry?.();
      }
    }, [onRetry]),
  );

  const verify = () => {
    if (target) {
      verifying.current = true;
      navigation.push('Verify', { url: target });
    }
  };

  return (
    <View style={[styles.root, style]}>
      <View style={[styles.icon, { backgroundColor: challenge ? c.accentSoft : c.dangerSoft }]}>
        <Icon size={30} color={challenge ? c.accent : c.danger} />
      </View>
      <Text style={[font.heading, styles.center, { color: c.text }]}>
        {challenge ? t('Verification needed in the browser') : t("Couldn't load the data")}
      </Text>
      <Text style={[font.body, styles.center, { color: c.muted }]}>
        {challenge
          ? t(
              'The site wants to check that you are not a bot. Tap "Verify", wait for the page to load and the app will try again.',
            )
          : errorMessage(error)}
      </Text>
      <View style={styles.actions}>
        {!!target &&
          (challenge ? (
            <Button title={t('Verify')} icon={ShieldAlert} onPress={verify} />
          ) : (
            <Button
              title={t('Open original page')}
              icon={Globe}
              variant="secondary"
              onPress={() => openInBrowser(navigation, target, { original: true })}
            />
          ))}
        {onRetry && (
          <Button title={t('Retry')} icon={RotateCw} variant={challenge ? 'secondary' : 'primary'} onPress={onRetry} />
        )}
      </View>
    </View>
  );
}

export function useVerify(): (url: string) => void {
  const navigation = useAppNavigation();
  return useCallback((url: string) => navigation.push('Verify', { url }), [navigation]);
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  icon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginTop: space.sm },
});
