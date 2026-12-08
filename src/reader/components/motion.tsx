import { useEffect, useRef, type ReactNode } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  View,
  type ImageProps,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { radius, space, useTheme } from '../theme';

/**
 * The reader's motion kit. Every animation here is short, has no bounce past a small pop, and goes through
 * Reanimated, whose animations finish at once when the system asks for reduced motion.
 */
export const MOTION = { fast: 160, base: 220, slow: 320 } as const;

const PRESS_SPRING = { damping: 18, stiffness: 420, mass: 0.6 };

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** How far the control sinks while held. Small targets take 0.92, cards 0.97. */
  scaleTo?: number;
};

/** A Pressable that sinks a little while held and springs back, the press feedback of buttons and cards. */
export function PressableScale({ scaleTo = 0.96, style, onPressIn, onPressOut, ...props }: PressableScaleProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...props}
      onPressIn={event => {
        scale.value = withSpring(scaleTo, PRESS_SPRING);
        onPressIn?.(event);
      }}
      onPressOut={event => {
        scale.value = withSpring(1, PRESS_SPRING);
        onPressOut?.(event);
      }}
      style={[style, animated]}
    />
  );
}

const AnimatedImage = Animated.createAnimatedComponent(Image);

/** An image that fades in once it has loaded, instead of popping over its placeholder. */
export function FadeImage({ onLoad, style, ...props }: ImageProps) {
  const uri = typeof props.source === 'object' && props.source && 'uri' in props.source ? props.source.uri : undefined;
  const opacity = useSharedValue(0);
  // A recycled list cell gets a new cover: hide it again until the new one is in.
  const shown = useRef(uri);
  useEffect(() => {
    if (shown.current !== uri) {
      shown.current = uri;
      opacity.value = 0;
    }
  }, [uri, opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <AnimatedImage
      {...props}
      style={[style, animated]}
      onLoad={event => {
        opacity.value = withTiming(1, { duration: MOTION.base });
        onLoad?.(event);
      }}
    />
  );
}

/**
 * Scales its children up for a moment whenever `on` turns true, such as a bookmark being saved. Nothing
 * moves on the first render, so a screen that opens on a saved story stays still.
 */
export function Pop({ on, children, style }: { on: boolean; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const previous = useRef(on);
  useEffect(() => {
    if (on && !previous.current) {
      scale.value = withSequence(withTiming(1.28, { duration: 110 }), withSpring(1, { damping: 9, stiffness: 260 }));
    }
    previous.current = on;
  }, [on, scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A soft breathing block that stands in for content still loading. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.45, { duration: 700 }), -1, true);
  }, [opacity]);
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ backgroundColor: c.skeleton, borderRadius: radius.sm }, style, animated]} />;
}

/** Placeholder cards in the shape of a cover grid, while a site's list loads. */
export function SkeletonGrid({
  columns,
  rows = 3,
  label,
  style,
}: {
  columns: number;
  rows?: number;
  /** Read out by a screen reader in place of the blocks. */
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[styles.grid, style]}>
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={styles.gridRow}>
          {Array.from({ length: columns }, (__, col) => (
            <View key={col} style={styles.gridCell}>
              <Skeleton style={styles.cover} />
              <Skeleton style={styles.line} />
              <Skeleton style={styles.lineShort} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Placeholder rows in the shape of a chapter list. */
export function SkeletonRows({
  count = 6,
  label,
  style,
}: {
  count?: number;
  label: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={style}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.row}>
          <Skeleton style={styles.rowTitle} />
          <Skeleton style={styles.rowMeta} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flex: 1, padding: space.sm, overflow: 'hidden' },
  gridRow: { flexDirection: 'row' },
  // Same box as MangaGridItem, so the real cards land where the blocks were.
  gridCell: { flex: 1, padding: space.xs + 2 },
  cover: { aspectRatio: 2 / 3, borderRadius: radius.md },
  line: { height: 12, marginTop: space.sm, width: '90%' },
  lineShort: { height: 10, marginTop: 6, width: '55%' },
  row: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: 8 },
  rowTitle: { height: 14, width: '62%' },
  rowMeta: { height: 10, width: '36%' },
});
