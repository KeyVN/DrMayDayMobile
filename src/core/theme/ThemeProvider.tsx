import React, { createContext, useContext } from 'react';
import { defaultThemeTokens, type ThemeTokens } from './tokens';

export { defaultThemeTokens, type ThemeTokens };

const ThemeContext = createContext<ThemeTokens>(defaultThemeTokens);

export interface ThemeProviderProps {
  children: React.ReactNode;
  theme?: ThemeTokens;
}

export function ThemeProvider({
  children,
  theme = defaultThemeTokens,
}: ThemeProviderProps): React.JSX.Element {
  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeTokens {
  return useContext(ThemeContext);
}
