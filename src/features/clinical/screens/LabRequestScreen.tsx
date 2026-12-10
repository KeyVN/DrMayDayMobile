import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  LabRequestItemInput,
  LabRequestRecord,
} from '../../../contracts/clinical.contract';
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
  createLabRequest,
  getLabRequests,
} from '../api/clinicalRepository';
import {
  getClinicalErrorMessage,
  isAssignedDoctor,
  UNAUTHORIZED_CLINICAL_MESSAGE,
  validateLabRequestPayload,
  type LabRequestItemFieldErrors,
} from '../utils/clinicalValidators';

export type LabRequestScreenProps = NativeStackScreenProps<
  ClinicalFlowParamList,
  'LabRequest'
>;

interface DraftLabItem extends LabRequestItemInput {
  key: string;
}

function createEmptyItem(index: number): DraftLabItem {
  return {
    key: `lab-draft-${Date.now()}-${index}`,
    test_name: '',
    description: '',
  };
}

export function LabRequestScreen({
  route,
  navigation,
}: LabRequestScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const { medicalRecordId, assignedDoctorId } = route.params;

  const currentDoctorId = useSessionStore(state => state.user?.id ?? null);
  const currentRole = useSessionStore(state => state.role);
  const isAuthorized = isAssignedDoctor({
    assignedDoctorId,
    currentDoctorId,
    currentRole,
  });

  const [items, setItems] = useState<DraftLabItem[]>([createEmptyItem(0)]);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [itemErrors, setItemErrors] = useState<
    Record<number, LabRequestItemFieldErrors>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const labRequestsQuery = useQuery({
    queryKey: clinicalQueryKeys.labRequests(medicalRecordId),
    queryFn: () => getLabRequests(medicalRecordId),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createLabRequest(
        {
          medical_record_id: medicalRecordId,
          note: note.trim() || null,
          items: items.map(item => ({
            test_name: item.test_name,
            description: item.description?.trim() || null,
          })),
        },
        { assignedDoctorId },
      ),
    onSuccess: created => {
      queryClient.setQueryData<LabRequestRecord[]>(
        clinicalQueryKeys.labRequests(medicalRecordId),
        old => [created, ...(old ?? [])],
      );
      setItems([createEmptyItem(1)]);
      setNote('');
      setFormError(null);
      setItemErrors({});
      setSubmitError(null);
      setSuccessMessage('Đã gửi chỉ định xét nghiệm thành công.');
    },
    onError: error => {
      setSuccessMessage(null);
      setSubmitError(getClinicalErrorMessage(error));
    },
  });

  const handleAddItem = () => {
    setItems(prev => [...prev, createEmptyItem(prev.length)]);
    setFormError(null);
    setSuccessMessage(null);
  };

  const handleRemoveItem = (index: number) => {
    setItems(prev => prev.filter((_, idx) => idx !== index));
    setItemErrors({});
    setFormError(null);
  };

  const handleUpdateItem = (
    index: number,
    field: keyof LabRequestItemInput,
    value: string,
  ) => {
    setItems(prev =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
    if (field === 'test_name' && itemErrors[index]?.test_name) {
      setItemErrors(prev => ({
        ...prev,
        [index]: { ...prev[index], test_name: undefined },
      }));
    }
  };

  const handleSubmit = () => {
    setSubmitError(null);
    setSuccessMessage(null);

    if (!isAuthorized) {
      setSubmitError(UNAUTHORIZED_CLINICAL_MESSAGE);
      return;
    }

    const validation = validateLabRequestPayload({
      medical_record_id: medicalRecordId,
      note: note.trim() || null,
      items: items.map(item => ({
        test_name: item.test_name,
        description: item.description?.trim() || null,
      })),
    });

    if (!validation.success) {
      setFormError(validation.formError ?? null);
      setItemErrors(validation.itemErrors);
      return;
    }

    setFormError(null);
    setItemErrors({});
    createMutation.mutate();
  };

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="clinical-lab-request-screen"
      isOffline={isOffline}
    >
      <Text
        style={[
          styles.meta,
          {
            color: theme.colors.textMuted,
            fontSize: theme.typography.caption,
            marginBottom: theme.spacing.smd,
          },
        ]}
      >
        Hồ sơ: {medicalRecordId} • Bác sĩ phụ trách: {assignedDoctorId}
      </Text>

      <View
        style={[
          styles.navRow,
          {
            backgroundColor: theme.colors.surfaceSubtle,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.xs,
            gap: theme.spacing.xs,
            marginBottom: theme.spacing.smd,
          },
        ]}
      >
        <LargeButton
          label="Nhập kết quả"
          variant="outline"
          size="compact"
          testID="nav-to-lab-result-entry"
          onPress={() =>
            navigation.navigate('LabResultEntry', {
              medicalRecordId,
              assignedDoctorId,
            })
          }
          style={styles.navButton}
        />
        <LargeButton
          label="Kê đơn thuốc"
          variant="outline"
          size="compact"
          testID="nav-to-prescription"
          onPress={() =>
            navigation.navigate('Prescription', {
              medicalRecordId,
              assignedDoctorId,
            })
          }
          style={styles.navButton}
        />
      </View>

      {!isAuthorized ? (
        <ErrorBanner
          testID="lab-request-unauthorized-banner"
          title="Không có quyền chỉ định (1009)"
          message={UNAUTHORIZED_CLINICAL_MESSAGE}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <ErrorBanner
        testID="lab-request-submit-error"
        message={submitError ?? formError}
        style={{ marginBottom: theme.spacing.md }}
      />

      {successMessage ? (
        <View
          testID="lab-request-success-banner"
          style={[
            styles.successBanner,
            {
              backgroundColor: theme.colors.successSurface,
              borderColor: theme.colors.successBorder,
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

      <View
        style={[
          styles.sectionCard,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              marginBottom: theme.spacing.smd,
            },
          ]}
        >
          Tạo phiếu xét nghiệm mới
        </Text>

        {items.map((item, index) => (
          <View
            key={item.key}
            testID={`lab-request-item-row-${index}`}
            style={[
              styles.itemRow,
              index > 0 && [
                styles.itemRowDivider,
                {
                  borderTopColor: theme.colors.borderSubtle,
                  paddingTop: theme.spacing.smd,
                },
              ],
              { marginBottom: theme.spacing.smd },
            ]}
          >
            <View style={styles.itemHeader}>
              <Text
                style={[
                  styles.itemTitle,
                  { color: theme.colors.text, fontSize: theme.typography.label },
                ]}
              >
                Hạng mục #{index + 1}
              </Text>
              <Pressable
                testID={`lab-request-remove-item-${index}`}
                accessibilityRole="button"
                accessibilityLabel={`Xóa hạng mục ${index + 1}`}
                disabled={!isAuthorized}
                onPress={() => handleRemoveItem(index)}
                style={styles.removeButton}
              >
                <Text style={[styles.boldText, { color: theme.colors.danger }]}>
                  Xóa
                </Text>
              </Pressable>
            </View>

            <FormField
              label="Tên xét nghiệm"
              required
              testID={`lab-item-test-name-${index}`}
              placeholder="Ví dụ: Định lượng IgE toàn phần"
              value={item.test_name}
              editable={isAuthorized}
              errorMessage={itemErrors[index]?.test_name}
              onChangeText={text => handleUpdateItem(index, 'test_name', text)}
              containerStyle={{ marginBottom: theme.spacing.sm }}
            />

            <FormField
              label="Mô tả / Ghi chú hạng mục"
              testID={`lab-item-description-${index}`}
              placeholder="Ví dụ: Lấy máu tĩnh mạch buổi sáng"
              value={item.description ?? ''}
              editable={isAuthorized}
              onChangeText={text =>
                handleUpdateItem(index, 'description', text)
              }
            />
          </View>
        ))}

        <LargeButton
          label="+ Thêm hạng mục xét nghiệm"
          variant="outline"
          size="compact"
          testID="lab-request-add-item"
          disabled={!isAuthorized}
          onPress={handleAddItem}
          style={{ marginBottom: theme.spacing.smd }}
        />

        <FormField
          label="Ghi chú chung"
          testID="lab-request-note"
          placeholder="Ghi chú chỉ định xét nghiệm cho hồ sơ..."
          value={note}
          editable={isAuthorized}
          onChangeText={setNote}
          multiline
          containerStyle={{ marginBottom: theme.spacing.md }}
        />

        <LargeButton
          label="Gửi chỉ định xét nghiệm"
          testID="lab-request-submit"
          disabled={!isAuthorized || isOffline}
          loading={createMutation.isPending}
          onPress={handleSubmit}
        />
      </View>

      <Text
        style={[
          styles.sectionTitle,
          {
            color: theme.colors.text,
            fontSize: theme.typography.body,
            marginBottom: theme.spacing.sm,
          },
        ]}
      >
        Danh sách phiếu xét nghiệm
      </Text>

      {labRequestsQuery.isLoading ? (
        <StateView status="loading" loadingMessage="Đang tải phiếu xét nghiệm..." />
      ) : labRequestsQuery.isError ? (
        <StateView
          status="error"
          errorMessage={getClinicalErrorMessage(labRequestsQuery.error)}
          onRetry={() => labRequestsQuery.refetch()}
        />
      ) : !labRequestsQuery.data || labRequestsQuery.data.length === 0 ? (
        <StateView
          status="empty"
          emptyTitle="Chưa có phiếu xét nghiệm"
          emptyDescription="Tạo phiếu xét nghiệm mới ở biểu mẫu phía trên."
        />
      ) : (
        labRequestsQuery.data.map(request => (
          <View
            key={request.id}
            testID={`lab-request-card-${request.id}`}
            style={[
              styles.recordCard,
              theme.shadows.sm,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.borderSubtle,
                borderLeftColor: theme.colors.primary,
                borderRadius: theme.radii.md,
                padding: theme.spacing.md,
                marginBottom: theme.spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                styles.recordTitle,
                { color: theme.colors.text, fontSize: theme.typography.label },
              ]}
            >
              Phiếu #{request.id}
            </Text>
            {request.note ? (
              <Text
                style={{
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  marginBottom: theme.spacing.xs,
                }}
              >
                Ghi chú: {request.note}
              </Text>
            ) : null}
            {request.items.map(item => (
              <View
                key={item.id}
                testID={`lab-request-list-item-${item.id}`}
                style={[
                  styles.listItemRow,
                  { borderTopColor: theme.colors.border },
                ]}
              >
                <Text
                  style={[
                    styles.semiBoldText,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.body,
                    },
                  ]}
                >
                  • {item.test_name}
                </Text>
                <Text
                  style={{
                    color: item.result_value
                      ? theme.colors.success
                      : theme.colors.warning,
                    fontSize: theme.typography.caption,
                  }}
                >
                  {item.result_value
                    ? `Kết quả: ${item.result_value}`
                    : 'Đang chờ kết quả'}
                </Text>
              </View>
            ))}
          </View>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  meta: {
    fontWeight: '500',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1,
  },
  navButton: {
    flex: 1,
  },
  successBanner: {
    borderWidth: 1,
  },
  sectionCard: {
    borderWidth: 1,
  },
  sectionTitle: {
    fontWeight: '700',
  },
  itemRow: {},
  itemRowDivider: {
    borderTopWidth: 1,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  itemTitle: {
    fontWeight: '700',
  },
  removeButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  recordCard: {
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  recordTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  listItemRow: {
    borderTopWidth: 1,
    paddingTop: 8,
    marginTop: 8,
  },
  semiBoldText: {
    fontWeight: '600',
  },
  boldText: {
    fontWeight: '700',
  },
});
