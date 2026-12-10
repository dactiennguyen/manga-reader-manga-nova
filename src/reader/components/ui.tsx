import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Check, ChevronRight, Search, X } from './icons';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  ActivityIndicator,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeInDown,
  ZoomIn,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toast as studioToast } from '../../ui/Toast';

import { t } from '../i18n';
import { FAB_SHADOW, font, onBadge, radius, space, useTheme } from '../theme';
import type { LucideIcon } from './icons';
import { MOTION, PressableScale } from './motion';

/** A short message in Manganova's snackbar (ToastHost in AppRoot), above the Dock when it shows. */
export function toast(message: string): void {
  studioToast(message);
}

export type ConfirmOptions = { confirmText?: string; destructive?: boolean; cancelText?: string };

export type ConfirmRequest = { title: string; message?: string; options: ConfirmOptions; resolve: (ok: boolean) => void };

let confirmRequest: ConfirmRequest | null = null;
const confirmListeners = new Set<() => void>();

/** The pending question, for ConfirmHost (components/Confirm.tsx). */
export const confirmStore = {
  get: () => confirmRequest,
  subscribe: (listener: () => void) => {
    confirmListeners.add(listener);
    return () => {
      confirmListeners.delete(listener);
    };
  },
  answer: (ok: boolean) => {
    const current = confirmRequest;
    confirmRequest = null;
    confirmListeners.forEach(listener => listener());
    current?.resolve(ok);
  },
};

/** Asks a yes/no question in a Studio dialog (ConfirmHost draws it), not the system alert. */
export function confirm(title: string, message?: string, options: ConfirmOptions = {}): Promise<boolean> {
  return new Promise(resolve => {
    confirmRequest?.resolve(false);
    confirmRequest = { title, message, options, resolve };
    confirmListeners.forEach(listener => listener());
  });
}


export function Screen({
  children,
  style,
  edges = ['top', 'bottom'],
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  edges?: ('top' | 'bottom')[];
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.flex,
        { backgroundColor: c.bg },
        edges.includes('bottom') && { paddingBottom: insets.bottom },
        style,
      ]}
    >
      {edges.includes('top') && <View style={{ height: insets.top, backgroundColor: c.appBar }} />}
      {children}
    </View>
  );
}

export function Header({
  title,
  subtitle,
  onBack,
  hideBack,
  right,
  children,
}: {
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  hideBack?: boolean;
  right?: ReactNode;
  children?: ReactNode;
}) {
  const { c } = useTheme();
  const navigation = useNavigation();
  // A screen in the Dock has nowhere to go back to.
  const noBack = hideBack || (!onBack && navigation.getState()?.type === 'tab');
  return (
    <View style={[styles.header, { backgroundColor: c.appBar }]}>
      {!noBack && (
        <IconButton
          icon={ArrowLeft}
          color={c.onAppBar}
          onPress={onBack ?? (() => navigation.goBack())}
          accessibilityLabel={t('Back')}
        />
      )}
      <View style={[styles.flex, styles.headerTitle, noBack && { paddingLeft: space.md }]}>
        {children ?? (
          <>
            <Text
              numberOfLines={1}
              accessibilityRole="header"
              style={[noBack ? font.display : font.appBarTitle, { color: c.onAppBar }]}
            >
              {title}
            </Text>
            {!!subtitle && (
              <Text numberOfLines={1} style={[font.caption, styles.headerSubtitle, { color: c.onAppBar }]}>
                {subtitle}
              </Text>
            )}
          </>
        )}
      </View>
      {right && <View style={styles.row}>{right}</View>}
    </View>
  );
}


export function IconButton({
  icon: Icon,
  onPress,
  onLongPress,
  size = 22,
  color,
  badge,
  disabled,
  active,
  filled,
  accessibilityLabel,
  style,
}: {
  icon: LucideIcon;
  onPress?: () => void;
  onLongPress?: () => void;
  size?: number;
  color?: string;
  badge?: string | number;
  disabled?: boolean;
  /** Selected tool: soft accent background and a filled glyph. */
  active?: boolean;
  /** Selected state inside a list row: a filled glyph without the background. */
  filled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={active || filled ? { selected: true } : undefined}
      android_ripple={{ color: c.border, borderless: true, radius: 24 }}
      style={({ pressed }) => [
        styles.iconButton,
        active && { backgroundColor: c.accentSoft },
        { opacity: disabled ? 0.35 : pressed && Platform.OS !== 'android' ? 0.5 : 1 },
        style,
      ]}
    >
      <Icon
        size={size}
        color={color ?? (active || filled ? c.accent : c.text)}
        fill={active || filled ? (color ?? c.accent) : undefined}
      />
      {badge !== undefined && badge !== '' && badge !== 0 && (
        <View style={[styles.iconBadge, { backgroundColor: c.accent }]}>
          <Text style={[styles.iconBadgeText, { color: c.onAccent }]}>{badge}</Text>
        </View>
      )}
    </Pressable>
  );
}

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon: Icon,
  loading,
  disabled,
  small,
  style,
}: {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const palette = {
    primary: { bg: c.accent, fg: c.onAccent, border: c.accent },
    secondary: { bg: c.surfaceAlt, fg: c.text, border: c.surfaceAlt },
    ghost: { bg: 'transparent', fg: c.accent, border: 'transparent' },
    danger: { bg: c.dangerSoft, fg: c.danger, border: c.dangerSoft },
  }[variant];
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}
      style={[
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: palette.bg, borderColor: palette.border },
        disabled && styles.buttonDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.fg} />
      ) : (
        Icon && <Icon size={small ? 16 : 20} color={palette.fg} />
      )}
      <Text numberOfLines={1} style={[font.label, { color: palette.fg }]}>
        {title}
      </Text>
    </PressableScale>
  );
}

export function Fab({
  icon: Icon,
  label,
  accessibilityLabel,
  onPress,
  style,
}: {
  icon: LucideIcon;
  label?: string;
  accessibilityLabel?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      scaleTo={0.92}
      style={[styles.fab, { backgroundColor: c.accent, bottom: insets.bottom + 20, boxShadow: FAB_SHADOW }, style]}
    >
      <Icon size={24} color={c.onAccent} fill={c.onAccent} />
      {!!label && <Text style={[font.label, { color: c.onAccent }]}>{label}</Text>}
    </PressableScale>
  );
}


export function Chip({
  label,
  selected,
  onPress,
  onLongPress,
  icon: Icon,
  count,
  style,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  icon?: LucideIcon;
  count?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const fg = selected ? c.onAccent : c.textSecondary;
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={0.94}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      style={[styles.chip, { backgroundColor: selected ? c.accent : c.surfaceAlt }, style]}
    >
      {Icon && <Icon size={16} color={fg} fill={selected ? fg : undefined} />}
      <Text style={[styles.chipLabel, { color: fg }]}>{label}</Text>
      {count !== undefined && <Text style={[font.caption, { color: selected ? c.onAccent : c.muted }]}>{count}</Text>}
    </PressableScale>
  );
}

export function ChipRow({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.chipScroll}
      contentContainerStyle={[styles.chipRow, style]}
    >
      {children}
    </ScrollView>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.segmented, { backgroundColor: c.surfaceAlt }, disabled && styles.disabled]}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityState={{ selected: active, disabled: !!disabled }}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              active && { backgroundColor: c.elevated },
            ]}
          >
            <Text
              numberOfLines={1}
              // A longer word ("Horizontal") shrinks a little instead of being cut.
              adjustsFontSizeToFit
              minimumFontScale={0.8}
              style={[font.label, { color: active ? c.text : c.textSecondary }]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TabBar<T extends string>({
  tabs,
  value,
  onChange,
  right,
  stretch,
}: {
  tabs: readonly { key: T; label: string; badge?: number }[];
  value: T;
  onChange: (key: T) => void;
  right?: ReactNode;
  stretch?: boolean;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.tabBar, { backgroundColor: c.bg, borderBottomColor: c.border }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.flex}
        contentContainerStyle={[styles.tabScroll, stretch && styles.flexGrow]}
      >
        {tabs.map(tab => {
          const active = tab.key === value;
          return (
            <Pressable
              key={tab.key}
              onPress={() => onChange(tab.key)}
              android_ripple={{ color: c.border }}
              style={[styles.tab, stretch && styles.flex]}
            >
              <View style={styles.row}>
                <Text style={[styles.tabLabel, { color: active ? c.accent : c.textSecondary }]}>{tab.label}</Text>
                {!!tab.badge && <Badge text={String(tab.badge)} />}
              </View>
              <View style={[styles.tabIndicator, active && { backgroundColor: c.accent }]} />
            </Pressable>
          );
        })}
      </ScrollView>
      {right && <View style={styles.tabRight}>{right}</View>}
    </View>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
}) {
  const { c } = useTheme();
  return (
    <Pressable onPress={() => onChange(!checked)} style={styles.checkboxRow} hitSlop={6}>
      <View
        style={[
          styles.checkbox,
          { borderColor: checked ? c.accent : c.controlBorder },
          checked && { backgroundColor: c.accent },
        ]}
      >
        {checked && <Check size={16} color={c.onAccent} strokeWidth={3} />}
      </View>
      {!!label && <Text style={[font.body, styles.flex, { color: c.text }]}>{label}</Text>}
    </Pressable>
  );
}

export function Radio({
  selected,
  onPress,
  label,
  description,
}: {
  selected: boolean;
  onPress: () => void;
  label: string;
  description?: string;
}) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={styles.radioRow}>
      <View style={[styles.radio, { borderColor: selected ? c.accent : c.controlBorder }]}>
        {selected && <View style={[styles.radioDot, { backgroundColor: c.accent }]} />}
      </View>
      <View style={styles.flex}>
        <Text style={[font.body, { color: c.text }]}>{label}</Text>
        {!!description && <Text style={[font.caption, { color: c.muted }]}>{description}</Text>}
      </View>
    </Pressable>
  );
}

export function Stepper({
  value,
  onChange,
  min,
  max,
  step = 1,
  format,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  format?: (value: number) => string;
}) {
  const { c } = useTheme();
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <View style={styles.stepper}>
      <Pressable
        onPress={() => onChange(clamp(value - step))}
        disabled={value <= min}
        style={[styles.stepButton, { backgroundColor: c.surfaceAlt }, value <= min && styles.dimmed]}
      >
        <Text style={[styles.stepGlyph, { color: c.text }]}>−</Text>
      </Pressable>
      <Text style={[font.label, styles.stepValue, { color: c.text }]}>
        {format ? format(value) : value}
      </Text>
      <Pressable
        onPress={() => onChange(clamp(value + step))}
        disabled={value >= max}
        style={[styles.stepButton, { backgroundColor: c.surfaceAlt }, value >= max && styles.dimmed]}
      >
        <Text style={[styles.stepGlyph, { color: c.text }]}>+</Text>
      </Pressable>
    </View>
  );
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  onComplete,
  disabled,
  style,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange?: (value: number) => void;
  onComplete?: (value: number) => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const [width, setWidth] = useState(1);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const ref = useRef({ width, min, max, step, onChange, onComplete, startX: 0 });
  ref.current = { ...ref.current, width, min, max, step, onChange, onComplete };

  const valueAt = (x: number) => {
    const r = ref.current;
    const ratio = Math.min(1, Math.max(0, x / r.width));
    const raw = r.min + ratio * (r.max - r.min);
    return Math.min(r.max, Math.max(r.min, Math.round(raw / r.step) * r.step));
  };

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => {
        ref.current.startX = event.nativeEvent.locationX;
        const v = valueAt(ref.current.startX);
        setDragValue(v);
        ref.current.onChange?.(v);
      },
      onPanResponderMove: (_, gesture) => {
        const v = valueAt(ref.current.startX + gesture.dx);
        setDragValue(v);
        ref.current.onChange?.(v);
      },
      onPanResponderRelease: (_, gesture) => {
        const v = valueAt(ref.current.startX + gesture.dx);
        setDragValue(null);
        ref.current.onComplete?.(v);
      },
      onPanResponderTerminate: () => setDragValue(null),
    }),
  ).current;

  const shown = dragValue ?? value;
  const ratio = max > min ? (shown - min) / (max - min) : 0;
  return (
    <View
      style={[styles.slider, disabled && styles.disabled, style]}
      onLayout={e => setWidth(Math.max(1, e.nativeEvent.layout.width))}
      pointerEvents={disabled ? 'none' : 'auto'}
      {...responder.panHandlers}
    >
      <View pointerEvents="none" style={[styles.sliderTrack, { backgroundColor: c.surfaceAlt }]}>
        <View style={[styles.sliderFill, { width: `${ratio * 100}%`, backgroundColor: c.accent }]} />
      </View>
      <View
        pointerEvents="none"
        style={[styles.sliderThumb, { left: ratio * width - 10, backgroundColor: c.accent, borderColor: c.surface }]}
      />
    </View>
  );
}


export function Section({
  title,
  footer,
  action,
  children,
  style,
}: {
  title?: string;
  footer?: string;
  /** A small control on the right of the title, such as a ghost button. */
  action?: ReactNode;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const heading = !!title && (
    <Text accessibilityRole="header" style={[font.heading, styles.sectionTitle, action ? styles.flex : null, { color: c.text }]}>
      {title}
    </Text>
  );
  return (
    <View style={[styles.section, style]}>
      {action ? (
        <View style={styles.sectionHead}>
          {heading}
          {action}
        </View>
      ) : (
        heading
      )}
      <View style={[styles.card, { backgroundColor: c.surface }]}>{children}</View>
      {!!footer && <Text style={[font.caption, styles.sectionFooter, { color: c.muted }]}>{footer}</Text>}
    </View>
  );
}

export function ListItem({
  title,
  subtitle,
  icon: Icon,
  iconColor,
  left,
  right,
  onPress,
  onLongPress,
  destructive,
  chevron,
  selected,
  titleLines = 1,
  disabled,
}: {
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  iconColor?: string;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  destructive?: boolean;
  chevron?: boolean;
  selected?: boolean;
  titleLines?: number;
  disabled?: boolean;
}) {
  const { c } = useTheme();
  const color = destructive ? c.danger : c.text;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || (!onPress && !onLongPress)}
      android_ripple={{ color: c.border }}
      style={({ pressed }) => [
        styles.listItem,
        selected && { backgroundColor: c.accentSoft },
        { opacity: disabled ? 0.45 : pressed && Platform.OS !== 'android' ? 0.6 : 1 },
      ]}
    >
      {left ?? (Icon && <Icon size={20} color={iconColor ?? (destructive ? c.danger : c.textSecondary)} />)}
      <View style={styles.flex}>
        <Text numberOfLines={titleLines} style={[font.body, { color }]}>
          {title}
        </Text>
        {!!subtitle && (
          <Text numberOfLines={2} style={[font.caption, { color: c.muted }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {right}
      {chevron && <ChevronRight size={18} color={c.muted} />}
    </Pressable>
  );
}

export function SwitchRow({
  title,
  subtitle,
  value,
  onValueChange,
  icon,
  disabled,
}: {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  return (
    <ListItem
      title={title}
      subtitle={subtitle}
      icon={icon}
      titleLines={2}
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      right={
        <StudioSwitch value={value} onValueChange={onValueChange} disabled={disabled} label={title} />
      }
    />
  );
}

/** Manganova's switch: a filled coral track with a paper knob when on, an outline with a muted knob when off. */
export function StudioSwitch({
  value,
  onValueChange,
  disabled,
  label,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  const { c } = useTheme();
  const on = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    on.value = withTiming(value ? 1 : 0, { duration: MOTION.fast });
  }, [value, on]);
  const { accent, controlBorder, onAccent, muted } = c;
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], ['transparent', accent]),
    borderColor: interpolateColor(on.value, [0, 1], [controlBorder, accent]),
  }));
  const knob = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(on.value, [0, 1], [muted, onAccent]),
    transform: [{ translateX: on.value * SWITCH_TRAVEL }],
  }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      hitSlop={10}
      onPress={() => onValueChange(!value)}
    >
      <Animated.View style={[styles.switchTrack, track, disabled && styles.disabled]}>
        <Animated.View style={[styles.switchKnob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

/** Track 48 less its 1dp borders, 2dp padding and the 20dp knob. */
const SWITCH_TRAVEL = 48 - 2 - 4 - 20;

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const { c } = useTheme();
  const pct = `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` as const;
  const fill = useAnimatedStyle(() => ({ width: withTiming(pct, { duration: MOTION.base }) }), [pct]);
  return (
    <View style={[styles.progressTrack, { backgroundColor: c.surfaceAlt }]}>
      <Animated.View style={[styles.progressFill, { backgroundColor: color ?? c.accent }, fill]} />
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { c } = useTheme();
  return <View style={[styles.divider, { backgroundColor: c.border, marginLeft: inset }]} />;
}

export function Badge({ text, color, style }: { text: string; color?: string; style?: StyleProp<ViewStyle> }) {
  const { c, dark } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: color ?? c.accent }, style]}>
      <Text style={[styles.badgeText, { color: color ? onBadge(dark) : c.onAccent }]}>{text}</Text>
    </View>
  );
}


export function EmptyState({
  icon: Icon,
  title,
  message,
  action,
  style,
}: {
  icon?: LucideIcon;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void; icon?: LucideIcon };
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <Animated.View entering={FadeInDown.duration(MOTION.slow)} style={[styles.empty, style]}>
      {Icon && (
        <Animated.View
          entering={ZoomIn.delay(80).springify().damping(14)}
          style={[styles.emptyIcon, { backgroundColor: c.accentSoft }]}
        >
          <Icon size={32} color={c.accent} />
        </Animated.View>
      )}
      <Text style={[font.heading, styles.center, { color: c.text }]}>{title}</Text>
      {!!message && <Text style={[font.label, styles.center, { color: c.textSecondary }]}>{message}</Text>}
      {action && <Button title={action.label} icon={action.icon} onPress={action.onPress} style={styles.emptyAction} />}
    </Animated.View>
  );
}

export function LoadingView({ label, style }: { label?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[styles.empty, style]}>
      <ActivityIndicator color={c.accent} size="large" />
      {!!label && <Text style={[font.body, { color: c.muted }]}>{label}</Text>}
    </View>
  );
}


type TextFieldProps = TextInputProps & {
  ref?: Ref<ComponentRef<typeof TextInput>>;
  icon?: LucideIcon;
  onClear?: () => void;
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
};

export function TextField({ ref, icon: Icon, onClear, style, inputStyle, ...props }: TextFieldProps) {
  const { c } = useTheme();
  return (
    <View style={[styles.field, { backgroundColor: c.surface, borderColor: c.controlBorder }, style]}>
      {Icon && <Icon size={18} color={c.muted} />}
      <TextInput
        ref={ref}
        placeholderTextColor={c.muted}
        selectionColor={c.accent}
        {...props}
        style={[styles.fieldInput, font.body, { color: c.text }, inputStyle]}
      />
      {onClear && !!props.value && (
        <Pressable onPress={onClear} hitSlop={8}>
          <X size={18} color={c.muted} />
        </Pressable>
      )}
    </View>
  );
}

export function SearchField(props: Omit<TextFieldProps, 'icon'>) {
  return (
    <TextField
      icon={Search}
      returnKeyType="search"
      autoCorrect={false}
      autoCapitalize="none"
      {...props}
    />
  );
}

export function FieldLabel({ children }: { children: string }) {
  const { c } = useTheme();
  return <Text style={[font.label, styles.fieldLabel, { color: c.textSecondary }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  bold: { fontFamily: 'Inter-Bold' },
  center: { textAlign: 'center' },
  disabled: { opacity: 0.4 },
  dimmed: { opacity: 0.4 },
  flexGrow: { flexGrow: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: space.xs,
    gap: space.xs,
  },
  headerTitle: { paddingLeft: space.sm },
  headerSubtitle: { opacity: 0.7 },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadge: {
    position: 'absolute',
    top: 6,
    right: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBadgeText: { fontSize: 10, fontFamily: 'Inter-Bold' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: 48,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 0,
    overflow: 'hidden',
  },
  buttonDisabled: { opacity: 0.45 },
  buttonSmall: { minHeight: 36, paddingHorizontal: space.md, gap: 6 },
  fab: {
    position: 'absolute',
    right: 16,
    minWidth: 56,
    height: 56,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    overflow: 'hidden',
  },
  chipLabel: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter-Medium' },
  // A horizontal ScrollView grows to fill a column; a chip row keeps its own height.
  chipScroll: { flexGrow: 0, flexShrink: 0 },
  chipRow: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  segmented: { flexDirection: 'row', gap: 4, padding: 4, minHeight: 48, borderRadius: radius.md },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radius.sm,
  },
  tabBar: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  tabScroll: { paddingHorizontal: space.xs },
  tab: { alignItems: 'center', paddingTop: 14, paddingHorizontal: 14 },
  tabLabel: { fontSize: 14, lineHeight: 20, fontFamily: 'Inter-Medium' },
  tabIndicator: { height: 3, alignSelf: 'stretch', marginTop: 11, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  tabRight: { flexDirection: 'row', alignItems: 'center', paddingRight: space.xs },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48 },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: space.lg },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 12, height: 12, borderRadius: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepButton: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepGlyph: { fontSize: 18, fontFamily: 'Inter-SemiBold' },
  stepValue: { minWidth: 44, textAlign: 'center' },
  slider: { height: 36, justifyContent: 'center' },
  sliderTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
  sliderFill: { height: 6 },
  sliderThumb: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 3 },
  section: { gap: space.sm },
  sectionTitle: { paddingHorizontal: space.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'center', paddingRight: space.sm },
  sectionFooter: { paddingHorizontal: space.lg },
  card: { borderRadius: radius.lg, overflow: 'hidden', marginHorizontal: space.lg },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md + 2,
    minHeight: 56,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  divider: { height: StyleSheet.hairlineWidth },
  progressTrack: { height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 6 },
  progressFill: { height: 6, borderRadius: 3 },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 2,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  switchKnob: { width: 20, height: 20, borderRadius: 10 },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  badgeText: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-SemiBold' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xl },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  emptyAction: { marginTop: space.sm },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 48,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: space.md,
  },
  fieldInput: { flex: 1, paddingVertical: 10 },
  fieldLabel: { marginBottom: 6, marginTop: space.md },
});
