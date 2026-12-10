import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import type { SlideGender } from '../../../../contracts/profile.contract';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../../core/ui/ErrorBanner';
import { FormField } from '../../../../core/ui/FormField';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { StateView } from '../../../../core/ui/StateView';
import {
  searchDoctorPatients,
  type DoctorPatient,
} from '../../api/doctorPatientRepository';
import { normalizeBirthYearFilter } from '../utils/birthYearFilter';

export type DoctorPatientSearchScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPatientsList'
>;

type GenderFilterOption = SlideGender | 'all';

const PAGE_LIMIT = 5;

const GENDER_OPTIONS: Array<{ value: GenderFilterOption; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
  { value: 'other', label: 'Khác' },
];

const GENDER_LABELS: Record<SlideGender, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
};

interface AppliedSearchFilters {
  keyword: string;
  gender: GenderFilterOption;
  minYear: string;
  maxYear: string;
  page: number;
}

const INITIAL_FILTERS: AppliedSearchFilters = {
  keyword: '',
  gender: 'all',
  minYear: '',
  maxYear: '',
  page: 1,
};

function formatAddress(patient: DoctorPatient): string | null {
  const parts = [
    patient.hamletAddress,
    patient.communeAddress,
    patient.cityAddress,
  ].filter((part): part is string => Boolean(part && part.trim().length > 0));
  return parts.length > 0 ? parts.join(', ') : null;
}

export function DoctorPatientSearchScreen({
  navigation,
}: DoctorPatientSearchScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();

  const [keywordInput, setKeywordInput] = useState('');
  const [genderInput, setGenderInput] = useState<GenderFilterOption>('all');
  const [minYearInput, setMinYearInput] = useState('');
  const [maxYearInput, setMaxYearInput] = useState('');
  const [applied, setApplied] = useState<AppliedSearchFilters>(INITIAL_FILTERS);

  const draftYearFilter = useMemo(
    () =>
      normalizeBirthYearFilter({
        minYear: minYearInput,
        maxYear: maxYearInput,
      }),
    [minYearInput, maxYearInput],
  );

  const query = useQuery({
    queryKey: [
      'doctor',
      'patients',
      applied.keyword,
      applied.gender,
      applied.minYear,
      applied.maxYear,
      applied.page,
      PAGE_LIMIT,
    ],
    queryFn: () =>
      searchDoctorPatients({
        keyword: applied.keyword,
        gender: applied.gender,
        minYear: applied.minYear,
        maxYear: applied.maxYear,
        page: applied.page,
        limit: PAGE_LIMIT,
      }),
  });

  const handleApplyFilters = (): void => {
    if (!draftYearFilter.isValid) {
      return;
    }
    setApplied({
      keyword: keywordInput.trim(),
      gender: genderInput,
      minYear: minYearInput.trim(),
      maxYear: maxYearInput.trim(),
      page: 1,
    });
  };

  const handleResetFilters = (): void => {
    setKeywordInput('');
    setGenderInput('all');
    setMinYearInput('');
    setMaxYearInput('');
    setApplied(INITIAL_FILTERS);
  };

  const totalRecords = query.data?.total_records ?? 0;
  const currentPage = query.data?.page ?? applied.page;
  const totalPages =
    query.data?.total_pages ?? Math.max(1, Math.ceil(totalRecords / PAGE_LIMIT));
  const items = query.data?.items ?? [];

  const yearHint = useMemo(() => {
    if (!draftYearFilter.isValid) {
      return null;
    }
    if (draftYearFilter.mode === 'exact' && draftYearFilter.exactYear) {
      return `Đang lọc chính xác năm sinh: ${draftYearFilter.exactYear}`;
    }
    if (
      draftYearFilter.mode === 'range' &&
      draftYearFilter.minYear &&
      draftYearFilter.maxYear
    ) {
      return `Đang lọc khoảng năm sinh: ${draftYearFilter.minYear} – ${draftYearFilter.maxYear}`;
    }
    return 'Nhập 1 năm (hoặc trùng nhau) để tìm chính xác năm đó.';
  }, [draftYearFilter]);

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-patients-list-screen"
    >
      <LargeButton
        label="+ Tạo mới bệnh nhân"
        size="compact"
        onPress={() => navigation.navigate('DoctorPatientCreate')}
        disabled={isOffline}
        testID="doctor-patient-go-create"
        style={{ marginBottom: theme.spacing.smd }}
      />

      <View
        style={[
          styles.filterCard,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.smd,
            marginBottom: theme.spacing.smd,
          },
        ]}
      >
        <FormField
          label="Tìm kiếm (Họ tên, SĐT, BHYT)"
          value={keywordInput}
          onChangeText={setKeywordInput}
          placeholder="VD: Nguyễn Văn An hoặc 0901..."
          rightAccessory={
            <AppIcon
              name="filter"
              size={theme.icon.sm}
              color={theme.colors.textMuted}
            />
          }
          testID="doctor-patient-search-keyword"
          containerStyle={{ marginBottom: theme.spacing.sm }}
        />

        <View
          style={[
            styles.inlineGenderRow,
            { marginBottom: theme.spacing.sm, gap: theme.spacing.xs },
          ]}
        >
          <Text
            style={[
              styles.sectionLabel,
              {
                color: theme.colors.textSecondary,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            Giới tính:
          </Text>
          {GENDER_OPTIONS.map(option => {
            const selected = genderInput === option.value;
            return (
              <Pressable
                key={option.value}
                testID={`doctor-patient-gender-${option.value}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setGenderInput(option.value)}
                style={[
                  styles.chip,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: selected
                      ? theme.colors.primary
                      : theme.colors.border,
                    backgroundColor: selected
                      ? theme.colors.primary
                      : theme.colors.background,
                    paddingHorizontal: theme.spacing.smd,
                    paddingVertical: theme.spacing.xs,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selected
                        ? theme.colors.onPrimary
                        : theme.colors.text,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.yearRow, { gap: theme.spacing.sm }]}>
          <View style={styles.yearField}>
            <FormField
              label="Năm sinh từ"
              value={minYearInput}
              onChangeText={setMinYearInput}
              placeholder="VD: 1985"
              keyboardType="numeric"
              testID="doctor-patient-min-year"
            />
          </View>
          <View style={styles.yearField}>
            <FormField
              label="Năm sinh đến"
              value={maxYearInput}
              onChangeText={setMaxYearInput}
              placeholder="VD: 1995"
              keyboardType="numeric"
              testID="doctor-patient-max-year"
            />
          </View>
        </View>

        {!draftYearFilter.isValid && draftYearFilter.errorMessage ? (
          <ErrorBanner
            message={draftYearFilter.errorMessage}
            testID="doctor-patient-year-error"
            style={{ marginTop: theme.spacing.sm }}
          />
        ) : yearHint ? (
          <Text
            testID="doctor-patient-year-hint"
            style={[
              styles.hintText,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                marginTop: theme.spacing.xs,
              },
            ]}
          >
            {yearHint}
          </Text>
        ) : null}

        <View
          style={[
            styles.actionRow,
            { marginTop: theme.spacing.sm, gap: theme.spacing.sm },
          ]}
        >
          <LargeButton
            label="Áp dụng lọc"
            size="compact"
            onPress={handleApplyFilters}
            disabled={!draftYearFilter.isValid}
            testID="doctor-patient-search-submit"
            style={styles.actionButton}
          />
          <LargeButton
            label="Đặt lại"
            variant="outline"
            size="compact"
            onPress={handleResetFilters}
            testID="doctor-patient-search-reset"
            style={styles.actionButton}
          />
        </View>
      </View>

      {query.isLoading ? (
        <StateView
          status="loading"
          loadingMessage="Đang tải danh sách bệnh nhân..."
          testID="doctor-patients-state"
        />
      ) : query.isError ? (
        <StateView
          status="error"
          errorMessage={
            query.error instanceof Error
              ? query.error.message
              : 'Không thể tải danh sách bệnh nhân.'
          }
          onRetry={() => {
            query.refetch();
          }}
          testID="doctor-patients-state"
        />
      ) : items.length === 0 ? (
        <StateView
          status="empty"
          emptyTitle="Không tìm thấy bệnh nhân"
          emptyDescription="Thử thay đổi từ khóa hoặc bộ lọc năm sinh / giới tính."
          testID="doctor-patients-state"
        />
      ) : (
        <View>
          <Text
            testID="doctor-patient-pagination-summary"
            style={[
              styles.summaryText,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.label,
                marginBottom: theme.spacing.sm,
              },
            ]}
          >
            {`Tổng: ${totalRecords} bệnh nhân — Trang ${currentPage}/${totalPages}`}
          </Text>

          {items.map(patient => {
            const address = formatAddress(patient);
            const birthYearDisplay =
              patient.yearOfBirth > 0
                ? String(patient.yearOfBirth)
                : 'Chưa cập nhật';
            return (
              <Pressable
                key={patient.id}
                testID={`doctor-patient-item-${patient.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Xem lịch sử hồ sơ của ${patient.fullName}`}
                onPress={() => {
                  navigation.navigate('DoctorPendingQueue', {
                    initialPatientId: patient.id,
                    initialPatientName: patient.fullName,
                    initialStatus: 'all',
                  });
                }}
                style={({ pressed }) => [
                  styles.patientCard,
                  theme.shadows.sm,
                  {
                    backgroundColor: pressed
                      ? theme.colors.surfaceSubtle
                      : theme.colors.surface,
                    borderColor: theme.colors.borderSubtle,
                    borderLeftColor: theme.colors.primary,
                    borderRadius: theme.radii.md,
                    padding: theme.spacing.md,
                    marginBottom: theme.spacing.sm,
                  },
                ]}
              >
                <View style={styles.patientHeader}>
                  <Text
                    style={[
                      styles.patientName,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.body,
                      },
                    ]}
                  >
                    {patient.fullName}
                  </Text>
                  <AppIcon
                    name="chevron-right"
                    size={theme.icon.sm}
                    color={theme.colors.textMuted}
                  />
                </View>
                <Text
                  style={[
                    styles.patientMeta,
                    {
                      color: theme.colors.textMuted,
                      fontSize: theme.typography.caption,
                      marginTop: theme.spacing.xs,
                    },
                  ]}
                >
                  {`SĐT: ${patient.phone} • ${GENDER_LABELS[patient.gender]} • Năm sinh: ${birthYearDisplay}`}
                </Text>
                {patient.healthInsuranceNumber ? (
                  <Text
                    style={[
                      styles.patientMeta,
                      {
                        color: theme.colors.textMuted,
                        fontSize: theme.typography.caption,
                        marginTop: theme.spacing.xs,
                      },
                    ]}
                  >
                    {`BHYT: ${patient.healthInsuranceNumber}`}
                  </Text>
                ) : null}
                {address ? (
                  <Text
                    style={[
                      styles.patientMeta,
                      {
                        color: theme.colors.textMuted,
                        fontSize: theme.typography.caption,
                        marginTop: theme.spacing.xs,
                      },
                    ]}
                  >
                    {`Địa chỉ: ${address}`}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}

          <View
            style={[
              styles.paginationRow,
              { marginTop: theme.spacing.sm, gap: theme.spacing.sm },
            ]}
          >
            <LargeButton
              label="Trang trước"
              variant="outline"
              size="compact"
              disabled={currentPage <= 1}
              onPress={() =>
                setApplied(prev => ({
                  ...prev,
                  page: Math.max(1, prev.page - 1),
                }))
              }
              testID="doctor-patient-prev-page"
              style={styles.actionButton}
            />
            <LargeButton
              label="Trang sau"
              variant="outline"
              size="compact"
              disabled={currentPage >= totalPages}
              onPress={() =>
                setApplied(prev => ({
                  ...prev,
                  page: Math.min(totalPages, prev.page + 1),
                }))
              }
              testID="doctor-patient-next-page"
              style={styles.actionButton}
            />
          </View>
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterCard: {
    borderWidth: 1,
  },
  sectionLabel: {
    fontWeight: '600',
  },
  inlineGenderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  chip: {
    minHeight: 36,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontWeight: '600',
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  yearField: {
    flex: 1,
  },
  hintText: {
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  actionButton: {
    flex: 1,
  },
  summaryText: {
    fontWeight: '600',
  },
  patientCard: {
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  patientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  patientName: {
    fontWeight: '700',
    flex: 1,
  },
  patientMeta: {
    lineHeight: 18,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
});
