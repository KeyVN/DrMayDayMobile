import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as ImagePicker from 'react-native-image-picker';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { defaultThemeTokens } from '../../../src/core/theme/tokens';
import * as sessionStore from '../../../src/core/session/sessionStore';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import * as QueryPersistProvider from '../../../src/core/storage/QueryPersistProvider';
import { authRepository } from '../../../src/features/auth/api/authRepository';
import * as mediaPermissions from '../../../src/features/media/services/mediaPermissions';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import * as profileRepository from '../../../src/features/profile/api/profileRepository';
import {
  loadPatientLocalBiometrics,
  savePatientLocalBiometrics,
} from '../../../src/features/profile/storage/patientLocalBiometricsStore';
import { ProfileScreen } from '../../../src/features/profile/screens/ProfileScreen';
import type {
  BranchSummary,
  PatientProfile,
} from '../../../src/contracts/profile.contract';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const sampleProfile: PatientProfile = {
  id: '2',
  fullName: 'Nguyễn Văn Bệnh Nhân',
  gender: 'male',
  yearOfBirth: 1996,
  dateOfBirth: '1996-05-15',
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

const sampleDoctorProfile: PatientProfile = {
  id: '3',
  fullName: 'BS. Trần Minh Khoa',
  gender: 'male',
  yearOfBirth: 1985,
  dateOfBirth: '1985-08-20',
  career: null,
  ethnic: null,
  hamletAddress: 'Số 10 Phố Huế',
  communeAddress: 'Hai Bà Trưng',
  cityAddress: 'Hà Nội',
  fullAddress: 'Số 10 Phố Huế, Hai Bà Trưng, Hà Nội',
  workPlace: null,
  healthInsuranceNumber: null,
  healthInsuranceValidate: null,
  nextOfKinName: null,
  nextOfKinPhone: null,
  firstVisit: false,
  branchId: 1,
  branchName: 'Cơ sở 1 - Hai Bà Trưng',
};

const sampleBranches: BranchSummary[] = [
  {
    branchId: 1,
    branchName: 'Cơ sở 1 - Hai Bà Trưng',
    address: 'Số 100 Lê Duẩn, Hà Nội',
    phoneNumber: '02438881111',
    isActive: true,
  },
  {
    branchId: 2,
    branchName: 'Cơ sở 2 - Cầu Giấy',
    address: 'Số 55 Xuân Thủy, Hà Nội',
    phoneNumber: '02438882222',
    isActive: true,
  },
];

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
    const mmkv = require('react-native-mmkv') as {
      __resetMockMmkv?: () => void;
    };
    mmkv.__resetMockMmkv?.();
    clearMedicalCache();
    useSessionStore.setState({
      token: 'jwt-patient',
      role: 'PATIENT',
      user: { id: '2', role: 'PATIENT', fullName: 'Nguyễn Văn Bệnh Nhân' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    jest
      .spyOn(QueryPersistProvider, 'useNetworkStatus')
      .mockReturnValue({ isOnline: true, isOffline: false });
  });

  afterEach(() => {
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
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

    // Bug 7: server returns career "Hoc sinh - Sinh vien" -> chip HS-SV (index 2) is visually selected
    const hsSvChip = tree.root.findByProps({
      testID: 'profile-career-chip-2',
    });
    expect(hsSvChip.props.accessibilityState?.selected).toBe(true);

    await act(async () => {
      fullNameInput.props.onChangeText('Nguyễn Văn Cập Nhật');
    });

    const careerChip = tree.root.findByProps({
      testID: 'profile-career-chip-0',
    });
    await act(async () => {
      careerChip.props.onPress();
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
        dateOfBirth: '1996-05-15',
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

  it('allows saving address/career updates when backend returns legacy integer yearOfBirth only (without dateOfBirth)', async () => {
    const legacyProfile: PatientProfile = {
      ...sampleProfile,
      yearOfBirth: 1996,
      dateOfBirth: null,
    };
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(legacyProfile);
    const updateSpy = jest
      .spyOn(profileRepository, 'updateProfile')
      .mockResolvedValue({ ...legacyProfile, career: 'Công nhân' });

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    const workerChip = tree.root.findByProps({
      testID: 'profile-career-chip-0',
    });
    await act(async () => {
      workerChip.props.onPress();
    });

    const saveButton = tree.root.findByProps({
      testID: 'profile-save-button',
      accessibilityRole: 'button',
    });
    await act(async () => {
      saveButton.props.onPress();
    });
    await flushMicrotasks();

    expect(updateSpy).toHaveBeenCalledTimes(1);
    const submittedPayload = updateSpy.mock.calls[0]?.[0];
    expect(submittedPayload?.career).toBe('Công nhân');
    expect(submittedPayload?.yearOfBirth).toBe(1996);
    expect(submittedPayload?.dateOfBirth).toBeUndefined();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('blocks submit when user replaces legacy birth year with a different 4-digit year instead of DD/MM/YYYY', async () => {
    const legacyProfile: PatientProfile = {
      ...sampleProfile,
      yearOfBirth: 1996,
      dateOfBirth: null,
    };
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(legacyProfile);
    const updateSpy = jest.spyOn(profileRepository, 'updateProfile');

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    const yobInput = tree.root.findByProps({
      testID: 'profile-input-yearOfBirth',
    });
    await act(async () => {
      yobInput.props.onChangeText('1990');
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

  it('navigates to NotificationSettings, ChangePassword, and triggers real Logout API', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);
    const logoutSpy = jest
      .spyOn(authRepository, 'logout')
      .mockResolvedValue(undefined);
    const clearSpy = jest
      .spyOn(sessionStore, 'clearSessionAndSensitiveCache')
      .mockResolvedValue(undefined);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    try {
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
      await flushMicrotasks();

      expect(navigation.navigate).toHaveBeenCalledWith('NotificationSettings');
      expect(navigation.navigate).toHaveBeenCalledWith('ChangePassword');
      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(clearSpy).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => {
        tree.unmount();
      });
      queryClient.clear();
    }
  });

  it('clears session and sensitive cache even when authRepository.logout fails (offline/network error)', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);
    const logoutSpy = jest
      .spyOn(authRepository, 'logout')
      .mockRejectedValue(new Error('Network offline'));
    const clearSpy = jest
      .spyOn(sessionStore, 'clearSessionAndSensitiveCache')
      .mockResolvedValue(undefined);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    try {
      await act(async () => {
        tree.root
          .findByProps({
            testID: 'profile-logout-button',
            accessibilityRole: 'button',
          })
          .props.onPress();
      });
      await flushMicrotasks();

      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(clearSpy).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => {
        tree.unmount();
      });
      queryClient.clear();
    }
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
    expect(
      tree.root.findAllByProps({ testID: 'profile-offline-banner' }).length,
    ).toBeGreaterThan(0);
    const uploadButton = tree.root.findByProps({
      testID: 'profile-avatar-upload-button',
      accessibilityRole: 'button',
    });
    expect(uploadButton.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('uses patient AvatarBadge variant, allows up to 2 lines for header address, and uploads/deletes avatar', async () => {
    const profileWithAvatar: PatientProfile = {
      ...sampleProfile,
      avatarUrl: 'https://example.com/initial-avatar.jpg',
    };
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(profileWithAvatar);
    jest
      .spyOn(mediaPermissions, 'requestLibraryAccess')
      .mockResolvedValue(true);
    const uploadSpy = jest
      .spyOn(profileRepository, 'uploadProfileAvatar')
      .mockResolvedValue({
        avatar_url: 'https://example.com/updated-avatar.jpg',
      });
    const deleteSpy = jest
      .spyOn(profileRepository, 'deleteProfileAvatar')
      .mockResolvedValue(undefined);
    const pickerSpy = jest
      .spyOn(ImagePicker, 'launchImageLibrary')
      .mockResolvedValueOnce({ didCancel: true })
      .mockResolvedValueOnce({
        assets: [
          {
            uri: 'file:///tmp/new-avatar.jpg',
            fileName: 'new-avatar.jpg',
            type: 'image/jpeg',
          },
        ],
      });

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);
    const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

    try {
      const { StyleSheet } = require('react-native');
      const avatarView = tree.root
        .findAllByProps({ testID: 'profile-avatar-badge' })
        .find(node => Boolean(node.props.style));
      expect(StyleSheet.flatten(avatarView!.props.style).backgroundColor).toBe(
        defaultThemeTokens.colors.primarySoft,
      );

      // Header address allows 2 lines instead of truncating to 1
      const addressNode = tree.root.findByProps({
        children: sampleProfile.fullAddress,
      });
      expect(addressNode.props.numberOfLines).toBe(2);

      // Image is rendered
      expect(
        tree.root.findByProps({ testID: 'profile-avatar-badge-image' }).props
          .source,
      ).toEqual({ uri: 'https://example.com/initial-avatar.jpg' });

      const uploadBtn = tree.root.findByProps({
        testID: 'profile-avatar-upload-button',
        accessibilityRole: 'button',
      });

      // Cancelled pick does not mutate or report error
      await act(async () => {
        uploadBtn.props.onPress();
      });
      await flushMicrotasks();
      expect(pickerSpy).toHaveBeenCalledTimes(1);
      expect(uploadSpy).not.toHaveBeenCalled();

      // Valid pick uploads and invalidates profile query
      await act(async () => {
        uploadBtn.props.onPress();
      });
      await flushMicrotasks();
      expect(uploadSpy).toHaveBeenCalledWith({
        uri: 'file:///tmp/new-avatar.jpg',
        name: 'new-avatar.jpg',
        type: 'image/jpeg',
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: profileRepository.PROFILE_QUERY_KEY,
      });

      // Delete avatar clears it and invalidates profile query
      const deleteBtn = tree.root.findByProps({
        testID: 'profile-avatar-delete-button',
        accessibilityRole: 'button',
      });
      await act(async () => {
        deleteBtn.props.onPress();
      });
      await flushMicrotasks();
      expect(deleteSpy).toHaveBeenCalledTimes(1);
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: profileRepository.PROFILE_QUERY_KEY,
      });
    } finally {
      await act(async () => {
        tree.unmount();
      });
      queryClient.clear();
    }
  });

  it('keeps NotificationSettings, ChangePassword, and Logout accessible when profile fetch fails', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockRejectedValue(new Error('Lỗi tải hồ sơ'));
    const logoutSpy = jest
      .spyOn(authRepository, 'logout')
      .mockResolvedValue(undefined);
    const clearSpy = jest
      .spyOn(sessionStore, 'clearSessionAndSensitiveCache')
      .mockResolvedValue(undefined);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    try {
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
      await flushMicrotasks();

      expect(logoutSpy).toHaveBeenCalledTimes(1);
      expect(clearSpy).toHaveBeenCalledTimes(1);
    } finally {
      await act(async () => {
        tree.unmount();
      });
      queryClient.clear();
    }
  });

  it('hides Patient-only fields and lets DOCTOR select branch and save employee profile', async () => {
    useSessionStore.setState({
      token: 'jwt-doc',
      role: 'DOCTOR',
      user: { id: '3', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleDoctorProfile);
    jest
      .spyOn(profileRepository, 'listBranches')
      .mockResolvedValue(sampleBranches);
    const updateSpy = jest
      .spyOn(profileRepository, 'updateProfile')
      .mockResolvedValue({
        ...sampleDoctorProfile,
        fullName: 'BS. Trần Minh Cập Nhật',
        branchId: 2,
        branchName: 'Cơ sở 2 - Cầu Giấy',
      });

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    // Patient-only fields must be hidden for DOCTOR
    expect(
      tree.root.findAllByProps({ testID: 'profile-input-career' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'profile-input-ethnic' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'profile-input-workPlace' }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({
        testID: 'profile-input-healthInsuranceNumber',
      }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({
        testID: 'profile-input-healthInsuranceValidate',
      }).length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'profile-input-nextOfKinName' })
        .length,
    ).toBe(0);
    expect(
      tree.root.findAllByProps({ testID: 'profile-input-nextOfKinPhone' })
        .length,
    ).toBe(0);

    // Doctor work card and branches must be visible
    expect(
      tree.root.findAllByProps({ testID: 'profile-doctor-work-card' }).length,
    ).toBeGreaterThan(0);

    const branch1 = tree.root.findByProps({
      testID: 'profile-branch-option-1',
      accessibilityRole: 'button',
    });
    const branch2 = tree.root.findByProps({
      testID: 'profile-branch-option-2',
      accessibilityRole: 'button',
    });
    expect(branch1.props.accessibilityState).toEqual({ selected: true });
    expect(branch2.props.accessibilityState).toEqual({ selected: false });

    await act(async () => {
      branch2.props.onPress();
      tree.root
        .findByProps({ testID: 'profile-input-fullName' })
        .props.onChangeText('BS. Trần Minh Cập Nhật');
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
        fullName: 'BS. Trần Minh Cập Nhật',
        branchId: 2,
        branchName: 'Cơ sở 2 - Cầu Giấy',
      }),
      expect.objectContaining({ previousProfile: sampleDoctorProfile }),
    );
    expect(
      tree.root.findAllByProps({ testID: 'profile-save-success' }).length,
    ).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('renders V3 summary WarmCard with Ink AvatarBadge, role StatusBadge, and KeyValueRow', async () => {
    useSessionStore.setState({
      token: 'jwt-doc',
      role: 'DOCTOR',
      user: { id: '3', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleDoctorProfile);
    jest
      .spyOn(profileRepository, 'listBranches')
      .mockResolvedValue(sampleBranches);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    try {
      const { StyleSheet, Text } = require('react-native');
      expect(
        tree.root.findAllByProps({ testID: 'profile-summary-card' }).length,
      ).toBeGreaterThan(0);

      const avatarView = tree.root
        .findAllByProps({ testID: 'profile-avatar-badge' })
        .find(node => Boolean(node.props.style));
      expect(avatarView).toBeTruthy();
      expect(StyleSheet.flatten(avatarView!.props.style).backgroundColor).toBe(
        '#16211F',
      );

      const roleBadge = tree.root.findByProps({ testID: 'profile-role-badge' });
      const roleTexts = roleBadge.findAllByType(Text);
      expect(roleTexts.some(t => t.props.children === 'Bác sĩ')).toBe(true);

      expect(
        tree.root.findAllByProps({ testID: 'profile-summary-branch-row' })
          .length,
      ).toBeGreaterThan(0);
      expect(
        tree.root.findAllByProps({ testID: 'profile-slide-biometrics-card' })
          .length,
      ).toBe(0);
    } finally {
      await act(async () => {
        tree.unmount();
      });
      queryClient.clear();
    }
  });

  it('loads and saves local biometrics in encrypted MMKV for PATIENT without leaking unknown fields to PUT /api/v1/profile', async () => {
    savePatientLocalBiometrics('2', {
      visitType: 'returning',
      hisCode: 'DL-2026-0111',
      heightCm: 158,
      weightKg: 52,
    });
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);
    const updateSpy = jest
      .spyOn(profileRepository, 'updateProfile')
      .mockResolvedValue(sampleProfile);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    try {
      expect(
        tree.root.findAllByProps({ testID: 'profile-slide-biometrics-card' })
          .length,
      ).toBeGreaterThan(0);
      expect(
        tree.root.findByProps({ testID: 'profile-input-hisCode' }).props.value,
      ).toBe('DL-2026-0111');
      expect(
        tree.root.findByProps({ testID: 'profile-input-heightCm' }).props.value,
      ).toBe('158');
      expect(
        tree.root.findByProps({ testID: 'profile-input-weightKg' }).props.value,
      ).toBe('52');

      // Negative height blocks save without calling API or corrupting MMKV
      await act(async () => {
        tree.root
          .findByProps({ testID: 'profile-input-heightCm' })
          .props.onChangeText('-5');
      });
      await act(async () => {
        tree.root
          .findByProps({
            testID: 'profile-save-button',
            accessibilityRole: 'button',
          })
          .props.onPress();
      });
      await flushMicrotasks();

      expect(updateSpy).not.toHaveBeenCalled();
      expect(
        tree.root.findAllByProps({ testID: 'profile-input-heightCm-error' })
          .length,
      ).toBeGreaterThan(0);

      // Valid values save locally to MMKV and keep PUT payload clean
      await act(async () => {
        tree.root
          .findByProps({ testID: 'profile-input-hisCode' })
          .props.onChangeText('DL-2026-0222');
        tree.root
          .findByProps({ testID: 'profile-input-heightCm' })
          .props.onChangeText('162');
        tree.root
          .findByProps({ testID: 'profile-input-weightKg' })
          .props.onChangeText('56');
      });
      await act(async () => {
        tree.root
          .findByProps({
            testID: 'profile-save-button',
            accessibilityRole: 'button',
          })
          .props.onPress();
      });
      await flushMicrotasks();

      expect(updateSpy).toHaveBeenCalledTimes(1);
      const sentPayload = updateSpy.mock.calls[0][0];
      expect(sentPayload).not.toHaveProperty('hisCode');
      expect(sentPayload).not.toHaveProperty('heightCm');
      expect(sentPayload).not.toHaveProperty('weightKg');
      expect(sentPayload).not.toHaveProperty('visitType');

      expect(loadPatientLocalBiometrics('2')).toEqual(
        expect.objectContaining({
          hisCode: 'DL-2026-0222',
          heightCm: 162,
          weightKg: 56,
        }),
      );
    } finally {
      await act(async () => {
        tree.unmount();
      });
      queryClient.clear();
    }
  });

  it('does not render email input field and omits email from update payload', async () => {
    jest
      .spyOn(profileRepository, 'getProfile')
      .mockResolvedValue(sampleProfile);
    const updateSpy = jest
      .spyOn(profileRepository, 'updateProfile')
      .mockResolvedValue(sampleProfile);

    const navigation = { navigate: jest.fn() };
    const { tree, queryClient } = await renderProfileScreen(navigation);

    try {
      expect(
        tree.root.findAllByProps({ testID: 'profile-input-email' }).length,
      ).toBe(0);

      await act(async () => {
        tree.root
          .findByProps({
            testID: 'profile-save-button',
            accessibilityRole: 'button',
          })
          .props.onPress();
      });
      await flushMicrotasks();

      expect(updateSpy).toHaveBeenCalledTimes(1);
      expect(updateSpy.mock.calls[0][0]).not.toHaveProperty('email');
    } finally {
      await act(async () => {
        tree.unmount();
      });
      queryClient.clear();
    }
  });
});
