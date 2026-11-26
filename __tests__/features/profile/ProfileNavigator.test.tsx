import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import * as profileRepository from '../../../src/features/profile/api/profileRepository';
import { ProfileNavigator } from '../../../src/features/profile/navigation/ProfileNavigator';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

describe('ProfileNavigator', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(profileRepository, 'getProfile').mockResolvedValue({
      id: '2',
      fullName: 'Nguyễn Văn Bệnh Nhân',
      gender: 'male',
      yearOfBirth: 1996,
      career: 'Hoc sinh - Sinh vien',
      ethnic: 'Kinh',
      hamletAddress: 'Số 1 Đại Cồ Việt',
      communeAddress: 'Hai Bà Trưng',
      cityAddress: 'Hà Nội',
      fullAddress: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
      workPlace: null,
      healthInsuranceNumber: 'GD4010123456789',
      healthInsuranceValidate: null,
      nextOfKinName: null,
      nextOfKinPhone: null,
      firstVisit: false,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('renders ProfileHome initially and navigates to NotificationSettings and ChangePassword stub', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });

    const { getByTestId, unmount } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <NavigationContainer>
              <ProfileNavigator />
            </NavigationContainer>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );

    try {
      await waitFor(() => {
        expect(getByTestId('profile-home-screen')).toBeTruthy();
        expect(
          getByTestId('profile-notification-settings-button'),
        ).toBeTruthy();
      });

      // Navigate to NotificationSettings
      await fireEvent.press(
        getByTestId('profile-notification-settings-button'),
      );

      await waitFor(() => {
        expect(
          getByTestId('profile-notification-settings-screen'),
        ).toBeTruthy();
      });

      // Navigate to ChangePassword (Wave 0 stub from auth feature)
      await fireEvent.press(
        getByTestId('profile-change-password-button', {
          includeHiddenElements: true,
        }),
      );

      await waitFor(() => {
        expect(getByTestId('change-password-screen')).toBeTruthy();
      });
    } finally {
      await unmount();
      queryClient.clear();
    }
  });
});
