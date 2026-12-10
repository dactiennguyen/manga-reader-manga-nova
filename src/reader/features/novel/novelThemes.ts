import type { TextStyle } from 'react-native';
import { create } from 'zustand';

import { msg } from '../../i18n';
import { storage } from '../../lib/storage';
import { useSettings, type NovelFont, type NovelSettings, type NovelTheme } from '../../store/useSettings';
import { darkPalette, lightPalette } from '../../theme';

export type NovelPalette = {
  /** An English key marked with msg(): draw it with t(). */
  label: string;
  bg: string;
  text: string;
  muted: string;
  accent: string;
  highlight: string;
  bar: string;
  border: string;
  statusBar: 'dark-content' | 'light-content';
  base: NovelTheme;
};

export type NovelThemeId = 'white' | 'cream' | 'gray' | 'night' | 'paper' | 'mint' | 'amber';

const onLight = {
  accent: lightPalette.accent,
  highlight: 'rgba(191, 52, 25, 0.14)',
  statusBar: 'dark-content',
} as const;
const onDark = {
  accent: darkPalette.accent,
  highlight: 'rgba(255, 122, 92, 0.16)',
  statusBar: 'light-content',
} as const;

export const NOVEL_THEMES: Record<NovelThemeId, NovelPalette> = {
  white: {
    ...onLight,
    label: msg('White'),
    base: 'light',
    bg: '#FFFFFF',
    text: '#1F2328',
    muted: '#6B7280',
    bar: '#F4F4F5',
    border: '#E4E4E7',
  },
  cream: {
    ...onLight,
    label: msg('Cream'),
    base: 'sepia',
    bg: '#F8F1E3',
    text: '#4B3B2A',
    muted: '#8A7660',
    bar: '#EFE5D0',
    border: '#E0D2B6',
  },
  gray: {
    ...onDark,
    label: msg('Dark gray'),
    base: 'dark',
    bg: '#26272B',
    text: '#D4D6DA',
    muted: '#8E939C',
    bar: '#1D1E21',
    border: '#3A3C42',
  },
  night: {
    ...onDark,
    label: msg('Night blue'),
    base: 'dark',
    bg: '#142130',
    text: '#C9D4E0',
    muted: '#7F8FA3',
    bar: '#0F1925',
    border: '#24364A',
  },
  paper: {
    ...onLight,
    label: msg('Paper brown'),
    base: 'sepia',
    bg: '#E6D2AE',
    text: '#3F2F1D',
    muted: '#76603F',
    bar: '#DCC59C',
    border: '#CBB287',
  },
  mint: {
    ...onLight,
    label: msg('Mint'),
    base: 'light',
    bg: '#E2F3EA',
    text: '#1F3A2E',
    muted: '#5E7C6D',
    bar: '#D3EADD',
    border: '#B9D9C7',
  },
  amber: {
    ...onDark,
    label: msg('Black and gold'),
    base: 'black',
    bg: '#000000',
    text: '#E5C77A',
    muted: '#8C7A4A',
    bar: '#0E0E0E',
    border: '#2A2416',
  },
};

export const NOVEL_THEME_ORDER: NovelThemeId[] = ['white', 'cream', 'gray', 'night', 'paper', 'mint', 'amber'];

const CANONICAL: Record<NovelTheme, NovelThemeId> = { light: 'white', sepia: 'cream', dark: 'gray', black: 'amber' };

const VARIANT_KEY = 'novel.themeVariant';

const isThemeId = (value: unknown): value is NovelThemeId =>
  typeof value === 'string' && value in NOVEL_THEMES;

const useThemeVariant = create<{ value?: NovelThemeId }>(() => {
  const saved = storage.getString(VARIANT_KEY);
  return { value: isThemeId(saved) ? saved : undefined };
});

export function resolveNovelTheme(base: NovelTheme, variant?: NovelThemeId): NovelThemeId {
  return variant && NOVEL_THEMES[variant].base === base ? variant : CANONICAL[base] ?? 'white';
}

export function setNovelTheme(id: NovelThemeId): void {
  storage.set(VARIANT_KEY, id);
  useThemeVariant.setState({ value: id });
  useSettings.getState().setNovel({ theme: NOVEL_THEMES[id].base });
}

export function useNovelTheme(): { id: NovelThemeId; palette: NovelPalette } {
  const base = useSettings(state => state.novel.theme);
  const variant = useThemeVariant(state => state.value);
  const id = resolveNovelTheme(base, variant);
  return { id, palette: NOVEL_THEMES[id] };
}

/** Font names stay as they are; only 'System' is translated. Draw labels with t(). */
export const NOVEL_FONTS: readonly { value: NovelFont; label: string }[] = [
  { value: 'system', label: msg('System') },
  { value: 'serif', label: 'Serif' },
  { value: 'Bellota-Regular', label: 'Bellota' },
  { value: 'Charm-Regular', label: 'Charm' },
  { value: 'Lato-Regular', label: 'Lato' },
  { value: 'Merriweather-Regular', label: 'Merriweather' },
  { value: 'PatrickHand-Regular', label: 'Patrick Hand' },
  { value: 'Quicksand-Regular', label: 'Quicksand' },
];

export function novelFontFamily(fontName: NovelFont): string | undefined {
  return fontName === 'system' ? undefined : fontName;
}

export function novelTextStyle(settings: NovelSettings, palette: NovelPalette): TextStyle {
  return {
    fontFamily: novelFontFamily(settings.font),
    fontSize: settings.fontSize,
    lineHeight: Math.round(settings.fontSize * settings.lineHeight),
    color: palette.text,
  };
}

export const FONT_SIZE_RANGE = { min: 12, max: 32 } as const;
/** Labels are English keys marked with msg(): draw them with t(). */
export const LINE_HEIGHT_PRESETS = [
  { value: 2, lines: 2, label: msg('Wide line spacing') },
  { value: 1.6, lines: 3, label: msg('Medium line spacing') },
  { value: 1.3, lines: 4, label: msg('Narrow line spacing') },
] as const;
export const LINE_HEIGHT_RANGE = { min: 1.2, max: 2.4, step: 0.1 } as const;
export const VOICE_RANGE = { min: 0.5, max: 2, step: 0.1 } as const;

export const round1 = (value: number) => Math.round(value * 10) / 10;

/** The font preview, in the interface language: draw and speak it with t(). */
export const SAMPLE_PARAGRAPH = msg(
  "The night wind slipped through the gap in the door, bringing the smell of the season's first rain. She closed her book, watched the yellow lamplight fall across the old page and smiled: some stories only need to be read once to stay with you forever.",
);
