import '../../global.css';

import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type NavigationState,
  type Theme,
} from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { AppState, Linking, StatusBar, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Uniwind, useUniwind } from 'uniwind';

import { t } from '../core/i18n';
import { shownMessage } from '../core/util/errors';
import { copyUriToCache, removeFile, stripFileScheme } from '../native/files';
import { hideSplash, setSystemBarsDarkIcons } from '../native/screen';
import { ReportHost } from '../features/aiReport/ReportHost';
import { isBrushFileAt, openBrushFile } from '../features/brushLibrary/brushFiles';
import { handleWidgetLink } from '../features/home/widgetLink';
import { useWidgetSync } from '../features/home/widgetSync';
import { handleNearbyLink } from '../features/nearby/deepLink';
import { RoomFollower } from '../features/nearby/RoomFollower';
import { usePlannerUpkeep } from '../features/planner/usePlannerUpkeep';
import { syncReminder } from '../features/profile/reminder';
import { navigationRef } from '../state/navigation';
import { appServices } from '../state/services';
import { flushActivity } from '../state/useActivity';
import { flushStats } from '../state/useStats';
import { useAppLocale, useSettings } from '../state/useSettings';
import { lightSystemBars, useDarkScreenFocused } from '../state/useSystemBars';
import { flushStory } from '../state/useStory';
import { Button, ConfirmHost, DOCK_GAP, DOCK_HEIGHT, ErrorBoundary, Text, ToastHost, toast, useColor } from '../ui';
import { boot } from './boot';
import { RootNavigator } from './navigation';

function rootRoute(state: NavigationState | undefined): string | undefined {
  return state?.routes[state.index]?.name;
}

/** A file opened from another app can arrive at launch, before the first screen is up. */
async function navigationReady(): Promise<void> {
  for (let i = 0; i < 50 && !navigationRef.isReady(); i++) {
    await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
  }
}

async function openArchive(url: string | null | undefined): Promise<void> {
  if (!url || !/^(content|file):/.test(url)) {
    return;
  }
  let path: string | null = null;
  try {
    path = await copyUriToCache(url, 'incoming.manganova');
    // A .mnbrush set is JSON, a story is a zip: the content decides, since many apps hand over no file name.
    if (await isBrushFileAt(path)) {
      await navigationReady();
      await openBrushFile(path, navigationRef);
      return;
    }
    const projectId = await appServices().importProject(path);
    if (navigationRef.isReady()) {
      navigationRef.navigate('Project', { projectId });
    }
    toast(t('Story imported'));
  } catch (error) {
    toast(shownMessage(error, t("This file can't be read.")));
  } finally {
    if (path) {
      removeFile(path).catch(() => undefined);
    }
    // iOS copies a file opened from another app into Documents/Inbox and leaves it there.
    if (url.startsWith('file://') && url.includes('/Documents/Inbox/')) {
      removeFile(stripFileScheme(url)).catch(() => undefined);
    }
  }
}

/**
 * The last link or file the app acted on, for as long as the process lives. The launch link is read again
 * whenever the shell mounts (after Android recreates the activity, for one), and must not import the same
 * file or join the same room a second time.
 */
let lastHandledUrl: string | null = null;

/** manganova:// links (the home screen widget, room QR codes, mangaka cards) first; anything else is a file to import. */
function openUrl(url: string | null | undefined): void {
  if (!url) {
    return;
  }
  lastHandledUrl = url;
  if (!handleWidgetLink(url, navigationRef) && !handleNearbyLink(url, navigationRef)) {
    openArchive(url);
  }
}

function openInitialUrl(url: string | null | undefined): void {
  if (url && url !== lastHandledUrl) {
    openUrl(url);
  }
}

function useBoot() {
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    boot().then(
      () => setState('ready'),
      error => {
        console.error(error);
        setState('failed');
        hideSplash();
      },
    );
  }, [attempt]);
  return {
    state,
    retry: () => {
      setState('loading');
      setAttempt(n => n + 1);
    },
  };
}

function useThemeMode() {
  const mode = useSettings(s => s.themeMode);
  useEffect(() => {
    Uniwind.setTheme(mode);
  }, [mode]);
}

function Shell() {
  const locale = useAppLocale();
  useWidgetSync(locale);
  usePlannerUpkeep();
  const { theme } = useUniwind();
  const dark = theme === 'dark';
  const [route, setRoute] = useState<string | undefined>();
  const dockShown = route === 'Tabs';
  // The canvas, the screens built on it and lesson practice stay dark in both themes (useDarkSystemBars),
  // so the system bars follow them. Info.plist sets UIViewControllerBasedStatusBarAppearance to false, so on
  // iOS this StatusBar is what decides, not react-native-screens.
  const darkScreen = useDarkScreenFocused();
  const darkBars = lightSystemBars(dark, darkScreen);
  const bg = useColor('bg');
  const surface = useColor('surface');
  const text = useColor('text');
  const accent = useColor('accent');
  const divider = useColor('divider');

  const navigationTheme = useMemo<Theme>(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: accent, background: bg, card: surface, text, border: divider, notification: accent },
    };
  }, [accent, bg, dark, divider, surface, text]);

  useEffect(() => {
    const flush = AppState.addEventListener('change', next => {
      if (next !== 'active') {
        flushStory();
        flushActivity();
        flushStats();
      }
    });
    Linking.getInitialURL().then(openInitialUrl, () => undefined);
    const link = Linking.addEventListener('url', (event: { url: string }) => {
      openUrl(event.url);
    });
    return () => {
      flush.remove();
      link.remove();
      flushStory();
    };
  }, []);

  useEffect(() => {
    setSystemBarsDarkIcons(!darkBars);
  }, [darkBars]);

  // The reminder text is fixed when it is scheduled, so it is set again in the current language.
  useEffect(() => {
    syncReminder().catch(() => undefined);
  }, [locale]);

  return (
    <>
      <StatusBar barStyle={darkBars ? 'light-content' : 'dark-content'} animated />
      <NavigationContainer
        ref={navigationRef}
        theme={navigationTheme}
        onReady={() => {
          setRoute(rootRoute(navigationRef.getRootState()));
          hideSplash();
        }}
        onStateChange={state => setRoute(rootRoute(state))}
      >
        {/* The key redraws every screen when the language changes. The navigation state lives in the container. */}
        <RootNavigator key={locale} />
      </NavigationContainer>
      <RoomFollower navigationRef={navigationRef} />
      {/* A dark screen paints to the bottom edge itself: a light strip there would break it. */}
      {darkScreen ? null : <NavBarBacking />}
      <ToastHost bottomOffset={dockShown ? DOCK_HEIGHT + DOCK_GAP : 0} />
      <ConfirmHost />
      <ReportHost />
    </>
  );
}

/** Pages scroll under the system bar, and three-button navigation would vanish against white paper. */
function NavBarBacking() {
  const { bottom } = useSafeAreaInsets();
  return <View pointerEvents="none" className="absolute inset-x-0 bottom-0 bg-bg" style={{ height: bottom }} />;
}

export function AppRoot() {
  const { state, retry } = useBoot();
  useThemeMode();
  return (
    <GestureHandlerRootView className="flex-1 bg-bg">
      <SafeAreaProvider>
        <KeyboardProvider>
          <ErrorBoundary>
            {state === 'ready' ? (
              <Shell />
            ) : state === 'failed' ? (
              <View className="flex-1 items-center justify-center gap-3 p-6">
                <Text variant="title" className="text-center">
                  {t("Couldn't open your stories")}
                </Text>
                <Text tone="secondary" className="text-center">
                  {t('Your data was not changed.')}
                </Text>
                <Button title={t('Try again')} onPress={retry} />
              </View>
            ) : null}
          </ErrorBoundary>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
