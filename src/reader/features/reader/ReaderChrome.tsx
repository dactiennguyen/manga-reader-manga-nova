import { memo, useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';

import {
  ArrowLeft,
  ArrowLeftRight,
  Bookmark,
  Columns2,
  Download,
  Ellipsis,
  GalleryHorizontal,
  GalleryThumbnails,
  GalleryVertical,
  Gauge,
  Hand,
  List,
  Pause,
  Play,
  RectangleVertical,
  ScreenLockLandscape,
  ScreenLockPortrait,
  ScreenRotation,
  SkipBack,
  SkipForward,
  SplitScreen,
  Sun,
  type LucideIcon,
} from '../../components/icons';
import { msg, t } from '../../i18n';
import type { OrientationLock } from '../../lib/screen';
import type { DownloadStatus } from '../../store/useDownloads';
import { useReaderSettings, type ViewMode } from '../../store/useReaderSettings';
import { darkPalette, radius, space } from '../../theme';
import { PANEL_SHADOW } from '../../../ui/Tools';
import {
  BrightnessSlider,
  CHROME_ACCENT,
  ChromeButton,
  ChromeSlider,
  ProgressSlider,
  useChromeAnimation,
} from './chromeParts';
import { useStoreValue, type ValueStore } from './valueStore';
import { VIEW_MODE_NAMES, VIEW_MODE_OPTIONS } from './viewerPrefs';

export type ReaderChromeActions = {
  onBack: () => void;
  onSeek: (page: number) => void;
  onOpenChapters: () => void;
  onOpenOverview: () => void;
  onOpenMenu: () => void;
  onPickViewMode: (mode: ViewMode) => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  onBookmark: () => void;
  onDownload: () => void;
  onToggleTapToScroll: () => void;
  onToggleDirection: () => void;
  onToggleGap: () => void;
  onToggleAutoScroll: () => void;
  onToggleOrientation: () => void;
};

type Props = {
  visible: boolean;
  chapterName: string;
  pageStore: ValueStore<number>;
  total: number;
  viewMode: ViewMode;
  rtl: boolean;
  pageGap: boolean;
  autoPlaying: boolean;
  tapToScroll: boolean;
  bookmarked: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  downloadStatus?: DownloadStatus;
  orientationLock?: OrientationLock;
  actions: ReaderChromeActions;
};

/** The chrome always sits on the page in dark ink, whatever the app theme, so the page stays the brightest thing. */
const INK = {
  panel: 'rgba(31,27,22,0.97)',
  well: darkPalette.surfaceAlt,
  text: darkPalette.text,
  muted: darkPalette.muted,
  selected: darkPalette.accentSoft,
  border: darkPalette.border,
} as const;

const MODE_ICONS: Record<ViewMode, LucideIcon> = {
  vertical: GalleryVertical,
  horizontal: GalleryHorizontal,
  single: RectangleVertical,
  double: Columns2,
};

const DOWNLOAD_LABEL: Record<DownloadStatus, string> = {
  queued: msg('Chapter waiting to download'),
  downloading: msg('Downloading chapter'),
  paused: msg('Chapter download paused'),
  done: msg('Chapter downloaded'),
  error: msg('Chapter download failed, tap to try again'),
};

const DOWNLOAD_SHORT: Record<DownloadStatus, string> = {
  queued: msg('Queued|chapter download'),
  downloading: msg('Downloading'),
  paused: msg('Paused|chapter download'),
  done: msg('Downloaded'),
  error: msg('Retry|download'),
};

const LOCK_LABEL: Record<OrientationLock, string> = {
  auto: msg('Lock rotation'),
  portrait: msg('Portrait lock'),
  landscape: msg('Landscape lock'),
};

type Section = 'mode' | 'auto' | 'light';

/**
 * Two floating ink panels over the page: the chapter on top, and below it the page slider with the chapter
 * jumps and one row of labelled tools. Reading mode, auto-scroll and brightness open inside the lower panel,
 * so nothing ever covers the middle of the page.
 */
export const ReaderChrome = memo(function ReaderChromeView({
  visible,
  chapterName,
  pageStore,
  total,
  viewMode,
  rtl,
  pageGap,
  autoPlaying,
  tapToScroll,
  bookmarked,
  hasPrev,
  hasNext,
  downloadStatus,
  orientationLock,
  actions,
}: Props) {
  const insets = useSafeAreaInsets();
  const anim = useChromeAnimation(visible);
  const [section, setSection] = useState<Section | null>(null);

  useEffect(() => {
    if (!visible) {
      setSection(null);
    }
  }, [visible]);

  const toggle = (next: Section) => setSection(value => (value === next ? null : next));
  const vertical = viewMode === 'vertical';
  const horizontalAxis = viewMode === 'horizontal' || viewMode === 'double';
  const downloaded = downloadStatus === 'done';

  return (
    <>
      <Animated.View
        pointerEvents={anim.pointerEvents}
        style={[styles.edge, styles.top, { paddingTop: insets.top + space.sm }, anim.top]}
      >
        <View style={[styles.panel, styles.topPanel]}>
          <ChromeButton icon={ArrowLeft} color={INK.text} onPress={actions.onBack} accessibilityLabel={t('Back')} />
          <View style={styles.heading}>
            <Text numberOfLines={1} style={styles.title}>
              {chapterName}
            </Text>
            {total > 0 && <PageCaption store={pageStore} total={total} />}
          </View>
          <View style={[styles.round, bookmarked && styles.buttonOn]}>
            <ChromeButton
              icon={Bookmark}
              color={bookmarked ? CHROME_ACCENT : INK.text}
              filled={bookmarked}
              onPress={actions.onBookmark}
              accessibilityLabel={bookmarked ? t('Bookmarked') : t('Add to bookmarks')}
            />
          </View>
          <ChromeButton
            icon={Ellipsis}
            color={INK.text}
            onPress={actions.onOpenMenu}
            accessibilityLabel={t('Reading options')}
          />
        </View>
      </Animated.View>

      <Animated.View
        pointerEvents={anim.pointerEvents}
        style={[styles.edge, styles.bottom, { paddingBottom: insets.bottom + space.sm }, anim.bottom]}
      >
        <View style={[styles.panel, styles.bottomPanel]}>
          {section === 'mode' && (
            <Drawer title={t('Reading mode')}>
              <View style={styles.modes}>
                {VIEW_MODE_OPTIONS.map(({ value: mode, label }) => (
                  <ModeOption
                    key={mode}
                    icon={MODE_ICONS[mode]}
                    label={t(label)}
                    hint={t(VIEW_MODE_NAMES[mode])}
                    selected={mode === viewMode}
                    onPress={() => actions.onPickViewMode(mode)}
                  />
                ))}
              </View>
              <View style={styles.chips}>
                {vertical ? (
                  <OptionChip
                    icon={SplitScreen}
                    label={t('Page gap')}
                    selected={pageGap}
                    onPress={actions.onToggleGap}
                  />
                ) : (
                  <OptionChip
                    icon={ArrowLeftRight}
                    label={t('Right to left|chip')}
                    selected={horizontalAxis && rtl}
                    disabled={!horizontalAxis}
                    onPress={actions.onToggleDirection}
                  />
                )}
                <OptionChip
                  icon={Hand}
                  label={t('Tap to scroll')}
                  selected={tapToScroll}
                  onPress={actions.onToggleTapToScroll}
                />
                {orientationLock && (
                  <OptionChip
                    icon={ORIENTATION_ICONS[orientationLock]}
                    label={t(LOCK_LABEL[orientationLock])}
                    selected={orientationLock !== 'auto'}
                    onPress={actions.onToggleOrientation}
                  />
                )}
              </View>
            </Drawer>
          )}
          {section === 'auto' && (
            <Drawer title={t('Auto-scroll')}>
              <AutoScrollControls playing={autoPlaying} enabled={vertical} onToggle={actions.onToggleAutoScroll} />
            </Drawer>
          )}
          {section === 'light' && (
            <Drawer title={t('Brightness')}>
              <BrightnessSlider color={CHROME_ACCENT} iconColor={INK.muted} />
            </Drawer>
          )}

          {total > 0 && (
            <View style={styles.progressRow}>
              <ChromeButton
                icon={SkipBack}
                color={INK.text}
                size={20}
                disabled={!hasPrev}
                onPress={actions.onPrevChapter}
                accessibilityLabel={t('Previous chapter')}
              />
              <ProgressSlider
                store={pageStore}
                total={total}
                onSeek={actions.onSeek}
                textColor={INK.muted}
                trackColor={INK.well}
              />
              <ChromeButton
                icon={SkipForward}
                color={INK.text}
                size={20}
                disabled={!hasNext}
                onPress={actions.onNextChapter}
                accessibilityLabel={t('Next chapter')}
              />
            </View>
          )}

          <View style={styles.tools}>
            <ToolTab icon={List} label={t('Chapters')} onPress={actions.onOpenChapters} />
            <ToolTab
              icon={GalleryThumbnails}
              label={t('Pages')}
              disabled={total === 0}
              onPress={actions.onOpenOverview}
            />
            <ToolTab
              icon={MODE_ICONS[viewMode]}
              label={t('Reading mode')}
              selected={section === 'mode'}
              onPress={() => toggle('mode')}
            />
            <ToolTab
              icon={autoPlaying ? Pause : Gauge}
              label={t('Auto-scroll')}
              selected={section === 'auto' || autoPlaying}
              onPress={() => toggle('auto')}
            />
            <ToolTab
              icon={Sun}
              label={t('Brightness')}
              selected={section === 'light'}
              onPress={() => toggle('light')}
            />
            <ToolTab
              icon={Download}
              label={downloadStatus ? t(DOWNLOAD_SHORT[downloadStatus]) : t('Download|chapter')}
              accessibilityLabel={downloadStatus ? t(DOWNLOAD_LABEL[downloadStatus]) : t('Download this chapter')}
              selected={downloaded}
              onPress={actions.onDownload}
            />
          </View>
        </View>
      </Animated.View>
    </>
  );
});

function PageCaption({ store, total }: { store: ValueStore<number>; total: number }) {
  const index = useStoreValue(store);
  return (
    <Text numberOfLines={1} style={styles.caption}>
      {t('Page {n} / {total}', { n: Math.max(1, Math.min(total, index + 1)), total })}
    </Text>
  );
}

function Drawer({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.drawer}>
      <Text style={styles.drawerTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ToolTab({
  icon: Icon,
  label,
  selected = false,
  disabled = false,
  onPress,
  accessibilityLabel,
}: {
  icon: LucideIcon;
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}) {
  const color = selected ? CHROME_ACCENT : INK.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      android_ripple={{ color: 'rgba(255,255,255,0.12)', borderless: false }}
      style={[styles.tool, selected && styles.toolOn, disabled && styles.disabled]}
    >
      <Icon size={22} color={color} fill={selected ? color : undefined} />
      <Text numberOfLines={1} style={[styles.toolLabel, { color: selected ? CHROME_ACCENT : INK.muted }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function ModeOption({
  icon: Icon,
  label,
  hint,
  selected,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  hint: string;
  selected: boolean;
  onPress: () => void;
}) {
  const color = selected ? CHROME_ACCENT : INK.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={hint}
      accessibilityState={{ selected }}
      android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
      style={[styles.mode, selected && styles.modeOn]}
    >
      <Icon size={20} color={color} />
      <Text numberOfLines={1} style={[styles.modeLabel, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function OptionChip({
  icon: Icon,
  label,
  selected,
  disabled = false,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const color = selected ? CHROME_ACCENT : INK.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={4}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      android_ripple={{ color: 'rgba(255,255,255,0.12)' }}
      style={[styles.chip, selected && styles.chipOn, disabled && styles.disabled]}
    >
      <Icon size={18} color={color} />
      <Text numberOfLines={1} style={[styles.chipLabel, { color }]}>
        {label}
      </Text>
    </Pressable>
  );
}

function AutoScrollControls({
  playing,
  enabled,
  onToggle,
}: {
  playing: boolean;
  enabled: boolean;
  onToggle: () => void;
}) {
  const { speed, setSpeed } = useReaderSettings(
    useShallow(state => ({ speed: state.autoScrollSpeed, setSpeed: state.setAutoScrollSpeed })),
  );
  const [preview, setPreview] = useState<number | null>(null);
  return (
    <>
      <View style={styles.autoRow}>
        <ChromeSlider
          value={speed}
          min={10}
          max={400}
          step={5}
          disabled={!enabled}
          trackColor={INK.well}
          onChange={setPreview}
          onComplete={value => {
            setPreview(null);
            setSpeed(value);
          }}
          style={styles.flex}
        />
        <Text style={styles.autoValue}>{t('{speed} px/s', { speed: preview ?? speed })}</Text>
        <Pressable
          onPress={onToggle}
          disabled={!enabled}
          accessibilityRole="button"
          accessibilityLabel={playing ? t('Stop auto-scroll') : t('Start auto-scroll')}
          android_ripple={{ color: 'rgba(0,0,0,0.15)', foreground: true }}
          style={[styles.play, !enabled && styles.disabled]}
        >
          {playing ? (
            <Pause size={20} color={darkPalette.onAccent} strokeWidth={2.5} />
          ) : (
            <Play size={20} color={darkPalette.onAccent} strokeWidth={2.5} />
          )}
        </Pressable>
      </View>
      {!enabled && <Text style={styles.note}>{t('Only works in vertical scroll. Change it under Reading mode.')}</Text>}
    </>
  );
}

const ORIENTATION_ICONS = {
  auto: ScreenRotation,
  portrait: ScreenLockPortrait,
  landscape: ScreenLockLandscape,
} as const;

export function OrientationButton({
  lock,
  color,
  onPress,
}: {
  lock: OrientationLock;
  color: string;
  onPress: () => void;
}) {
  return (
    <ChromeButton
      icon={ORIENTATION_ICONS[lock]}
      color={lock === 'auto' ? color : CHROME_ACCENT}
      onPress={onPress}
      accessibilityLabel={lock === 'auto' ? t('Lock screen rotation') : t('Unlock screen rotation')}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  disabled: { opacity: 0.35 },
  edge: { position: 'absolute', left: 0, right: 0, paddingHorizontal: space.md, alignItems: 'center' },
  top: { top: 0 },
  bottom: { bottom: 0 },
  panel: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: INK.panel,
    borderRadius: radius.xl,
    boxShadow: PANEL_SHADOW,
  },
  topPanel: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.xs },
  heading: { flex: 1, paddingHorizontal: space.xs },
  title: { color: INK.text, fontSize: 15, lineHeight: 20, fontFamily: 'Inter-SemiBold' },
  caption: { color: INK.muted, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  round: { borderRadius: 22, overflow: 'hidden' },
  buttonOn: { backgroundColor: INK.selected },
  bottomPanel: { paddingHorizontal: space.sm, paddingTop: space.xs, paddingBottom: space.sm },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: space.xs, minHeight: 48 },
  tools: { flexDirection: 'row', gap: 2 },
  tool: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  toolOn: { backgroundColor: INK.selected },
  toolLabel: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Medium' },
  drawer: {
    gap: space.sm,
    marginHorizontal: space.xs,
    marginTop: space.sm,
    marginBottom: space.xs,
    paddingBottom: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: INK.border,
  },
  drawerTitle: { color: INK.text, fontSize: 13, lineHeight: 18, fontFamily: 'Inter-SemiBold' },
  modes: { flexDirection: 'row', gap: space.sm },
  mode: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderRadius: radius.md,
    backgroundColor: INK.well,
    borderWidth: 1.5,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  modeOn: { backgroundColor: INK.selected, borderColor: CHROME_ACCENT },
  modeLabel: { fontSize: 12, lineHeight: 16, fontFamily: 'Inter-Medium' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    minHeight: 40,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: INK.well,
    overflow: 'hidden',
  },
  chipOn: { backgroundColor: INK.selected },
  chipLabel: { fontSize: 13, lineHeight: 18, fontFamily: 'Inter-Medium' },
  autoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  autoValue: { color: INK.muted, fontSize: 12, minWidth: 64, textAlign: 'right', fontVariant: ['tabular-nums'] },
  play: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CHROME_ACCENT,
  },
  note: { color: INK.muted, fontSize: 12, lineHeight: 16 },
});
