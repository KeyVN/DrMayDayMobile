import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { LabRequestRecord } from '../../../contracts/clinical.contract';
import type { ClinicalFlowParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import {
  clinicalQueryKeys,
  getLabRequests,
  updateLabResult,
} from '../api/clinicalRepository';
import {
  getClinicalErrorMessage,
  isAssignedDoctor,
  UNAUTHORIZED_CLINICAL_MESSAGE,
  validateLabResultPayload,
} from '../utils/clinicalValidators';

export type LabResultEntryScreenProps = NativeStackScreenProps<
  ClinicalFlowParamList,
  'LabResultEntry'
>;

interface DraftResultInput {
  resultValue: string;
  resultNote: string;
}

export function LabResultEntryScreen({
  route,
}: LabResultEntryScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const { medicalRecordId, assignedDoctorId, labRequestId } = route.params;

  const currentDoctorId = useSessionStore(state => state.user?.id ?? null);
  const currentRole = useSessionStore(state => state.role);
  const isAuthorized = isAssignedDoctor({
    assignedDoctorId,
    currentDoctorId,
    currentRole,
  });

  const [drafts, setDrafts] = useState<Record<string, DraftResultInput>>({});
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const labRequestsQuery = useQuery({
    queryKey: clinicalQueryKeys.labRequests(medicalRecordId),
    queryFn: () => getLabRequests(medicalRecordId),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: {
      lab_request_item_id: string;
      result_value: string;
      result_note?: string | null;
    }) => updateLabResult(payload, { assignedDoctorId }),
    onSuccess: updatedItem => {
      queryClient.setQueryData<LabRequestRecord[]>(
        clinicalQueryKeys.labRequests(medicalRecordId),
        old =>
          (old ?? []).map(request => ({
            ...request,
            items: request.items.map(item =>
              item.id === updatedItem.id ? updatedItem : item,
            ),
          })),
      );
      setSubmitError(null);
      setSuccessMessage(
        `Đã lưu kết quả cho "${updatedItem.test_name}" thành công.`,
      );
    },
    onError: error => {
      setSuccessMessage(null);
      setSubmitError(getClinicalErrorMessage(error));
    },
  });

  const handleDraftChange = (
    itemId: string,
    field: keyof DraftResultInput,
    value: string,
  ) => {
    setDrafts(prev => ({
      ...prev,
      [itemId]: {
        resultValue: prev[itemId]?.resultValue ?? '',
        resultNote: prev[itemId]?.resultNote ?? '',
        [field]: value,
      },
    }));
    if (field === 'resultValue' && itemErrors[itemId]) {
      setItemErrors(prev => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    }
  };

  const handleSaveItemResult = (itemId: string) => {
    setSubmitError(null);
    setSuccessMessage(null);

    if (!isAuthorized) {
      setSubmitError(UNAUTHORIZED_CLINICAL_MESSAGE);
      return;
    }

    const draft = drafts[itemId] ?? { resultValue: '', resultNote: '' };
    const validation = validateLabResultPayload({
      lab_request_item_id: itemId,
      result_value: draft.resultValue,
      result_note: draft.resultNote.trim() || null,
    });

    if (!validation.success) {
      setItemErrors(prev => ({
        ...prev,
        [itemId]: validation.error,
      }));
      return;
    }

    updateMutation.mutate(validation.data);
  };

  const filteredRequests = (labRequestsQuery.data ?? []).filter(request =>
    labRequestId ? request.id === labRequestId : true,
  );

  return (
    <ScreenContainer
      testID="clinical-lab-result-entry-screen"
      isOffline={isOffline}
    >
      <Text
        style={[
          styles.heading,
          { color: theme.colors.text, fontSize: theme.typography.heading },
        ]}
      >
        Nhập kết quả xét nghiệm
      </Text>
      <Text
        style={[
          styles.meta,
          {
            color: theme.colors.textMuted,
            fontSize: theme.typography.caption,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        Hồ sơ: {medicalRecordId} • Bác sĩ phụ trách: {assignedDoctorId}
      </Text>

      {!isAuthorized ? (
        <ErrorBanner
          testID="lab-result-unauthorized-banner"
          title="Không có quyền nhập kết quả (1009)"
          message={UNAUTHORIZED_CLINICAL_MESSAGE}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <ErrorBanner
        testID="lab-result-submit-error"
        message={submitError}
        style={{ marginBottom: theme.spacing.md }}
      />

      {successMessage ? (
        <View
          testID="lab-result-success-banner"
          style={[
            styles.successBanner,
            {
              backgroundColor: theme.colors.successSurface,
              borderColor: theme.colors.success,
              borderRadius: theme.radii.md,
              padding: theme.spacing.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          <Text
            style={[
              styles.semiBoldText,
              {
                color: theme.colors.success,
                fontSize: theme.typography.body,
              },
            ]}
          >
            {successMessage}
          </Text>
        </View>
      ) : null}

      {labRequestsQuery.isLoading ? (
        <StateView status="loading" loadingMessage="Đang tải danh sách xét nghiệm..." />
      ) : labRequestsQuery.isError ? (
        <StateView
          status="error"
          errorMessage={getClinicalErrorMessage(labRequestsQuery.error)}
          onRetry={() => labRequestsQuery.refetch()}
        />
      ) : filteredRequests.length === 0 ? (
        <StateView
          status="empty"
          emptyTitle="Chưa có hạng mục xét nghiệm"
          emptyDescription="Hãy chỉ định xét nghiệm trước khi nhập kết quả."
        />
      ) : (
        filteredRequests.map(request => (
          <View
            key={request.id}
            testID={`lab-result-request-${request.id}`}
            style={[
              styles.requestCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderRadius: theme.radii.md,
                padding: theme.spacing.md,
                marginBottom: theme.spacing.md,
              },
            ]}
          >
            <Text
              style={[
                styles.requestTitle,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.title,
                  marginBottom: theme.spacing.sm,
                },
              ]}
            >
              Phiếu #{request.id}
            </Text>

            {request.items.map(item => {
              const isCompleted = Boolean(item.result_value);
              const draft = drafts[item.id] ?? {
                resultValue: item.result_value ?? '',
                resultNote: item.result_note ?? '',
              };

              return (
                <View
                  key={item.id}
                  testID={`lab-result-item-${item.id}`}
                  style={[
                    styles.itemCard,
                    {
                      backgroundColor: theme.colors.background,
                      borderColor: theme.colors.border,
                      borderRadius: theme.radii.sm,
                      padding: theme.spacing.md,
                      marginBottom: theme.spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.itemTitle,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.label,
                        marginBottom: theme.spacing.xs,
                      },
                    ]}
                  >
                    {item.test_name}
                  </Text>

                  {isCompleted ? (
                    <View testID={`lab-result-completed-${item.id}`}>
                      <Text
                        style={[
                          styles.semiBoldText,
                          {
                            color: theme.colors.success,
                            fontSize: theme.typography.body,
                          },
                        ]}
                      >
                        Kết quả: {item.result_value}
                      </Text>
                      {item.result_note ? (
                        <Text
                          style={{
                            color: theme.colors.textMuted,
                            fontSize: theme.typography.caption,
                            marginTop: theme.spacing.xs,
                          }}
                        >
                          Ghi chú: {item.result_note}
                        </Text>
                      ) : null}
                    </View>
                  ) : (
                    <>
                      <FormField
                        label="Kết quả xét nghiệm"
                        required
                        testID={`lab-result-value-input-${item.id}`}
                        placeholder="Ví dụ: 180 IU/mL hoặc Âm tính"
                        value={draft.resultValue}
                        editable={isAuthorized}
                        errorMessage={itemErrors[item.id]}
                        onChangeText={text =>
                          handleDraftChange(item.id, 'resultValue', text)
                        }
                        containerStyle={{ marginBottom: theme.spacing.sm }}
                      />

                      <FormField
                        label="Ghi chú kết quả"
                        testID={`lab-result-note-input-${item.id}`}
                        placeholder="Nhận xét lâm sàng (nếu có)"
                        value={draft.resultNote}
                        editable={isAuthorized}
                        onChangeText={text =>
                          handleDraftChange(item.id, 'resultNote', text)
                        }
                        containerStyle={{ marginBottom: theme.spacing.sm }}
                      />

                      <LargeButton
                        label="Lưu kết quả"
                        testID={`lab-result-save-${item.id}`}
                        disabled={!isAuthorized || isOffline}
                        loading={updateMutation.isPending}
                        onPress={() => handleSaveItemResult(item.id)}
                      />
                    </>
                  )}
                </View>
              );
            })}
          </View>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontWeight: '700',
    marginBottom: 4,
  },
  meta: {
    fontWeight: '500',
  },
  successBanner: {
    borderWidth: 1.5,
  },
  requestCard: {
    borderWidth: 1,
  },
  requestTitle: {
    fontWeight: '700',
  },
  itemCard: {
    borderWidth: 1,
  },
  itemTitle: {
    fontWeight: '700',
  },
  semiBoldText: {
    fontWeight: '600',
  },
});
