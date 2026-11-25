import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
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

  it('renders ProfileHome initially and navigates to NotificationSettings and ChangePassword stub', async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });

    let tree: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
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
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'profile-home-screen' }).length,
    ).toBeGreaterThan(0);

    // Navigate to NotificationSettings
    await act(async () => {
      tree!.root
        .findByProps({
          testID: 'profile-notification-settings-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });

    expect(
      tree!.root.findAllByProps({
        testID: 'profile-notification-settings-screen',
      }).length,
    ).toBeGreaterThan(0);

    // Navigate to ChangePassword (Wave 0 stub from auth feature)
    await act(async () => {
      tree!.root
        .findByProps({
          testID: 'profile-change-password-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });

    expect(
      tree!.root.findAllByProps({ testID: 'change-password-screen' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree!.unmount();
    });
    queryClient.clear();
  });
});
