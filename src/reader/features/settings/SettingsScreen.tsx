import { CachesDirectoryPath } from '@dr.pogodin/react-native-fs';
import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { useAppNavigation } from '../../app/routes';
import {
  ALargeSmall,
  AppWindow,
  ArrowLeftRight,
  Ban,
  Bell,
  BookmarkPlus,
  BookOpen,
  CircleHelp,
  Contrast,
  DatabaseBackup,
  BarChart3,
  Download,
  Eraser,
  EyeOff,
  Flame,
  GalleryVertical,
  Globe,
  House,
  Image,
  Info,
  Languages,
  LayoutGrid,
  MousePointerClick,
  Palette,
  PanelTop,
  Puzzle,
  RefreshCw,
  Rocket,
  ScreenShareOff,
  Search,
  SeparatorHorizontal,
  Settings2,
  ShieldBan,
  ShieldCheck,
  Smartphone,
  SquareArrowOutUpRight,
  Timer,
  Type,
  Zap,
} from '../../components/icons';
import { Divider, Header, ListItem, Screen, Section, Stepper, SwitchRow, toast } from '../../components/ui';
import { msg, READER_LOCALE_NAME, READER_LOCALES, t, type LanguageChoice } from '../../i18n';
import { formatBytes } from '../../lib/format';
import { useReaderSettings, type ViewMode } from '../../store/useReaderSettings';
import { useSettings, type AppSettings, type SafeSearch, type SearchEngineId } from '../../store/useSettings';
import { hasEngine } from '../../sources';
import { resolveStartSource, useSources } from '../../store/useSources';
import { font, space, useTheme } from '../../theme';
import packageJson from '../../../../package.json';
import { backgroundUpdatesSupported, ensureNotificationPermission } from '../library/backgroundUpdates';
import {
  FONT_SIZE_RANGE,
  NOVEL_FONTS,
  NOVEL_THEME_ORDER,
  NOVEL_THEMES,
  setNovelTheme,
  useNovelTheme,
  type NovelThemeId,
} from '../novel/novelThemes';
import { DIRECTION_OPTIONS, VIEW_MODE_HINTS, VIEW_MODE_NAMES, VIEW_MODE_OPTIONS } from '../reader/viewerPrefs';
import { folderSize } from './ClearDataScreen';
import { OptionSheet, SelectRow, type Option } from './OptionSheet';
import { StartPageDialog } from './StartPageDialog';
import { useDockList } from '../../components/ContextDock';

const THEME_OPTIONS: Option<AppSettings['themeMode']>[] = [
  { value: 'system', label: msg('System default') },
  { value: 'light', label: msg('Light') },
  { value: 'dark', label: msg('Dark') },
];

const START_PAGE_OPTIONS: Option<AppSettings['startPage']>[] = [
  { value: 'site', label: msg('Story site'), description: msg('Go straight to the story list of a saved site') },
  { value: 'home', label: msg('Home'), description: msg("Open the app's home page with its widgets") },
  { value: 'lastTab', label: msg('Last tab'), description: msg('Reopen the page you were on last time') },
  { value: 'custom', label: msg('Custom page'), description: msg('Open a web page of your choice') },
];

const SEARCH_ENGINE_OPTIONS: Option<SearchEngineId>[] = [
  { value: 'google', label: 'Google' },
  { value: 'bing', label: 'Bing' },
  { value: 'duckduckgo', label: 'DuckDuckGo' },
  { value: 'yahoo', label: 'Yahoo' },
  { value: 'yandex', label: 'Yandex' },
];

const SAFE_SEARCH_OPTIONS: Option<SafeSearch>[] = [
  {
    value: 'strict',
    label: msg('Filter sensitive content'),
    description: msg('Hide sensitive results from search pages'),
  },
  {
    value: 'moderate',
    label: msg('Moderate'),
    description: msg("Blur sensitive results, as the search engine's default does"),
  },
  { value: 'off', label: msg('Show all'), description: msg("Don't filter search results") },
];

const SEARCH_CATEGORY_OPTIONS: Option<AppSettings['searchCategory']>[] = [
  { value: 'web', label: msg('Web'), description: msg('Search with a search engine') },
  { value: 'manga', label: msg('Stories'), description: msg('Search stories in the enabled sources') },
];

const AUTO_CLOSE_OPTIONS: Option<AppSettings['autoCloseTabs']>[] = [
  { value: 'never', label: msg('Never') },
  { value: 'day', label: msg('After 1 day') },
  { value: 'week', label: msg('After 1 week') },
  { value: 'month', label: msg('After 1 month') },
];

const APP_LINK_OPTIONS: Option<AppSettings['appLinks']>[] = [
  { value: 'ask', label: msg('Always ask') },
  { value: 'allow', label: msg('Always allow') },
  { value: 'block', label: msg('Always block') },
];

const LAYOUT_OPTIONS: Option<AppSettings['libraryLayout']>[] = [
  { value: 'grid', label: msg('Grid') },
  { value: 'list', label: msg('List') },
];

const VIEW_MODE_SELECT: Option<ViewMode>[] = VIEW_MODE_OPTIONS.map(o => ({
  value: o.value,
  label: VIEW_MODE_NAMES[o.value],
  description: VIEW_MODE_HINTS[o.value],
}));

const NOVEL_THEME_SELECT: Option<NovelThemeId>[] = NOVEL_THEME_ORDER.map(id => ({
  value: id,
  label: NOVEL_THEMES[id].label,
}));

/** The option lists above hold English marked with msg(); this draws them in the language in use. */
function translated<T extends string | number>(options: readonly Option<T>[]): Option<T>[] {
  return options.map(o => ({ ...o, label: t(o.label), description: o.description && t(o.description) }));
}

export function SettingsScreen() {
  const dock = useDockList();
  const navigation = useAppNavigation();
  const { c } = useTheme();
  const s = useSettings(
    useShallow(state => ({
      language: state.language,
      themeMode: state.themeMode,
      startPage: state.startPage,
      startPageUrl: state.startPageUrl,
      startSourceId: state.startSourceId,
      hideStatusBar: state.hideStatusBar,
      searchEngine: state.searchEngine,
      searchCategory: state.searchCategory,
      safeSearch: state.safeSearch,
      autoCloseTabs: state.autoCloseTabs,
      blockPopups: state.blockPopups,
      appLinks: state.appLinks,
      disableLongPressMenu: state.disableLongPressMenu,
      openNativeLinksInNewTab: state.openNativeLinksInNewTab,
      autoRunAddon: state.autoRunAddon,
      adblock: state.adblock,
      trackingProtection: state.trackingProtection,
      preventCapture: state.preventCapture,
      libraryLayout: state.libraryLayout,
      checkUpdatesOnLaunch: state.checkUpdatesOnLaunch,
      promptBookmark: state.promptBookmark,
      streakPopup: state.streakPopup,
      notifyUpdates: state.notifyUpdates,
      ageConfirmed: state.ageConfirmed,
      novel: state.novel,
      set: state.set,
      setNovel: state.setNovel,
    })),
  );
  const viewer = useReaderSettings(
    useShallow(state => ({
      viewMode: state.viewMode,
      direction: state.direction,
      pageGap: state.pageGap,
      highResImages: state.highResImages,
      set: state.set,
    })),
  );
  const novelTheme = useNovelTheme().id;
  const [startPageDialog, setStartPageDialog] = useState(false);
  const [startSitePicker, setStartSitePicker] = useState(false);
  const startSite = useStartSiteOptions(s.startSourceId);
  const [cacheSize, setCacheSize] = useState<number | null>(null);
  const set = s.set;
  const languageOptions: Option<LanguageChoice>[] = [
    { value: 'system', label: t('System default') },
    ...READER_LOCALES.map(locale => ({ value: locale, label: READER_LOCALE_NAME[locale] })),
  ];

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      folderSize(CachesDirectoryPath).then(size => alive && setCacheSize(size));
      return () => {
        alive = false;
      };
    }, []),
  );

  return (
    <Screen>
      <Header title={t('Settings')} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: dock.bottom }]}
        onScroll={dock.onScroll}
        scrollEventThrottle={16}
      >
        <Section title={t('General')}>
          <SelectRow
            title={t('Language')}
            sheetTitle={t('Choose a language')}
            icon={Languages}
            options={languageOptions}
            value={s.language}
            onChange={language => set({ language })}
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Theme')}
            sheetTitle={t('Choose a theme')}
            icon={Palette}
            options={translated(THEME_OPTIONS)}
            value={s.themeMode}
            onChange={themeMode => set({ themeMode })}
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Open on launch')}
            subtitle={
              s.startPage === 'custom' && s.startPageUrl
                ? s.startPageUrl
                : s.startPage === 'site'
                ? startSite.current
                  ? t('Story site · {name}', { name: startSite.current.name })
                  : t('Story site · no site yet')
                : undefined
            }
            sheetTitle={t('Choose what opens on launch')}
            icon={Rocket}
            options={translated(START_PAGE_OPTIONS)}
            value={s.startPage}
            onChange={startPage => {
              if (startPage === 'custom') {
                setStartPageDialog(true);
                return;
              }
              set({ startPage });
              if (startPage === 'site' && startSite.options.length > 1) {
                setStartSitePicker(true);
              }
            }}
            onReselect={startPage => {
              if (startPage === 'custom') {
                setStartPageDialog(true);
              } else if (startPage === 'site') {
                setStartSitePicker(true);
              }
            }}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Customize home page')}
            subtitle={t('Choose and order the sections on Home')}
            icon={House}
            chevron
            onPress={() => navigation.navigate('CustomizeHomepage')}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Hide status bar')}
            subtitle={t('Applies to the browser and the reader')}
            icon={PanelTop}
            value={s.hideStatusBar}
            onValueChange={hideStatusBar => set({ hideStatusBar })}
          />
        </Section>

        <Section title={t('Reading manga')}>
          <SelectRow
            title={t('Default view mode')}
            icon={GalleryVertical}
            options={translated(VIEW_MODE_SELECT)}
            value={viewer.viewMode}
            onChange={viewMode => viewer.set({ viewMode })}
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Page turn direction')}
            sheetSubtitle={t('Right → left is for Japanese manga: swipe right to turn the page.')}
            icon={ArrowLeftRight}
            options={translated(DIRECTION_OPTIONS)}
            value={viewer.direction}
            onChange={direction => viewer.set({ direction })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Gap between pages')}
            subtitle={t('Add a divider between images in vertical mode')}
            icon={SeparatorHorizontal}
            value={viewer.pageGap}
            onValueChange={pageGap => viewer.set({ pageGap })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('High-resolution images')}
            subtitle={t('Show original images: sharper, but they use more memory')}
            icon={Image}
            value={viewer.highResImages}
            onValueChange={highResImages => viewer.set({ highResImages })}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Viewer settings')}
            subtitle={t('Auto-scroll, tap zones, preloading, screen')}
            icon={BookOpen}
            chevron
            onPress={() => navigation.navigate('ViewerSettings')}
          />
        </Section>

        <Section title={t('Reading novels')}>
          <SelectRow
            title={t('Default font')}
            icon={Type}
            options={translated(NOVEL_FONTS)}
            value={s.novel.font}
            onChange={fontName => s.setNovel({ font: fontName })}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Default font size')}
            icon={ALargeSmall}
            right={
              <Stepper
                value={s.novel.fontSize}
                min={FONT_SIZE_RANGE.min}
                max={FONT_SIZE_RANGE.max}
                onChange={fontSize => s.setNovel({ fontSize })}
              />
            }
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Default background')}
            icon={Contrast}
            options={translated(NOVEL_THEME_SELECT)}
            value={novelTheme}
            onChange={setNovelTheme}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Novel reading settings')}
            subtitle={t('Line spacing, read aloud')}
            icon={Settings2}
            chevron
            onPress={() => navigation.navigate('NovelSettings')}
          />
        </Section>

        <Section title={t('Library')}>
          <SelectRow
            title={t('Default library layout')}
            icon={LayoutGrid}
            options={translated(LAYOUT_OPTIONS)}
            value={s.libraryLayout}
            onChange={libraryLayout => set({ libraryLayout })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Check for new chapters on launch')}
            subtitle={t('Checks bookmarked stories, at most once every 6 hours')}
            icon={RefreshCw}
            value={s.checkUpdatesOnLaunch}
            onValueChange={checkUpdatesOnLaunch => set({ checkUpdatesOnLaunch })}
          />
          {backgroundUpdatesSupported && (
            <>
              <Divider inset={52} />
              <SwitchRow
                title={t('New chapter notifications')}
                subtitle={t(
                  'Checks bookmarked stories in the background about every 6 hours and tells you about new chapters',
                )}
                icon={Bell}
                value={s.notifyUpdates}
                onValueChange={async notifyUpdates => {
                  if (notifyUpdates && !(await ensureNotificationPermission())) {
                    toast(t('Allow notifications in your device settings to hear about new chapters'));
                    return;
                  }
                  set({ notifyUpdates });
                }}
              />
            </>
          )}
          <Divider inset={52} />
          <SwitchRow
            title={t('Suggest bookmarks while reading')}
            subtitle={t("After a few chapters of a story you haven't bookmarked, asks whether to bookmark it")}
            icon={BookmarkPlus}
            value={s.promptBookmark}
            onValueChange={promptBookmark => set({ promptBookmark })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Reading streak popup')}
            subtitle={t('Celebrates your reading streak when you leave the reader, once a day')}
            icon={Flame}
            value={s.streakPopup}
            onValueChange={streakPopup => set({ streakPopup })}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Reading stats')}
            icon={BarChart3}
            chevron
            onPress={() => navigation.navigate('ReadingStats')}
          />
          <Divider inset={52} />
          <ListItem title={t('Downloads')} icon={Download} chevron onPress={() => navigation.navigate('Downloads')} />
        </Section>

        <Section title={t('Sources')}>
          <ListItem
            title={t('Sites')}
            subtitle={t("Sites you can read in the app's layout, pinned sites")}
            icon={Globe}
            chevron
            onPress={() => navigation.navigate('Addons', { tab: 'sites' })}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Addon')}
            subtitle={t('Install and update addons from the addon repository')}
            icon={Puzzle}
            chevron
            onPress={() => navigation.navigate('Addons', { tab: 'addons' })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Auto-run addons on added sites')}
            subtitle={t("Opening an added site switches to the app's reading layout when the site supports it")}
            icon={Zap}
            value={s.autoRunAddon}
            onValueChange={autoRunAddon => set({ autoRunAddon })}
          />
        </Section>

        <Section title={t('Browser')}>
          <SelectRow
            title={t('Default search engine')}
            sheetTitle={t('Choose a search engine')}
            icon={Search}
            options={SEARCH_ENGINE_OPTIONS}
            value={s.searchEngine}
            onChange={searchEngine => set({ searchEngine })}
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Default search category')}
            sheetTitle={t('Choose the default search category')}
            icon={Globe}
            options={translated(SEARCH_CATEGORY_OPTIONS)}
            value={s.searchCategory}
            onChange={searchCategory => set({ searchCategory })}
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Safe search')}
            sheetTitle={t('Choose a safe search level')}
            sheetSubtitle={t('Applies to results from the default search engine')}
            icon={ShieldCheck}
            options={translated(SAFE_SEARCH_OPTIONS)}
            value={s.safeSearch}
            onChange={safeSearch => set({ safeSearch })}
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Auto-close tabs')}
            sheetTitle={t('Auto-close unused tabs')}
            sheetSubtitle={t('Tabs not reopened within this time are closed on launch')}
            icon={Timer}
            options={translated(AUTO_CLOSE_OPTIONS)}
            value={s.autoCloseTabs}
            onChange={autoCloseTabs => set({ autoCloseTabs })}
          />
          <Divider inset={52} />
          <SelectRow
            title={t('Open other apps from web pages')}
            sheetTitle={t('Allow web pages to open other apps')}
            icon={SquareArrowOutUpRight}
            options={translated(APP_LINK_OPTIONS)}
            value={s.appLinks}
            onChange={appLinks => set({ appLinks })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Open original links in a new tab')}
            subtitle={t('For example the “View original page” button on story details')}
            icon={AppWindow}
            value={s.openNativeLinksInNewTab}
            onValueChange={openNativeLinksInNewTab => set({ openNativeLinksInNewTab })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Turn off long-press menu')}
            subtitle={t("Don't show a menu when you long-press a link or image")}
            icon={MousePointerClick}
            value={s.disableLongPressMenu}
            onValueChange={disableLongPressMenu => set({ disableLongPressMenu })}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Ad blocking')}
            subtitle={s.adblock ? t('On|state') : t('Off|state')}
            icon={ShieldBan}
            chevron
            onPress={() => navigation.navigate('AdblockSettings')}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Block popups')}
            subtitle={t('Stop pages from opening new windows on their own')}
            icon={Ban}
            value={s.blockPopups}
            onValueChange={blockPopups => set({ blockPopups })}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Tracking protection')}
            subtitle={t('Block third-party trackers and analytics scripts')}
            icon={EyeOff}
            value={s.trackingProtection}
            onValueChange={trackingProtection => set({ trackingProtection })}
          />
        </Section>

        <Section title={t('Data & privacy')}>
          <ListItem
            title={t('Backup & restore')}
            subtitle={t('Bookmarks, history, settings')}
            icon={DatabaseBackup}
            chevron
            onPress={() => navigation.navigate('BackupRestore')}
          />
          <Divider inset={52} />
          <ListItem
            title={t('Clear browsing data')}
            subtitle={
              cacheSize === null
                ? t('History, cookies, cache…')
                : t('Cache {size} · history, cookies…', { size: formatBytes(cacheSize) })
            }
            icon={Eraser}
            chevron
            onPress={() => navigation.navigate('ClearData')}
          />
          <Divider inset={52} />
          <SwitchRow
            title={t('Block screenshots')}
            subtitle={t('Block screenshots and screen recording in the app')}
            icon={ScreenShareOff}
            value={s.preventCapture}
            onValueChange={preventCapture => set({ preventCapture })}
          />
        </Section>

        <Section title={t('About')}>
          <ListItem
            title={t('Show the tour again')}
            icon={CircleHelp}
            onPress={() => {
              set({ tourDone: false });
              toast(t('The tour will show again when you open the browser'));
            }}
          />
          <Divider inset={52} />
          <ListItem title={t('About')} icon={Info} chevron onPress={() => navigation.navigate('About')} />
          <Divider inset={52} />
          <ListItem
            title={t('Version')}
            icon={Smartphone}
            right={<Text style={[font.caption, { color: c.muted }]}>Manga Nova {packageJson.version}</Text>}
          />
        </Section>
      </ScrollView>

      <StartPageDialog
        visible={startPageDialog}
        url={s.startPageUrl}
        onClose={() => setStartPageDialog(false)}
        onSave={startPageUrl => set({ startPage: 'custom', startPageUrl })}
      />
      {startSite.current && (
        <OptionSheet
          visible={startSitePicker}
          onClose={() => setStartSitePicker(false)}
          title={t('Site to open on launch')}
          subtitle={t('Choose from your saved story sites.')}
          options={startSite.options}
          value={startSite.current.id}
          onSelect={startSourceId => set({ startPage: 'site', startSourceId })}
        />
      )}
    </Screen>
  );
}

/** The saved sites that can open on launch, with the one that will open first. */
function useStartSiteOptions(startSourceId: string) {
  const sources = useSources(state => state.sources);
  return useMemo(() => {
    const current = resolveStartSource(startSourceId);
    const pinned = sources.filter(source => source.enabled && !source.nsfw && hasEngine(source.engine));
    const list = current && !pinned.some(source => source.id === current.id) ? [current, ...pinned] : pinned;
    const options: Option<string>[] = list.map(source => ({ value: source.id, label: source.name }));
    return { current, options };
  }, [sources, startSourceId]);
}

const styles = StyleSheet.create({
  content: { paddingVertical: space.lg, gap: space.xl },
});
