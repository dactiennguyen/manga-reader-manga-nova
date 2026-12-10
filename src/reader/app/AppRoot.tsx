import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  useNavigationContainerRef,
  type NavigationState,
  type Theme,
} from '@react-navigation/native';
import { useEffect, useMemo, useRef } from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Uniwind } from 'uniwind';

import { AppLovinService } from '../../native/AppLovinService';
import { checkForOtaUpdate } from '../../native/otaUpdate';
import { ToastHost } from '../../ui/Toast';
import { DOCK_GAP, DOCK_HEIGHT } from '../../ui/tokens';
import { hideSplash } from '../../native/screen';
import { ADDON_CHECK_KEY, checkAddonUpdates } from '../addons/updater';
import { ConfirmHost } from '../components/Confirm';
import { ContextDock, setDockRoute, useDockShown } from '../components/ContextDock';
import { toast } from '../components/ui';
import { startDownloader } from '../features/downloads/downloader';
import { applyUpdateSchedule } from '../features/library/backgroundUpdates';
import { checkLibraryUpdates } from '../features/library/updates';
import { StreakCelebration } from '../features/stats/StreakCelebration';
import { setWebUserAgent } from '../lib/http';
import { setSecureScreen } from '../lib/screen';
import { storage } from '../lib/storage';
import { DAY_MS } from '../lib/time';
import { sameUrl } from '../lib/url';
import { configureSources } from '../sources/runtime';
import { t, useReaderLocale } from '../i18n';
import { useBrowser } from '../store/useBrowser';
import { useLibrary } from '../store/useLibrary';
import { useSettings } from '../store/useSettings';
import { resolveStartSource } from '../store/useSources';
import { useTheme } from '../theme';
import { RootNavigator } from './navigation';
import type { RootStackParamList } from './routes';

const LAST_UPDATE_CHECK = 'updates:lastRun';
const UPDATE_CHECK_INTERVAL = 6 * 60 * 60 * 1000;

const TAB_MAX_AGE = { never: 0, day: DAY_MS, week: 7 * DAY_MS, month: 30 * DAY_MS } as const;

function openStartPage(url: string) {
  const browser = useBrowser.getState();
  const existing = browser.tabs.find(tab => !tab.incognito && sameUrl(tab.url || tab.request.url, url));
  if (existing) {
    browser.activateTab(existing.id);
    browser.showHome(existing.id, false);
    return;
  }
  const active = browser.tabs.find(tab => tab.id === browser.activeTabId);
  browser.openUrl(url, { newTab: !!(active?.url || active?.request.url) });
}

function useBootstrap() {
  useEffect(() => {
    // Manganova's native splash stays up until JS hides it.
    hideSplash();
    if (!__DEV__) {
      // Same OTA channel as Manganova: a newer bundle downloads in the background and runs from the next launch.
      checkForOtaUpdate();
    }
    startDownloader();
    // Ads start off the boot path. Without AppLovin keys for this platform this does nothing.
    AppLovinService.initialize();

    let secure: boolean | undefined;
    let notify: boolean | undefined;
    const applySettings = () => {
      const s = useSettings.getState();
      // Manganova never shows adult (18+) sources or titles, whatever the stored settings say.
      configureSources({ allowNsfw: false });
      if (s.notifyUpdates !== notify) {
        notify = s.notifyUpdates;
        applyUpdateSchedule(notify);
      }
      if (s.preventCapture !== secure) {
        secure = s.preventCapture;
        setSecureScreen(secure);
      }
    };
    applySettings();
    const unsubscribeSettings = useSettings.subscribe(applySettings);
    setWebUserAgent(useBrowser.getState().userAgent);
    const unsubscribeBrowser = useBrowser.subscribe(state => setWebUserAgent(state.userAgent));

    const { autoCloseTabs, checkUpdatesOnLaunch, startPage, startPageUrl } = useSettings.getState();
    if (autoCloseTabs !== 'never') {
      useBrowser.getState().closeTabsOlderThan(TAB_MAX_AGE[autoCloseTabs]);
    }
    if (startPage === 'custom' && startPageUrl) {
      openStartPage(startPageUrl);
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    const lastRun = storage.getNumber(LAST_UPDATE_CHECK) ?? 0;
    const hasBookmarks = Object.keys(useLibrary.getState().bookmarks).length > 0;
    if (checkUpdatesOnLaunch && hasBookmarks && Date.now() - lastRun > UPDATE_CHECK_INTERVAL) {
      storage.set(LAST_UPDATE_CHECK, Date.now());
      timers.push(setTimeout(() => checkLibraryUpdates(), 4000));
    }

    const { addonRepoUrl, autoUpdateAddons } = useSettings.getState();
    const lastAddonCheck = storage.getNumber(ADDON_CHECK_KEY) ?? 0;
    if (autoUpdateAddons && addonRepoUrl && Date.now() - lastAddonCheck > DAY_MS) {
      timers.push(
        setTimeout(() => {
          storage.set(ADDON_CHECK_KEY, Date.now());
          checkAddonUpdates(addonRepoUrl)
            .then(report => {
              if (report.installed.length) {
                toast(t('Addons updated: {names}', { names: report.installed.map(a => a.label).join(', ') }));
              }
            })
            .catch(() => {});
        }, 6000),
      );
    }

    return () => {
      timers.forEach(clearTimeout);
      unsubscribeSettings();
      unsubscribeBrowser();
    };
  }, []);
}

export function AppRoot() {
  const { c, dark } = useTheme();
  // Shared Studio components (the Dock) read Uniwind's theme, so it follows the reader's own setting. Pass
  // 'system' through as is: a fixed 'light' would also pin useColorScheme() and the app could never go dark.
  const themeMode = useSettings(s => s.themeMode);
  useEffect(() => {
    Uniwind.setTheme(themeMode);
  }, [themeMode]);
  const hideStatusBar = useSettings(s => s.hideStatusBar);
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  // A new language redraws every screen: the container is keyed on it and comes back on the same stack.
  const locale = useReaderLocale();
  const navigationState = useRef<NavigationState | undefined>(undefined);
  const started = useRef(false);
  // Snackbars sit above the Dock wherever it shows, and at the bottom everywhere else.
  const dockShown = useDockShown();
  useBootstrap();

  const navigationTheme = useMemo<Theme>(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: c.accent,
        background: c.bg,
        card: c.surface,
        text: c.text,
        border: c.border,
        notification: c.accent,
      },
    };
  }, [c, dark]);

  return (
    <SafeAreaProvider>
      <StatusBar barStyle={dark ? 'light-content' : 'dark-content'} hidden={hideStatusBar} />
      <NavigationContainer
        key={locale}
        ref={navigationRef}
        theme={navigationTheme}
        initialState={navigationState.current}
        navigationInChildEnabled
        onReady={() => {
          setDockRoute(navigationRef.getCurrentRoute()?.key);
          if (started.current) {
            return;
          }
          started.current = true;
          // A site's story list opens over Home, so Back lands on Home. The last tab and a custom page
          // start in the browser; Home stays on Home.
          const { startPage, startSourceId } = useSettings.getState();
          if (startPage === 'site') {
            const source = resolveStartSource(startSourceId);
            if (source) {
              navigationRef.navigate('Catalog', { sourceId: source.id });
            }
          } else if (startPage !== 'home') {
            navigationRef.navigate('Browser');
          }
        }}
        onStateChange={state => {
          navigationState.current = state;
          setDockRoute(navigationRef.getCurrentRoute()?.key);
        }}
      >
        <RootNavigator />
      </NavigationContainer>
      <ContextDock />
      <StreakCelebration navigation={navigationRef} />
      <ToastHost bottomOffset={dockShown ? DOCK_HEIGHT + DOCK_GAP : 0} />
      <ConfirmHost />
    </SafeAreaProvider>
  );
}
