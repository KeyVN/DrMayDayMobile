import type { ViewStyle } from 'react-native';

/**
 * Clinical Dermatology Design System tokens.
 * Optimized for calm readability, 4px spacing grid, nested radii,
 * neutral elevation, and >= 48dp / 52dp touch targets (ADR-0003).
 */

export type FontWeightToken = '400' | '500' | '600';

export interface ThemeTokens {
  colors: {
    primary: string;
    onPrimary: string;
    primarySoft: string;
    primaryBorder: string;
    secondary: string;
    onSecondary: string;
    background: string;
    surface: string;
    surfaceSubtle: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    textPlaceholder: string;
    border: string;
    borderSubtle: string;
    danger: string;
    onDanger: string;
    dangerSurface: string;
    dangerBorder: string;
    warning: string;
    onWarning: string;
    warningSurface: string;
    warningBorder: string;
    success: string;
    onSuccess: string;
    successSurface: string;
    successBorder: string;
    info: string;
    onInfo: string;
    infoSurface: string;
    infoBorder: string;
    disabledBackground: string;
    disabledText: string;
    inputBackground: string;
    severity0: string;
    severity0Surface: string;
    severity1: string;
    severity1Surface: string;
    severity2: string;
    severity2Surface: string;
    severity3: string;
    severity3Surface: string;
  };
  spacing: {
    xxs: number;
    xs: number;
    sm: number;
    smd: number;
    md: number;
    mlg: number;
    lg: number;
    xl: number;
    xxl: number;
  };
  typography: {
    caption: number;
    label: number;
    body: number;
    button: number;
    title: number;
    heading: number;
    lineHeight: {
      caption: number;
      label: number;
      body: number;
      button: number;
      title: number;
      heading: number;
    };
    fontWeight: {
      regular: FontWeightToken;
      medium: FontWeightToken;
      semibold: FontWeightToken;
    };
  };
  radii: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    pill: number;
  };
  touchTarget: {
    min: number;
    button: number;
  };
  shadows: {
    none: ViewStyle;
    sm: ViewStyle;
    md: ViewStyle;
  };
  icon: {
    sm: number;
    md: number;
    lg: number;
    strokeWidth: number;
  };
}

export const defaultThemeTokens: ThemeTokens = {
  colors: {
    primary: '#0D6E6E',
    onPrimary: '#FFFFFF',
    primarySoft: '#EBF5F5',
    primaryBorder: '#B8DFDF',
    secondary: '#334155',
    onSecondary: '#FFFFFF',
    background: '#F5F7F9',
    surface: '#FFFFFF',
    surfaceSubtle: '#EEF2F6',
    text: '#0F172A',
    textSecondary: '#334155',
    textMuted: '#526071',
    textPlaceholder: '#8795A6',
    border: '#DCE3EC',
    borderSubtle: '#E9EEF4',
    danger: '#C62828',
    onDanger: '#FFFFFF',
    dangerSurface: '#FEF2F2',
    dangerBorder: '#F5C2C7',
    warning: '#9A4D09',
    onWarning: '#FFFFFF',
    warningSurface: '#FFFBEB',
    warningBorder: '#F6D79A',
    success: '#166534',
    onSuccess: '#FFFFFF',
    successSurface: '#F0FDF4',
    successBorder: '#B7E4C7',
    info: '#1D4ED8',
    onInfo: '#FFFFFF',
    infoSurface: '#EFF6FF',
    infoBorder: '#BFDBFE',
    disabledBackground: '#E8EDF2',
    disabledText: '#64748B',
    inputBackground: '#FFFFFF',
    severity0: '#15803D',
    severity0Surface: '#DCFCE7',
    severity1: '#0D6E6E',
    severity1Surface: '#CCFBF1',
    severity2: '#B45309',
    severity2Surface: '#FEF3C7',
    severity3: '#C62828',
    severity3Surface: '#FEE2E2',
  },
  spacing: {
    xxs: 2,
    xs: 4,
    sm: 8,
    smd: 12,
    md: 16,
    mlg: 20,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  typography: {
    caption: 13,
    label: 15,
    body: 16,
    button: 16,
    title: 20,
    heading: 24,
    lineHeight: {
      caption: 18,
      label: 20,
      body: 24,
      button: 22,
      title: 28,
      heading: 32,
    },
    fontWeight: {
      regular: '400',
      medium: '500',
      semibold: '600',
    },
  },
  radii: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    pill: 999,
  },
  touchTarget: {
    min: 48,
    button: 52,
  },
  shadows: {
    none: {},
    sm: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 1,
    },
    md: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.08,
      shadowRadius: 10,
      elevation: 3,
    },
  },
  icon: {
    sm: 16,
    md: 20,
    lg: 24,
    strokeWidth: 1.5,
  },
};
