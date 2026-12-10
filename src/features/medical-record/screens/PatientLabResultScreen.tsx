import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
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
          <SectionHeader
            title="Phiếu xét nghiệm"
            rightAccessory={
              <StatusBadge
                label={`${orderedRequests.length} phiếu`}
                tone="teal"
              />
            }
          />
          {orderedRequests.map(request => (
            <WarmCard
              key={request.id}
              testID={`lab-request-card-${request.id}`}
              style={
                labRequestId === request.id
                  ? [styles.highlightedCard, { borderColor: theme.colors.primary }]
                  : undefined
              }
            >
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    lineHeight: theme.typography.lineHeight.label,
                    fontFamily: theme.typography.fontFamily.bold,
                    fontWeight: theme.typography.fontWeight.bold,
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
                    fontFamily: theme.typography.fontFamily.regular,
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
                    fontFamily: theme.typography.fontFamily.medium,
                    marginTop: theme.spacing.xs,
                  }}
                >
                  {`Ghi chú: ${request.note}`}
                </Text>
              ) : null}

              <View
                style={{ gap: theme.spacing.sm, marginTop: theme.spacing.smd }}
              >
                {request.items.map(item => {
                  const hasResult = hasLabItemResult(item.result_id);
                  return (
                    <WarmCard
                      key={item.id}
                      variant="subtle"
                      testID={`lab-item-${item.id}`}
                      style={styles.itemCard}
                    >
                      <View
                        style={[styles.itemHeader, { gap: theme.spacing.sm }]}
                      >
                        <Text
                          style={[
                            styles.testName,
                            {
                              color: theme.colors.text,
                              fontSize: theme.typography.body,
                              lineHeight: theme.typography.lineHeight.body,
                              fontFamily: theme.typography.fontFamily.bold,
                              fontWeight: theme.typography.fontWeight.bold,
                            },
                          ]}
                        >
                          {item.test_name}
                        </Text>
                        <StatusBadge
                          testID={`lab-item-status-${item.id}`}
                          tone={hasResult ? 'ok' : 'wait'}
                          label={
                            hasResult ? 'Đã có kết quả' : 'Đang chờ kết quả'
                          }
                        />
                      </View>

                      {item.description ? (
                        <Text
                          style={{
                            color: theme.colors.textMuted,
                            fontSize: theme.typography.caption,
                            lineHeight: theme.typography.lineHeight.caption,
                            fontFamily: theme.typography.fontFamily.regular,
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
                                color: theme.colors.primary,
                                fontSize: theme.typography.label,
                                lineHeight: theme.typography.lineHeight.label,
                                fontFamily: theme.typography.fontFamily.bold,
                                fontWeight: theme.typography.fontWeight.bold,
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
                                fontFamily: theme.typography.fontFamily.regular,
                                marginTop: theme.spacing.xs,
                              }}
                            >
                              {`Nhận xét: ${item.result_note}`}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </WarmCard>
                  );
                })}
              </View>
            </WarmCard>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  highlightedCard: {
    borderWidth: 1.5,
  },
  itemCard: {
    borderRadius: 15,
    padding: 13,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  testName: {
    flex: 1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});
