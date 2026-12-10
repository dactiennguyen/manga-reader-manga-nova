import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '../lib/storage';

export type ThemeMode = 'system' | 'light' | 'dark';

/** The interface language. English unless the user picks another one in Settings. */
export type LanguageChoice = 'system' | 'en' | 'vi';

export type SearchEngineId = 'google' | 'bing' | 'duckduckgo' | 'yahoo' | 'yandex';

export type SearchCategory = 'web' | 'manga';

export type SafeSearch = 'strict' | 'moderate' | 'off';

export type StartPage = 'site' | 'home' | 'lastTab' | 'custom';

export type HomeWidgetId =
  | 'quickAccess'
  | 'mediaSites'
  | 'continueReading'
  | 'sourceFeed'
  | 'mangaBookmarks'
  | 'novelBookmarks'
  | 'webBookmarks';

export type HomeWidget = { id: HomeWidgetId; enabled: boolean; limit: number; collapsed?: boolean };

export const HOME_WIDGET_LIMITS = [5, 10, 15, 20] as const;

export const snapWidgetLimit = (limit: number): number =>
  HOME_WIDGET_LIMITS.find(n => n >= limit) ?? HOME_WIDGET_LIMITS[HOME_WIDGET_LIMITS.length - 1];

export type NovelFont =
  | 'system'
  | 'serif'
  | 'Bellota-Regular'
  | 'Charm-Regular'
  | 'Lato-Regular'
  | 'Merriweather-Regular'
  | 'PatrickHand-Regular'
  | 'Quicksand-Regular';

export type NovelTheme = 'light' | 'sepia' | 'dark' | 'black';

export type NovelSettings = {
  font: NovelFont;
  fontSize: number;
  lineHeight: number;
  theme: NovelTheme;
  ttsRate: number;
  ttsPitch: number;
};

export type AppSettings = {
  themeMode: ThemeMode;
  language: LanguageChoice;
  searchEngine: SearchEngineId;
  searchCategory: SearchCategory;
  safeSearch: SafeSearch;
  homeWidgets: HomeWidget[];
  /** The site whose stories fill the Home tab. */
  homeSourceId: string;
  /** The site whose story list opens on launch when `startPage` is `'site'`. */
  startSourceId: string;
  startPage: StartPage;
  startPageUrl: string;
  autoCloseTabs: 'never' | 'day' | 'week' | 'month';
  adblock: boolean;
  trackingProtection: boolean;
  blockPopups: boolean;
  appLinks: 'ask' | 'allow' | 'block';
  disableLongPressMenu: boolean;
  openNativeLinksInNewTab: boolean;
  autoRunAddon: boolean;
  showNsfw: boolean;
  ageConfirmed: boolean;
  libraryLayout: 'grid' | 'list';
  catalogLayout: 'grid' | 'list';
  checkUpdatesOnLaunch: boolean;
  promptBookmark: boolean;
  streakPopup: boolean;
  notifyUpdates: boolean;
  addonRepoUrl: string;
  autoUpdateAddons: boolean;
  hideStatusBar: boolean;
  preventCapture: boolean;
  tourDone: boolean;
  novel: NovelSettings;
};

/** The start page, shared by Home and a new browser tab. Quick access to general websites starts off. */
export const DEFAULT_HOME_WIDGETS: HomeWidget[] = [
  { id: 'continueReading', enabled: true, limit: 10 },
  { id: 'mediaSites', enabled: true, limit: 10 },
  { id: 'sourceFeed', enabled: true, limit: 15 },
  { id: 'mangaBookmarks', enabled: true, limit: 10 },
  { id: 'novelBookmarks', enabled: true, limit: 5 },
  { id: 'webBookmarks', enabled: true, limit: 5 },
  { id: 'quickAccess', enabled: false, limit: 10 },
];

export const DEFAULT_NOVEL_SETTINGS: NovelSettings = {
  font: 'system',
  fontSize: 18,
  lineHeight: 1.6,
  theme: 'light',
  ttsRate: 1,
  ttsPitch: 1,
};

export const DEFAULT_SETTINGS: AppSettings = {
  themeMode: 'system',
  language: 'en',
  searchEngine: 'google',
  searchCategory: 'web',
  safeSearch: 'strict',
  homeWidgets: DEFAULT_HOME_WIDGETS,
  homeSourceId: 'mangadex.org',
  startSourceId: 'mangadex.org',
  startPage: 'site',
  startPageUrl: '',
  autoCloseTabs: 'never',
  adblock: true,
  trackingProtection: true,
  blockPopups: true,
  appLinks: 'ask',
  disableLongPressMenu: false,
  openNativeLinksInNewTab: true,
  autoRunAddon: false,
  showNsfw: false,
  ageConfirmed: false,
  libraryLayout: 'grid',
  catalogLayout: 'grid',
  checkUpdatesOnLaunch: true,
  promptBookmark: true,
  streakPopup: true,
  notifyUpdates: false,
  addonRepoUrl: '',
  autoUpdateAddons: true,
  hideStatusBar: false,
  preventCapture: !__DEV__,
  tourDone: false,
  novel: DEFAULT_NOVEL_SETTINGS,
};

type SettingsActions = {
  set: (patch: Partial<AppSettings>) => void;
  setNovel: (patch: Partial<NovelSettings>) => void;
  updateHomeWidget: (id: HomeWidgetId, patch: Partial<Omit<HomeWidget, 'id'>>) => void;
  /** Swaps a widget with its neighbour; with `within`, the next widget of that group (Home or browser). */
  moveHomeWidget: (id: HomeWidgetId, delta: -1 | 1, within?: readonly HomeWidgetId[]) => void;
  resetHomeWidgets: () => void;
  reset: () => void;
};

export const useSettings = create<AppSettings & SettingsActions>()(
  persist(
    set => ({
      ...DEFAULT_SETTINGS,
      set: patch => set(patch),
      setNovel: patch => set(state => ({ novel: { ...state.novel, ...patch } })),
      updateHomeWidget: (id, patch) =>
        set(state => ({
          homeWidgets: state.homeWidgets.map(w => (w.id === id ? { ...w, ...patch } : w)),
        })),
      moveHomeWidget: (id, delta, within) =>
        set(state => {
          const list = [...state.homeWidgets];
          const from = list.findIndex(w => w.id === id);
          let to = from + delta;
          while (within && to >= 0 && to < list.length && !within.includes(list[to].id)) {
            to += delta;
          }
          if (from < 0 || to < 0 || to >= list.length) {
            return state;
          }
          [list[from], list[to]] = [list[to], list[from]];
          return { homeWidgets: list };
        }),
      resetHomeWidgets: () => set({ homeWidgets: DEFAULT_HOME_WIDGETS }),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'settings',
      storage: persistStorage,
      version: 4,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as { safeSearch?: boolean | SafeSearch; homeWidgets?: HomeWidget[] };
        if (version < 2 && typeof state.safeSearch === 'boolean') {
          state.safeSearch = state.safeSearch ? 'strict' : 'off';
        }
        if (version < 3 && Array.isArray(state.homeWidgets)) {
          state.homeWidgets = state.homeWidgets.map(w => ({ ...w, limit: snapWidgetLimit(w.limit) }));
        }
        if (version < 4 && Array.isArray(state.homeWidgets) && !state.homeWidgets.some(w => w.id === 'sourceFeed')) {
          // The newest stories sit under the saved sites they come from.
          const feed = DEFAULT_HOME_WIDGETS.find(w => w.id === 'sourceFeed')!;
          const at = state.homeWidgets.findIndex(w => w.id === 'mediaSites');
          state.homeWidgets.splice(at < 0 ? state.homeWidgets.length : at + 1, 0, feed);
        }
        return state as AppSettings & SettingsActions;
      },
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<AppSettings>;
        const widgets = saved.homeWidgets ?? current.homeWidgets;
        const missing = DEFAULT_HOME_WIDGETS.filter(d => !widgets.some(w => w.id === d.id));
        return {
          ...current,
          ...saved,
          homeWidgets: [...widgets, ...missing],
          novel: { ...DEFAULT_NOVEL_SETTINGS, ...saved.novel },
        };
      },
    },
  ),
);

/** Manganova never shows adult (18+) content, so this is always false and Settings has no switch for it. */
export const useAllowNsfw = () => false;
