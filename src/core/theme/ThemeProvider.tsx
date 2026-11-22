import React, { createContext, useContext } from 'react';

export interface ThemeTokens {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
    danger: string;
    warning: string;
    success: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
  };
  typography: {
    body: number;
    label: number;
    title: number;
    heading: number;
  };
  radii: {
    sm: number;
    md: number;
    lg: number;
  };
}

const defaultThemeTokens: ThemeTokens = {
  colors: {
    primary: '#0F62FE',
    secondary: '#005D5D',
    background: '#FFFFFF',
    surface: '#F4F7FB',
    text: '#161616',
    textMuted: '#525252',
    border: '#D0D7DE',
    danger: '#DA1E28',
    warning: '#F1C21B',
    success: '#198038',
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  typography: {
    body: 16,
    label: 14,
    title: 20,
    heading: 24,
  },
  radii: {
    sm: 6,
    md: 10,
    lg: 14,
  },
};

const ThemeContext = createContext<ThemeTokens>(defaultThemeTokens);

export interface ThemeProviderProps {
  children: React.ReactNode;
}

/**
 * Thin Wave 0.0 stub. Replaced in Wave 0 / EPIC-01d.
 */
export function ThemeProvider({
  children,
}: ThemeProviderProps): React.JSX.Element {
  return (
    <ThemeContext.Provider value={defaultThemeTokens}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeTokens {
  return useContext(ThemeContext);
}
