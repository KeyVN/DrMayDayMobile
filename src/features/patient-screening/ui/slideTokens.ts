import { defaultThemeTokens } from '../../../core/theme/tokens';

/**
 * Slide-exact 1:1 visual tokens derived from Slides 2, 7, 10, and 17.
 * Strictly isolated to patient-facing Slide screens so Doctor V3 Warm Paper tokens remain untouched.
 */
export type SlideTone = 'danger' | 'teal' | 'ink';

export const SLIDE_COLORS = {
  background: '#FFFFFF',
  surface: '#FFFFFF',
  surfaceMuted: '#F7F6F3',
  sand: '#F1EEE8',
  sandBorder: '#EAE7E1',
  border: '#E2DFD9',
  borderStrong: '#DCD8D0',
  checkboxBorder: '#B9B5AE',
  text: '#16211F',
  textAlt: '#1B2422',
  textSecondary: '#2A3734',
  textMuted: '#6C7673',
  textDisabled: '#8D9693',
  onSolid: '#FFFFFF',
  onSolidMuted: 'rgba(255, 255, 255, 0.88)',
  onSolidBadgeBg: 'rgba(255, 255, 255, 0.18)',
  trackBg: '#EAE7E1',
  divider: '#EFECE6',

  // Danger tone (Slide 17 / Slide 3 / Red Alert)
  danger: '#C8402F',
  dangerSoft: '#FDF2F0',
  dangerBorder: '#EBC6C0',
  dangerText: '#7B2B22',

  // Teal tone (Slide 7 / Nhánh A / Acute)
  teal: '#1F7D86',
  tealDark: '#17666E',
  tealSoft: '#EEF6F7',
  tealBorder: '#B7D9DC',
  tealNoteText: '#1F4F54',

  // Ink tone (Slide 10 / Nhánh B / Chronic)
  ink: '#16211F',
  inkSoft: '#F1EEE8',
  inkBorder: '#D2CEC6',

  // Pill badge variants
  autoBg: '#EDF8F0',
  autoText: '#2F6C52',
  draftBg: '#FFF5DF',
  draftText: '#755014',
  newBg: '#FDF2F0',
  newText: '#C8402F',
  neutralBg: '#F1EEE8',
  neutralText: '#525C59',
} as const;

export interface SlideTonePalette {
  solid: string;
  soft: string;
  border: string;
  textOnSolid: string;
  textOnSoft: string;
  progressFill: string;
  trackBg: string;
}

export const SLIDE_TONES: Record<SlideTone, SlideTonePalette> = {
  danger: {
    solid: SLIDE_COLORS.danger,
    soft: SLIDE_COLORS.dangerSoft,
    border: SLIDE_COLORS.dangerBorder,
    textOnSolid: SLIDE_COLORS.onSolid,
    textOnSoft: SLIDE_COLORS.dangerText,
    progressFill: SLIDE_COLORS.danger,
    trackBg: SLIDE_COLORS.trackBg,
  },
  teal: {
    solid: SLIDE_COLORS.teal,
    soft: SLIDE_COLORS.tealSoft,
    border: SLIDE_COLORS.tealBorder,
    textOnSolid: SLIDE_COLORS.onSolid,
    textOnSoft: SLIDE_COLORS.tealDark,
    progressFill: SLIDE_COLORS.teal,
    trackBg: SLIDE_COLORS.trackBg,
  },
  ink: {
    solid: SLIDE_COLORS.ink,
    soft: SLIDE_COLORS.inkSoft,
    border: SLIDE_COLORS.inkBorder,
    textOnSolid: SLIDE_COLORS.onSolid,
    textOnSoft: SLIDE_COLORS.ink,
    progressFill: SLIDE_COLORS.ink,
    trackBg: SLIDE_COLORS.trackBg,
  },
};

export const SLIDE_TYPOGRAPHY = {
  fontFamily: defaultThemeTokens.typography.fontFamily,
  fontWeight: defaultThemeTokens.typography.fontWeight,
  eyebrow: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.8,
  },
  badge: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.4,
  },
  questionTitle: {
    fontSize: 23,
    lineHeight: 31,
  },
  sectionTitle: {
    fontSize: 24,
    lineHeight: 32,
  },
  heroTitle: {
    fontSize: 22,
    lineHeight: 29,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
  },
  optionLabel: {
    fontSize: 15,
    lineHeight: 21,
  },
  optionDescription: {
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    fontSize: 16,
    lineHeight: 22,
  },
  stepperValue: {
    fontSize: 20,
    lineHeight: 26,
  },
  meta: {
    fontSize: 12,
    lineHeight: 16,
  },
} as const;

export const SLIDE_METRICS = {
  touchMin: 52,
  progressHeight: 3,
  selectedBorderWidth: 1.5,
  defaultBorderWidth: 1,
  screenPaddingX: 20,
  radiusCard: 12,
  radiusBanner: 16,
  radiusButton: 12,
  radiusBadge: 999,
  radiusCheckbox: 6,
  radiusRadio: 11,
} as const;

/**
 * Maps a dynamic form template to its Slide branch tone.
 * Acute A templates use `teal` (#1F7D86); Chronic B templates use `ink` (#16211F).
 */
export function resolveSlideToneForTemplate(
  template?: { id?: string | null; name?: string | null } | null,
): 'teal' | 'ink' {
  const haystack = `${template?.id ?? ''} ${template?.name ?? ''}`
    .trim()
    .toLowerCase();

  if (
    haystack.includes('chronic') ||
    haystack.includes('man_tu_khai') ||
    haystack.includes('man-tu-khai') ||
    haystack.includes('mạn') ||
    haystack.includes('b.1–b.10') ||
    haystack.includes('b.1-b.10') ||
    haystack.includes('b1-b10') ||
    haystack.includes('b1–b10')
  ) {
    return 'ink';
  }

  return 'teal';
}
