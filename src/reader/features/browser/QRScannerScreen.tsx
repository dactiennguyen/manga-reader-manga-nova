import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, PermissionsAndroid, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Shared with Manganova so the APK ships one camera library (react-native-vision-camera).
// eslint-disable-next-line no-restricted-imports
import { ScanCamera, useBackCamera } from '../../../features/nearby/scan/ScanCamera';
import { openInBrowser, useAppNavigation } from '../../app/routes';
import { ArrowLeft, CameraOff } from '../../components/icons';
import { EmptyState, Header, IconButton, LoadingView, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { ensureScheme, looksLikeUrl } from '../../lib/url';
import { useSettings } from '../../store/useSettings';
import { font, radius, space } from '../../theme';
import { buildSearchUrl } from './searchEngines';

type Permission = 'checking' | 'granted' | 'denied';

const ON_CAMERA = '#FFFFFF';
const CAMERA_SHADE = 'rgba(0, 0, 0, 0.55)';
const CAMERA_BG = '#000000';

async function checkCamera(request: boolean): Promise<Permission> {
  if (Platform.OS !== 'android') {
    return 'granted';
  }
  const permission = PermissionsAndroid.PERMISSIONS.CAMERA;
  if (await PermissionsAndroid.check(permission)) {
    return 'granted';
  }
  if (!request) {
    return 'denied';
  }
  const result = await PermissionsAndroid.request(permission, {
    title: t('Allow camera access'),
    message: t('The app needs camera access to scan QR codes.'),
    buttonPositive: t('Allow'),
    buttonNegative: t('No'),
  });
  return result === PermissionsAndroid.RESULTS.GRANTED ? 'granted' : 'denied';
}

export function QRScannerScreen() {
  const navigation = useAppNavigation();
  const insets = useSafeAreaInsets();
  const isFocused = useIsFocused();
  const [permission, setPermission] = useState<Permission>('checking');
  const device = useBackCamera();
  const handled = useRef(false);

  useEffect(() => {
    let cancelled = false;
    checkCamera(true)
      .then(result => !cancelled && setPermission(result))
      .catch(() => !cancelled && setPermission('denied'));
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') {
        checkCamera(false)
          .then(result => !cancelled && result === 'granted' && setPermission('granted'))
          .catch(() => {});
      }
    });
    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, []);

  const onRead = useCallback(
    (value: string | undefined) => {
      const text = value?.trim();
      if (!text || handled.current) {
        return;
      }
      handled.current = true;
      if (/^https?:\/\//i.test(text) || looksLikeUrl(text)) {
        openInBrowser(navigation, ensureScheme(text));
        return;
      }
      const { searchEngine, safeSearch } = useSettings.getState();
      openInBrowser(navigation, buildSearchUrl(searchEngine, text, safeSearch));
    },
    [navigation],
  );

  if (permission !== 'granted') {
    return (
      <Screen>
        <Header title={t('Scan QR code')} />
        {permission === 'checking' ? (
          <LoadingView />
        ) : (
          <EmptyState
            icon={CameraOff}
            title={t('Camera access is needed to scan QR codes')}
            message={t('Allow camera access for the app in your device settings, then come back.')}
            action={{ label: t('Open settings'), onPress: () => Linking.openSettings().catch(() => {}) }}
          />
        )}
      </Screen>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: CAMERA_BG }]}>
      {isFocused && device && (
        // The camera is Manganova's own scanner (react-native-vision-camera), so the app ships one camera library.
        <ScanCamera device={device} active={isFocused} onCode={onRead} />
      )}
      <View style={[styles.top, { paddingTop: insets.top + space.xs, backgroundColor: CAMERA_SHADE }]}>
        <IconButton
          icon={ArrowLeft}
          color={ON_CAMERA}
          onPress={() => navigation.goBack()}
          accessibilityLabel={t('Back')}
        />
        <Text style={[font.heading, styles.flex, { color: ON_CAMERA }]}>{t('Scan QR code')}</Text>
      </View>
      <View style={[styles.bottom, { paddingBottom: insets.bottom + space.xl }]}>
        <View style={[styles.hint, { backgroundColor: CAMERA_SHADE }]}>
          <Text style={[font.body, { color: ON_CAMERA }]}>{t('Place the code inside the frame')}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.xs,
    paddingBottom: space.xs,
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  hint: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill },
});
