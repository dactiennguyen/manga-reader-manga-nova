import { memo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useAppNavigation } from '../../app/routes';
import { Globe, VenetianMask } from '../../components/icons';
import { t } from '../../i18n';
import { useSettings, type HomeWidget } from '../../store/useSettings';
import { font, radius, space, useTheme } from '../../theme';
import {
  BookmarksWidget,
  ContinueReadingWidget,
  MediaSitesWidget,
  QuickAccessWidget,
  SourceFeedWidget,
  WebBookmarksWidget,
} from './HomeWidgets';
import type { TourRegister } from './Tour';

/**
 * The start page: Home in the Dock and every new browser tab show the same widgets, in the order the user set
 * in "Customize home page". Home puts its own header above, so it hides the brand row.
 */
export const HomePage = memo(function StartPage({
  incognito = false,
  brand = true,
  onOpenUrl,
  registerTour,
  bottomSpace = 0,
  onScroll,
  style,
}: {
  incognito?: boolean;
  brand?: boolean;
  onOpenUrl: (url: string) => void;
  onFocusSearch?: () => void;
  registerTour?: TourRegister;
  /** Room under the last widget, so it clears a floating Dock. */
  bottomSpace?: number;
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const navigation = useAppNavigation();
  const widgets = useSettings(s => s.homeWidgets);

  const renderWidget = (widget: HomeWidget) => {
    switch (widget.id) {
      case 'quickAccess':
        return <QuickAccessWidget key={widget.id} widget={widget} onOpenUrl={onOpenUrl} />;
      case 'continueReading':
        return <ContinueReadingWidget key={widget.id} widget={widget} />;
      case 'mediaSites':
        return <MediaSitesWidget key={widget.id} widget={widget} tourRef={registerTour?.('mediaSites')} />;
      case 'sourceFeed':
        return <SourceFeedWidget key={widget.id} widget={widget} />;
      case 'mangaBookmarks':
        return <BookmarksWidget key={widget.id} widget={widget} content="manga" />;
      case 'novelBookmarks':
        return <BookmarksWidget key={widget.id} widget={widget} content="novel" />;
      case 'webBookmarks':
        return <WebBookmarksWidget key={widget.id} widget={widget} onOpenUrl={onOpenUrl} />;
    }
  };

  return (
    <ScrollView
      style={[{ backgroundColor: c.bg }, style]}
      contentContainerStyle={[styles.content, bottomSpace > 0 && { paddingBottom: space.xl + bottomSpace }]}
      keyboardShouldPersistTaps="handled"
      onScroll={onScroll}
      scrollEventThrottle={16}
    >
      {(brand || incognito) && (
        <View style={styles.hero}>
          {brand && (
            <View style={styles.brand}>
              <View
                style={[
                  styles.logo,
                  {
                    backgroundColor: incognito ? c.incognito : c.primaryContainer,
                  },
                ]}
              >
                {incognito ? (
                  <VenetianMask size={26} color={c.onIncognito} />
                ) : (
                  <Globe size={26} color={c.onPrimaryContainer} />
                )}
              </View>
              <Text numberOfLines={1} style={[styles.appName, { color: c.text }]}>
                {t('Browser')}
              </Text>
            </View>
          )}
          {incognito && (
            <View style={[styles.notice, { backgroundColor: c.incognito }]}>
              <VenetianMask size={18} color={c.onIncognito} />
              <Text style={[font.caption, styles.flex, { color: c.onIncognito }]}>
                {t('You are in an incognito tab. Browsing history and search terms will not be saved.')}
              </Text>
            </View>
          )}
        </View>
      )}

      {widgets.filter(w => w.enabled).map(renderWidget)}

      <Pressable
        onPress={() => navigation.navigate('CustomizeHomepage')}
        accessibilityRole="button"
        android_ripple={{ color: c.border }}
        style={({ pressed }) => [styles.customize, pressed && styles.pressed]}
      >
        <Text style={[font.label, { color: c.accent }]}>{t('Customize home page')}</Text>
      </Pressable>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  content: { paddingTop: space.sm, paddingBottom: space.xl, gap: space.lg },
  hero: { paddingHorizontal: space.lg, paddingTop: space.xl, gap: space.lg },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  logo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    flexShrink: 1,
    fontSize: 26,
    fontFamily: 'Inter-Bold',
    letterSpacing: -0.3,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  customize: {
    alignSelf: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm + 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});
