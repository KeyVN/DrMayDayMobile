import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  MEDICAL_RECORD_STATUSES,
  type MedicalRecordStatus,
} from '../../../contracts/medicalRecord.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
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
      <View style={[styles.headerBar, { marginBottom: theme.spacing.sm }]}>
        <LargeButton
          testID="history-create-record-btn"
          label="Tạo bệnh án mới"
          size="compact"
          onPress={() => navigation.navigate('ClassifyStart')}
          disabled={isOffline}
        />
        {isFromCache ? (
          <Text
            testID="history-cache-indicator"
            style={[
              styles.cacheIndicator,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                marginTop: theme.spacing.xs,
              },
            ]}
          >
            Đang hiển thị dữ liệu đã lưu trên thiết bị
          </Text>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.filterScroll, { marginBottom: theme.spacing.md }]}
        contentContainerStyle={[
          styles.filterRow,
          { gap: theme.spacing.sm, paddingRight: theme.spacing.md },
        ]}
      >
        {FILTER_OPTIONS.map(option => {
          const isSelected = selectedStatus === option.value;
          return (
            <Pressable
              key={option.value}
              testID={`history-filter-${option.value}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelectedStatus(option.value)}
              style={[
                styles.filterChip,
                {
                  minHeight: theme.touchTarget.min,
                  borderRadius: theme.radii.pill,
                  borderColor: isSelected
                    ? theme.colors.primary
                    : theme.colors.border,
                  backgroundColor: isSelected
                    ? theme.colors.primary
                    : theme.colors.surface,
                  paddingHorizontal: theme.spacing.md,
                  paddingVertical: theme.spacing.xs,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.filterText,
                  {
                    color: isSelected
                      ? theme.colors.onPrimary
                      : theme.colors.textSecondary,
                    fontSize: theme.typography.caption,
                    lineHeight: theme.typography.lineHeight.caption,
                    fontWeight: theme.typography.fontWeight.semibold,
                  },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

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
        <View style={{ gap: theme.spacing.sm }}>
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
  headerBar: {},
  cacheIndicator: {},
  filterScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterChip: {
    flexShrink: 0,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterText: {
    flexShrink: 0,
  },
});
