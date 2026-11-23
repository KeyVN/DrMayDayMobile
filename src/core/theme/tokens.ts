/**
 * High-contrast medical Design System tokens.
 * Optimized for readability and >= 48dp / 52dp touch targets (ADR-0003).
 */

export interface ThemeTokens {
  colors: {
    primary: string;
    onPrimary: string;
    secondary: string;
    onSecondary: string;
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
    danger: string;
    onDanger: string;
    dangerSurface: string;
    warning: string;
    onWarning: string;
    warningSurface: string;
    success: string;
    onSuccess: string;
    successSurface: string;
    disabledBackground: string;
    disabledText: string;
    inputBackground: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  typography: {
    caption: number;
    label: number;
    body: number;
    button: number;
    title: number;
    heading: number;
  };
  radii: {
    sm: number;
    md: number;
    lg: number;
  };
  touchTarget: {
    min: number;
    button: number;
  };
}

export const defaultThemeTokens: ThemeTokens = {
  colors: {
    primary: '#0B57D0',
    onPrimary: '#FFFFFF',
    secondary: '#005A5B',
    onSecondary: '#FFFFFF',
    background: '#FFFFFF',
    surface: '#F4F7FB',
    text: '#111827',
    textMuted: '#4B5563',
    border: '#CBD5E1',
    danger: '#B91C1C',
    onDanger: '#FFFFFF',
    dangerSurface: '#FEF2F2',
    warning: '#92400E',
    onWarning: '#FFFFFF',
    warningSurface: '#FFFBEB',
    success: '#15803D',
    onSuccess: '#FFFFFF',
    successSurface: '#F0FDF4',
    disabledBackground: '#E5E7EB',
    disabledText: '#6B7280',
    inputBackground: '#FFFFFF',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  typography: {
    caption: 13,
    label: 15,
    body: 16,
    button: 16,
    title: 20,
    heading: 24,
  },
  radii: {
    sm: 6,
    md: 10,
    lg: 14,
  },
  touchTarget: {
    min: 48,
    button: 52,
  },
};
