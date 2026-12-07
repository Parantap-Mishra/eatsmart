/**
 * Design tokens: the ONLY place colors, spacing and radii are defined.
 * Style direction "Warm" (cream + terracotta), with a warm dark mode.
 * Screens use these names (e.g. theme.card, theme.proteinBg), never raw hex,
 * so a re-brand or a new mode is a one-file change.
 *
 * Macros keep one color family each in both modes:
 *   protein = coral, carbs = amber, fat = blue, diet tags = teal.
 */
import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#4A1B0C',
    textSecondary: '#8A6A5C',
    background: '#FFF8F1', // page (cream)
    backgroundElement: '#F5E6DA', // chips, quiet fills
    backgroundSelected: '#EED6C4',
    card: '#FFFFFF',
    cardBorder: '#F0DDCF',
    primary: '#C2502E', // terracotta: selected chips, links
    onPrimary: '#FFFFFF',
    proteinBg: '#FAECE7',
    proteinText: '#712B13',
    carbsBg: '#FAEEDA',
    carbsText: '#633806',
    fatBg: '#E6F1FB',
    fatText: '#0C447C',
    dietBg: '#E1F5EE',
    dietText: '#085041',
    danger: '#A32D2D', // validation errors
    dangerBg: '#FCEBEB',
    warningBg: '#FAEEDA', // gentle warnings (e.g. a very fast goal rate)
    warningText: '#633806',
  },
  dark: {
    text: '#FBEDE4',
    textSecondary: '#C9A898',
    background: '#17100D', // warm near-black, not pure black
    backgroundElement: '#2B1E19',
    backgroundSelected: '#3A2922',
    card: '#221814',
    cardBorder: '#3A2922',
    primary: '#E07A55', // lighter terracotta for dark backgrounds
    onPrimary: '#2A0F06',
    proteinBg: '#4A1B0C',
    proteinText: '#F5C4B3',
    carbsBg: '#412402',
    carbsText: '#FAC775',
    fatBg: '#042C53',
    fatText: '#B5D4F4',
    dietBg: '#04342C',
    dietText: '#9FE1CB',
    danger: '#F09595',
    dangerBg: '#501313',
    warningBg: '#412402',
    warningText: '#FAC775',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radius = {
  card: 16,
  badge: 8,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
