import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { Divider, ListItem, Section, Segmented, Slider, Stepper, SwitchRow } from '../../components/ui';
import { t } from '../../i18n';
import { useReaderSettings, type ViewerPrefs } from '../../store/useReaderSettings';
import { useSettings } from '../../store/useSettings';
import { font, space, useTheme } from '../../theme';
import {
  DIRECTION_OPTIONS,
  TAP_ZONE_HINTS,
  TAP_ZONE_OPTIONS,
  VIEW_MODE_HINTS,
  VIEW_MODE_OPTIONS,
} from './viewerPrefs';

type Props = {
  prefs: ViewerPrefs;
  onPrefsChange: (patch: Partial<ViewerPrefs>) => void;
};

export function ViewerSettingsForm({ prefs, onPrefsChange }: Props) {
  const { c } = useTheme();
  const s = useReaderSettings(
    useShallow(state => ({
      autoScroll: state.autoScroll,
      autoScrollSpeed: state.autoScrollSpeed,
      tapToScroll: state.tapToScroll,
      tapZone: state.tapZone,
      doubleTapZoom: state.doubleTapZoom,
      highResImages: state.highResImages,
      preloadPages: state.preloadPages,
      nextChapterDelay: state.nextChapterDelay,
      immersive: state.immersive,
      keepScreenOn: state.keepScreenOn,
      statusInfo: state.statusInfo,
    })),
  );
  const set = useReaderSettings(state => state.set);
  const setAutoScrollSpeed = useReaderSettings(state => state.setAutoScrollSpeed);
  const setPreloadPages = useReaderSettings(state => state.setPreloadPages);
  const setNextChapterDelay = useReaderSettings(state => state.setNextChapterDelay);
  const longPressMenu = useSettings(state => !state.disableLongPressMenu);
  const setAppSettings = useSettings(state => state.set);
  const [speedPreview, setSpeedPreview] = useState<number | null>(null);

  const vertical = prefs.viewMode === 'vertical';
  const caption = [font.caption, { color: c.muted }];
  const label = [font.body, { color: c.text }];
  const translate = <T,>(options: readonly { value: T; label: string }[]) =>
    options.map(option => ({ value: option.value, label: t(option.label) }));

  return (
    <View style={styles.root}>
      <Section title={t('View mode')}>
        <View style={styles.block}>
          <Segmented
            options={translate(VIEW_MODE_OPTIONS)}
            value={prefs.viewMode}
            onChange={viewMode => onPrefsChange({ viewMode })}
          />
          <Text style={caption}>{t(VIEW_MODE_HINTS[prefs.viewMode])}</Text>
        </View>
        <Divider />
        <View style={styles.block}>
          <Text style={label}>{t('Reading direction')}</Text>
          <Segmented
            options={translate(DIRECTION_OPTIONS)}
            value={prefs.direction}
            onChange={direction => onPrefsChange({ direction })}
            disabled={vertical}
          />
          <Text style={caption}>
            {vertical
              ? t('Only applies when turning pages.')
              : t('Right to left is for Japanese manga: swipe right to turn the page.')}
          </Text>
        </View>
        <Divider />
        <SwitchRow
          title={t('Gap between pages')}
          subtitle={t('Adds a divider between images in vertical mode')}
          value={prefs.pageGap}
          onValueChange={pageGap => onPrefsChange({ pageGap })}
        />
      </Section>

      <Section title={t('Scrolling and tapping')}>
        <SwitchRow
          title={t('Auto-scroll')}
          subtitle={t('Scrolls automatically when a chapter opens in vertical mode')}
          value={s.autoScroll}
          onValueChange={autoScroll => set({ autoScroll })}
        />
        <View style={styles.block}>
          <View style={styles.labelRow}>
            <Text style={[label, styles.flex]}>{t('Auto-scroll speed (vertical mode only)')}</Text>
            <Text style={[font.label, { color: c.accent }]}>
              {t('{speed} px/s', { speed: speedPreview ?? s.autoScrollSpeed })}
            </Text>
          </View>
          <Slider
            value={s.autoScrollSpeed}
            min={10}
            max={400}
            step={5}
            onChange={setSpeedPreview}
            onComplete={value => {
              setSpeedPreview(null);
              setAutoScrollSpeed(value);
            }}
          />
        </View>
        <Divider />
        <SwitchRow
          title={t('Tap to scroll')}
          subtitle={t('Tap the screen edges to scroll or turn the page, tap the middle to show the controls')}
          value={s.tapToScroll}
          onValueChange={tapToScroll => set({ tapToScroll })}
        />
        <View style={styles.block}>
          <Text style={label}>{t('Tap zones')}</Text>
          <Segmented
            options={translate(TAP_ZONE_OPTIONS)}
            value={s.tapZone}
            onChange={tapZone => set({ tapZone })}
            disabled={!s.tapToScroll}
          />
          <Text style={caption}>{t(TAP_ZONE_HINTS[s.tapToScroll ? s.tapZone : 'off'])}</Text>
        </View>
        <Divider />
        <SwitchRow
          title={t('Double-tap to zoom')}
          subtitle={t('Double-tap the middle of the screen to zoom in or out. Pinch with two fingers to zoom freely.')}
          value={s.doubleTapZoom}
          onValueChange={doubleTapZoom => set({ doubleTapZoom })}
        />
      </Section>

      <Section title={t('Images and preloading')}>
        <SwitchRow
          title={t('High-resolution images')}
          subtitle={t(
            'Shows the original images, sharper but uses more memory. Turn off if long images go blank or break.',
          )}
          value={s.highResImages}
          onValueChange={highResImages => set({ highResImages })}
        />
        <Divider />
        <ListItem
          title={t('Pages to preload')}
          subtitle={t('Loads the images of upcoming pages ahead of time')}
          right={<Stepper value={s.preloadPages} min={0} max={10} onChange={setPreloadPages} />}
        />
        <Divider />
        <ListItem
          title={t('Delay before next chapter')}
          subtitle={t('At the end of a chapter, counts down and then opens the next one')}
          right={
            <Stepper
              value={s.nextChapterDelay}
              min={0}
              max={10}
              onChange={setNextChapterDelay}
              format={value => (value === 0 ? t('Off') : t('{s} s', { s: value }))}
            />
          }
        />
      </Section>

      <Section title={t('Screen')}>
        <SwitchRow
          title={t('Full-screen mode')}
          subtitle={t('Hides the status bar and controls while reading')}
          value={s.immersive}
          onValueChange={immersive => set({ immersive })}
        />
        <Divider />
        <SwitchRow
          title={t('Status line')}
          subtitle={t(
            'When the controls are hidden, shows the chapter name, time, battery and page number in the bottom corner',
          )}
          value={s.statusInfo}
          onValueChange={statusInfo => set({ statusInfo })}
        />
        <Divider />
        <SwitchRow
          title={t('Keep screen on')}
          subtitle={t("Don't let the screen turn off while reading")}
          value={s.keepScreenOn}
          onValueChange={keepScreenOn => set({ keepScreenOn })}
        />
        <Divider />
        <SwitchRow
          title={t('Image long-press menu')}
          subtitle={t('Copy, share, open or reload the image')}
          value={longPressMenu}
          onValueChange={value => setAppSettings({ disableLongPressMenu: !value })}
        />
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg, paddingBottom: space.lg },
  block: { paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
