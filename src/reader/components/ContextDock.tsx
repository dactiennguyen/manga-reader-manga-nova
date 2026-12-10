import { useRoute } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { Icon, type IconGlyph } from '../../ui/Icon';
import { Pressable } from '../../ui/Pressable';
import { Text } from '../../ui/Text';
import { Dock, PANEL_SHADOW } from '../../ui/Tools';
import { DOCK_GAP, DOCK_HEIGHT, ICON, MOTION, useColor } from '../../ui/tokens';
import { WIDE_MIN_WIDTH } from '../theme';

/**
 * One Dock for the whole reader app. Each screen says which buttons it wants with `useContextDock`, and the
 * Dock swaps to them as the screen comes into focus: the app's four places on Home, Library, History and
 * Settings; back, forward, tabs and the menu in the browser; search and filters in a catalog. A screen that
 * sets nothing (the reader, a settings page) has no Dock. Scrolling down folds it into its middle button.
 */

export type DockButton = {
  key: string;
  label: string;
  icon?: IconGlyph;
  /** Drawn instead of the icon, in a small box: the number of open tabs. */
  count?: number;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  tourRef?: (node: ViewRef | null) => void;
};

export type DockCenter = {
  label: string;
  icon: IconGlyph;
  onPress: () => void;
  /** Shows the label beside the icon, for an action that needs its words, such as "Run addon". */
  extended?: boolean;
  /** A small line above the label in an extended button: "Continue reading" over "Ch. 12". */
  caption?: string;
  tourRef?: (node: ViewRef | null) => void;
};

export type DockConfig = {
  /** Which set of buttons this is. A new id plays the swap; the same id with new values only updates. */
  id: string;
  /** The app's places. On a tablet they become the side rail; every other set shows on phones only. */
  kind?: 'tabs' | 'tools';
  /** Two before the middle button and two after it. */
  items: DockButton[];
  center: DockCenter;
};

type ViewRef = ComponentRef<typeof View>;

type Entry = { visual: DockConfig; latest: { current: DockConfig } };

type DockState = {
  entries: Record<string, Entry>;
  route: string | null;
  collapsed: boolean;
  /** Screens whose own bottom bar replaces the Dock for now, like the Library while picking stories. */
  hidden: Record<string, true>;
};

const useDockStore = create<DockState>(() => ({ entries: {}, route: null, collapsed: false, hidden: {} }));

/** The room a screen leaves under its content so the last row clears the Dock. */
export const DOCK_SPACE = DOCK_HEIGHT + DOCK_GAP * 2;

/** Called by the navigation container whenever the focused screen changes. */
export function setDockRoute(key: string | undefined) {
  const route = key ?? null;
  if (useDockStore.getState().route !== route) {
    useDockStore.setState({ route, collapsed: false });
  }
}

/** Opens a folded Dock, for example when the browser moves to another page. */
export function expandDock() {
  setCollapsed(false);
}

function setCollapsed(collapsed: boolean) {
  if (useDockStore.getState().collapsed !== collapsed) {
    useDockStore.setState({ collapsed });
  }
}

function removeEntry(key: string) {
  const { entries } = useDockStore.getState();
  if (entries[key]) {
    const next = { ...entries };
    delete next[key];
    useDockStore.setState({ entries: next });
  }
}

function sameButton(a: DockButton, b: DockButton): boolean {
  return (
    a.key === b.key &&
    a.label === b.label &&
    a.icon === b.icon &&
    a.count === b.count &&
    !!a.selected === !!b.selected &&
    !!a.disabled === !!b.disabled &&
    a.tourRef === b.tourRef
  );
}

function sameVisual(a: DockConfig, b: DockConfig): boolean {
  return (
    a.id === b.id &&
    a.kind === b.kind &&
    a.center.label === b.center.label &&
    a.center.icon === b.center.icon &&
    !!a.center.extended === !!b.center.extended &&
    a.center.caption === b.center.caption &&
    a.center.tourRef === b.center.tourRef &&
    a.items.length === b.items.length &&
    a.items.every((item, i) => sameButton(item, b.items[i]))
  );
}

/**
 * Sets this screen's Dock. Pass null to have none, for example while the keyboard is up. Handlers may be new
 * on every render: the Dock always calls the latest ones and only redraws when what it shows changes.
 */
export function useContextDock(config: DockConfig | null) {
  const { key } = useRoute();
  useEffect(() => {
    const { entries } = useDockStore.getState();
    const previous = entries[key];
    if (!config) {
      removeEntry(key);
      return;
    }
    if (previous && sameVisual(previous.visual, config)) {
      previous.latest.current = config;
      return;
    }
    useDockStore.setState({ entries: { ...entries, [key]: { visual: config, latest: { current: config } } } });
  });
  useEffect(() => () => removeEntry(key), [key]);
}

function setHidden(key: string, hide: boolean) {
  const { hidden } = useDockStore.getState();
  if (!!hidden[key] === hide) {
    return;
  }
  const next = { ...hidden };
  if (hide) {
    next[key] = true;
  } else {
    delete next[key];
  }
  useDockStore.setState({ hidden: next });
}

/**
 * Hides the floating Dock on this screen while `hide` is true, for a screen that shows its own bottom bar in
 * its place. The tablet rail stays, as it never covers the bottom of the screen.
 */
export function useHideDock(hide: boolean) {
  const { key } = useRoute();
  useEffect(() => {
    setHidden(key, hide);
  }, [key, hide]);
  useEffect(() => () => setHidden(key, false), [key]);
}

/** True while the focused screen shows the floating Dock, so toasts can sit above it. */
export function useDockShown(): boolean {
  const { width } = useWindowDimensions();
  const config = useDockStore(s => (s.route ? s.entries[s.route]?.visual : undefined));
  const hidden = useDockStore(s => !!(s.route && s.hidden[s.route]));
  return !!config && !hidden && width < WIDE_MIN_WIDTH;
}

/**
 * An onScroll handler that folds the Dock while the user scrolls down to read and opens it again on the way
 * back up or near the top. Use with scrollEventThrottle={16}.
 */
export function useDockScroll() {
  const last = useRef(0);
  return useCallback((event: NativeSyntheticEvent<NativeScrollEvent> | { nativeEvent: NativeScrollEvent }) => {
    const y = event.nativeEvent.contentOffset.y;
    const delta = y - last.current;
    last.current = y;
    if (y <= 32) {
      setCollapsed(false);
    } else if (delta > 10) {
      setCollapsed(true);
    } else if (delta < -10) {
      setCollapsed(false);
    }
  }, []);
}

/**
 * For a list on one of the four main screens, which runs to the bottom of the screen and under the Dock: the
 * room it needs under its last row, and the scroll handler that folds the Dock.
 */
export function useDockList(): { bottom: number; onScroll?: ReturnType<typeof useDockScroll> } {
  const { width } = useWindowDimensions();
  const onScroll = useDockScroll();
  const docked = width < WIDE_MIN_WIDTH;
  return { bottom: docked ? DOCK_SPACE + 16 : 16, onScroll: docked ? onScroll : undefined };
}

export function ContextDock() {
  const entry = useDockStore(s => (s.route ? s.entries[s.route] : undefined));
  const collapsed = useDockStore(s => s.collapsed);
  const hidden = useDockStore(s => !!(s.route && s.hidden[s.route]));
  const { width } = useWindowDimensions();
  if (!entry) {
    return null;
  }
  const config = entry.visual;
  const latest = entry.latest;
  if (width >= WIDE_MIN_WIDTH) {
    if (config.kind !== 'tabs') {
      return null;
    }
    return (
      <Dock
        action={{ label: config.center.label, icon: config.center.icon }}
        onCreate={() => latest.current.center.onPress()}
        items={config.items.map(item => ({
          key: item.key,
          label: item.label,
          icon: item.icon ?? config.center.icon, // a 'tabs' set always has icons; the fallback only satisfies the type
          selected: !!item.selected,
          onPress: () => latest.current.items.find(i => i.key === item.key)?.onPress(),
        }))}
      />
    );
  }
  if (hidden) {
    return null;
  }
  return <FloatingDock config={config} latest={latest} collapsed={collapsed} />;
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced, () => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

function FloatingDock({
  config,
  latest,
  collapsed,
}: {
  config: DockConfig;
  latest: { current: DockConfig };
  collapsed: boolean;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const raised = useColor('raised');
  const [fold] = useState(() => new Animated.Value(collapsed ? 1 : 0));
  const [swap] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const to = collapsed ? 1 : 0;
    if (reduced) {
      fold.setValue(to);
      return;
    }
    const animation = Animated.timing(fold, {
      toValue: to,
      duration: MOTION.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [collapsed, reduced, fold]);

  // A new set of buttons rises into place; the panel under them stays, so the Dock reads as one object.
  useEffect(() => {
    if (reduced) {
      swap.setValue(1);
      return;
    }
    swap.setValue(0);
    const animation = Animated.timing(swap, {
      toValue: 1,
      duration: MOTION.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [config.id, reduced, swap]);

  const panelStyle = {
    opacity: fold.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [{ scaleX: fold.interpolate({ inputRange: [0, 1], outputRange: [1, 0.3] }) }],
  };
  const sideStyle = {
    opacity: Animated.multiply(swap, fold.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })),
    transform: [
      {
        translateY: Animated.add(
          fold.interpolate({ inputRange: [0, 1], outputRange: [0, 14] }),
          swap.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }),
        ),
      },
      { scale: fold.interpolate({ inputRange: [0, 1], outputRange: [1, 0.85] }) },
    ],
  };
  const centerStyle = {
    opacity: swap.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }),
    transform: [{ scale: swap.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }],
  };

  const press = (key: string) => () => latest.current.items.find(i => i.key === key)?.onPress();
  const longPress = (key: string) => () => latest.current.items.find(i => i.key === key)?.onLongPress?.();
  const middle = Math.ceil(config.items.length / 2);
  const side = (items: DockButton[]) => (
    <Animated.View pointerEvents={collapsed ? 'none' : 'auto'} style={[styles.side, sideStyle]}>
      {items.map(item => (
        <DockTab key={item.key} item={item} onPress={press(item.key)} onLongPress={longPress(item.key)} />
      ))}
    </Animated.View>
  );

  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom: insets.bottom + DOCK_GAP }]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.panel, { backgroundColor: raised, boxShadow: PANEL_SHADOW }, panelStyle]}
      />
      <View pointerEvents="box-none" accessibilityRole="toolbar" style={styles.row}>
        {side(config.items.slice(0, middle))}
        <Animated.View style={centerStyle}>
          <DockCenterButton center={config.center} raised={collapsed} onPress={() => latest.current.center.onPress()} />
        </Animated.View>
        {side(config.items.slice(middle))}
      </View>
    </View>
  );
}

function DockTab({ item, onPress, onLongPress }: { item: DockButton; onPress: () => void; onLongPress: () => void }) {
  const tone = item.selected ? 'accent' : 'text-muted';
  return (
    <View ref={item.tourRef} collapsable={false} style={styles.flex}>
      <Pressable
        accessibilityRole={item.selected === undefined ? 'button' : 'tab'}
        accessibilityLabel={item.count === undefined ? item.label : `${item.label}: ${item.count}`}
        accessibilityState={{ selected: item.selected, disabled: item.disabled }}
        disabled={item.disabled}
        onPress={onPress}
        onLongPress={item.onLongPress ? onLongPress : undefined}
        className={`h-12 min-w-12 items-center justify-center gap-0.5 overflow-hidden rounded-md ${
          item.selected ? 'bg-accent/15' : ''
        }`}
      >
        {item.count !== undefined && <CountBox count={item.count} />}
        {item.count === undefined && !!item.icon && (
          <Icon icon={item.icon} size={ICON.lg} color={tone} weight={item.selected ? 'fill' : 'regular'} />
        )}
        <Text variant="caption" tone={item.selected ? 'accent' : 'muted'} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {item.label}
        </Text>
      </Pressable>
    </View>
  );
}

function CountBox({ count }: { count: number }) {
  const color = useColor('text-muted');
  return (
    <View style={[styles.count, { borderColor: color }]}>
      <Text variant="caption" tone="muted" maxFontSizeMultiplier={1} style={styles.countText}>
        {count > 99 ? '99+' : count}
      </Text>
    </View>
  );
}

function DockCenterButton({ center, raised, onPress }: { center: DockCenter; raised: boolean; onPress: () => void }) {
  return (
    <View ref={center.tourRef} collapsable={false} style={raised ? styles.lifted : undefined}>
      <Pressable
        accessibilityLabel={center.caption ? `${center.caption} ${center.label}` : center.label}
        hapticOnPress
        onPress={onPress}
        style={center.extended ? styles.extended : undefined}
        className={`h-12 flex-row items-center justify-center gap-2 overflow-hidden rounded-lg bg-accent ${
          center.extended ? 'pl-3 pr-4' : 'w-12'
        }`}
      >
        <Icon icon={center.icon} size={ICON.lg} color="on-accent" weight="bold" />
        {center.extended && (
          <View style={styles.shrink}>
            {!!center.caption && (
              <Text
                variant="caption"
                tone="onAccent"
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
                style={styles.caption}
              >
                {center.caption}
              </Text>
            )}
            <Text
              variant="label"
              tone="onAccent"
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={center.caption ? styles.captioned : undefined}
            >
              {center.label}
            </Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  extended: { maxWidth: 164 },
  caption: { fontSize: 11, lineHeight: 13, opacity: 0.85 },
  captioned: { fontFamily: 'Inter-Bold', lineHeight: 18 },
  dock: { position: 'absolute', left: 16, right: 16, height: DOCK_HEIGHT },
  panel: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 24 },
  row: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: {
    width: 22,
    height: 22,
    marginVertical: 1,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: { fontSize: 11, lineHeight: 14 },
  lifted: { borderRadius: 16, boxShadow: PANEL_SHADOW },
});
