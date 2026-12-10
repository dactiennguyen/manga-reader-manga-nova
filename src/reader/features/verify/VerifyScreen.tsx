import { useRoute, type RouteProp } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import type { RootStackParamList } from '../../app/routes';
import { useAppNavigation } from '../../app/routes';
import { Check, RotateCw } from '../../components/icons';
import { Header, IconButton, Screen } from '../../components/ui';
import { WebView, type WebViewMessageEvent, type WebViewRef } from '../../components/WebView';
import { t } from '../../i18n';
import { getHost } from '../../lib/url';
import { useBrowser } from '../../store/useBrowser';
import { font, space, useTheme } from '../../theme';


const PROBE = `
(function () {
  var html = document.documentElement ? document.documentElement.innerHTML.slice(0, 20000) : '';
  var challenge = /cf-browser-verification|cf_chl_opt|challenge-platform|ddos-guard/.test(html)
    || /^(Just a moment|Attention Required)/i.test(document.title || '');
  window.ReactNativeWebView.postMessage(JSON.stringify({
    ua: navigator.userAgent,
    challenge: challenge
  }));
})();
true;
`;

export function VerifyScreen() {
  const { c } = useTheme();
  const navigation = useAppNavigation();
  const { url } = useRoute<RouteProp<RootStackParamList, 'Verify'>>().params;
  const webRef = useRef<WebViewRef>(null);
  const [passed, setPassed] = useState(false);
  const [loading, setLoading] = useState(true);
  const setUserAgent = useBrowser(s => s.setUserAgent);

  useEffect(() => {
    if (!passed) {
      return;
    }
    const timer = setTimeout(() => navigation.goBack(), 900);
    return () => clearTimeout(timer);
  }, [passed, navigation]);

  const onMessage = (event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data) as { ua?: string; challenge?: boolean };
      if (data.ua) {
        setUserAgent(data.ua);
      }
      if (data.challenge === false) {
        setPassed(true);
      }
    } catch {
    }
  };

  return (
    <Screen>
      <Header
        title={t('Verify site')}
        subtitle={getHost(url)}
        right={
          <>
            <IconButton icon={RotateCw} onPress={() => webRef.current?.reload()} accessibilityLabel={t('Reload')} />
            <IconButton icon={Check} onPress={() => navigation.goBack()} accessibilityLabel={t('Done')} />
          </>
        }
      />
      <View style={[styles.banner, { backgroundColor: passed ? c.success : c.accentSoft }]}>
        {loading && !passed && <ActivityIndicator size="small" color={c.accent} />}
        <Text style={[font.caption, styles.bannerText, { color: passed ? c.onAccent : c.text }]}>
          {passed
            ? t('Verified, going back…')
            : t('Complete the site check (if there is one). This screen closes by itself when the page has loaded.')}
        </Text>
      </View>
      <WebView
        ref={webRef}
        source={{ uri: url }}
        style={styles.flex}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        onLoadStart={() => setLoading(true)}
        onLoadEnd={() => {
          setLoading(false);
          webRef.current?.injectJavaScript(PROBE);
        }}
        onMessage={onMessage}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  bannerText: { flex: 1 },
});
