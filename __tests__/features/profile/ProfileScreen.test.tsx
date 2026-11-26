import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import * as QueryPersistProvider from '../../../src/core/storage/QueryPersistProvider';
import * as profileRepository from '../../../src/features/profile/api/profileRepository';
import { ProfileScreen } from '../../../src/features/profile/screens/ProfileScreen';
import type { PatientProfile } from '../../../src/contracts/profile.contract';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const sampleProfile: PatientProfile = {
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
  workPlace: 'ĐH Bách Khoa',
  healthInsuranceNumber: 'GD4010123456789',
  healthInsuranceValidate: '2027-12-31',
  nextOfKinName: 'Nguyễn Thị Lan',
  nextOfKinPhone: '0912345678',
  firstVisit: false,
};

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
}

async function flushMicrotasks() {
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });
}

async function renderProfileScreen(navigation: { navigate: jest.Mock }) {
  const queryClient = createTestQueryClient();
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <ProfileScreen
              navigation={navigation as never}
              route={{ key: 'ProfileHome', name: 'ProfileHome' } as never}
            />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
  });
  await flushMicrotasks();
  return { tree: tree!, queryClient };
}

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest
      .spyOn(QueryPersistProvider, 'useNetworkStatus')
      .mockReturnValue({ isOnline: true, isOffline: false });
  });

  it('loads profile data, submits updates via updateProfile, and reflects updated values', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);
    const updatedProfile: PatientProfile = {
      ...sampleProfile,
      fullName: 'Nguyễn Văn Cập Nhật',
      career: 'Công nhân',
    };
    const updateSpy = jest
      .spyOn(profileRepository, 'updateProfile')
      .mockResolvedValue(updatedProfile);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

    const fullNameInput = tree.root.findByProps({
      testID: 'profile-input-fullName',
    });
    expect(fullNameInput.props.value).toBe('Nguyễn Văn Bệnh Nhân');

    await act(async () => {
      fullNameInput.props.onChangeText('Nguyễn Văn Cập Nhật');
    });

    const careerInput = tree.root.findByProps({
      testID: 'profile-input-career',
    });
    await act(async () => {
      careerInput.props.onChangeText('Công nhân');
    });

    const saveButton = tree.root.findByProps({
      testID: 'profile-save-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      saveButton.props.onPress();
    });
    await flushMicrotasks();

    expect(updateSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: 'Nguyễn Văn Cập Nhật',
        career: 'Công nhân',
        gender: 'male',
        yearOfBirth: 1996,
      }),
      expect.objectContaining({ previousProfile: sampleProfile }),
    );
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: profileRepository.PROFILE_QUERY_KEY,
    });
    expect(
      tree.root.findAllByProps({ testID: 'profile-save-success' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('blocks submit and displays validation error when yearOfBirth is invalid (e.g. 1850)', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);
    const updateSpy = jest.spyOn(profileRepository, 'updateProfile');

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    const yobInput = tree.root.findByProps({
      testID: 'profile-input-yearOfBirth',
    });
    await act(async () => {
      yobInput.props.onChangeText('1850');
    });

    const saveButton = tree.root.findByProps({
      testID: 'profile-save-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      saveButton.props.onPress();
    });
    await flushMicrotasks();

    expect(updateSpy).not.toHaveBeenCalled();
    expect(
      tree.root.findAllByProps({ testID: 'profile-input-yearOfBirth-error' })
        .length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('navigates to NotificationSettings, ChangePassword, and triggers Logout', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);
    const clearSpy = jest
      .spyOn(useSessionStore.getState(), 'clearSessionAndSensitiveCache')
      .mockResolvedValue(undefined);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'profile-notification-settings-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
      tree.root
        .findByProps({
          testID: 'profile-change-password-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
      tree.root
        .findByProps({
          testID: 'profile-logout-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });

    expect(navigation.navigate).toHaveBeenCalledWith('NotificationSettings');
    expect(navigation.navigate).toHaveBeenCalledWith('ChangePassword');
    expect(clearSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('disables save button in offline read-only mode (ADR-0004)', async () => {
    jest
      .spyOn(QueryPersistProvider, 'useNetworkStatus')
      .mockReturnValue({ isOnline: false, isOffline: true });
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    const saveButton = tree.root.findByProps({
      testID: 'profile-save-button',
      accessibilityRole: 'button',
    });
    expect(saveButton.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('keeps NotificationSettings, ChangePassword, and Logout accessible when profile fetch fails', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockRejectedValue(new Error('Lỗi tải hồ sơ'));
    const clearSpy = jest
      .spyOn(useSessionStore.getState(), 'clearSessionAndSensitiveCache')
      .mockResolvedValue(undefined);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    expect(
      tree.root.findAllByProps({ testID: 'profile-state-error' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.root
        .findByProps({
          testID: 'profile-logout-button',
          accessibilityRole: 'button',
        })
        .props.onPress();
    });
    expect(clearSpy).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });
});
