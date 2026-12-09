import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { usePatientLabRequestsCache } from '../hooks/usePatientRecordCache';
import { formatMedicalRecordDate } from '../utils/medicalRecordStatus';

export type PatientLabResultScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'PatientLabResult'
>;

function hasLabItemResult(resultId?: string | null): boolean {
  return typeof resultId === 'string' && resultId.trim().length > 0;
}

export function PatientLabResultScreen({
  route,
}: PatientLabResultScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { medicalRecordId, labRequestId } = route.params;

  const {
    labRequests,
    isLoading,
    isError,
    error,
    isOffline,
    refetch,
  } = usePatientLabRequestsCache(medicalRecordId);

  const orderedRequests = labRequestId
    ? [...labRequests].sort((a, b) =>
        a.id === labRequestId ? -1 : b.id === labRequestId ? 1 : 0,
      )
    : labRequests;

  return (
    <ScreenContainer
      testID="patient-lab-result-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      {isLoading ? (
        <StateView
          testID="lab-result-state"
          status="loading"
          loadingMessage="Đang tải kết quả xét nghiệm..."
        />
      ) : isError ? (
        <StateView
          testID="lab-result-state"
          status="error"
          errorMessage={
            error?.message ?? 'Không thể tải danh sách phiếu xét nghiệm.'
          }
          onRetry={() => {
            refetch().catch(() => undefined);
          }}
        />
      ) : orderedRequests.length === 0 ? (
        <StateView
          testID="lab-result-state"
          status="empty"
          emptyTitle="Chưa có chỉ định xét nghiệm"
          emptyDescription="Bác sĩ chưa chỉ định xét nghiệm cho hồ sơ bệnh án này."
        />
      ) : (
        <View style={{ gap: theme.spacing.md }}>
          {orderedRequests.map(request => (
            <View
              key={request.id}
              testID={`lab-request-card-${request.id}`}
              style={[
                styles.requestCard,
                theme.shadows.sm,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor:
                    labRequestId === request.id
                      ? theme.colors.primary
                      : theme.colors.borderSubtle,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    lineHeight: theme.typography.lineHeight.label,
                    fontWeight: theme.typography.fontWeight.semibold,
                  },
                ]}
              >
                {`Phiếu xét nghiệm #${request.id}`}
              </Text>
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                    lineHeight: theme.typography.lineHeight.caption,
                    marginTop: theme.spacing.xs,
                  },
                ]}
              >
                {`Ngày chỉ định: ${formatMedicalRecordDate(request.created_at)}`}
              </Text>
              {request.note ? (
                <Text
                  style={{
                    color: theme.colors.textSecondary,
                    fontSize: theme.typography.caption,
                    lineHeight: theme.typography.lineHeight.caption,
                    marginTop: theme.spacing.xs,
                  }}
                >
                  {`Ghi chú: ${request.note}`}
                </Text>
              ) : null}

              <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.smd }}>
                {request.items.map(item => {
                  const hasResult = hasLabItemResult(item.result_id);
                  return (
                    <View
                      key={item.id}
                      testID={`lab-item-${item.id}`}
                      style={[
                        styles.itemRow,
                        {
                          backgroundColor: theme.colors.surfaceSubtle,
                          borderColor: theme.colors.borderSubtle,
                          borderRadius: theme.radii.sm,
                          padding: theme.spacing.smd,
                        },
                      ]}
                    >
                      <View style={[styles.itemHeader, { gap: theme.spacing.sm }]}>
                        <Text
                          style={[
                            styles.testName,
                            {
                              color: theme.colors.text,
                              fontSize: theme.typography.body,
                              lineHeight: theme.typography.lineHeight.body,
                              fontWeight: theme.typography.fontWeight.semibold,
                            },
                          ]}
                        >
                          {item.test_name}
                        </Text>
                        <View
                          testID={`lab-item-status-${item.id}`}
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: hasResult
                                ? theme.colors.successSurface
                                : theme.colors.warningSurface,
                              borderColor: hasResult
                                ? theme.colors.successBorder
                                : theme.colors.warningBorder,
                              borderRadius: theme.radii.pill,
                              paddingHorizontal: theme.spacing.sm,
                              paddingVertical: theme.spacing.xxs,
                            },
                          ]}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              color: hasResult
                                ? theme.colors.success
                                : theme.colors.warning,
                              fontSize: theme.typography.caption,
                              lineHeight: theme.typography.lineHeight.caption,
                              fontWeight: theme.typography.fontWeight.semibold,
                            }}
                          >
                            {hasResult ? 'Đã có kết quả' : 'Đang chờ kết quả'}
                          </Text>
                        </View>
                      </View>

                      {item.description ? (
                        <Text
                          style={{
                            color: theme.colors.textMuted,
                            fontSize: theme.typography.caption,
                            lineHeight: theme.typography.lineHeight.caption,
                            marginTop: theme.spacing.xs,
                          }}
                        >
                          {item.description}
                        </Text>
                      ) : null}

                      {hasResult ? (
                        <View style={{ marginTop: theme.spacing.xs }}>
                          <Text
                            testID={`lab-item-value-${item.id}`}
                            style={[
                              styles.tabularNums,
                              {
                                color: theme.colors.text,
                                fontSize: theme.typography.label,
                                lineHeight: theme.typography.lineHeight.label,
                                fontWeight: theme.typography.fontWeight.semibold,
                              },
                            ]}
                          >
                            {`Kết quả: ${item.result_value ?? '—'}`}
                          </Text>
                          {item.result_note ? (
                            <Text
                              testID={`lab-item-note-${item.id}`}
                              style={{
                                color: theme.colors.textMuted,
                                fontSize: theme.typography.caption,
                                lineHeight: theme.typography.lineHeight.caption,
                                marginTop: theme.spacing.xs,
                              }}
                            >
                              {`Nhận xét: ${item.result_note}`}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  requestCard: {
    borderWidth: 1,
  },
  itemRow: {
    borderWidth: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  testName: {
    flex: 1,
  },
  statusBadge: {
    borderWidth: 1,
    flexShrink: 0,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});
