import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  AvatarUploadFile,
  BranchSummary,
  PatientProfile,
  SlideGender,
  UpdateProfilePayload,
} from '../../../contracts/profile.contract';
import type { ProfileStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { AlertBox } from '../../../core/ui/AlertBox';
import { AppIcon } from '../../../core/ui/AppIcon';
import { DatePickerField } from '../../../core/ui/DatePickerField';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { OfflineBanner } from '../../../core/ui/OfflineBanner';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { SegmentedControl } from '../../../core/ui/SegmentedControl';
import { StateView } from '../../../core/ui/StateView';
import { AvatarBadge, StatusBadge } from '../../../core/ui/V3Badges';
import { KeyValueRow } from '../../../core/ui/V3DataDisplay';
import { WarmCard } from '../../../core/ui/WarmCard';
import {
  formatBirthDateInput,
  formatYmdToDisplayDob,
  isValidCalendarYmd,
  parseBirthDateInputToYmd,
} from '../../auth/utils/authValidation';
import { useLogoutMutation } from '../../auth/hooks/useAuthActions';
import {
  findHisAccountHintByIdentifier,
  saveHisAccountHint,
} from '../../auth/storage/hisAccountHintStore';
import { requestLibraryAccess } from '../../media/services/mediaPermissions';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideNoteCallout,
  SlidePillBadge,
} from '../../patient-screening/ui';
import {
  PATIENT_CAREER_OPTIONS,
  loadPatientLocalBiometrics,
  migratePendingPatientLocalBiometrics,
  savePatientLocalBiometrics,
  validatePatientBiometricsInput,
} from '../storage/patientLocalBiometricsStore';
import {
  createProfileFormSchema,
  type ProfileFormValues,
} from '../api/profileMapper';
import {
  BRANCHES_QUERY_KEY,
  deleteProfileAvatar,
  getProfile,
  listBranches,
  PROFILE_QUERY_KEY,
  updateProfile,
  uploadProfileAvatar,
} from '../api/profileRepository';

export type ProfileScreenProps = NativeStackScreenProps<
  ProfileStackParamList,
  'ProfileHome'
>;

const PROFILE_SCREEN_EDGES = ['left', 'right'] as const;

const GENDER_OPTIONS: Array<{
  value: SlideGender;
  label: string;
  testID: string;
}> = [
  { value: 'male', label: 'Nam', testID: 'profile-gender-male' },
  { value: 'female', label: 'Nữ', testID: 'profile-gender-female' },
  { value: 'other', label: 'Khác', testID: 'profile-gender-other' },
];

const EMPTY_FORM_VALUES: ProfileFormValues = {
  fullName: '',
  gender: 'other',
  yearOfBirth: '',
  career: '',
  ethnic: '',
  hamletAddress: '',
  communeAddress: '',
  cityAddress: '',
  workPlace: '',
  healthInsuranceNumber: '',
  healthInsuranceValidate: '',
  nextOfKinName: '',
  nextOfKinPhone: '',
};

function profileToFormValues(profile: PatientProfile): ProfileFormValues {
  const displayDob = formatYmdToDisplayDob(profile.dateOfBirth);
  return {
    fullName: profile.fullName ?? '',
    gender: profile.gender ?? 'other',
    yearOfBirth:
      displayDob ||
      (profile.yearOfBirth !== null && profile.yearOfBirth !== undefined
        ? String(profile.yearOfBirth)
        : ''),
    career: profile.career ?? '',
    ethnic: profile.ethnic ?? '',
    hamletAddress: profile.hamletAddress ?? '',
    communeAddress: profile.communeAddress ?? '',
    cityAddress: profile.cityAddress ?? '',
    workPlace: profile.workPlace ?? '',
    healthInsuranceNumber: profile.healthInsuranceNumber ?? '',
    healthInsuranceValidate: profile.healthInsuranceValidate ?? '',
    nextOfKinName: profile.nextOfKinName ?? '',
    nextOfKinPhone: profile.nextOfKinPhone ?? '',
  };
}

function formValuesToPayload(
  values: ProfileFormValues,
  options?: {
    isDoctor?: boolean;
    branchId?: number | null;
    branchName?: string | null;
  },
): UpdateProfilePayload {
  const trimmedDobInput = values.yearOfBirth.trim();
  const parsedYmd = parseBirthDateInputToYmd(trimmedDobInput);
  const validDob = isValidCalendarYmd(parsedYmd) ? parsedYmd : null;
  const parsedYear = validDob
    ? Number(validDob.slice(0, 4))
    : /^\d{4}$/.test(trimmedDobInput)
    ? Number(trimmedDobInput)
    : null;
  if (options?.isDoctor) {
    return {
      fullName: values.fullName.trim(),
      gender: values.gender,
      yearOfBirth: parsedYear,
      ...(validDob ? { dateOfBirth: validDob } : {}),
      hamletAddress: values.hamletAddress.trim() || null,
      communeAddress: values.communeAddress.trim() || null,
      cityAddress: values.cityAddress.trim() || null,
      branchId: options.branchId ?? null,
      branchName: options.branchName ?? null,
    };
  }
  return {
    fullName: values.fullName.trim(),
    gender: values.gender,
    yearOfBirth: parsedYear,
    ...(validDob ? { dateOfBirth: validDob } : {}),
    career: values.career.trim() || null,
    ethnic: values.ethnic.trim() || null,
    hamletAddress: values.hamletAddress.trim() || null,
    communeAddress: values.communeAddress.trim() || null,
    cityAddress: values.cityAddress.trim() || null,
    workPlace: values.workPlace.trim() || null,
    healthInsuranceNumber: values.healthInsuranceNumber.trim() || null,
    healthInsuranceValidate: values.healthInsuranceValidate.trim() || null,
    nextOfKinName: values.nextOfKinName.trim() || null,
    nextOfKinPhone: values.nextOfKinPhone.trim() || null,
  };
}

const CAREER_KEY_ALIASES: Record<string, string> = {
  'hoc sinh - sinh vien': 'hs-sv',
  'hoc sinh-sinh vien': 'hs-sv',
  'hoc sinh sinh vien': 'hs-sv',
  'hs - sv': 'hs-sv',
  'hs sv': 'hs-sv',
  'hs-sv': 'hs-sv',
  'cong nhan': 'cong nhan',
  'nong dan': 'nong dan',
  'can bo cong chuc': 'can bo cong chuc',
  khac: 'khac',
};

function normalizeCareerKey(value?: string | null): string {
  const base = (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  return CAREER_KEY_ALIASES[base] ?? base;
}

function deduplicateAddressText(raw?: string | null): string {
  if (!raw) {
    return '';
  }
  const seen = new Set<string>();
  const uniqueParts: string[] = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const key = normalizeCareerKey(trimmed);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueParts.push(trimmed);
    }
  }
  return uniqueParts.join(', ');
}

export function ProfileScreen({
  navigation,
}: ProfileScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const role = useSessionStore(state => state.role);
  const sessionUser = useSessionStore(state => state.user);
  const isDoctor = role === 'DOCTOR';
  const logoutMutation = useLogoutMutation();
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [hisCode, setHisCode] = useState('');
  const [heightText, setHeightText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [localDateOfBirth, setLocalDateOfBirth] = useState<string | null>(null);
  const [biometricsErrors, setBiometricsErrors] = useState<{
    heightCm?: string;
    weightKg?: string;
  }>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const patientUserId = !isDoctor ? sessionUser?.id?.trim() ?? '' : '';

  const profileQuery = useQuery({
    queryKey: PROFILE_QUERY_KEY,
    queryFn: () => getProfile(),
  });

  const allowLegacyBirthYear = profileQuery.data?.dateOfBirth
    ? null
    : profileQuery.data?.yearOfBirth ?? null;

  const schema = useMemo(
    () => createProfileFormSchema(undefined, { allowLegacyBirthYear }),
    [allowLegacyBirthYear],
  );

  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    defaultValues: EMPTY_FORM_VALUES,
    resolver: zodResolver(schema),
  });

  const watchedCareer = watch('career');

  const branchesQuery = useQuery({
    queryKey: BRANCHES_QUERY_KEY,
    queryFn: () => listBranches(),
    enabled: isDoctor,
  });

  useEffect(() => {
    if (profileQuery.data) {
      reset(profileToFormValues(profileQuery.data));
      setSelectedBranchId(profileQuery.data.branchId ?? null);
    }
  }, [profileQuery.data, reset]);

  useEffect(() => {
    if (isDoctor) {
      return;
    }
    const resolvedId = patientUserId || profileQuery.data?.id?.trim() || '';
    if (!resolvedId) {
      return;
    }
    const stored =
      loadPatientLocalBiometrics(resolvedId) ??
      migratePendingPatientLocalBiometrics(
        resolvedId,
        sessionUser?.phone ?? null,
      );
    const hintFallback =
      !stored?.hisCode && sessionUser?.phone
        ? findHisAccountHintByIdentifier(sessionUser.phone)
        : null;
    if (!stored && !hintFallback) {
      return;
    }
    setHisCode(stored?.hisCode ?? hintFallback?.hisCode ?? '');
    setHeightText(
      stored?.heightCm !== null && stored?.heightCm !== undefined
        ? String(stored.heightCm)
        : '',
    );
    setWeightText(
      stored?.weightKg !== null && stored?.weightKg !== undefined
        ? String(stored.weightKg)
        : '',
    );
    if (stored?.career && !profileQuery.data?.career?.trim()) {
      setValue('career', stored.career, { shouldDirty: false });
    }
    const storedDob = stored?.dateOfBirth?.trim() || null;
    setLocalDateOfBirth(storedDob);
    const serverDob = profileQuery.data?.dateOfBirth ?? null;
    const serverYear = profileQuery.data?.yearOfBirth ?? null;
    if (
      !serverDob &&
      storedDob &&
      serverYear !== null &&
      storedDob.startsWith(`${serverYear}-`)
    ) {
      const displayStoredDob = formatYmdToDisplayDob(storedDob);
      if (displayStoredDob) {
        setValue('yearOfBirth', displayStoredDob, { shouldDirty: false });
      }
    }
  }, [
    isDoctor,
    patientUserId,
    profileQuery.data?.career,
    profileQuery.data?.dateOfBirth,
    profileQuery.data?.id,
    profileQuery.data?.yearOfBirth,
    sessionUser?.phone,
    setValue,
  ]);

  const serverDobYmd = profileQuery.data?.dateOfBirth ?? null;
  const serverBirthYear = profileQuery.data?.yearOfBirth ?? null;
  const effectiveDobYmd =
    serverDobYmd ||
    (localDateOfBirth &&
    serverBirthYear !== null &&
    localDateOfBirth.startsWith(`${serverBirthYear}-`)
      ? localDateOfBirth
      : null);

  const branches: BranchSummary[] = branchesQuery.data ?? [];
  const selectedBranchName =
    branches.find(branch => branch.branchId === selectedBranchId)?.branchName ??
    (selectedBranchId !== null &&
    selectedBranchId === profileQuery.data?.branchId
      ? profileQuery.data?.branchName ?? null
      : null);

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateProfilePayload) =>
      updateProfile(payload, { previousProfile: profileQuery.data }),
    onSuccess: updated => {
      setSubmitError(null);
      setSuccessMessage('Cập nhật hồ sơ cá nhân thành công.');
      queryClient.setQueryData(PROFILE_QUERY_KEY, updated);
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
      reset(profileToFormValues(updated));
      setSelectedBranchId(updated.branchId ?? null);
    },
    onError: error => {
      setSuccessMessage(null);
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
      setSubmitError(message);
    },
  });

  const uploadAvatarMutation = useMutation({
    mutationFn: (file: AvatarUploadFile) => uploadProfileAvatar(file),
    onSuccess: response => {
      setSubmitError(null);
      setSuccessMessage('Cập nhật ảnh đại diện thành công.');
      queryClient.setQueryData<PatientProfile | undefined>(
        PROFILE_QUERY_KEY,
        prev => (prev ? { ...prev, avatarUrl: response.avatar_url } : prev),
      );
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
    },
    onError: error => {
      setSuccessMessage(null);
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Không thể tải ảnh đại diện. Vui lòng thử lại.';
      setSubmitError(message);
    },
  });

  const deleteAvatarMutation = useMutation({
    mutationFn: () => deleteProfileAvatar(),
    onSuccess: () => {
      setSubmitError(null);
      setSuccessMessage('Đã xóa ảnh đại diện.');
      queryClient.setQueryData<PatientProfile | undefined>(
        PROFILE_QUERY_KEY,
        prev => (prev ? { ...prev, avatarUrl: null } : prev),
      );
      queryClient.invalidateQueries({ queryKey: PROFILE_QUERY_KEY });
    },
    onError: error => {
      setSuccessMessage(null);
      const message =
        error instanceof Error && error.message
          ? error.message
          : 'Không thể xóa ảnh đại diện. Vui lòng thử lại.';
      setSubmitError(message);
    },
  });

  const isAvatarMutating =
    uploadAvatarMutation.isPending || deleteAvatarMutation.isPending;

  const handlePickAvatar = useCallback(async () => {
    if (isOffline || isAvatarMutating) {
      return;
    }
    const granted = await requestLibraryAccess();
    if (!granted) {
      return;
    }
    try {
      const response = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        assetRepresentationMode: 'compatible',
        maxWidth: 1024,
        maxHeight: 1024,
        quality: 0.8,
      });
      if (response.didCancel) {
        return;
      }
      if (response.errorCode === 'permission') {
        Alert.alert(
          'Chưa có quyền thư viện ảnh',
          'Vui lòng bật quyền truy cập Ảnh cho ứng dụng trong Cài đặt để chọn ảnh đại diện.',
          [
            { text: 'Để sau', style: 'cancel' },
            {
              text: 'Mở Cài đặt',
              onPress: () => {
                Linking.openSettings().catch(() => {});
              },
            },
          ],
        );
        return;
      }
      if (response.errorCode) {
        setSuccessMessage(null);
        setSubmitError(
          response.errorMessage ?? 'Không thể truy cập thư viện ảnh.',
        );
        return;
      }
      const asset = response.assets?.find(item => Boolean(item.uri));
      if (!asset?.uri) {
        return;
      }
      setSuccessMessage(null);
      setSubmitError(null);
      uploadAvatarMutation.mutate({
        uri: asset.uri,
        name: asset.fileName ?? 'avatar.jpg',
        type: asset.type ?? 'image/jpeg',
        ...(typeof asset.fileSize === 'number'
          ? { fileSize: asset.fileSize }
          : {}),
      });
    } catch {
      setSuccessMessage(null);
      setSubmitError('Không thể mở thư viện ảnh. Vui lòng thử lại.');
    }
  }, [isOffline, isAvatarMutating, uploadAvatarMutation]);

  const handleDeleteAvatar = useCallback(() => {
    if (isOffline || isAvatarMutating || !profileQuery.data?.avatarUrl) {
      return;
    }
    setSuccessMessage(null);
    setSubmitError(null);
    deleteAvatarMutation.mutate();
  }, [
    isOffline,
    isAvatarMutating,
    profileQuery.data?.avatarUrl,
    deleteAvatarMutation,
  ]);

  const onSubmit = handleSubmit(values => {
    setSuccessMessage(null);
    setSubmitError(null);
    if (!isDoctor) {
      const bioValidation = validatePatientBiometricsInput({
        heightText,
        weightText,
      });
      if (!bioValidation.valid) {
        setBiometricsErrors({
          heightCm: bioValidation.heightError,
          weightKg: bioValidation.weightError,
        });
        return;
      }
      setBiometricsErrors({});
      const resolvedId = patientUserId || profileQuery.data?.id?.trim() || '';
      const parsedDobYmd = parseBirthDateInputToYmd(values.yearOfBirth.trim());
      const validLocalDob = isValidCalendarYmd(parsedDobYmd)
        ? parsedDobYmd
        : null;
      if (resolvedId) {
        const trimmedHis = hisCode.trim();
        try {
          savePatientLocalBiometrics(resolvedId, {
            hisCode: trimmedHis.length > 0 ? trimmedHis : null,
            heightCm: bioValidation.heightCm,
            weightKg: bioValidation.weightKg,
            career: values.career.trim() || null,
            ...(validLocalDob ? { dateOfBirth: validLocalDob } : {}),
          });
          if (validLocalDob) {
            setLocalDateOfBirth(validLocalDob);
          }
          const resolvedPhone = sessionUser?.phone?.trim() || '';
          if (trimmedHis.length > 0 && resolvedPhone.length > 0) {
            saveHisAccountHint({
              hisCode: trimmedHis,
              identifier: resolvedPhone,
              fullName: values.fullName.trim(),
            });
          }
        } catch {
          // Local biometrics save must not leak unknown fields to server payload.
        }
      }
    }
    updateMutation.mutate(
      formValuesToPayload(values, {
        isDoctor,
        branchId: selectedBranchId,
        branchName: selectedBranchName,
      }),
    );
  });

  const accountActions = (
    <WarmCard style={styles.accountCard}>
      <Text style={styles.sectionTitle}>Tài khoản & Bảo mật</Text>

      <View style={styles.accountButtons}>
        <LargeButton
          testID="profile-notification-settings-button"
          label="Cấu hình thông báo"
          variant="surface"
          size="compact"
          onPress={() => navigation.navigate('NotificationSettings')}
        />

        <LargeButton
          testID="profile-change-password-button"
          label="Đổi mật khẩu"
          variant="outline"
          size="compact"
          onPress={() => navigation.navigate('ChangePassword')}
        />

        <LargeButton
          testID="profile-logout-button"
          label={logoutMutation.isPending ? 'Đang đăng xuất...' : 'Đăng xuất'}
          variant="danger"
          size="compact"
          loading={logoutMutation.isPending}
          disabled={logoutMutation.isPending}
          onPress={() => {
            logoutMutation.mutate();
          }}
        />
      </View>
    </WarmCard>
  );

  if (profileQuery.isLoading) {
    return (
      <ScreenContainer
        testID="profile-home-screen"
        edges={PROFILE_SCREEN_EDGES}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải hồ sơ cá nhân..."
          testID="profile-state"
        />
      </ScreenContainer>
    );
  }

  if (profileQuery.isError && !profileQuery.data) {
    const loadError =
      profileQuery.error instanceof Error
        ? profileQuery.error.message
        : 'Không thể tải hồ sơ cá nhân.';
    return (
      <ScreenContainer
        testID="profile-home-screen"
        edges={PROFILE_SCREEN_EDGES}
      >
        <StateView
          status="error"
          errorMessage={loadError}
          onRetry={() => {
            profileQuery.refetch();
          }}
          testID="profile-state"
        />
        <View style={styles.errorActionsGap}>{accountActions}</View>
      </ScreenContainer>
    );
  }

  const summaryName =
    profileQuery.data?.fullName?.trim() ||
    sessionUser?.fullName?.trim() ||
    (isDoctor ? 'Bác sĩ Dr Mày Đay' : 'Bệnh nhân Dr Mày Đay');

  const hasAvatar = Boolean(profileQuery.data?.avatarUrl?.trim());

  return (
    <View style={styles.root}>
      <OfflineBanner
        isOffline={isOffline}
        message="Đang ngoại tuyến — chỉ xem hồ sơ đã lưu."
        testID="profile-offline-banner"
        style={styles.pinnedOfflineBanner}
      />
      <ScreenContainer
        testID="profile-home-screen"
        edges={PROFILE_SCREEN_EDGES}
        showOfflineBanner={false}
      >
        <View style={styles.section}>
          <WarmCard testID="profile-summary-card" style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
              <AvatarBadge
                testID="profile-avatar-badge"
                name={summaryName}
                imageUrl={profileQuery.data?.avatarUrl}
                variant={isDoctor ? 'doctor' : 'patient'}
                size={52}
              />
              <View style={styles.summaryHeaderInfo}>
                <Text style={styles.summaryName}>{summaryName}</Text>
                <Text style={styles.summaryMeta} numberOfLines={2}>
                  {isDoctor
                    ? selectedBranchName ?? 'Cập nhật chi nhánh công tác'
                    : deduplicateAddressText(profileQuery.data?.fullAddress) ||
                      'Quản lý thông tin hành chính & BHYT'}
                </Text>
              </View>
              <StatusBadge
                testID="profile-role-badge"
                label={isDoctor ? 'Bác sĩ' : 'Bệnh nhân'}
                tone={isDoctor ? 'teal' : 'info'}
              />
            </View>

            <View style={styles.avatarActionsRow}>
              <Pressable
                testID="profile-avatar-upload-button"
                accessibilityRole="button"
                accessibilityLabel={
                  hasAvatar ? 'Đổi ảnh đại diện' : 'Tải ảnh đại diện'
                }
                hitSlop={8}
                disabled={isOffline || isAvatarMutating}
                onPress={handlePickAvatar}
                style={({ pressed }) => [
                  styles.avatarActionButton,
                  (isOffline || isAvatarMutating) &&
                    styles.avatarActionButtonDisabled,
                  pressed && styles.avatarActionButtonPressed,
                ]}
              >
                <AppIcon name="camera" size={15} color={theme.colors.primary} />
                <Text style={styles.avatarActionText}>
                  {uploadAvatarMutation.isPending
                    ? 'Đang tải ảnh...'
                    : hasAvatar
                    ? 'Đổi ảnh'
                    : 'Tải ảnh lên'}
                </Text>
              </Pressable>

              {hasAvatar ? (
                <Pressable
                  testID="profile-avatar-delete-button"
                  accessibilityRole="button"
                  accessibilityLabel="Xóa ảnh đại diện"
                  hitSlop={8}
                  disabled={isOffline || isAvatarMutating}
                  onPress={handleDeleteAvatar}
                  style={({ pressed }) => [
                    styles.avatarDeleteButton,
                    (isOffline || isAvatarMutating) &&
                      styles.avatarActionButtonDisabled,
                    pressed && styles.avatarActionButtonPressed,
                  ]}
                >
                  <Text style={styles.avatarDeleteText}>
                    {deleteAvatarMutation.isPending ? 'Đang xóa...' : 'Xóa ảnh'}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.summaryDivider} />

            {isDoctor ? (
              <>
                <KeyValueRow
                  testID="profile-summary-branch-row"
                  label="Chi nhánh công tác"
                  value={selectedBranchName ?? 'Chưa gắn chi nhánh'}
                />
                <KeyValueRow
                  label="Khu vực"
                  value={profileQuery.data?.cityAddress || 'Chưa cập nhật'}
                  showDivider={false}
                />
              </>
            ) : (
              <>
                <KeyValueRow
                  testID="profile-summary-branch-row"
                  label="Ngày sinh"
                  value={
                    formatYmdToDisplayDob(effectiveDobYmd) ||
                    (profileQuery.data?.yearOfBirth
                      ? String(profileQuery.data.yearOfBirth)
                      : 'Chưa cập nhật')
                  }
                />
                <KeyValueRow
                  label="Số thẻ BHYT"
                  value={
                    profileQuery.data?.healthInsuranceNumber || 'Chưa cập nhật'
                  }
                  showDivider={false}
                />
              </>
            )}
          </WarmCard>

          {successMessage ? (
            <AlertBox
              testID="profile-save-success"
              tone="success"
              message={successMessage}
              style={styles.bannerGap}
            />
          ) : null}

          <ErrorBanner
            message={submitError}
            testID="profile-save-error"
            style={styles.bannerGap}
          />

          {!isDoctor ? (
            <View
              testID="profile-slide-biometrics-card"
              style={styles.slideCard}
            >
              <View style={styles.slideCardHeader}>
                <Text style={styles.slideEyebrow}>THÔNG TIN HÀNH CHÍNH</Text>
                <SlidePillBadge label="BA MẠN · A1" variant="neutral" />
              </View>

              <View style={styles.slideFieldBlock}>
                <Text style={styles.slideLabel}>MÃ BỆNH NHÂN HIS</Text>
                <TextInput
                  testID="profile-input-hisCode"
                  value={hisCode}
                  onChangeText={setHisCode}
                  placeholder="Nhập mã bệnh nhân HIS"
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  autoCapitalize="characters"
                  style={[
                    styles.slideInput,
                    hisCode.trim().length > 0
                      ? styles.slideInputTealActive
                      : null,
                  ]}
                />
              </View>

              <View style={styles.slideTwoColRow}>
                <View style={styles.slideHalfCol}>
                  <Text style={styles.slideLabel}>CHIỀU CAO (cm)</Text>
                  <TextInput
                    testID="profile-input-heightCm"
                    value={heightText}
                    onChangeText={text => {
                      setHeightText(text);
                      if (biometricsErrors.heightCm) {
                        setBiometricsErrors(prev => ({
                          ...prev,
                          heightCm: undefined,
                        }));
                      }
                    }}
                    placeholder="Nhập chiều cao"
                    placeholderTextColor={SLIDE_COLORS.textDisabled}
                    keyboardType="decimal-pad"
                    style={[
                      styles.slideInput,
                      biometricsErrors.heightCm ? styles.slideInputError : null,
                    ]}
                  />
                  {biometricsErrors.heightCm ? (
                    <Text
                      testID="profile-input-heightCm-error"
                      style={styles.slideErrorText}
                    >
                      {biometricsErrors.heightCm}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.slideHalfCol}>
                  <Text style={styles.slideLabel}>CÂN NẶNG (kg)</Text>
                  <TextInput
                    testID="profile-input-weightKg"
                    value={weightText}
                    onChangeText={text => {
                      setWeightText(text);
                      if (biometricsErrors.weightKg) {
                        setBiometricsErrors(prev => ({
                          ...prev,
                          weightKg: undefined,
                        }));
                      }
                    }}
                    placeholder="Nhập cân nặng"
                    placeholderTextColor={SLIDE_COLORS.textDisabled}
                    keyboardType="decimal-pad"
                    style={[
                      styles.slideInput,
                      biometricsErrors.weightKg ? styles.slideInputError : null,
                    ]}
                  />
                  {biometricsErrors.weightKg ? (
                    <Text
                      testID="profile-input-weightKg-error"
                      style={styles.slideErrorText}
                    >
                      {biometricsErrors.weightKg}
                    </Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.slideFieldBlock}>
                <Text style={styles.slideLabel}>NGHỀ NGHIỆP</Text>
                <View style={styles.slideCareerChipsWrap}>
                  {PATIENT_CAREER_OPTIONS.map((option, index) => {
                    const selected =
                      normalizeCareerKey(watchedCareer) ===
                      normalizeCareerKey(option);
                    return (
                      <Pressable
                        key={option}
                        testID={`profile-career-chip-${index}`}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() =>
                          setValue('career', option, { shouldDirty: true })
                        }
                        style={({ pressed }) => [
                          styles.slideCareerChip,
                          selected ? styles.slideCareerChipSelected : null,
                          pressed ? styles.avatarActionButtonPressed : null,
                        ]}
                      >
                        <Text
                          style={[
                            styles.slideCareerChipText,
                            selected
                              ? styles.slideCareerChipTextSelected
                              : null,
                          ]}
                        >
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <SlideNoteCallout
                testID="profile-his-note"
                variant="teal"
                body="Dân tộc, địa chỉ, BHYT, người nhà... lấy tự động từ hệ thống HIS — không hỏi lại."
              />
            </View>
          ) : null}

          <WarmCard style={styles.groupCard}>
            <Text style={styles.sectionTitle}>Thông tin cá nhân</Text>

            <Controller
              control={control}
              name="fullName"
              render={({ field: { value, onChange, onBlur } }) => (
                <FormField
                  testID="profile-input-fullName"
                  label="Họ và tên"
                  required
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Nhập họ và tên"
                  errorMessage={errors.fullName?.message}
                  containerStyle={styles.fieldGap}
                />
              )}
            />

            <View style={styles.fieldGap}>
              <Text style={styles.fieldLabel}>Giới tính</Text>
              <Controller
                control={control}
                name="gender"
                render={({ field: { value, onChange } }) => (
                  <SegmentedControl
                    options={
                      !isDoctor && value !== 'other'
                        ? GENDER_OPTIONS.filter(opt => opt.value !== 'other')
                        : GENDER_OPTIONS
                    }
                    value={value}
                    onChange={onChange}
                    variant="grid"
                  />
                )}
              />
            </View>

            <Controller
              control={control}
              name="yearOfBirth"
              render={({ field: { value, onChange, onBlur } }) => (
                <FormField
                  testID="profile-input-yearOfBirth"
                  label="Ngày sinh"
                  placeholder="DD/MM/YYYY"
                  keyboardType="numbers-and-punctuation"
                  maxLength={10}
                  value={value}
                  onChangeText={text => onChange(formatBirthDateInput(text))}
                  onBlur={onBlur}
                  errorMessage={errors.yearOfBirth?.message}
                />
              )}
            />
          </WarmCard>

          <WarmCard style={styles.groupCard}>
            <Text style={styles.sectionTitle}>
              {isDoctor ? 'Địa chỉ liên hệ' : 'Địa chỉ & Công việc'}
            </Text>

            <Controller
              control={control}
              name="hamletAddress"
              render={({ field: { value, onChange, onBlur } }) => (
                <FormField
                  testID="profile-input-hamletAddress"
                  label="Số nhà / Thôn / Xóm"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Số nhà, đường, thôn/xóm"
                  containerStyle={styles.fieldGap}
                />
              )}
            />

            <Controller
              control={control}
              name="communeAddress"
              render={({ field: { value, onChange, onBlur } }) => (
                <FormField
                  testID="profile-input-communeAddress"
                  label="Phường / Xã / Quận"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Phường/Xã/Quận/Huyện"
                  containerStyle={styles.fieldGap}
                />
              )}
            />

            <Controller
              control={control}
              name="cityAddress"
              render={({ field: { value, onChange, onBlur } }) => (
                <FormField
                  testID="profile-input-cityAddress"
                  label="Tỉnh / Thành phố"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  placeholder="Tỉnh/Thành phố"
                  containerStyle={!isDoctor ? styles.fieldGap : undefined}
                />
              )}
            />

            {!isDoctor ? (
              <Controller
                control={control}
                name="workPlace"
                render={({ field: { value, onChange, onBlur } }) => (
                  <FormField
                    testID="profile-input-workPlace"
                    label="Nơi làm việc / Học tập"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Nhập nơi làm việc"
                  />
                )}
              />
            ) : null}
          </WarmCard>

          {isDoctor ? (
            <WarmCard
              testID="profile-doctor-work-card"
              style={styles.groupCard}
            >
              <Text style={styles.sectionTitle}>Thông tin công tác</Text>
              <Text style={styles.branchSummaryText}>
                {selectedBranchName
                  ? `Chi nhánh hiện tại: ${selectedBranchName}`
                  : 'Chưa gắn chi nhánh công tác'}
              </Text>

              {branchesQuery.isLoading ? (
                <Text style={styles.branchHint}>
                  Đang tải danh sách chi nhánh...
                </Text>
              ) : branches.length === 0 ? (
                <Text style={styles.branchHint}>
                  Chưa có danh sách chi nhánh khả dụng.
                </Text>
              ) : (
                <View style={styles.branchList}>
                  {branches.map(branch => {
                    const selected = selectedBranchId === branch.branchId;
                    return (
                      <Pressable
                        key={branch.branchId}
                        testID={`profile-branch-option-${branch.branchId}`}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Chọn chi nhánh ${branch.branchName}`}
                        onPress={() => setSelectedBranchId(branch.branchId)}
                        style={({ pressed }) => [
                          styles.branchOption,
                          selected && styles.branchOptionSelected,
                          pressed && styles.branchOptionPressed,
                        ]}
                      >
                        <View style={styles.branchOptionInfo}>
                          <Text
                            style={[
                              styles.branchOptionTitle,
                              selected && styles.branchOptionTitleSelected,
                            ]}
                          >
                            {branch.branchName}
                          </Text>
                          {branch.address ? (
                            <Text style={styles.branchOptionAddress}>
                              {branch.address}
                            </Text>
                          ) : null}
                        </View>
                        {selected ? (
                          <AppIcon
                            name="check-circle"
                            size={18}
                            color={theme.colors.primary}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </WarmCard>
          ) : (
            <WarmCard style={styles.groupCard}>
              <Text style={styles.sectionTitle}>BHYT & Liên hệ khẩn cấp</Text>

              <Controller
                control={control}
                name="healthInsuranceNumber"
                render={({ field: { value, onChange, onBlur } }) => (
                  <FormField
                    testID="profile-input-healthInsuranceNumber"
                    label="Số thẻ BHYT"
                    autoCapitalize="characters"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    containerStyle={styles.fieldGap}
                  />
                )}
              />

              <Controller
                control={control}
                name="healthInsuranceValidate"
                render={({ field: { value, onChange, onBlur } }) => (
                  <DatePickerField
                    testID="profile-input-healthInsuranceValidate"
                    label="Hạn sử dụng thẻ BHYT"
                    clearable
                    value={value}
                    onChange={onChange}
                    onBlur={onBlur}
                    errorMessage={errors.healthInsuranceValidate?.message}
                    containerStyle={styles.fieldGap}
                  />
                )}
              />

              <Controller
                control={control}
                name="nextOfKinName"
                render={({ field: { value, onChange, onBlur } }) => (
                  <FormField
                    testID="profile-input-nextOfKinName"
                    label="Họ tên người thân"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="Nhập họ tên người liên hệ khẩn cấp"
                    containerStyle={styles.fieldGap}
                  />
                )}
              />

              <Controller
                control={control}
                name="nextOfKinPhone"
                render={({ field: { value, onChange, onBlur } }) => (
                  <FormField
                    testID="profile-input-nextOfKinPhone"
                    label="SĐT người thân"
                    keyboardType="phone-pad"
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    errorMessage={errors.nextOfKinPhone?.message}
                  />
                )}
              />
            </WarmCard>
          )}

          <LargeButton
            testID="profile-save-button"
            label="Lưu hồ sơ"
            onPress={onSubmit}
            loading={updateMutation.isPending}
            disabled={isOffline}
            style={styles.saveButton}
          />

          {accountActions}
        </View>
      </ScreenContainer>
    </View>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: theme.colors.background,
    },
    pinnedOfflineBanner: {
      marginHorizontal: theme.spacing.md,
      marginTop: theme.spacing.sm,
      paddingVertical: theme.spacing.sm,
      paddingHorizontal: theme.spacing.smd,
      paddingLeft: theme.spacing.smd + 3,
    },
    section: {
      width: '100%',
    },
    summaryCard: {
      marginBottom: theme.spacing.md,
    },
    summaryHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.smd,
    },
    summaryHeaderInfo: {
      flex: 1,
      minWidth: 0,
    },
    avatarActionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.smd,
    },
    avatarActionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      minHeight: 38,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    avatarDeleteButton: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 38,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
      backgroundColor: theme.colors.dangerSurface,
    },
    avatarActionButtonDisabled: {
      opacity: 0.5,
    },
    avatarActionButtonPressed: {
      opacity: 0.85,
    },
    avatarActionText: {
      color: theme.colors.primary,
      fontSize: theme.typography.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    avatarDeleteText: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    summaryName: {
      color: theme.colors.text,
      fontSize: 17,
      lineHeight: 22,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
    },
    summaryMeta: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: 18,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
    summaryDivider: {
      height: 1,
      backgroundColor: theme.colors.borderSubtle,
      marginTop: theme.spacing.smd,
      marginBottom: theme.spacing.xs,
    },
    bannerGap: {
      marginBottom: theme.spacing.md,
    },
    groupCard: {
      marginBottom: theme.spacing.md,
    },
    sectionTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: 20,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
      marginBottom: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.borderSubtle,
    },
    fieldGap: {
      marginBottom: theme.spacing.md,
    },
    fieldLabel: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      marginBottom: theme.spacing.sm,
    },
    saveButton: {
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.lg,
    },
    accountCard: {
      marginBottom: theme.spacing.md,
    },
    accountButtons: {
      gap: theme.spacing.smd,
    },
    errorActionsGap: {
      marginTop: theme.spacing.md,
    },
    branchSummaryText: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
      marginBottom: theme.spacing.smd,
    },
    branchHint: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.regular,
    },
    branchList: {
      gap: theme.spacing.sm,
    },
    branchOption: {
      minHeight: theme.touchTarget.min,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.smd,
    },
    branchOptionSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    branchOptionPressed: {
      opacity: 0.88,
    },
    branchOptionInfo: {
      flex: 1,
    },
    branchOptionTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    branchOptionTitleSelected: {
      color: theme.colors.primary,
    },
    branchOptionAddress: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
    slideCard: {
      backgroundColor: SLIDE_COLORS.background,
      borderRadius: SLIDE_METRICS.radiusCard,
      borderWidth: SLIDE_METRICS.defaultBorderWidth,
      borderColor: SLIDE_COLORS.border,
      padding: 16,
      gap: 12,
      marginBottom: theme.spacing.md,
    },
    slideCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    slideEyebrow: {
      color: SLIDE_COLORS.teal,
      fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
      fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
      fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
      lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
      letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
      textTransform: 'uppercase',
    },
    slideFieldBlock: {
      gap: 6,
    },
    slideTwoColRow: {
      flexDirection: 'row',
      gap: 12,
      alignItems: 'flex-start',
    },
    slideHalfCol: {
      flex: 1,
      gap: 6,
    },
    slideLabel: {
      color: SLIDE_COLORS.textMuted,
      fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
      fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
      fontSize: 11,
      lineHeight: 15,
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    slideInput: {
      minHeight: SLIDE_METRICS.touchMin,
      borderRadius: SLIDE_METRICS.radiusCard,
      borderWidth: SLIDE_METRICS.defaultBorderWidth,
      borderColor: SLIDE_COLORS.border,
      backgroundColor: SLIDE_COLORS.surface,
      paddingHorizontal: 14,
      paddingVertical: 10,
      color: SLIDE_COLORS.text,
      fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
      fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
      lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    },
    slideInputTealActive: {
      borderColor: SLIDE_COLORS.teal,
      borderWidth: SLIDE_METRICS.selectedBorderWidth,
    },
    slideInputError: {
      borderColor: SLIDE_COLORS.danger,
      borderWidth: SLIDE_METRICS.selectedBorderWidth,
    },
    slideErrorText: {
      color: SLIDE_COLORS.danger,
      fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
      fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
      fontSize: 12,
      lineHeight: 16,
    },
    slideCareerChipsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    slideCareerChip: {
      minHeight: 38,
      borderRadius: SLIDE_METRICS.radiusBadge,
      borderWidth: SLIDE_METRICS.defaultBorderWidth,
      borderColor: SLIDE_COLORS.border,
      backgroundColor: SLIDE_COLORS.surface,
      paddingHorizontal: 12,
      paddingVertical: 8,
      justifyContent: 'center',
    },
    slideCareerChipSelected: {
      borderColor: SLIDE_COLORS.teal,
      borderWidth: SLIDE_METRICS.selectedBorderWidth,
      backgroundColor: SLIDE_COLORS.tealSoft,
    },
    slideCareerChipText: {
      color: SLIDE_COLORS.textSecondary,
      fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
      fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
      fontSize: 13,
      lineHeight: 18,
    },
    slideCareerChipTextSelected: {
      color: SLIDE_COLORS.tealDark,
      fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
      fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    },
  });
}
