import { msg } from '../../i18n';
import {
  resolveViewerPrefs,
  useReaderSettings,
  type ReadingDirection,
  type TapZone,
  type ViewerPrefs,
  type ViewMode,
} from '../../store/useReaderSettings';

/** The labels and hints below are English keys marked with msg(): draw them with t(). */
export const VIEW_MODE_OPTIONS: readonly { value: ViewMode; label: string }[] = [
  { value: 'vertical', label: msg('Vertical') },
  { value: 'horizontal', label: msg('Horizontal') },
  { value: 'single', label: msg('Single') },
  { value: 'double', label: msg('Double') },
];

export const VIEW_MODE_NAMES: Record<ViewMode, string> = {
  vertical: msg('Vertical scroll (webtoon)'),
  horizontal: msg('Horizontal pages'),
  single: msg('Vertical pages'),
  double: msg('Two-page spread'),
};

export const VIEW_MODE_HINTS: Record<ViewMode, string> = {
  vertical: msg('Scrolls down continuously, good for webtoons and manhwa.'),
  horizontal: msg('Swipe sideways to turn each page.'),
  single: msg('Swipe up or down to turn each page.'),
  double: msg('Two pages side by side like an open book, good in landscape.'),
};

export const DIRECTION_OPTIONS: readonly { value: ReadingDirection; label: string }[] = [
  { value: 'ltr', label: msg('Left to right') },
  { value: 'rtl', label: msg('Right to left') },
];

export const TAP_ZONE_OPTIONS: readonly { value: TapZone; label: string }[] = [
  { value: 'edges', label: msg('Edges') },
  { value: 'leftRight', label: msg('Left/right') },
  { value: 'topBottom', label: msg('Top/bottom') },
];

export const TAP_ZONE_HINTS: Record<TapZone, string> = {
  edges: msg('Tap the left or top edge to go back, the right or bottom edge to go forward.'),
  leftRight: msg('Tap the left third to go back, the right third to go forward.'),
  topBottom: msg('Tap the top third to go back, the bottom third to go forward.'),
  off: msg('Tapping only shows or hides the controls.'),
};

const MODE_ORDER: ViewMode[] = ['vertical', 'horizontal', 'single', 'double'];

export function nextViewMode(mode: ViewMode): ViewMode {
  return MODE_ORDER[(MODE_ORDER.indexOf(mode) + 1) % MODE_ORDER.length];
}

function pickPrefs(prefs: ViewerPrefs): ViewerPrefs {
  return { viewMode: prefs.viewMode, direction: prefs.direction, pageGap: prefs.pageGap };
}

export function updateViewerPrefs(mangaKey: string, patch: Partial<ViewerPrefs>): void {
  const state = useReaderSettings.getState();
  const current = resolveViewerPrefs(state, mangaKey);
  const next = { ...pickPrefs(current), ...patch };
  if (current.overridden) {
    state.setViewerPrefs(next, mangaKey);
  } else {
    state.setViewerPrefs(next);
  }
}

export function setApplyToAll(mangaKey: string, applyAll: boolean): void {
  const state = useReaderSettings.getState();
  const current = resolveViewerPrefs(state, mangaKey);
  if (applyAll) {
    state.setViewerPrefs(pickPrefs(current));
    if (current.overridden) {
      state.clearOverride(mangaKey);
    }
  } else {
    state.setViewerPrefs(pickPrefs(current), mangaKey);
  }
}
