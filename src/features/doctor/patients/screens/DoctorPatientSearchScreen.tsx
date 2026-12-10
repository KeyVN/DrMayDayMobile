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
  AvatarBadge,
  FilterChip,
  StatusBadge,
  WarmCard,
} from '../../../../core/ui/V3Primitives';
import {
  searchDoctorPatients,
  type DoctorPatient,
} from '../../api/doctorPatientRepository';
import { listDoctorPendingRecords } from '../../api/doctorPendingRepository';
import { normalizeBirthYearFilter } from '../utils/birthYearFilter';

export type DoctorPatientSearchScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPatientsList'
>;

type GenderFilterOption = SlideGender | 'all';
type QuickPatientFilter = 'all' | 'today' | 'pending' | 'follow_up';

const PAGE_LIMIT = 5;

const QUICK_FILTER_OPTIONS: Array<{ value: QuickPatientFilter; label: string }> =
  [
    { value: 'all', label: 'Tất cả' },
    { value: 'today', label: 'Hôm nay' },
    { value: 'pending', label: 'Đang chờ' },
    { value: 'follow_up', label: 'Tái khám' },
  ];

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

function formatAgeLabel(yearOfBirth: number): string {
  if (yearOfBirth <= 0) {
    return 'Chưa rõ tuổi';
  }
  const age = Math.max(0, new Date().getFullYear() - yearOfBirth);
  return `${age} tuổi (${yearOfBirth})`;
}

export function DoctorPatientSearchScreen({
  navigation,
}: DoctorPatientSearchScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();

  const [quickFilter, setQuickFilter] = useState<QuickPatientFilter>('all');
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

  const recordsContextQuery = useQuery({
    networkMode: 'offlineFirst',
    queryKey: ['doctor', 'patients', 'records-context'],
    queryFn: () => listDoctorPendingRecords({ page: 1, limit: 50 }),
  });

  const patientRecordFlags = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const pendingIds = new Set<string>();
    const todayIds = new Set<string>();
    for (const record of recordsContextQuery.data?.items ?? []) {
      if (record.status === 'pending') {
        pendingIds.add(record.patient_id);
      }
      if (record.created_at.slice(0, 10) === todayIso) {
        todayIds.add(record.patient_id);
      }
    }
    return { pendingIds, todayIds, todayIso };
  }, [recordsContextQuery.data]);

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
    setQuickFilter('all');
    setKeywordInput('');
    setGenderInput('all');
    setMinYearInput('');
    setMaxYearInput('');
    setApplied(INITIAL_FILTERS);
  };

  const rawItems = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const filteredItems = useMemo(() => {
    if (quickFilter === 'all') {
      return rawItems;
    }
    if (quickFilter === 'follow_up') {
      return rawItems.filter(patient => !patient.firstVisit);
    }
    if (quickFilter === 'pending') {
      return rawItems.filter(patient =>
        patientRecordFlags.pendingIds.has(patient.id),
      );
    }
    return rawItems.filter(
      patient =>
        patientRecordFlags.todayIds.has(patient.id) ||
        patient.createdAt?.slice(0, 10) === patientRecordFlags.todayIso,
    );
  }, [quickFilter, rawItems, patientRecordFlags]);

  const totalRecords =
    quickFilter === 'all'
      ? query.data?.total_records ?? 0
      : filteredItems.length;
  const currentPage = query.data?.page ?? applied.page;
  const totalPages =
    quickFilter === 'all'
      ? query.data?.total_pages ?? Math.max(1, Math.ceil(totalRecords / PAGE_LIMIT))
      : 1;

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
      {/* V3 Header (#patients) */}
      <View style={[styles.headerRow, { marginBottom: theme.spacing.smd }]}>
        <View style={styles.headerText}>
          <Text
            style={[
              styles.headerTitle,
              {
                color: theme.colors.text,
                fontSize: theme.typography.title,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              },
            ]}
          >
            Bệnh nhân
          </Text>
          <Text
            style={[
              styles.headerSubtitle,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            Hồ sơ mày đay
          </Text>
        </View>
        <LargeButton
          label="+ Tạo mới bệnh nhân"
          size="compact"
          onPress={() => navigation.navigate('DoctorPatientCreate')}
          disabled={isOffline}
          testID="doctor-patient-go-create"
        />
      </View>

      {/* V3 Quick Filter Chips */}
      <View
        testID="doctor-patient-quick-filters"
        style={[
          styles.quickFiltersRow,
          { marginBottom: theme.spacing.smd, gap: theme.spacing.xs },
        ]}
      >
        {QUICK_FILTER_OPTIONS.map(option => (
          <FilterChip
            key={option.value}
            label={option.label}
            selected={quickFilter === option.value}
            onPress={() => setQuickFilter(option.value)}
            testID={`doctor-patient-quick-${option.value}`}
          />
        ))}
      </View>

      {/* Search & Demographic Filters Card */}
      <WarmCard style={{ marginBottom: theme.spacing.smd }}>
        <FormField
          label="Tìm kiếm (Họ tên, SĐT, BHYT)"
          value={keywordInput}
          onChangeText={setKeywordInput}
          placeholder="Tên, mã BN, số điện thoại..."
          rightAccessory={
            <AppIcon
              name="search"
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
                      ? theme.colors.secondary
                      : theme.colors.border,
                    backgroundColor: selected
                      ? theme.colors.secondary
                      : theme.colors.surface,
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
                        ? theme.colors.onSecondary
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
            variant="surface"
            size="compact"
            onPress={handleResetFilters}
            testID="doctor-patient-search-reset"
            style={styles.actionButton}
          />
        </View>
      </WarmCard>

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
      ) : filteredItems.length === 0 ? (
        <View testID="doctor-patient-empty-box">
          <StateView
            status="empty"
            emptyTitle="Chưa tìm thấy bệnh nhân"
            emptyDescription="Thử đổi bộ lọc hoặc tìm bằng mã bệnh nhân / số điện thoại."
            testID="doctor-patients-state"
          />
          <LargeButton
            label="Xóa bộ lọc"
            variant="surface"
            size="compact"
            onPress={handleResetFilters}
            testID="doctor-patient-empty-clear-filters"
          />
        </View>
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

          {filteredItems.map(patient => {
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
                  {
                    marginBottom: theme.spacing.sm,
                    opacity: pressed ? 0.92 : 1,
                  },
                ]}
              >
                <WarmCard>
                  <View style={[styles.patientRow, { gap: theme.spacing.smd }]}>
                    <AvatarBadge
                      variant="patient"
                      name={patient.fullName}
                      size={48}
                    />
                    <View style={styles.patientInfo}>
                      <View style={styles.patientHeader}>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.patientName,
                            {
                              color: theme.colors.text,
                              fontSize: theme.typography.body,
                              fontFamily: theme.typography.fontFamily.extrabold,
                              fontWeight: theme.typography.fontWeight.extrabold,
                            },
                          ]}
                        >
                          {patient.fullName}
                        </Text>
                        <StatusBadge
                          label={patient.firstVisit ? 'Khám mới' : 'Tái khám'}
                          tone={patient.firstVisit ? 'wait' : 'info'}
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
                        {`${patient.id.toUpperCase()} · ${formatAgeLabel(
                          patient.yearOfBirth,
                        )} · ${GENDER_LABELS[patient.gender]}`}
                      </Text>
                      <Text
                        style={[
                          styles.patientMeta,
                          styles.tightTop,
                          {
                            color: theme.colors.textMuted,
                            fontSize: theme.typography.caption,
                          },
                        ]}
                      >
                        {`SĐT: ${patient.phone} • Năm sinh: ${birthYearDisplay}`}
                      </Text>
                      {patient.healthInsuranceNumber ? (
                        <Text
                          style={[
                            styles.patientMeta,
                            styles.tightTop,
                            {
                              color: theme.colors.textMuted,
                              fontSize: theme.typography.caption,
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
                            styles.tightTop,
                            {
                              color: theme.colors.textMuted,
                              fontSize: theme.typography.caption,
                            },
                          ]}
                        >
                          {`Địa chỉ: ${address}`}
                        </Text>
                      ) : null}
                    </View>
                    <AppIcon
                      name="chevron-right"
                      size={theme.icon.sm}
                      color={theme.colors.chevron}
                    />
                  </View>
                </WarmCard>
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
              variant="surface"
              size="compact"
              disabled={currentPage <= 1 || quickFilter !== 'all'}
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
              variant="surface"
              size="compact"
              disabled={currentPage >= totalPages || quickFilter !== 'all'}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    lineHeight: 26,
  },
  headerSubtitle: {
    marginTop: 2,
    lineHeight: 18,
  },
  quickFiltersRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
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
    minHeight: 40,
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
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientInfo: {
    flex: 1,
    minWidth: 0,
  },
  patientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  patientName: {
    flex: 1,
  },
  patientMeta: {
    lineHeight: 18,
  },
  tightTop: {
    marginTop: 2,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
});
