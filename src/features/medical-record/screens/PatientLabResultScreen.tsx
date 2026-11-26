import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { usePatientLabRequestsCache } from '../hooks/usePatientRecordCache';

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
      isOffline={isOffline}
      showOfflineBanner
    >
      <Text
        style={[
          styles.heading,
          {
            color: theme.colors.text,
            fontSize: theme.typography.title,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        Phiếu & Kết quả xét nghiệm
      </Text>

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
                {
                  backgroundColor: theme.colors.surface,
                  borderColor:
                    labRequestId === request.id
                      ? theme.colors.primary
                      : theme.colors.border,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.requestTitle,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                  },
                ]}
              >
                {`Phiếu xét nghiệm #${request.id}`}
              </Text>
              <Text
                style={{
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  marginTop: theme.spacing.xs,
                }}
              >
                {`Ngày chỉ định: ${request.created_at.slice(0, 10)}`}
              </Text>
              {request.note ? (
                <Text
                  style={{
                    color: theme.colors.text,
                    fontSize: theme.typography.caption,
                    marginTop: theme.spacing.xs,
                  }}
                >
                  {`Ghi chú: ${request.note}`}
                </Text>
              ) : null}

              <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
                {request.items.map(item => {
                  const hasResult = hasLabItemResult(item.result_id);
                  return (
                    <View
                      key={item.id}
                      testID={`lab-item-${item.id}`}
                      style={[
                        styles.itemRow,
                        {
                          backgroundColor: theme.colors.background,
                          borderColor: theme.colors.border,
                          borderRadius: theme.radii.sm,
                          padding: theme.spacing.sm,
                        },
                      ]}
                    >
                      <View style={styles.itemHeader}>
                        <Text
                          style={[
                            styles.testName,
                            {
                              color: theme.colors.text,
                              fontSize: theme.typography.body,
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
                                ? theme.colors.success
                                : theme.colors.warning,
                              borderRadius: theme.radii.sm,
                              paddingHorizontal: theme.spacing.sm,
                              paddingVertical: theme.spacing.xs,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.boldText,
                              {
                                color: hasResult
                                  ? theme.colors.success
                                  : theme.colors.warning,
                                fontSize: theme.typography.caption,
                              },
                            ]}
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
                              styles.boldText,
                              {
                                color: theme.colors.text,
                                fontSize: theme.typography.label,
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
  heading: {
    fontWeight: '700',
  },
  requestCard: {
    borderWidth: 1,
  },
  requestTitle: {
    fontWeight: '700',
  },
  itemRow: {
    borderWidth: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  testName: {
    flex: 1,
    fontWeight: '700',
  },
  statusBadge: {
    borderWidth: 1,
  },
  boldText: {
    fontWeight: '700',
  },
});
