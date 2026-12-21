import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import type { SlideGender } from '../../../../contracts/profile.contract';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { AlertBox } from '../../../../core/ui/AlertBox';
import { DatePickerField } from '../../../../core/ui/DatePickerField';
import { ErrorBanner } from '../../../../core/ui/ErrorBanner';
import { FormField } from '../../../../core/ui/FormField';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { WarmCard } from '../../../../core/ui/V3Primitives';
import {
  createDoctorPatient,
  type CreatedDoctorPatient,
  type CreateDoctorPatientPayload,
} from '../../api/doctorPatientRepository';

export type DoctorPatientCreateScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPatientCreate'
>;

const CURRENT_YEAR = new Date().getFullYear();

const GENDER_OPTIONS: Array<{ value: SlideGender; label: string }> = [
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
  { value: 'other', label: 'Khác' },
];

const createPatientFormSchema = z.object({
  full_name: z.string().trim().min(2, 'Vui lòng nhập họ và tên bệnh nhân.'),
  phone: z
    .string()
    .trim()
    .regex(/^\d{9,11}$/, 'Số điện thoại phải gồm 9 đến 11 chữ số.'),
  gender: z.enum(['male', 'female', 'other']),
  year_of_birth: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'Năm sinh phải gồm 4 chữ số.')
    .refine(val => {
      const year = Number(val);
      return year >= 1900 && year <= CURRENT_YEAR;
    }, `Năm sinh phải nằm trong khoảng 1900 đến ${CURRENT_YEAR}.`),
  career: z.string(),
  ethnic: z.string(),
  hamlet_address: z.string(),
  commune_address: z.string(),
  city_address: z.string(),
  work_place: z.string(),
  health_insurance_number: z.string(),
  health_insurance_validate: z
    .string()
    .trim()
    .refine(
      val => val.length === 0 || /^\d{4}-\d{2}-\d{2}$/.test(val),
      'Hạn BHYT phải theo định dạng YYYY-MM-DD.',
    ),
  next_of_kin_name: z.string(),
  next_of_kin_phone: z
    .string()
    .trim()
    .refine(
      val => val.length === 0 || /^\d{9,11}$/.test(val),
      'SĐT người thân phải gồm 9 đến 11 chữ số.',
    ),
});

type CreatePatientFormValues = z.infer<typeof createPatientFormSchema>;

const DEFAULT_VALUES: CreatePatientFormValues = {
  full_name: '',
  phone: '',
  gender: 'male',
  year_of_birth: '',
  career: '',
  ethnic: '',
  hamlet_address: '',
  commune_address: '',
  city_address: '',
  work_place: '',
  health_insurance_number: '',
  health_insurance_validate: '',
  next_of_kin_name: '',
  next_of_kin_phone: '',
};

export function DoctorPatientCreateScreen({
  navigation,
}: DoctorPatientCreateScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const queryClient = useQueryClient();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdSuccessName, setCreatedSuccessName] = useState<string | null>(
    null,
  );
  const [createdFallbackPatient, setCreatedFallbackPatient] =
    useState<CreatedDoctorPatient | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<CreatePatientFormValues>({
    resolver: zodResolver(createPatientFormSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const mutation = useMutation({
    mutationFn: (payload: CreateDoctorPatientPayload) =>
      createDoctorPatient(payload),
    onSuccess: async created => {
      setSubmitError(null);
      setCreatedSuccessName(created.fullName);
      await queryClient.invalidateQueries({ queryKey: ['doctor', 'patients'] });
      if (created.createdViaFallback) {
        setCreatedFallbackPatient(created);
        return;
      }
      if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        navigation.navigate('DoctorPatientsList');
      }
    },
    onError: error => {
      setCreatedSuccessName(null);
      const rawMessage =
        error instanceof Error
          ? error.message
          : 'Không thể tạo mới bệnh nhân. Vui lòng thử lại.';
      const friendlyMessage = /an unexpected error occurred/i.test(rawMessage)
        ? 'Hệ thống tạm thời gặp sự cố khi tạo bệnh nhân. Vui lòng thử lại sau.'
        : rawMessage;
      setSubmitError(friendlyMessage);
    },
  });

  const onSubmit = (values: CreatePatientFormValues): void => {
    if (isOffline) {
      setSubmitError(
        'Đang ngoại tuyến — không thể tạo mới bệnh nhân khi mất kết nối mạng.',
      );
      return;
    }

    setSubmitError(null);
    const payload: CreateDoctorPatientPayload = {
      full_name: values.full_name.trim(),
      phone: values.phone.trim(),
      gender: values.gender,
      year_of_birth: Number(values.year_of_birth.trim()),
      career: values.career.trim() || undefined,
      ethnic: values.ethnic.trim() || undefined,
      hamlet_address: values.hamlet_address.trim() || undefined,
      commune_address: values.commune_address.trim() || undefined,
      city_address: values.city_address.trim() || undefined,
      work_place: values.work_place.trim() || undefined,
      health_insurance_number:
        values.health_insurance_number.trim() || undefined,
      health_insurance_validate:
        values.health_insurance_validate.trim() || undefined,
      next_of_kin_name: values.next_of_kin_name.trim() || undefined,
      next_of_kin_phone: values.next_of_kin_phone.trim() || undefined,
      first_visit: true,
    };

    mutation.mutate(payload);
  };

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-patient-create-screen"
    >
      <WarmCard variant="summary" style={{ marginBottom: theme.spacing.md }}>
        <Text
          style={[
            styles.introTitle,
            {
              color: theme.colors.primary,
              fontSize: theme.typography.label,
              fontFamily: theme.typography.fontFamily.bold,
              fontWeight: theme.typography.fontWeight.bold,
            },
          ]}
        >
          Tạo hồ sơ bệnh nhân mới
        </Text>
        <Text
          style={[
            styles.introDesc,
            {
              color: theme.colors.infoTealText,
              fontSize: theme.typography.caption,
            },
          ]}
        >
          Nhập thông tin hành chính, địa chỉ và BHYT để mở lượt khám mày đay.
        </Text>
      </WarmCard>

      {createdSuccessName ? (
        <AlertBox
          tone="success"
          message={`Đã tạo thành công bệnh nhân ${createdSuccessName}.`}
          testID="doctor-patient-create-success"
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <WarmCard style={{ marginBottom: theme.spacing.md }}>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
              marginBottom: theme.spacing.smd,
            },
          ]}
        >
          1. Thông tin cơ bản
        </Text>

        <Controller
          control={control}
          name="full_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="Họ và tên"
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              placeholder="Nhập họ và tên đầy đủ"
              errorMessage={errors.full_name?.message}
              testID="create-patient-full-name"
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          )}
        />

        <Controller
          control={control}
          name="phone"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="Số điện thoại"
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              keyboardType="phone-pad"
              errorMessage={errors.phone?.message}
              testID="create-patient-phone"
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          )}
        />

        <Text
          style={[
            styles.fieldLabel,
            {
              color: theme.colors.text,
              fontSize: theme.typography.label,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
              marginBottom: theme.spacing.xs,
            },
          ]}
        >
          Giới tính *
        </Text>
        <Controller
          control={control}
          name="gender"
          render={({ field: { onChange, value } }) => (
            <View
              style={[
                styles.chipRow,
                { marginBottom: theme.spacing.smd, gap: theme.spacing.xs },
              ]}
            >
              {GENDER_OPTIONS.map(option => {
                const selected = value === option.value;
                return (
                  <Pressable
                    key={option.value}
                    testID={`create-patient-gender-${option.value}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => onChange(option.value)}
                    style={[
                      styles.chip,
                      {
                        minHeight: theme.touchTarget.button,
                        borderRadius: theme.radii.md,
                        borderColor: selected
                          ? theme.colors.primary
                          : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.primarySoft
                          : theme.colors.surface,
                        paddingHorizontal: theme.spacing.md,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: selected
                            ? theme.colors.primary
                            : theme.colors.text,
                          fontSize: theme.typography.label,
                          fontWeight: selected
                            ? theme.typography.fontWeight.extrabold
                            : theme.typography.fontWeight.medium,
                        },
                      ]}
                    >
                      {option.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        />

        <Controller
          control={control}
          name="year_of_birth"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="Năm sinh"
              required
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              keyboardType="numeric"
              errorMessage={errors.year_of_birth?.message}
              testID="create-patient-year-of-birth"
            />
          )}
        />
      </WarmCard>

      <WarmCard style={{ marginBottom: theme.spacing.md }}>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
              marginBottom: theme.spacing.smd,
            },
          ]}
        >
          2. Nhân khẩu học & Địa chỉ
        </Text>

        <View
          style={[
            styles.gridRow,
            { gap: theme.spacing.sm, marginBottom: theme.spacing.smd },
          ]}
        >
          <View style={styles.gridCol}>
            <Controller
              control={control}
              name="career"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormField
                  label="Nghề nghiệp"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  testID="create-patient-career"
                />
              )}
            />
          </View>
          <View style={styles.gridCol}>
            <Controller
              control={control}
              name="ethnic"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormField
                  label="Dân tộc"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  testID="create-patient-ethnic"
                />
              )}
            />
          </View>
        </View>

        <Controller
          control={control}
          name="hamlet_address"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="Số nhà / Thôn / Xóm"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              testID="create-patient-hamlet"
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          )}
        />

        <View
          style={[
            styles.gridRow,
            { gap: theme.spacing.sm, marginBottom: theme.spacing.smd },
          ]}
        >
          <View style={styles.gridCol}>
            <Controller
              control={control}
              name="commune_address"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormField
                  label="Phường / Xã"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  testID="create-patient-commune"
                />
              )}
            />
          </View>
          <View style={styles.gridCol}>
            <Controller
              control={control}
              name="city_address"
              render={({ field: { onChange, onBlur, value } }) => (
                <FormField
                  label="Tỉnh / Thành phố"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  testID="create-patient-city"
                />
              )}
            />
          </View>
        </View>

        <Controller
          control={control}
          name="work_place"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="Nơi làm việc / học tập"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              testID="create-patient-work-place"
            />
          )}
        />
      </WarmCard>

      <WarmCard style={{ marginBottom: theme.spacing.md }}>
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
              marginBottom: theme.spacing.smd,
            },
          ]}
        >
          3. Bảo hiểm y tế & Người liên hệ
        </Text>

        <Controller
          control={control}
          name="health_insurance_number"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="Số thẻ BHYT"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              testID="create-patient-bhyt-number"
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          )}
        />

        <Controller
          control={control}
          name="health_insurance_validate"
          render={({ field: { onChange, onBlur, value } }) => (
            <DatePickerField
              label="Hạn sử dụng BHYT"
              clearable
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              errorMessage={errors.health_insurance_validate?.message}
              testID="create-patient-bhyt-validate"
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          )}
        />

        <Controller
          control={control}
          name="next_of_kin_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="Họ tên người thân"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              testID="create-patient-kin-name"
              containerStyle={{ marginBottom: theme.spacing.smd }}
            />
          )}
        />

        <Controller
          control={control}
          name="next_of_kin_phone"
          render={({ field: { onChange, onBlur, value } }) => (
            <FormField
              label="SĐT người thân"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              keyboardType="phone-pad"
              errorMessage={errors.next_of_kin_phone?.message}
              testID="create-patient-kin-phone"
            />
          )}
        />
      </WarmCard>

      <ErrorBanner
        message={submitError}
        testID="doctor-patient-create-error"
        style={{ marginBottom: theme.spacing.md }}
      />

      {createdFallbackPatient ? (
        <View style={{ marginBottom: theme.spacing.md, gap: theme.spacing.sm }}>
          <AlertBox
            tone="success"
            title="Đã tạo tài khoản bệnh nhân"
            message={`Họ tên: ${createdFallbackPatient.fullName} · SĐT: ${
              createdFallbackPatient.phone
            }. Mật khẩu tạm: ${
              createdFallbackPatient.temporaryPassword ?? '—'
            }. Lưu ý: Số thẻ và hạn BHYT sẽ cập nhật sau ở Hồ sơ bệnh nhân.`}
            testID="doctor-patient-create-fallback-success"
          />
          <LargeButton
            label="Mở hồ sơ bệnh nhân vừa tạo"
            variant="primary"
            onPress={() =>
              navigation.navigate('DoctorPatientRecords', {
                patientId: createdFallbackPatient.id,
                patientName: createdFallbackPatient.fullName,
              })
            }
            testID="doctor-patient-create-open-records"
          />
        </View>
      ) : null}

      <LargeButton
        label="Lưu hồ sơ bệnh nhân"
        onPress={handleSubmit(onSubmit)}
        loading={mutation.isPending}
        disabled={isOffline}
        testID="doctor-patient-create-submit"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  introTitle: {
    lineHeight: 19,
  },
  introDesc: {
    lineHeight: 18,
    marginTop: 4,
  },
  sectionTitle: {
    lineHeight: 20,
  },
  fieldLabel: {
    lineHeight: 19,
  },
  chipRow: {
    flexDirection: 'row',
  },
  chip: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    lineHeight: 18,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  gridCol: {
    flex: 1,
  },
});
