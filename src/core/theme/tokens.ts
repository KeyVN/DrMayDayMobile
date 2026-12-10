import type { ViewStyle } from 'react-native';

/**
 * Warm Paper & Ink V3 Design System tokens for DrMayDay Mobile.
 * Shared across Doctor & Patient roles with >= 48dp / 52dp touch targets (ADR-0003).
 */

export type FontWeightToken = '400' | '500' | '600' | '700' | '800';

export interface ThemeTokens {
  colors: {
    primary: string;
    onPrimary: string;
    primarySoft: string;
    primaryBorder: string;
    primaryDark: string;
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
    dangerText: string;
    warning: string;
    onWarning: string;
    warningSurface: string;
    warningBorder: string;
    warningText: string;
    success: string;
    onSuccess: string;
    successSurface: string;
    successBorder: string;
    info: string;
    onInfo: string;
    infoSurface: string;
    infoBorder: string;
    infoTealText: string;
    infoTealBorder: string;
    hisBg: string;
    hisText: string;
    patientSourceBg: string;
    patientSourceText: string;
    systemSourceBg: string;
    systemSourceText: string;
    scrim: string;
    grabber: string;
    chevron: string;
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
    small: number;
    caption: number;
    label: number;
    body: number;
    button: number;
    title: number;
    heading: number;
    lineHeight: {
      small: number;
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
      bold: FontWeightToken;
      extrabold: FontWeightToken;
    };
    fontFamily: {
      regular: string;
      medium: string;
      semibold: string;
      bold: string;
      extrabold: string;
    };
  };
  radii: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    card: number;
    metric: number;
    hero: number;
    input: number;
    button: number;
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
    cta: ViewStyle;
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
    primary: '#1F7D86',
    onPrimary: '#FFFFFF',
    primarySoft: '#EAF4F4',
    primaryBorder: '#CCE3E4',
    primaryDark: '#17666E',
    secondary: '#16211F',
    onSecondary: '#FFFFFF',
    background: '#FDFCFA',
    surface: '#FFFFFF',
    surfaceSubtle: '#F3F0EA',
    text: '#16211F',
    textSecondary: '#2A3734',
    textMuted: '#6C7673',
    textPlaceholder: '#8D9693',
    border: '#E6E2DA',
    borderSubtle: '#EFECE6',
    danger: '#C8402F',
    onDanger: '#FFFFFF',
    dangerSurface: '#FDF2F0',
    dangerBorder: '#F0D2CC',
    dangerText: '#7B2B22',
    warning: '#A66A00',
    onWarning: '#FFFFFF',
    warningSurface: '#FFF5DF',
    warningBorder: '#F1DCA8',
    warningText: '#755014',
    success: '#2E7D63',
    onSuccess: '#FFFFFF',
    successSurface: '#EAF6F1',
    successBorder: '#C7E6DA',
    info: '#416C9B',
    onInfo: '#FFFFFF',
    infoSurface: '#EEF4FB',
    infoBorder: '#CBDDF2',
    infoTealText: '#285D61',
    infoTealBorder: '#CFE3E4',
    hisBg: '#FFF7D9',
    hisText: '#7A6415',
    patientSourceBg: '#EEF4FB',
    patientSourceText: '#315B88',
    systemSourceBg: '#EDF8F0',
    systemSourceText: '#2F6C52',
    scrim: 'rgba(22, 33, 31, 0.4)',
    grabber: '#D2CEC6',
    chevron: '#98A09D',
    disabledBackground: '#EFECE6',
    disabledText: '#8D9693',
    inputBackground: '#FFFFFF',
    severity0: '#2E7D63',
    severity0Surface: '#EAF6F1',
    severity1: '#1F7D86',
    severity1Surface: '#EAF4F4',
    severity2: '#A66A00',
    severity2Surface: '#FFF5DF',
    severity3: '#C8402F',
    severity3Surface: '#FDF2F0',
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
    small: 12,
    caption: 13,
    label: 15,
    body: 16,
    button: 16,
    title: 20,
    heading: 24,
    lineHeight: {
      small: 17,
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
      bold: '700',
      extrabold: '800',
    },
    fontFamily: {
      regular: 'BeVietnamPro-Regular',
      medium: 'BeVietnamPro-Medium',
      semibold: 'BeVietnamPro-SemiBold',
      bold: 'BeVietnamPro-Bold',
      extrabold: 'BeVietnamPro-ExtraBold',
    },
  },
  radii: {
    xs: 4,
    sm: 10,
    md: 15,
    lg: 17,
    xl: 20,
    card: 19,
    metric: 17,
    hero: 24,
    input: 13,
    button: 15,
    pill: 999,
  },
  touchTarget: {
    min: 48,
    button: 52,
  },
  shadows: {
    none: {},
    sm: {
      shadowColor: '#16211F',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.06,
      shadowRadius: 4,
      elevation: 1,
    },
    md: {
      shadowColor: '#16211F',
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.1,
      shadowRadius: 16,
      elevation: 4,
    },
    cta: {
      shadowColor: '#1F7D86',
      shadowOffset: { width: 0, height: 10 },
      shadowOpacity: 0.22,
      shadowRadius: 22,
      elevation: 5,
    },
  },
  icon: {
    sm: 16,
    md: 20,
    lg: 24,
    strokeWidth: 1.5,
  },
};
