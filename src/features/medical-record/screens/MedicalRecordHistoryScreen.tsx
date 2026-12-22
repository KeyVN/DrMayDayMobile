import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  MEDICAL_RECORD_STATUSES,
  type MedicalRecordStatus,
  type MedicalRecordSummary,
} from '../../../contracts/medicalRecord.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  FilterChip,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import { RedAlertBanner } from '../../triage/components/RedAlertBanner';
import { getRecordTypeLabel } from '../api/patientRecordRepository';
import { MedicalRecordSummaryCard } from '../components/MedicalRecordSummaryCard';
import { useMedicalRecordHistoryCache } from '../hooks/usePatientRecordCache';
import { getMedicalRecordStatusLabel } from '../utils/medicalRecordStatus';

export type MedicalRecordHistoryScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'MedicalRecordHistory'
>;

type StatusFilter = MedicalRecordStatus | 'all';

const FILTER_OPTIONS: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  ...MEDICAL_RECORD_STATUSES.map(status => ({
    value: status,
    label: getMedicalRecordStatusLabel(status),
  })),
];

function enrichRecordSummary(
  record: MedicalRecordSummary,
): MedicalRecordSummary {
  const mappedLabel = getRecordTypeLabel(record.record_type);
  const templateName = record.template_name?.trim() || mappedLabel || null;
  const createdAt = record.created_at || record.exam_date || '';
  if (
    templateName === record.template_name &&
    createdAt === record.created_at
  ) {
    return record;
  }
  return {
    ...record,
    template_name: templateName,
    created_at: createdAt,
  };
}

export function MedicalRecordHistoryScreen({
  navigation,
}: MedicalRecordHistoryScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('all');

  const {
    records,
    isLoading,
    isError,
    error,
    isOffline,
    isFromCache,
    refetch,
  } = useMedicalRecordHistoryCache(undefined);

  const allDisplayRecords = useMemo(
    () => records.map(enrichRecordSummary),
    [records],
  );

  const activeRecord = useMemo(
    () =>
      allDisplayRecords.find(
        record =>
          record.status === 'draft' ||
          record.status === 'pending' ||
          record.status === 'in_progress',
      ) ?? null,
    [allDisplayRecords],
  );

  const displayRecords = useMemo(
    () =>
      selectedStatus === 'all'
        ? allDisplayRecords
        : allDisplayRecords.filter(record => record.status === selectedStatus),
    [allDisplayRecords, selectedStatus],
  );

  return (
    <ScreenContainer
      testID="patient-record-history-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      <RedAlertBanner
        testID="history-red-alert-banner"
        onPress={() =>
          navigation.navigate('RedAlertScreening', {
            returnTo: 'ClassifyStart',
          })
        }
        style={styles.sectionSpacing}
      />

      <WarmCard variant="hero" style={styles.sectionSpacing}>
        <Text style={styles.heroEyebrow}>Hồ sơ sức khỏe</Text>
        <Text style={styles.heroTitle}>Bệnh án mề đay</Text>
        <Text style={styles.heroSubtitle}>
          Khai báo triệu chứng trước khám và theo dõi chỉ dẫn từ bác sĩ.
        </Text>
        {activeRecord ? (
          <Text
            testID="history-active-record-notice"
            style={styles.activeRecordNotice}
          >
            Bạn đã có một hồ sơ đang hoạt động — hãy mở hồ sơ đó để tiếp tục
            theo dõi hoặc cập nhật.
          </Text>
        ) : null}
        <LargeButton
          testID="history-create-record-btn"
          label={activeRecord ? 'Mở hồ sơ đang hoạt động' : 'Tạo bệnh án mới'}
          size="compact"
          onPress={() => {
            if (activeRecord) {
              navigation.navigate('MedicalRecordDetail', {
                medicalRecordId: activeRecord.id,
              });
              return;
            }
            navigation.navigate('ClassifyStart');
          }}
          disabled={!activeRecord && isOffline}
        />
      </WarmCard>

      {isFromCache ? (
        <View style={styles.cacheRow}>
          <StatusBadge label="Bộ nhớ đệm" tone="teal" />
          <Text testID="history-cache-indicator" style={styles.cacheText}>
            Đang hiển thị dữ liệu đã lưu trên thiết bị
          </Text>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {FILTER_OPTIONS.map(option => (
          <FilterChip
            key={option.value}
            testID={`history-filter-${option.value}`}
            label={option.label}
            selected={selectedStatus === option.value}
            tone="ink"
            onPress={() => setSelectedStatus(option.value)}
          />
        ))}
      </ScrollView>

      <SectionHeader
        title="Danh sách hồ sơ"
        rightAccessory={
          <StatusBadge
            label={`${displayRecords.length} hồ sơ`}
            tone="neutral"
          />
        }
        style={styles.headerSpacing}
      />

      {isLoading ? (
        <StateView
          testID="history-state"
          status="loading"
          loadingMessage="Đang tải danh sách bệnh án..."
        />
      ) : isError ? (
        <StateView
          testID="history-state"
          status="error"
          errorMessage={error?.message ?? 'Không thể tải danh sách bệnh án.'}
          onRetry={() => {
            refetch().catch(() => undefined);
          }}
        />
      ) : displayRecords.length === 0 ? (
        <StateView
          testID="history-state"
          status="empty"
          emptyTitle="Chưa có hồ sơ bệnh án"
          emptyDescription={
            selectedStatus === 'all'
              ? 'Nhấn "Tạo bệnh án mới" để bắt đầu khai báo triệu chứng.'
              : 'Không có hồ sơ nào ở trạng thái đã chọn.'
          }
        />
      ) : (
        <View style={styles.recordsList}>
          {displayRecords.map((record, index) => (
            <MedicalRecordSummaryCard
              key={`${record.id}-${record.exam_id ?? index}`}
              testID={`history-record-card-${record.id}`}
              record={record}
              onPress={() =>
                navigation.navigate('MedicalRecordDetail', {
                  medicalRecordId: record.id,
                })
              }
            />
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    sectionSpacing: {
      marginBottom: theme.spacing.md,
    },
    headerSpacing: {
      marginBottom: theme.spacing.sm,
    },
    heroEyebrow: {
      letterSpacing: 1.2,
      textTransform: 'uppercase',
      opacity: 0.72,
      color: theme.colors.onSecondary,
      fontSize: theme.typography.small,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    heroTitle: {
      color: theme.colors.onSecondary,
      fontSize: theme.typography.heading,
      lineHeight: theme.typography.lineHeight.heading,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
      marginTop: theme.spacing.xs,
    },
    heroSubtitle: {
      opacity: 0.85,
      color: theme.colors.onSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xs,
      marginBottom: theme.spacing.md,
    },
    activeRecordNotice: {
      color: theme.colors.onSecondary,
      opacity: 0.92,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      marginBottom: theme.spacing.sm,
    },
    cacheRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: theme.spacing.sm,
    },
    cacheText: {
      flex: 1,
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
    },
    filterScroll: {
      flexGrow: 0,
      flexShrink: 0,
      marginBottom: theme.spacing.md,
    },
    filterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      paddingRight: theme.spacing.md,
    },
    recordsList: {
      gap: theme.spacing.smd,
    },
  });
}
