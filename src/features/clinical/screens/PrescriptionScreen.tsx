import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  formatMedicineTreatmentGroup,
  type MedicineCatalogItem,
  type PrescriptionItemInput,
  type PrescriptionRecord,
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
  createPrescription,
  getMedicines,
  getPrescriptions,
} from '../api/clinicalRepository';
import {
  getClinicalErrorMessage,
  isAssignedDoctor,
  UNAUTHORIZED_CLINICAL_MESSAGE,
  validatePrescriptionPayload,
  type PrescriptionItemFieldErrors,
} from '../utils/clinicalValidators';

export type PrescriptionScreenProps = NativeStackScreenProps<
  ClinicalFlowParamList,
  'Prescription'
>;

interface DraftPrescriptionItem extends PrescriptionItemInput {
  key: string;
}

const MAX_MEDICINE_SUGGESTIONS = 5;

function createEmptyMedicine(index: number): DraftPrescriptionItem {
  return {
    key: `rx-draft-${Date.now()}-${index}`,
    medicine_name: '',
    dosage: '',
    frequency: '',
    duration: '',
    instruction: '',
  };
}

function filterMedicineSuggestions(
  catalog: MedicineCatalogItem[],
  query: string,
): MedicineCatalogItem[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return catalog.slice(0, MAX_MEDICINE_SUGGESTIONS);
  }
  return catalog
    .filter(med => {
      const nameMatch = med.medicine_name.toLowerCase().includes(normalized);
      const ingredientMatch =
        med.active_ingredient?.toLowerCase().includes(normalized) ?? false;
      return nameMatch || ingredientMatch;
    })
    .slice(0, MAX_MEDICINE_SUGGESTIONS);
}

export function PrescriptionScreen({
  route,
}: PrescriptionScreenProps): React.JSX.Element {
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

  const [items, setItems] = useState<DraftPrescriptionItem[]>([
    createEmptyMedicine(0),
  ]);
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [itemErrors, setItemErrors] = useState<
    Record<number, PrescriptionItemFieldErrors>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [activeMedicineRowIndex, setActiveMedicineRowIndex] = useState<
    number | null
  >(null);

  const prescriptionsQuery = useQuery({
    queryKey: clinicalQueryKeys.prescriptions(medicalRecordId),
    queryFn: () => getPrescriptions(medicalRecordId),
  });

  const medicinesQuery = useQuery({
    queryKey: clinicalQueryKeys.medicines(),
    queryFn: () => getMedicines(),
    staleTime: 5 * 60 * 1000,
    enabled: isAuthorized,
  });

  const hasCatalogCache = medicinesQuery.data !== undefined;
  const isCatalogUnavailable =
    isAuthorized &&
    !hasCatalogCache &&
    (isOffline || medicinesQuery.isError);

  const createMutation = useMutation({
    mutationFn: () =>
      createPrescription(
        {
          medical_record_id: medicalRecordId,
          note: note.trim() || null,
          items: items.map(item => ({
            medicine_name: item.medicine_name,
            dosage: item.dosage,
            frequency: item.frequency,
            duration: item.duration,
            instruction: item.instruction?.trim() || null,
          })),
        },
        { assignedDoctorId },
      ),
    onSuccess: created => {
      queryClient.setQueryData<PrescriptionRecord[]>(
        clinicalQueryKeys.prescriptions(medicalRecordId),
        old => [created, ...(old ?? [])],
      );
      setItems([createEmptyMedicine(1)]);
      setNote('');
      setActiveMedicineRowIndex(null);
      setFormError(null);
      setItemErrors({});
      setSubmitError(null);
      setSuccessMessage('Đã kê đơn thuốc thành công.');
    },
    onError: error => {
      setSuccessMessage(null);
      setSubmitError(getClinicalErrorMessage(error));
    },
  });

  const handleAddItem = () => {
    setItems(prev => [...prev, createEmptyMedicine(prev.length)]);
    setFormError(null);
    setSuccessMessage(null);
  };

  const handleRemoveItem = (index: number) => {
    setItems(prev => prev.filter((_, idx) => idx !== index));
    setActiveMedicineRowIndex(null);
    setItemErrors({});
    setFormError(null);
  };

  const handleSelectMedicineSuggestion = (
    index: number,
    medicine: MedicineCatalogItem,
  ) => {
    handleUpdateItem(index, 'medicine_name', medicine.medicine_name);
    setActiveMedicineRowIndex(null);
  };

  const handleUpdateItem = (
    index: number,
    field: keyof PrescriptionItemInput,
    value: string,
  ) => {
    setItems(prev =>
      prev.map((item, idx) =>
        idx === index ? { ...item, [field]: value } : item,
      ),
    );
    if (
      (field === 'medicine_name' ||
        field === 'dosage' ||
        field === 'frequency' ||
        field === 'duration') &&
      itemErrors[index]?.[field]
    ) {
      setItemErrors(prev => ({
        ...prev,
        [index]: { ...prev[index], [field]: undefined },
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

    const validation = validatePrescriptionPayload({
      medical_record_id: medicalRecordId,
      note: note.trim() || null,
      items: items.map(item => ({
        medicine_name: item.medicine_name,
        dosage: item.dosage,
        frequency: item.frequency,
        duration: item.duration,
        instruction: item.instruction?.trim() || null,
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
      testID="clinical-prescription-screen"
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

      {!isAuthorized ? (
        <ErrorBanner
          testID="prescription-unauthorized-banner"
          title="Không có quyền kê đơn (1009)"
          message={UNAUTHORIZED_CLINICAL_MESSAGE}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <ErrorBanner
        testID="prescription-submit-error"
        message={submitError ?? formError}
        style={{ marginBottom: theme.spacing.md }}
      />

      {successMessage ? (
        <View
          testID="prescription-success-banner"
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
          Tạo đơn thuốc mới
        </Text>

        {items.map((item, index) => {
          const showSuggestions =
            isAuthorized &&
            activeMedicineRowIndex === index &&
            hasCatalogCache &&
            !isCatalogUnavailable;
          const suggestions = showSuggestions
            ? filterMedicineSuggestions(
                medicinesQuery.data ?? [],
                item.medicine_name,
              )
            : [];

          return (
            <View
              key={item.key}
              testID={`prescription-item-row-${index}`}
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
                  Thuốc #{index + 1}
                </Text>
                <Pressable
                  testID={`prescription-remove-item-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa thuốc ${index + 1}`}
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
                label="Tên thuốc"
                required
                testID={`rx-item-medicine-name-${index}`}
                placeholder="Ví dụ: Fexofenadine 180mg"
                value={item.medicine_name}
                editable={isAuthorized}
                errorMessage={itemErrors[index]?.medicine_name}
                helperText={
                  isCatalogUnavailable
                    ? 'Không tải được danh mục thuốc — bạn có thể nhập tay tự do.'
                    : undefined
                }
                onFocus={() => {
                  if (isAuthorized) {
                    setActiveMedicineRowIndex(index);
                  }
                }}
                onChangeText={text => {
                  handleUpdateItem(index, 'medicine_name', text);
                  if (isAuthorized) {
                    setActiveMedicineRowIndex(index);
                  }
                }}
                containerStyle={{
                  marginBottom: showSuggestions
                    ? theme.spacing.xs
                    : theme.spacing.sm,
                }}
              />

              {showSuggestions ? (
                <View
                  testID={`rx-medicine-suggestions-${index}`}
                  style={[
                    styles.suggestionBox,
                    theme.shadows.sm,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.primaryBorder,
                      borderRadius: theme.radii.md,
                      marginBottom: theme.spacing.sm,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.suggestionHeader,
                      {
                        backgroundColor: theme.colors.surfaceSubtle,
                        borderBottomColor: theme.colors.borderSubtle,
                        paddingHorizontal: theme.spacing.smd,
                        paddingVertical: theme.spacing.xs,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: theme.colors.textSecondary,
                        fontSize: theme.typography.caption,
                        fontWeight: theme.typography.fontWeight.semibold,
                      }}
                    >
                      Gợi ý từ danh mục thuốc
                    </Text>
                    <Pressable
                      testID={`rx-medicine-suggestions-close-${index}`}
                      accessibilityRole="button"
                      accessibilityLabel="Đóng gợi ý từ danh mục thuốc"
                      onPress={() => setActiveMedicineRowIndex(null)}
                      style={styles.suggestionCloseButton}
                    >
                      <Text
                        style={{
                          color: theme.colors.primary,
                          fontSize: theme.typography.caption,
                          fontWeight: theme.typography.fontWeight.semibold,
                        }}
                      >
                        Đóng
                      </Text>
                    </Pressable>
                  </View>

                  {suggestions.length > 0 ? (
                    suggestions.map((med, medIndex) => {
                      const groupLabel = formatMedicineTreatmentGroup(
                        med.treatment_group,
                      );

                      return (
                        <Pressable
                          key={med.medicine_id}
                          testID={`rx-medicine-suggestion-${index}-${med.medicine_id}`}
                          accessibilityRole="button"
                          onPress={() =>
                            handleSelectMedicineSuggestion(index, med)
                          }
                          style={[
                            styles.suggestionItem,
                            medIndex > 0 && [
                              styles.suggestionItemDivider,
                              { borderTopColor: theme.colors.borderSubtle },
                            ],
                            {
                              minHeight: theme.touchTarget.min,
                              paddingHorizontal: theme.spacing.smd,
                              paddingVertical: theme.spacing.sm,
                            },
                          ]}
                        >
                          <View style={styles.suggestionItemTopRow}>
                            <Text
                              style={[
                                styles.suggestionMedicineName,
                                {
                                  color: theme.colors.text,
                                  fontSize: theme.typography.body,
                                  fontWeight:
                                    theme.typography.fontWeight.semibold,
                                },
                              ]}
                            >
                              {med.medicine_name}
                            </Text>
                            {groupLabel ? (
                              <View
                                style={[
                                  styles.treatmentGroupPill,
                                  {
                                    backgroundColor: theme.colors.primarySoft,
                                    borderRadius: theme.radii.pill,
                                    paddingHorizontal: theme.spacing.sm,
                                    paddingVertical: theme.spacing.xxs,
                                  },
                                ]}
                              >
                                <Text
                                  style={{
                                    color: theme.colors.primary,
                                    fontSize: theme.typography.caption,
                                    fontWeight:
                                      theme.typography.fontWeight.medium,
                                  }}
                                >
                                  {groupLabel}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          {med.active_ingredient ? (
                            <Text
                              style={{
                                color: theme.colors.textMuted,
                                fontSize: theme.typography.caption,
                                marginTop: theme.spacing.xxs,
                              }}
                            >
                              {med.active_ingredient}
                            </Text>
                          ) : null}
                        </Pressable>
                      );
                    })
                  ) : (
                    <Text
                      testID={`rx-medicine-manual-fallback-${index}`}
                      style={{
                        color: theme.colors.textMuted,
                        fontSize: theme.typography.caption,
                        paddingHorizontal: theme.spacing.smd,
                        paddingVertical: theme.spacing.sm,
                      }}
                    >
                      Không có trong danh mục — sẽ kê theo tên nhập tay.
                    </Text>
                  )}
                </View>
              ) : null}

              <View
                style={[
                  styles.gridRow,
                  { gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
                ]}
              >
                <View style={styles.gridCol}>
                  <FormField
                    label="Liều dùng"
                    required
                    testID={`rx-item-dosage-${index}`}
                    placeholder="VD: 1 viên"
                    value={item.dosage}
                    editable={isAuthorized}
                    errorMessage={itemErrors[index]?.dosage}
                    onFocus={() => setActiveMedicineRowIndex(null)}
                    onChangeText={text =>
                      handleUpdateItem(index, 'dosage', text)
                    }
                  />
                </View>
                <View style={styles.gridCol}>
                  <FormField
                    label="Tần suất"
                    required
                    testID={`rx-item-frequency-${index}`}
                    placeholder="VD: 1 lần/ngày"
                    value={item.frequency}
                    editable={isAuthorized}
                    errorMessage={itemErrors[index]?.frequency}
                    onFocus={() => setActiveMedicineRowIndex(null)}
                    onChangeText={text =>
                      handleUpdateItem(index, 'frequency', text)
                    }
                  />
                </View>
              </View>

              <View style={[styles.gridRow, { gap: theme.spacing.sm }]}>
                <View style={styles.gridCol}>
                  <FormField
                    label="Số ngày"
                    required
                    testID={`rx-item-duration-${index}`}
                    placeholder="VD: 14 ngày"
                    value={item.duration}
                    editable={isAuthorized}
                    errorMessage={itemErrors[index]?.duration}
                    onFocus={() => setActiveMedicineRowIndex(null)}
                    onChangeText={text =>
                      handleUpdateItem(index, 'duration', text)
                    }
                  />
                </View>
                <View style={styles.gridCol}>
                  <FormField
                    label="Cách dùng"
                    testID={`rx-item-instruction-${index}`}
                    placeholder="VD: Sau ăn sáng"
                    value={item.instruction ?? ''}
                    editable={isAuthorized}
                    onFocus={() => setActiveMedicineRowIndex(null)}
                    onChangeText={text =>
                      handleUpdateItem(index, 'instruction', text)
                    }
                  />
                </View>
              </View>
            </View>
          );
        })}

        <LargeButton
          label="+ Thêm thuốc"
          variant="outline"
          size="compact"
          testID="prescription-add-item"
          disabled={!isAuthorized}
          onPress={handleAddItem}
          style={{ marginBottom: theme.spacing.smd }}
        />

        <FormField
          label="Ghi chú chung"
          testID="prescription-note"
          placeholder="Lời dặn bác sĩ cho đơn thuốc..."
          value={note}
          editable={isAuthorized}
          onFocus={() => setActiveMedicineRowIndex(null)}
          onChangeText={setNote}
          multiline
          containerStyle={{ marginBottom: theme.spacing.md }}
        />

        <LargeButton
          label="Kê đơn thuốc"
          testID="prescription-submit"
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
        Đơn thuốc đã kê
      </Text>

      {prescriptionsQuery.isLoading ? (
        <StateView status="loading" loadingMessage="Đang tải đơn thuốc..." />
      ) : prescriptionsQuery.isError ? (
        <StateView
          status="error"
          errorMessage={getClinicalErrorMessage(prescriptionsQuery.error)}
          onRetry={() => prescriptionsQuery.refetch()}
        />
      ) : !prescriptionsQuery.data || prescriptionsQuery.data.length === 0 ? (
        <StateView
          status="empty"
          emptyTitle="Chưa có đơn thuốc"
          emptyDescription="Thêm thuốc ở biểu mẫu phía trên để kê đơn."
        />
      ) : (
        prescriptionsQuery.data.map(prescription => (
          <View
            key={prescription.id}
            testID={`prescription-card-${prescription.id}`}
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
              Đơn thuốc #{prescription.id}
            </Text>
            {prescription.note ? (
              <Text
                style={{
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  marginBottom: theme.spacing.xs,
                }}
              >
                Ghi chú: {prescription.note}
              </Text>
            ) : null}
            {prescription.items.map(med => (
              <View
                key={med.id}
                testID={`prescription-list-item-${med.id}`}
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
                  • {med.medicine_name}
                </Text>
                <Text
                  style={{
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  }}
                >
                  {med.dosage} • {med.frequency} • {med.duration}
                  {med.instruction ? ` (${med.instruction})` : ''}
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
  gridRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  gridCol: {
    flex: 1,
  },
  removeButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  suggestionBox: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  suggestionCloseButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  suggestionItem: {
    justifyContent: 'center',
  },
  suggestionItemDivider: {
    borderTopWidth: 1,
  },
  suggestionMedicineName: {
    flexShrink: 1,
  },
  suggestionItemTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  treatmentGroupPill: {
    alignSelf: 'flex-start',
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
