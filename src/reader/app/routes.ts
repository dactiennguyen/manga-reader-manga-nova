import { useNavigation, type NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import type { EngineId, Genre } from '../sources/types';
import { skipAddonPrompt } from '../features/browser/addonPromptSkip';
import { useBrowser } from '../store/useBrowser';

/** The four screens in the Dock. Their names also stay in RootStackParamList, and NavigationContainer has
 * navigationInChildEnabled, so navigate('History') from any screen still lands on the tab. */
export type TabParamList = {
  Home: undefined;
  Bookmarks: { tab?: 'media' | 'web' | 'sites' } | undefined;
  History: { tab?: 'reading' | 'web' } | undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<TabParamList> | undefined;
  Home: undefined;
  /** The web browser: a full screen above the Dock, opened from Home or from any "open in browser" action.
   * focus opens it with the address field ready to type in. */
  Browser: { focus?: boolean } | undefined;
  Tabs: undefined;
  Bookmarks: { tab?: 'media' | 'web' | 'sites' } | undefined;
  History: { tab?: 'reading' | 'web' } | undefined;
  Downloads: { tab?: 'chapters' | 'pages' | 'files' } | undefined;
  /** "Nguồn": the site list, or the addon list with tab 'addons'. */
  Addons: { engine?: EngineId; tab?: 'sites' | 'addons' } | undefined;
  AddonDetail: { uid: string };
  AddSite: { url?: string; engine?: EngineId } | undefined;
  SourceSettings: { sourceId: string };
  Catalog: { sourceId: string; query?: string; genre?: Genre };
  MangaSearch: { query?: string } | undefined;
  MangaDetail: { sourceId: string; url: string; title?: string; cover?: string };
  Reader: { sourceId: string; mangaUrl: string; chapterUrl: string; page?: number };
  NovelReader: { sourceId: string; mangaUrl: string; chapterUrl: string; paragraph?: number };
  ReadingStats: undefined;
  Settings: undefined;
  ViewerSettings: undefined;
  NovelSettings: undefined;
  AdblockSettings: undefined;
  CustomizeHomepage: undefined;
  BackupRestore: undefined;
  ClearData: undefined;
  About: undefined;
  ViewSource: { url: string };
  SavedPage: { id: string };
  QRScanner: undefined;
  Verify: { url: string };
};

export type AppNavigation = NativeStackNavigationProp<RootStackParamList>;

export function useAppNavigation(): AppNavigation {
  return useNavigation<AppNavigation>();
}

export function openInBrowser(
  navigation: AppNavigation,
  url: string,
  options: { newTab?: boolean; original?: boolean } = {},
): void {
  if (options.original) {
    skipAddonPrompt(url);
  }
  useBrowser.getState().openUrl(url, { newTab: options.newTab ?? true });
  backToBrowser(navigation);
}

/** Shows the browser: goes back to it when it is open below, or opens it above the Dock. */
export function backToBrowser(navigation: AppNavigation): void {
  if (navigation.getState()?.routes.some(route => route.name === 'Browser')) {
    navigation.popTo('Browser');
  } else {
    navigation.push('Browser');
  }
}
