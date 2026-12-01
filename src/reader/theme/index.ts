import { useColorScheme, useWindowDimensions } from 'react-native';

import { useSettings } from '../store/useSettings';

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  elevated: string;
  text: string;
  textSecondary: string;
  muted: string;
  border: string;
  /** Outline of a control (field, checkbox, switch off): 3:1 against every surface. */
  controlBorder: string;
  accent: string;
  accentSoft: string;
  onAccent: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  appBar: string;
  onAppBar: string;
  appBarField: string;
  danger: string;
  dangerSoft: string;
  success: string;
  warning: string;
  badgeNew: string;
  badgeUnread: string;
  badgeType: string;
  badgeSite: string;
  addon: string;
  backdrop: string;
  incognito: string;
  onIncognito: string;
  skeleton: string;
  chart: string;
  onChart: string;
  chartAlt: string;
};

// Manganova's Studio palette (global.css): warm paper or ink surfaces, coral as the one working accent.
// Depth comes from lightness: bg < surface < raised (elevated) < overlay (surfaceAlt). The reader app keeps
// its own token names so its screens need no change; the values are Studio's, light and dark.

export const lightPalette: Palette = {
  bg: '#F6EFE3',
  surface: '#FFFAF0',
  surfaceAlt: '#EFE5D4',
  elevated: '#FFFDF7',
  text: '#1C1712',
  textSecondary: '#4B4338',
  muted: '#645A4C',
  border: '#DDD1BD',
  controlBorder: '#887C6B',
  accent: '#BF3419',
  accentSoft: '#EED3C5',
  onAccent: '#FFFAF0',
  primaryContainer: '#EED3C5',
  onPrimaryContainer: '#8F2510',
  appBar: '#F6EFE3',
  onAppBar: '#1C1712',
  appBarField: '#EFE5D4',
  danger: '#A51C3A',
  dangerSoft: '#F1D3D3',
  success: '#1D6A40',
  warning: '#765000',
  badgeNew: '#BF3419',
  badgeUnread: '#0C6A6C',
  badgeType: '#4B4338',
  badgeSite: '#765000',
  addon: '#1D6A40',
  backdrop: 'rgba(0, 0, 0, 0.45)',
  incognito: '#2B2540',
  onIncognito: '#EDE9FF',
  skeleton: '#EFE5D4',
  chart: '#BF3419',
  onChart: '#FFFAF0',
  chartAlt: '#0C6A6C',
};

export const darkPalette: Palette = {
  bg: '#15120E',
  surface: '#1F1B16',
  surfaceAlt: '#332D26',
  elevated: '#29241E',
  text: '#F6EFE3',
  textSecondary: '#CFC5B4',
  muted: '#ACA190',
  border: '#40392F',
  controlBorder: '#8C8273',
  accent: '#FF7A5C',
  accentSoft: '#38221A',
  onAccent: '#240D06',
  primaryContainer: '#38221A',
  onPrimaryContainer: '#FF9C84',
  appBar: '#15120E',
  onAppBar: '#F6EFE3',
  appBarField: '#332D26',
  danger: '#FF9AA6',
  dangerSoft: '#3D1C22',
  success: '#86D29A',
  warning: '#F4C552',
  badgeNew: '#FF7A5C',
  badgeUnread: '#63CDC4',
  badgeType: '#CFC5B4',
  badgeSite: '#F4C552',
  addon: '#86D29A',
  backdrop: 'rgba(0, 0, 0, 0.6)',
  incognito: '#2B2540',
  onIncognito: '#EDE9FF',
  skeleton: '#332D26',
  chart: '#FF7A5C',
  onChart: '#240D06',
  chartAlt: '#63CDC4',
};

/** Text on a filled badge: dark ink on the light-on-dark colours of the dark theme, paper otherwise. */
export function onBadge(dark: boolean): string {
  return dark ? '#15120E' : '#FFFAF0';
}

export function useIsDark(): boolean {
  const scheme = useColorScheme();
  const mode = useSettings(s => s.themeMode);
  return mode === 'system' ? scheme === 'dark' : mode === 'dark';
}

export function useTheme(): { c: Palette; dark: boolean } {
  const dark = useIsDark();
  return { c: dark ? darkPalette : lightPalette, dark };
}

export const WIDE_MIN_WIDTH = 600;

export function useIsWide(): boolean {
  return useWindowDimensions().width >= WIDE_MIN_WIDTH;
}

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 } as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;

/** Studio type: Inter, one file per weight (Android picks the face by family, not by fontWeight). */
export const font = {
  /** The big title of a screen in the Dock, like Manganova's Library. */
  display: { fontFamily: 'Inter-Bold', fontSize: 28, lineHeight: 34 },
  appBarTitle: { fontFamily: 'Inter-SemiBold', fontSize: 20, lineHeight: 26 },
  title: { fontFamily: 'Inter-Bold', fontSize: 20, lineHeight: 26 },
  heading: { fontFamily: 'Inter-SemiBold', fontSize: 16, lineHeight: 22 },
  body: { fontFamily: 'Inter-Regular', fontSize: 16, lineHeight: 24 },
  label: { fontFamily: 'Inter-Medium', fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: 'Inter-Regular', fontSize: 12, lineHeight: 16 },
  overline: {
    fontFamily: 'Inter-SemiBold',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.6,
    textTransform: 'uppercase' as const,
  },
};

/** Studio shadows (src/ui/Tools.tsx, src/ui/shadows.ts): only floating things cast one. */
export const PANEL_SHADOW = '0 6px 20px rgba(0,0,0,0.35)';
export const FAB_SHADOW = '0 6px 16px rgba(0,0,0,0.35)';
