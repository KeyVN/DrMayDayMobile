import { CommonActions } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import type { SlideGender } from '../../../../contracts/profile.contract';
import type {
  DoctorWorkspaceStackParamList,
  PatientSearchCriteria,
} from '../../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../../core/ui/AppIcon';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { StateView } from '../../../../core/ui/StateView';
import {
  formatDisplayDate,
  formatLocalYmd,
} from '../../../../core/ui/dateUtils';
import { AvatarBadge, WarmCard } from '../../../../core/ui/V3Primitives';
import { searchDoctorPatients } from '../../api/doctorPatientRepository';
import { normalizeBirthYearFilter } from '../utils/birthYearFilter';

export type DoctorPatientsListScreenProps =
  | NativeStackScreenProps<DoctorWorkspaceStackParamList, 'DoctorPatientsList'>
  | NativeStackScreenProps<
      DoctorWorkspaceStackParamList,
      'DoctorPatientSearchResults'
    >;

const PAGE_LIMIT = 5;

const GENDER_LABELS: Record<SlideGender, string> = {
  male: 'Nam',
  female: 'Nữ',
  other: 'Khác',
};

interface AppliedSearchState extends PatientSearchCriteria {
  page: number;
}

function isBhytExpired(rawDate?: string | null): boolean {
  if (!rawDate) {
    return false;
  }
  const trimmed = rawDate.trim();
  const ymdMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (ymdMatch) {
    return ymdMatch[1] < formatLocalYmd(new Date());
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return formatLocalYmd(parsed) < formatLocalYmd(new Date());
}

const DEFAULT_CRITERIA: PatientSearchCriteria = {
  keyword: '',
  gender: 'all',
  minYear: '',
  maxYear: '',
};

function toAppliedState(
  criteria?: PatientSearchCriteria,
  page = 1,
): AppliedSearchState {
  return {
    keyword: (criteria?.keyword ?? '').trim(),
    gender: criteria?.gender ?? 'all',
    minYear: (criteria?.minYear ?? '').trim(),
    maxYear: (criteria?.maxYear ?? '').trim(),
    page,
  };
}

export function DoctorPatientsListScreen({
  navigation,
  route,
}: DoctorPatientsListScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();

  const routeFilters = useMemo(() => {
    if (route.name === 'DoctorPatientSearchResults') {
      return route.params?.filters;
    }
    return route.params?.appliedSearchFilters;
  }, [route.name, route.params]);

  const [applied, setApplied] = useState<AppliedSearchState>(() =>
    toAppliedState(routeFilters, 1),
  );

  useEffect(() => {
    setApplied(toAppliedState(routeFilters, 1));
  }, [routeFilters]);

  const handleResetFilters = useCallback(() => {
    if (route.name === 'DoctorPatientSearchResults') {
      navigation.dispatch(
        CommonActions.reset({
          index: 1,
          routes: [{ name: 'DoctorHome' }, { name: 'DoctorPatientsList' }],
        }),
      );
      return;
    }
    setApplied(toAppliedState(DEFAULT_CRITERIA, 1));
  }, [navigation, route.name]);
  useEffect(() => {
    if (
      route.name !== 'DoctorPatientsList' ||
      typeof navigation.addListener !== 'function'
    ) {
      return;
    }
    const unsubscribe = navigation.addListener('beforeRemove', e => {
      if (navigation.canGoBack()) {
        return;
      }
      e.preventDefault();
      navigation.navigate('DoctorHome');
    });
    return unsubscribe;
  }, [navigation, route.name]);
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

  const activeFilterSummary = useMemo(() => {
    const parts: string[] = [];
    if (applied.keyword) {
      parts.push(`"${applied.keyword}"`);
    }
    if (applied.gender !== 'all') {
      parts.push(`Giới tính: ${GENDER_LABELS[applied.gender]}`);
    }
    const yearNorm = normalizeBirthYearFilter({
      minYear: applied.minYear,
      maxYear: applied.maxYear,
    });
    if (yearNorm.isValid && yearNorm.mode === 'exact' && yearNorm.exactYear) {
      parts.push(`Năm sinh: ${yearNorm.exactYear}`);
    } else if (
      yearNorm.isValid &&
      yearNorm.mode === 'range' &&
      yearNorm.minYear &&
      yearNorm.maxYear
    ) {
      parts.push(`Năm sinh: ${yearNorm.minYear}–${yearNorm.maxYear}`);
    }
    return parts.join(' · ');
  }, [applied.keyword, applied.gender, applied.minYear, applied.maxYear]);

  const hasAdvancedFilter = activeFilterSummary.length > 0;

  const handleOpenSearchScreen = (): void => {
    navigation.navigate('DoctorPatientSearch', {
      initialFilters: {
        keyword: applied.keyword,
        gender: applied.gender,
        minYear: applied.minYear,
        maxYear: applied.maxYear,
      },
    });
  };

  const items = useMemo(() => query.data?.items ?? [], [query.data?.items]);
  const totalRecords = query.data?.total_records ?? 0;
  const currentPage = query.data?.page ?? applied.page;
  const totalPages =
    query.data?.total_pages ??
    Math.max(1, Math.ceil(totalRecords / PAGE_LIMIT));

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-patients-list-screen"
    >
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

      <Pressable
        testID="doctor-patient-open-search"
        accessibilityRole="button"
        accessibilityLabel="Tìm kiếm bệnh nhân"
        onPress={handleOpenSearchScreen}
        style={({ pressed }) => [
          styles.searchTriggerButton,
          {
            minHeight: theme.touchTarget.min,
            borderRadius: theme.radii.md,
            borderColor: hasAdvancedFilter
              ? theme.colors.primary
              : theme.colors.border,
            backgroundColor: pressed
              ? theme.colors.surfaceSubtle
              : theme.colors.surface,
            paddingHorizontal: theme.spacing.md,
            marginBottom: theme.spacing.smd,
          },
        ]}
      >
        <View style={styles.searchTriggerLeft}>
          <AppIcon
            name="search"
            size={theme.icon.sm}
            color={
              hasAdvancedFilter ? theme.colors.primary : theme.colors.textMuted
            }
          />
          <Text
            numberOfLines={1}
            style={[
              styles.searchTriggerText,
              {
                color: hasAdvancedFilter
                  ? theme.colors.primary
                  : theme.colors.textMuted,
                fontSize: theme.typography.label,
                fontFamily: hasAdvancedFilter
                  ? theme.typography.fontFamily.semibold
                  : theme.typography.fontFamily.regular,
                fontWeight: hasAdvancedFilter
                  ? theme.typography.fontWeight.semibold
                  : theme.typography.fontWeight.regular,
              },
            ]}
          >
            {hasAdvancedFilter
              ? `Tìm kiếm: ${activeFilterSummary}`
              : 'Tìm kiếm bệnh nhân'}
          </Text>
        </View>
        <AppIcon
          name="chevron-right"
          size={theme.icon.sm}
          color={theme.colors.chevron}
        />
      </Pressable>

      {hasAdvancedFilter ? (
        <View
          style={[
            styles.activeFilterBar,
            {
              marginBottom: theme.spacing.smd,
              backgroundColor: theme.colors.surfaceSubtle,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.md,
              paddingHorizontal: theme.spacing.smd,
              paddingVertical: theme.spacing.xs,
            },
          ]}
        >
          <Text
            numberOfLines={2}
            style={[
              styles.activeFilterText,
              {
                color: theme.colors.textSecondary,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            {`Đang lọc: ${activeFilterSummary}`}
          </Text>
          <Pressable
            testID="doctor-patient-clear-all-filters"
            accessibilityRole="button"
            onPress={handleResetFilters}
            style={styles.clearFilterButton}
          >
            <Text
              style={{
                color: theme.colors.primary,
                fontSize: theme.typography.caption,
                fontWeight: theme.typography.fontWeight.bold,
              }}
            >
              Xóa lọc
            </Text>
          </Pressable>
        </View>
      ) : null}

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

          {items.map(patient => {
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
                  navigation.navigate('DoctorPatientRecords', {
                    patientId: patient.id,
                    patientName: patient.fullName,
                    phone: patient.phone,
                    gender: patient.gender,
                    yearOfBirth: patient.yearOfBirth,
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
                        {`ID: ${patient.id.toUpperCase()} · ${
                          GENDER_LABELS[patient.gender]
                        } · Năm sinh: ${birthYearDisplay}`}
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
                        {`SĐT: ${patient.phone}`}
                      </Text>
                      {patient.healthInsuranceNumber ? (
                        <View
                          testID={`doctor-patient-bhyt-${patient.id}`}
                          style={[
                            styles.bhytTag,
                            {
                              marginTop: theme.spacing.xs,
                              borderRadius: theme.radii.sm,
                              backgroundColor: isBhytExpired(
                                patient.healthInsuranceValidate,
                              )
                                ? theme.colors.warningSurface
                                : theme.colors.surfaceSubtle,
                              borderColor: isBhytExpired(
                                patient.healthInsuranceValidate,
                              )
                                ? theme.colors.warningBorder
                                : theme.colors.border,
                            },
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.bhytTagText,
                              {
                                color: isBhytExpired(
                                  patient.healthInsuranceValidate,
                                )
                                  ? theme.colors.warningText
                                  : theme.colors.textSecondary,
                                fontSize: theme.typography.caption,
                              },
                            ]}
                          >
                            {`BHYT: ${patient.healthInsuranceNumber}${
                              patient.healthInsuranceValidate
                                ? ` (${formatDisplayDate(
                                    patient.healthInsuranceValidate,
                                  )})`
                                : ''
                            }${
                              isBhytExpired(patient.healthInsuranceValidate)
                                ? ' · Hết hạn'
                                : ''
                            }`}
                          </Text>
                        </View>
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
              variant="surface"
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
  searchTriggerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    gap: 10,
  },
  searchTriggerLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchTriggerText: {
    flex: 1,
  },
  activeFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    gap: 8,
  },
  activeFilterText: {
    flex: 1,
    fontWeight: '600',
  },
  clearFilterButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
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
  patientName: {
    width: '100%',
  },
  patientMeta: {
    lineHeight: 18,
  },
  tightTop: {
    marginTop: 2,
  },
  bhytTag: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  bhytTagText: {
    fontWeight: '600',
    lineHeight: 16,
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
});
