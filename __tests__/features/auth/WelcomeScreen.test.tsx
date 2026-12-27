import React from 'react';
import { StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { AuthNavigator } from '../../../src/features/auth/navigation/AuthNavigator';
import {
  WelcomeScreen,
  type WelcomeScreenProps,
} from '../../../src/features/auth/screens/WelcomeScreen';
import { SLIDE_COLORS } from '../../../src/features/patient-screening/ui';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });

  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <NavigationContainer>{ui}</NavigationContainer>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('WelcomeScreen (Slide 1)', () => {
  afterEach(async () => {
    await cleanup();
    jest.restoreAllMocks();
  });

  it('renders exact Slide 1 layout with white background, teal brand mark, copy, and two CTAs', async () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as WelcomeScreenProps['navigation'];
    const route: WelcomeScreenProps['route'] = {
      key: 'Welcome-1',
      name: 'Welcome',
      params: undefined,
    };

    await renderWithProviders(
      <WelcomeScreen navigation={mockNavigation} route={route} />,
    );

    const root = screen.getByTestId('auth-welcome-screen');
    expect(StyleSheet.flatten(root.props.style).backgroundColor).toBe(
      SLIDE_COLORS.background,
    );

    const brandMark = screen.getByTestId('welcome-brand-mark');
    expect(StyleSheet.flatten(brandMark.props.style).backgroundColor).toBe(
      SLIDE_COLORS.teal,
    );

    expect(screen.getByText('Mày đay & Phù mạch')).toBeTruthy();
    expect(screen.getByText(/30 giây/)).toBeTruthy();

    const redAlertBtn = screen.getByTestId('welcome-red-alert-btn');
    const loginBtn = screen.getByTestId('welcome-login-btn');

    expect(redAlertBtn.props.accessibilityRole).toBe('button');
    expect(loginBtn.props.accessibilityRole).toBe('button');
    expect(StyleSheet.flatten(redAlertBtn.props.style).backgroundColor).toBe(
      SLIDE_COLORS.danger,
    );
    expect(StyleSheet.flatten(redAlertBtn.props.style).minHeight).toBeGreaterThanOrEqual(
      52,
    );
    expect(StyleSheet.flatten(loginBtn.props.style).backgroundColor).toBe(
      SLIDE_COLORS.surface,
    );
    expect(StyleSheet.flatten(loginBtn.props.style).minHeight).toBeGreaterThanOrEqual(
      52,
    );

    expect(screen.getByText('Kiểm tra dấu hiệu nguy hiểm')).toBeTruthy();
    expect(screen.getByText('Tôi đã có tài khoản')).toBeTruthy();
  });

  it('navigates to RedAlertScreening (returnTo Signup) and Login from primary/secondary CTAs', async () => {
    const mockNavigation = {
      navigate: jest.fn(),
      goBack: jest.fn(),
    } as unknown as WelcomeScreenProps['navigation'];
    const route: WelcomeScreenProps['route'] = {
      key: 'Welcome-2',
      name: 'Welcome',
      params: undefined,
    };

    await renderWithProviders(
      <WelcomeScreen navigation={mockNavigation} route={route} />,
    );

    await fireEvent.press(screen.getByTestId('welcome-red-alert-btn'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RedAlertScreening', {
      returnTo: 'Signup',
    });

    await fireEvent.press(screen.getByTestId('welcome-login-btn'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Login');
  });

  it('renders WelcomeScreen as default initial route in AuthNavigator', async () => {
    await renderWithProviders(<AuthNavigator />);
    expect(screen.getByTestId('auth-welcome-screen')).toBeTruthy();
  });
});
