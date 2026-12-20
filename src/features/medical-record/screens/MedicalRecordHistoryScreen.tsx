import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  MEDICAL_RECORD_STATUSES,
  type MedicalRecordStatus,
} from '../../../contracts/medicalRecord.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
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

export function MedicalRecordHistoryScreen({
  navigation,
}: MedicalRecordHistoryScreenProps): React.JSX.Element {
  const theme = useTheme();
  const [selectedStatus, setSelectedStatus] = useState<StatusFilter>('all');

  const activeFilter = selectedStatus === 'all' ? undefined : selectedStatus;
  const {
    records,
    isLoading,
    isError,
    error,
    isOffline,
    isFromCache,
    refetch,
  } = useMedicalRecordHistoryCache(activeFilter);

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
        style={{ marginBottom: theme.spacing.md }}
      />

      <WarmCard
        variant="hero"
        style={{ marginBottom: theme.spacing.md }}
      >
        <Text
          style={[
            styles.heroEyebrow,
            {
              color: theme.colors.onSecondary,
              fontSize: theme.typography.small,
              fontFamily: theme.typography.fontFamily.bold,
              fontWeight: theme.typography.fontWeight.bold,
            },
          ]}
        >
          Hồ sơ sức khỏe
        </Text>
        <Text
          style={{
            color: theme.colors.onSecondary,
            fontSize: theme.typography.heading,
            lineHeight: theme.typography.lineHeight.heading,
            fontFamily: theme.typography.fontFamily.extrabold,
            fontWeight: theme.typography.fontWeight.extrabold,
            marginTop: theme.spacing.xs,
          }}
        >
          Bệnh án mề đay
        </Text>
        <Text
          style={[
            styles.heroSubtitle,
            {
              color: theme.colors.onSecondary,
              fontSize: theme.typography.caption,
              lineHeight: theme.typography.lineHeight.caption,
              fontFamily: theme.typography.fontFamily.regular,
              marginTop: theme.spacing.xs,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          Khai báo triệu chứng trước khám và theo dõi chỉ dẫn từ bác sĩ.
        </Text>
        <LargeButton
          testID="history-create-record-btn"
          label="Tạo bệnh án mới"
          size="compact"
          onPress={() => navigation.navigate('ClassifyStart')}
          disabled={isOffline}
        />
      </WarmCard>

      {isFromCache ? (
        <View style={[styles.cacheRow, { marginBottom: theme.spacing.sm }]}>
          <StatusBadge label="Bộ nhớ đệm" tone="teal" />
          <Text
            testID="history-cache-indicator"
            style={[
              styles.cacheText,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                fontFamily: theme.typography.fontFamily.medium,
              },
            ]}
          >
            Đang hiển thị dữ liệu đã lưu trên thiết bị
          </Text>
        </View>
      ) : null}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.filterScroll, { marginBottom: theme.spacing.md }]}
        contentContainerStyle={[
          styles.filterRow,
          { gap: theme.spacing.sm, paddingRight: theme.spacing.md },
        ]}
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
            label={`${records.length} hồ sơ`}
            tone="neutral"
          />
        }
        style={{ marginBottom: theme.spacing.sm }}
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
          errorMessage={
            error?.message ?? 'Không thể tải danh sách bệnh án.'
          }
          onRetry={() => {
            refetch().catch(() => undefined);
          }}
        />
      ) : records.length === 0 ? (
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
        <View style={{ gap: theme.spacing.smd }}>
          {records.map(record => (
            <MedicalRecordSummaryCard
              key={record.id}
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

const styles = StyleSheet.create({
  heroEyebrow: {
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    opacity: 0.72,
  },
  heroSubtitle: {
    opacity: 0.85,
  },
  cacheRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cacheText: {
    flex: 1,
  },
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
