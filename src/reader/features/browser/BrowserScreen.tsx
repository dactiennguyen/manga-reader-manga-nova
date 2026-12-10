import { useFocusEffect, useIsFocused, useRoute, type RouteProp } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Share, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';

import { BackIcon, ForwardIcon, HomeIcon, ListIcon, PuzzlePieceIcon, SearchIcon } from '../../../ui/icons';

import { backToBrowser, useAppNavigation, type RootStackParamList } from '../../app/routes';
import { AppDrawer, useAppDrawerActions, type DrawerAction } from '../../components/AppDrawer';
import { DOCK_SPACE, expandDock, useContextDock, useDockScroll, type DockCenter } from '../../components/ContextDock';
import { PreviewSheet } from '../../components/PreviewSheet';
import { Dialog } from '../../components/Sheet';
import { confirm, toast } from '../../components/ui';
import { msg, t } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { storage } from '../../lib/storage';
import { getHost, getOrigin, looksLikeUrl, sameUrl } from '../../lib/url';
import { detectEngine, getEngine, type EngineId, type SourceConfig } from '../../sources';
import { useActiveTab, useBrowser } from '../../store/useBrowser';
import { useHistory } from '../../store/useHistory';
import { useSettings } from '../../store/useSettings';
import { findSourceForUrl, useSources } from '../../store/useSources';
import { useIsWide, useTheme } from '../../theme';
import type { AdblockPanelProps } from './AdblockSheet';
import { runAddonOnPage } from './addon';
import { AddonPrompt } from './AddonPrompt';
import { consumeAddonPromptSkip } from './addonPromptSkip';
import { AddressBar, type AddonState, type AddressBarHandle } from './AddressBar';
import {
  BrowserWebView,
  type BlockStats,
  type BrowserWebViewHandle,
  type NavState,
  type PageMessage,
} from './BrowserWebView';
import { AppLinkDialog, BookmarkDialog, SavePageDialog } from './Dialogs';
import { FindBar, type FindResult } from './FindBar';
import { HomePage } from './HomePage';
import { useEvent } from './hooks';
import { LinkMenu, type LinkTarget } from './LinkMenu';
import { clearSiteCookies, launchExternal, savePage } from './pageActions';
import { MediaSheet, type MediaFound } from './MediaSheet';
import {
  JS_CLEAR_STORAGE,
  JS_FIND_CLEAR,
  JS_FIND_MEDIA,
  jsFind,
  jsFindStep,
  jsRequestHtml,
  type HtmlPurpose,
} from './scripts';
import { resolveInput } from './searchEngines';
import { SiteInfoSheet } from './SiteInfoSheet';
import { Snackbar, type SnackbarData } from './Snackbar';
import { SuggestionsPanel } from './SuggestionsPanel';
import { TabStrip } from './TabStrip';
import { CoachMarks, useTourTargets, type TourStep } from './Tour';

// Tour text is drawn with t() in CoachMarks.
const ADDON_STEP: TourStep = {
  key: 'addon',
  text: msg(
    "The icon at the start of the address bar turns green when an addon supports the page you are on: tap it and choose Run addon to read the page in the app's reader. On the home page, tap here to change the search engine.",
  ),
};

const TOUR_STEPS: TourStep[] = [
  {
    key: 'menu',
    text: msg(
      'Menu: back, forward, bookmark this page, share, reload, plus new tab, history, downloads, add-ons, settings and tools for the page you are on.',
    ),
  },
  ADDON_STEP,
  {
    key: 'address',
    text: msg(
      'Type a web address or search terms. While typing you can change the search engine or switch to searching stories.',
    ),
  },
  { key: 'tabs', text: msg('See and manage your open tabs, incognito tabs included. Long-press to open a new tab.') },
  { key: 'mediaSites', text: msg('The story sites you have added are here. Tap a site to open its story list.') },
];

const ADDON_HINT_KEY = 'browser:addonHintShown';
const DETECT_LIMIT = 300000;
const RUN_TIMEOUT = 15000;

const ZERO_STATS: BlockStats = { ads: 0, trackers: 0 };
const EMPTY_NAV = { tabId: '', canGoBack: false, canGoForward: false, loading: false, progress: 1 };
const EMPTY_FIND: FindResult = { count: 0, index: -1 };

let bootHandled = false;

function cleanTitle(title: string, url: string): string {
  const value = (title ?? '').trim();
  return !value || value === url || /^(https?|about|data):/i.test(value) ? '' : value;
}

function addonHandles(source: SourceConfig, url: string): boolean {
  try {
    return getEngine(source.engine).classifyUrl(source, url) !== null;
  } catch {
    return false;
  }
}

export function BrowserScreen() {
  const { c } = useTheme();
  const navigation = useAppNavigation();
  const insets = useSafeAreaInsets();
  const wide = useIsWide();
  const isFocused = useIsFocused();
  const tab = useActiveTab();
  const tabCount = useBrowser(s => s.tabs.reduce((n, item) => (item.incognito === tab.incognito ? n + 1 : n), 0));
  const webBookmarks = useBrowser(s => s.webBookmarks);
  const settings = useSettings(
    useShallow(s => ({
      adblock: s.adblock,
      trackingProtection: s.trackingProtection,
      blockPopups: s.blockPopups,
      appLinks: s.appLinks,
      disableLongPressMenu: s.disableLongPressMenu,
      autoRunAddon: s.autoRunAddon,
      searchEngine: s.searchEngine,
      searchCategory: s.searchCategory,
      safeSearch: s.safeSearch,
      tourDone: s.tourDone,
      set: s.set,
    })),
  );

  const webRef = useRef<BrowserWebViewHandle>(null);
  const addressRef = useRef<AddressBarHandle>(null);
  const tour = useTourTargets();

  const hasPage = !!(tab.request.url || tab.url);
  const showingHome = tab.showHome || !hasPage;
  const pageUrl = showingHome ? '' : tab.url || tab.request.url;
  const pageHost = getHost(pageUrl);
  const adblockActive = settings.adblock && !tab.adblockOff;

  const [nav, setNav] = useState(EMPTY_NAV);
  const navState = nav.tabId === tab.id ? nav : EMPTY_NAV;
  const [crashKey, setCrashKey] = useState(0);
  const [blockStats, setBlockStats] = useState<Record<string, BlockStats>>({});
  const pageStats = blockStats[tab.id] ?? ZERO_STATS;

  const [editing, setEditing] = useState(false);
  const [query, setQuery] = useState('');
  const [find, setFind] = useState<{ tabId: string; result: FindResult } | null>(null);
  const findOpen = !!find && find.tabId === tab.id && !showingHome;
  const [menuOpen, setMenuOpen] = useState(false);
  const [siteInfo, setSiteInfo] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [bookmarkDialog, setBookmarkDialog] = useState(false);
  const [mediaFound, setMediaFound] = useState<MediaFound | null>(null);
  const mediaPending = useRef(false);
  const [saveDialog, setSaveDialog] = useState<{ saving: boolean } | null>(null);
  const [linkTarget, setLinkTarget] = useState<LinkTarget | null>(null);
  const [appLink, setAppLink] = useState<{ url: string; host: string } | null>(null);
  const [snack, setSnack] = useState<SnackbarData | null>(null);
  const [addonBusy, setAddonBusy] = useState(false);
  const [detected, setDetected] = useState<{ host: string; engine: EngineId } | null>(null);
  const [tourPrompt, setTourPrompt] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [tourSteps, setTourSteps] = useState<TourStep[] | null>(null);
  const [addonPrompt, setAddonPrompt] = useState<{ tabId: string; url: string; anchorX: number | null } | null>(null);

  const pendingRun = useRef(false);
  const autoRan = useRef(new Set<string>());
  const prompted = useRef(new Set<string>());
  const detectCache = useRef(new Map<string, EngineId | number>());
  const saveName = useRef<string | null>(null);
  const runTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const source = useSources(() => (pageUrl ? findSourceForUrl(pageUrl) : undefined));
  const addonState: AddonState = !pageUrl
    ? null
    : source
    ? 'source'
    : detected && detected.host === pageHost
    ? 'detected'
    : null;
  const bookmark = pageUrl ? webBookmarks.find(b => sameUrl(b.url, pageUrl)) : undefined;
  const promptVisible =
    !!addonPrompt &&
    addonState === 'source' &&
    addonPrompt.tabId === tab.id &&
    sameUrl(addonPrompt.url, pageUrl) &&
    !editing;
  const overlayOpen =
    menuOpen ||
    promptVisible ||
    siteInfo ||
    !!previewUrl ||
    bookmarkDialog ||
    !!saveDialog ||
    !!linkTarget ||
    !!mediaFound ||
    !!appLink ||
    tourPrompt ||
    !!tourSteps;

  useEffect(
    () => () => {
      clearTimeout(runTimer.current);
      clearTimeout(focusTimer.current);
    },
    [],
  );

  useEffect(() => {
    pendingRun.current = false;
    clearTimeout(runTimer.current);
    setAddonBusy(false);
  }, [tab.id]);

  useEffect(() => {
    setAddonPrompt(prev => (prev && (prev.tabId !== tab.id || !sameUrl(prev.url, pageUrl)) ? null : prev));
  }, [tab.id, pageUrl]);

  useEffect(() => {
    if (!bootHandled) {
      bootHandled = true;
      const { startPage } = useSettings.getState();
      const state = useBrowser.getState();
      const active = state.tabs.find(item => item.id === state.activeTabId);
      // Launching on Home or a site: the browser opens on the start page, not on last time's page.
      if ((startPage === 'home' || startPage === 'site') && active && !active.showHome) {
        state.showHome(active.id, true);
      }
      Linking.getInitialURL()
        .then(url => {
          if (url && /^https?:/i.test(url)) {
            useBrowser.getState().openUrl(url, { newTab: true });
          }
        })
        .catch(() => {});
    }
    const subscription = Linking.addEventListener('url', ({ url }) => {
      if (/^https?:/i.test(url)) {
        useBrowser.getState().openUrl(url, { newTab: true });
        backToBrowser(navigation);
      }
    });
    return () => subscription.remove();
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      if (!tab.incognito) {
        return undefined;
      }
      const entry = StatusBar.pushStackEntry({ barStyle: 'light-content' });
      return () => StatusBar.popStackEntry(entry);
    }, [tab.incognito]),
  );

  const openInTab = useEvent((url: string) => {
    useBrowser.getState().openUrl(url, { incognito: tab.incognito });
  });

  const submitText = useEvent((raw: string) => {
    const text = raw.trim();
    if (!text) {
      return;
    }
    addressRef.current?.blur();
    setEditing(false);
    if (settings.searchCategory === 'manga' && !looksLikeUrl(text)) {
      navigation.navigate('MangaSearch', { query: text });
      return;
    }
    if (!looksLikeUrl(text) && !tab.incognito) {
      useHistory.getState().addSearch(text, 'web');
    }
    openInTab(resolveInput(text, settings.searchEngine, settings.safeSearch));
  });

  const openFromSuggestion = useEvent((url: string) => {
    addressRef.current?.blur();
    setEditing(false);
    openInTab(url);
  });

  const searchSite = useEvent((raw: string) => {
    const text = raw.trim();
    if (!text || !source) {
      return;
    }
    addressRef.current?.blur();
    setEditing(false);
    if (!tab.incognito) {
      useHistory.getState().addSearch(text, 'manga');
    }
    navigation.navigate('Catalog', { sourceId: source.id, query: text });
  });

  const focusAddress = useEvent(() => addressRef.current?.focus());

  const focusAddressSoon = () => {
    clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => addressRef.current?.focus(), 350);
  };

  // Home's address field opens the browser with focus: type straight away, in a fresh tab if this one shows a page.
  const route = useRoute<RouteProp<RootStackParamList, 'Browser'>>();
  const focusOnOpen = !!route.params?.focus;
  const openFocused = useEvent(() => {
    navigation.setParams({ focus: undefined });
    const browser = useBrowser.getState();
    const active = browser.tabs.find(item => item.id === browser.activeTabId);
    if (active && !active.showHome && (active.url || active.request.url)) {
      browser.newTab();
    }
    focusAddressSoon();
  });
  useEffect(() => {
    if (focusOnOpen) {
      openFocused();
    }
  }, [focusOnOpen, openFocused]);

  const requestHtml = (purpose: HtmlPurpose, limit = 0) => webRef.current?.inject(jsRequestHtml(purpose, limit));

  const startRun = () => {
    if (!pageUrl) {
      return;
    }
    if (addonState === 'detected' && detected) {
      navigation.navigate('AddSite', { url: getOrigin(pageUrl), engine: detected.engine });
      return;
    }
    if (navState.loading && navState.progress < 1) {
      pendingRun.current = true;
      toast(t('The page is loading. The addon will run when it has loaded'));
      return;
    }
    setAddonBusy(true);
    clearTimeout(runTimer.current);
    runTimer.current = setTimeout(() => {
      setAddonBusy(false);
      toast(t("Couldn't read the page. Try reloading it"));
    }, RUN_TIMEOUT);
    requestHtml('run');
  };

  const showAddonPrompt = (url: string) => {
    const key = `${tab.id}|${url}`;
    if (prompted.current.has(key)) {
      return;
    }
    prompted.current.add(key);
    const tabId = tab.id;
    setAddonPrompt({ tabId, url, anchorX: null });
    tour.measure('addon').then(rect => {
      if (rect) {
        const anchorX = rect.x + rect.width / 2;
        setAddonPrompt(prev => (prev && prev.tabId === tabId && prev.url === url ? { ...prev, anchorX } : prev));
      }
    });
  };

  const resolveAddonPrompt = (run: boolean, autoNext = false) => {
    setAddonPrompt(null);
    if (autoNext) {
      settings.set({ autoRunAddon: true });
    }
    if (run) {
      startRun();
    }
  };

  const handleHtml = (purpose: HtmlPurpose, url: string, html: string) => {
    const target = url || pageUrl;
    switch (purpose) {
      case 'detect': {
        const host = getHost(target);
        const found = html ? detectEngine(html) : null;
        if (found) {
          detectCache.current.set(host, found);
          setDetected({ host, engine: found });
        } else {
          const attempts = detectCache.current.get(host);
          detectCache.current.set(host, typeof attempts === 'number' ? attempts + 1 : 1);
        }
        return;
      }
      case 'save':
        finishSave(target, html);
        return;
      case 'autorun':
        if (html && isFocused) {
          runAddonOnPage(navigation, target, html, true);
        }
        return;
      case 'run':
        clearTimeout(runTimer.current);
        if (!html) {
          setAddonBusy(false);
          toast(t("Couldn't read the page. Try reloading it"));
          return;
        }
        runAddonOnPage(navigation, target, html).finally(() => setAddonBusy(false));
        return;
    }
  };

  const onNavigation = useEvent((state: NavState) => {
    setNav(prev => ({
      tabId: tab.id,
      canGoBack: state.canGoBack,
      canGoForward: state.canGoForward,
      loading: state.loading,
      progress: prev.tabId === tab.id ? prev.progress : 0,
    }));
    const title = cleanTitle(state.title, state.url);
    const patch: { url?: string; title?: string } = {};
    if (state.url && state.url !== tab.url && !/^about:blank/i.test(state.url)) {
      patch.url = state.url;
    }
    if (title && title !== tab.title) {
      patch.title = title;
    }
    if (patch.url || patch.title) {
      useBrowser.getState().updateTab(tab.id, patch);
    }
    if (!state.loading && title && !tab.incognito) {
      useHistory.getState().updateWebTitle(state.url, title);
    }
  });

  const onProgress = useEvent((progress: number) =>
    setNav(prev => ({ ...(prev.tabId === tab.id ? prev : { ...EMPTY_NAV, tabId: tab.id }), progress })),
  );

  const onPageReady = useEvent((url: string, title: string) => {
    if (!/^https?:/i.test(url)) {
      return;
    }
    if (!tab.incognito) {
      useHistory.getState().addWeb({ url, title: cleanTitle(title, url) });
    }
    if (pendingRun.current) {
      pendingRun.current = false;
      startRun();
      return;
    }
    const pageSource = findSourceForUrl(url);
    if (pageSource) {
      if (!isFocused || tab.showHome || consumeAddonPromptSkip(url)) {
        return;
      }
      if (!settings.autoRunAddon) {
        if (addonHandles(pageSource, url)) {
          showAddonPrompt(url);
        }
      } else if (!autoRan.current.has(url)) {
        autoRan.current.add(url);
        requestHtml('autorun');
      }
      return;
    }
    const host = getHost(url);
    const cached = detectCache.current.get(host);
    if (typeof cached === 'string') {
      setDetected({ host, engine: cached });
    } else if ((cached ?? 0) < 2) {
      requestHtml('detect', DETECT_LIMIT);
    }
  });

  const onPageMessage = useEvent((message: PageMessage) => {
    switch (message.type) {
      case 'html':
        handleHtml(message.purpose, message.url, message.html);
        return;
      case 'longpress':
        if (!settings.disableLongPressMenu && isFocused) {
          setLinkTarget({ href: message.href, text: message.text, src: message.src });
        }
        return;
      case 'find':
        setFind(prev =>
          prev && prev.tabId === tab.id ? { ...prev, result: { count: message.count, index: message.index } } : prev,
        );
        return;
      case 'media':
        if (!mediaPending.current) {
          return;
        }
        mediaPending.current = false;
        if (message.items.length) {
          setMediaFound({ pageUrl: message.url, items: message.items });
        } else {
          toast(t('No downloadable video found on this page (streamed video cannot be downloaded)'));
        }
        return;
    }
  });

  const onBlockStats = useEvent((tabId: string, stats: BlockStats) =>
    setBlockStats(prev => ({ ...prev, [tabId]: stats })),
  );

  const openExternal = useEvent(async (url: string) => {
    const result = await launchExternal(url);
    if (typeof result === 'string') {
      openInTab(result);
    } else if (!result) {
      toast(t('No app found to open this link'));
    }
  });

  const onExternalLink = useEvent((url: string) => {
    const host = getHost(tab.url);
    const decisions = useBrowser.getState().appLinkDecisions;
    const decision = host in decisions ? decisions[host] : settings.appLinks;
    if (decision === 'allow') {
      openExternal(url);
    } else if (decision === 'ask' && !appLink && isFocused) {
      setAppLink({ url, host });
    }
  });

  const onPopup = useEvent((url: string) => {
    if (!settings.blockPopups) {
      useBrowser.getState().newTab(url, { incognito: tab.incognito });
      return;
    }
    setSnack({
      id: Date.now(),
      message: t('Pop-up blocked'),
      action: { label: t('Open'), onPress: () => useBrowser.getState().newTab(url, { incognito: tab.incognito }) },
    });
  });

  const onCrash = useEvent(() => {
    toast(t('The page stopped because memory ran low. Reloading…'));
    setCrashKey(k => k + 1);
  });

  const hideSnack = useEvent(() => setSnack(null));

  const showHome = (show: boolean) => useBrowser.getState().showHome(tab.id, show);

  const homeFromMenu = useRef<string | null>(null);
  useEffect(() => {
    if (!tab.showHome) {
      homeFromMenu.current = null;
    }
  }, [tab.id, tab.showHome]);

  const goHome = () => {
    if (!tab.showHome && hasPage) {
      homeFromMenu.current = tab.id;
      showHome(true);
    }
  };

  const goBack = () => {
    if (showingHome) {
      return;
    }
    if (navState.canGoBack) {
      webRef.current?.goBack();
    } else {
      showHome(true);
    }
  };

  const goForward = () => {
    if (tab.showHome && hasPage) {
      showHome(false);
    } else if (navState.canGoForward) {
      webRef.current?.goForward();
    }
  };

  const closeFind = useEvent(() => {
    webRef.current?.inject(JS_FIND_CLEAR);
    setFind(null);
  });

  const onFindQuery = useEvent((text: string) => {
    if (text) {
      webRef.current?.inject(jsFind(text));
    } else {
      webRef.current?.inject(JS_FIND_CLEAR);
      setFind(prev => (prev ? { ...prev, result: EMPTY_FIND } : prev));
    }
  });

  const handleBack = useEvent((): boolean => {
    if (editing) {
      addressRef.current?.blur();
      return true;
    }
    if (promptVisible) {
      setAddonPrompt(null);
      return true;
    }
    if (findOpen) {
      closeFind();
      return true;
    }
    if (!showingHome) {
      goBack();
      return true;
    }
    if (tab.showHome && hasPage && homeFromMenu.current === tab.id) {
      homeFromMenu.current = null;
      showHome(false);
      return true;
    }
    // On the start page, Back leaves the browser for the screen below (Home, or the one that opened it).
    return false;
  });

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', handleBack);
      return () => subscription.remove();
    }, [handleBack]),
  );

  useFocusEffect(
    useCallback(
      () => () => {
        setMenuOpen(false);
        setAddonPrompt(null);
      },
      [],
    ),
  );

  const clearSiteData = async () => {
    const url = pageUrl;
    const ok = await confirm(
      t('Clear cookies and site data?'),
      t('You may be signed out of {host}.', { host: getHost(url) }),
      { confirmText: t('Clear'), destructive: true },
    );
    if (!ok) {
      return;
    }
    try {
      await clearSiteCookies(url);
      webRef.current?.inject(JS_CLEAR_STORAGE);
      webRef.current?.reload();
      toast(t('Cookies and site data cleared'));
    } catch (error) {
      toast(t("Couldn't clear: {error}", { error: errorMessage(error) }));
    }
  };

  const appAction = useAppDrawerActions();

  const handleMenu = (action: DrawerAction) => {
    setMenuOpen(false);
    const store = useBrowser.getState();
    switch (action) {
      case 'back':
        goBack();
        return;
      case 'forward':
        goForward();
        return;
      case 'home':
        goHome();
        return;
      case 'stop':
        webRef.current?.stop();
        return;
      case 'reload':
        webRef.current?.reload();
        return;
      case 'newTab':
        store.newTab();
        focusAddressSoon();
        return;
      case 'newIncognitoTab':
        store.newTab('', { incognito: true });
        focusAddressSoon();
        return;
      case 'bookmarkPage':
        setBookmarkDialog(true);
        return;
      case 'find':
        setFind({ tabId: tab.id, result: EMPTY_FIND });
        return;
      case 'desktop':
        store.updateTab(tab.id, { desktop: !tab.desktop });
        return;
      case 'share':
        Share.share({ message: pageUrl, title: tab.title }).catch(() => {});
        return;
      case 'openExternal':
        Linking.openURL(pageUrl).catch(() => toast(t('No suitable app found')));
        return;
      case 'savePage':
        setSaveDialog({ saving: false });
        return;
      case 'findMedia':
        mediaPending.current = true;
        webRef.current?.inject(JS_FIND_MEDIA);
        return;
      default:
        appAction(action);
    }
  };

  const startSave = (name: string) => {
    saveName.current = name;
    setSaveDialog({ saving: true });
    requestHtml('save');
  };

  async function finishSave(url: string, html: string) {
    const name = saveName.current;
    if (name === null) {
      return;
    }
    saveName.current = null;
    setSaveDialog(null);
    if (!html) {
      toast(t("Couldn't read the page"));
      return;
    }
    try {
      const id = await savePage(name, url, html);
      setSnack({
        id: Date.now(),
        message: t('Page saved for offline reading'),
        action: id ? { label: t('View'), onPress: () => navigation.navigate('SavedPage', { id }) } : undefined,
      });
    } catch (error) {
      toast(t("Couldn't save the page: {error}", { error: errorMessage(error) }));
    }
  }

  const resolveAppLink = (open: boolean, remember: boolean) => {
    const current = appLink;
    setAppLink(null);
    if (!current) {
      return;
    }
    if (remember && current.host) {
      useBrowser.getState().setAppLinkDecision(current.host, open ? 'allow' : 'block');
    }
    if (open) {
      openExternal(current.url);
    }
  };

  useEffect(() => {
    if (settings.tourDone || promptDismissed || !isFocused || overlayOpen || editing) {
      return;
    }
    const timer = setTimeout(() => setTourPrompt(true), 1200);
    return () => clearTimeout(timer);
  }, [settings.tourDone, promptDismissed, isFocused, overlayOpen, editing]);

  useEffect(() => {
    if (!addonState || !settings.tourDone || !isFocused || editing || overlayOpen) {
      return;
    }
    if (storage.getBoolean(ADDON_HINT_KEY)) {
      return;
    }
    const timer = setTimeout(() => setTourSteps([ADDON_STEP]), 800);
    return () => clearTimeout(timer);
  }, [addonState, settings.tourDone, isFocused, editing, overlayOpen]);

  const startTour = () => {
    setTourPrompt(false);
    setPromptDismissed(true);
    addressRef.current?.blur();
    setTourSteps(TOUR_STEPS);
  };

  const finishTour = useEvent((shown: string[]) => {
    const main = tourSteps === TOUR_STEPS;
    setTourSteps(null);
    if (main) {
      settings.set({ tourDone: true });
    }
    if (shown.includes(ADDON_STEP.key) || !main) {
      storage.set(ADDON_HINT_KEY, true);
    }
  });

  const newTabFromBar = () => {
    useBrowser.getState().newTab('', { incognito: tab.incognito });
    focusAddressSoon();
  };

  const showProgress = !showingHome && navState.loading && navState.progress < 1;

  const adblockPanel: AdblockPanelProps = {
    stats: pageStats,
    globalEnabled: settings.adblock,
    tabEnabled: !tab.adblockOff,
    onToggleTab: enabled => useBrowser.getState().updateTab(tab.id, { adblockOff: !enabled }),
    onOpenSettings: () => {
      setSiteInfo(false);
      navigation.navigate('AdblockSettings');
    },
  };

  const openSiteInfo = () => {
    setAddonPrompt(null);
    setSiteInfo(true);
  };

  const canForward = (tab.showHome && hasPage) || (!showingHome && navState.canGoForward);

  const fromSiteInfo = (action: () => void) => () => {
    setSiteInfo(false);
    action();
  };

  const leaveBrowser = () => {
    if (!handleBack()) {
      if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.navigate('Main', { screen: 'Home' });
      }
    }
  };
  let center: DockCenter;
  if (addonState === 'source') {
    center = { label: t('Run addon'), icon: PuzzlePieceIcon, onPress: startRun, extended: true };
  } else if (addonState === 'detected') {
    center = { label: t('Add site'), icon: PuzzlePieceIcon, onPress: startRun, extended: true };
  } else if (!showingHome) {
    center = { label: t('Start page'), icon: HomeIcon, onPress: goHome };
  } else {
    center = { label: t('Search or type an address'), icon: SearchIcon, onPress: focusAddress };
  }
  // On a phone the browser's controls live in the Dock, under the thumb. A tablet keeps them in the top bar.
  const docked = !wide;
  useContextDock(
    docked && !editing && !findOpen
      ? {
          id: 'browser',
          center,
          items: [
            { key: 'back', label: t('Back|browser'), icon: BackIcon, onPress: leaveBrowser },
            { key: 'forward', label: t('Forward|dock'), icon: ForwardIcon, disabled: !canForward, onPress: goForward },
            {
              key: 'tabs',
              label: t('Tabs'),
              count: tabCount,
              onPress: () => navigation.navigate('Tabs'),
              onLongPress: newTabFromBar,
              tourRef: tour.register('tabs'),
            },
            {
              key: 'menu',
              label: 'Menu',
              icon: ListIcon,
              onPress: () => {
                setAddonPrompt(null);
                setMenuOpen(true);
              },
              tourRef: tour.register('menu'),
            },
          ],
        }
      : null,
  );
  const onPageScroll = useDockScroll();
  useEffect(() => {
    expandDock();
  }, [pageUrl, tab.id, showingHome]);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <AddressBar
        ref={addressRef}
        url={pageUrl}
        incognito={tab.incognito}
        category={settings.searchCategory}
        engine={settings.searchEngine}
        onChangeEngine={id => settings.set({ searchEngine: id })}
        editing={editing}
        query={query}
        onChangeQuery={setQuery}
        onFocus={() => {
          setAddonPrompt(null);
          setQuery(pageUrl);
          setEditing(true);
        }}
        onBlur={() => setEditing(false)}
        onSubmit={() => submitText(query)}
        addon={addonState}
        addonBusy={addonBusy}
        site={pageUrl ? { adblock: adblockActive, blocked: pageStats.ads + pageStats.trackers } : null}
        onSitePress={openSiteInfo}
        tabCount={tabCount}
        onTabsPress={() => navigation.navigate('Tabs')}
        onNewTab={newTabFromBar}
        onMenuPress={() => {
          setAddonPrompt(null);
          setMenuOpen(true);
        }}
        registerTour={tour.register}
        docked={docked}
        wide={
          wide
            ? {
                canBack: !showingHome,
                canForward,
                loading: showProgress,
                onBack: goBack,
                onForward: goForward,
                onReload: () => (showProgress ? webRef.current?.stop() : webRef.current?.reload()),
                bookmarked: pageUrl && !showingHome ? !!bookmark : null,
                onBookmarkPress: () => setBookmarkDialog(true),
              }
            : undefined
        }
      />
      {wide && !editing && <TabStrip activeTab={tab} onNewTab={newTabFromBar} />}

      <View style={styles.content}>
        {hasPage && (
          <View style={StyleSheet.absoluteFill} pointerEvents={showingHome ? 'none' : 'auto'}>
            <BrowserWebView
              key={`${tab.id}:${crashKey}`}
              ref={webRef}
              tab={tab}
              adblock={adblockActive}
              trackingProtection={settings.trackingProtection}
              longPress={!settings.disableLongPressMenu}
              onNavigation={onNavigation}
              onProgress={onProgress}
              onPageReady={onPageReady}
              onMessage={onPageMessage}
              onBlockStats={onBlockStats}
              onExternalLink={onExternalLink}
              onPopup={onPopup}
              onCrash={onCrash}
              onScroll={docked ? onPageScroll : undefined}
            />
          </View>
        )}
        {showingHome && (
          <HomePage
            style={StyleSheet.absoluteFill}
            incognito={tab.incognito}
            onOpenUrl={openInTab}
            onFocusSearch={focusAddress}
            registerTour={tour.register}
            bottomSpace={docked ? DOCK_SPACE : 0}
            onScroll={docked ? onPageScroll : undefined}
          />
        )}
        {showProgress && (
          <View
            style={[styles.progress, { backgroundColor: c.accent, width: `${Math.max(5, navState.progress * 100)}%` }]}
          />
        )}
        {editing && (
          <SuggestionsPanelHost
            query={query}
            pageUrl={pageUrl}
            title={tab.title}
            siteName={source?.name}
            onSubmitText={submitText}
            onSearchSite={searchSite}
            onOpenUrl={openFromSuggestion}
            onFill={setQuery}
          />
        )}
        <Snackbar data={snack} onHide={hideSnack} />
        {promptVisible && addonPrompt && source && (
          <AddonPrompt
            title={source.name}
            anchorX={addonPrompt.anchorX}
            onCancel={() => resolveAddonPrompt(false)}
            onRun={autoNext => resolveAddonPrompt(true, autoNext)}
          />
        )}
      </View>

      {!editing && findOpen && find && (
        <FindBar
          result={find.result}
          onQuery={onFindQuery}
          onStep={d => webRef.current?.inject(jsFindStep(d))}
          onClose={closeFind}
        />
      )}
      <View style={{ height: insets.bottom, backgroundColor: !editing && findOpen ? c.surface : c.bg }} />

      <AppDrawer
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        nav={{
          canBack: !showingHome,
          canForward,
          canReload: !!pageUrl,
          loading: showProgress,
          canBookmark: !!pageUrl,
          bookmarked: !!bookmark,
          canShare: !!pageUrl,
        }}
        page={pageUrl ? { desktop: tab.desktop } : null}
        onAction={handleMenu}
      />
      <SiteInfoSheet
        visible={siteInfo}
        onClose={() => setSiteInfo(false)}
        url={pageUrl}
        title={tab.title}
        addon={addonState}
        addonBusy={addonBusy}
        sourceName={source?.name}
        onRunAddon={fromSiteInfo(startRun)}
        onShowSites={fromSiteInfo(() => navigation.navigate('Addons'))}
        onViewSource={fromSiteInfo(() => navigation.navigate('ViewSource', { url: pageUrl }))}
        onClearSiteData={fromSiteInfo(clearSiteData)}
        adblock={adblockPanel}
      />
      <LinkMenu
        target={linkTarget}
        pageUrl={tab.url}
        incognito={tab.incognito}
        onPreview={setPreviewUrl}
        onClose={() => setLinkTarget(null)}
      />
      <PreviewSheet
        url={previewUrl}
        incognito={tab.incognito}
        onClose={() => setPreviewUrl(null)}
        onOpenInTab={url => useBrowser.getState().newTab(url, { incognito: tab.incognito })}
      />
      <MediaSheet found={mediaFound} onClose={() => setMediaFound(null)} />
      {bookmarkDialog && !!pageUrl && (
        <BookmarkDialog
          page={{ url: pageUrl, title: tab.title }}
          existing={bookmark}
          onClose={() => setBookmarkDialog(false)}
        />
      )}
      {saveDialog && (
        <SavePageDialog
          defaultName={tab.title || pageHost || t('Saved page')}
          saving={saveDialog.saving}
          onSave={startSave}
          onClose={() => {
            saveName.current = null;
            setSaveDialog(null);
          }}
        />
      )}
      {appLink && (
        <AppLinkDialog
          url={appLink.url}
          host={appLink.host}
          onOpen={remember => resolveAppLink(true, remember)}
          onBlock={remember => resolveAppLink(false, remember)}
        />
      )}
      <Dialog
        visible={tourPrompt && !tourSteps}
        onClose={() => {
          setTourPrompt(false);
          setPromptDismissed(true);
        }}
        title={t('Take a quick tour?')}
        message={t('A few short steps on running addons, changing the search engine and managing tabs.')}
        actions={[
          {
            label: t('Later'),
            // "Later" means not on every visit: the tour stays one tap away in Settings › Replay the tour.
            onPress: () => {
              setTourPrompt(false);
              setPromptDismissed(true);
              settings.set({ tourDone: true });
            },
          },
          { label: t('Start'), onPress: startTour, variant: 'primary' },
        ]}
      />
      {tourSteps && <CoachMarks steps={tourSteps} measure={tour.measure} onFinish={finishTour} />}
    </View>
  );
}

function SuggestionsPanelHost({
  query,
  pageUrl,
  title,
  siteName,
  onSubmitText,
  onSearchSite,
  onOpenUrl,
  onFill,
}: {
  query: string;
  pageUrl: string;
  title: string;
  siteName?: string;
  onSubmitText: (text: string) => void;
  onSearchSite: (text: string) => void;
  onOpenUrl: (url: string) => void;
  onFill: (text: string) => void;
}) {
  const category = useSettings(s => s.searchCategory);
  const engine = useSettings(s => s.searchEngine);
  const set = useSettings(s => s.set);
  return (
    <SuggestionsPanel
      query={query}
      category={category}
      engine={engine}
      currentUrl={pageUrl}
      currentTitle={title}
      siteName={siteName}
      onSubmitText={onSubmitText}
      onSearchSite={onSearchSite}
      onOpenUrl={onOpenUrl}
      onFill={onFill}
      onChangeCategory={value => set({ searchCategory: value })}
      onChangeEngine={value => set({ searchEngine: value })}
    />
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1, overflow: 'hidden' },
  progress: { position: 'absolute', top: 0, left: 0, height: 2.5 },
});
