import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import {
  formatMedicineTreatmentGroup,
  type MedicineCatalogItem,
  type PrescriptionRecord,
} from '../../../contracts/clinical.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  BottomSheetModal,
  ErrorBanner,
  FilterChip,
  FormField,
  LargeButton,
} from '../../../core/ui';
import { createPrescription } from '../../clinical/api/clinicalRepository';
import {
  getClinicalErrorMessage,
  validatePrescriptionPayload,
  type PrescriptionItemFieldErrors,
} from '../../clinical/utils/clinicalValidators';

export const TREATMENT_GROUP_KEYS = [
  'Khang histamine H1 TH2',
  'Sinh hoc/dich',
  'Uc che mien dich',
  'Corticosteroid toan than',
  'Khac',
] as const;

export type TreatmentGroupKey = (typeof TREATMENT_GROUP_KEYS)[number];

const MAX_SUGGESTIONS = 5;

export interface DoctorDrugOrderSheetProps {
  visible: boolean;
  onClose: () => void;
  medicalRecordId: string;
  assignedDoctorId?: string;
  initialGroup?: string;
  medicines?: MedicineCatalogItem[];
  disabled?: boolean;
  onCreated?: (
    prescription: PrescriptionRecord,
    treatmentGroup: string,
  ) => void;
}

/**
 * BottomSheetModal (`drugSheet`) for adding a medication / step-up therapy
 * with medicine catalog autocomplete and manual entry via `createPrescription`.
 */
export function DoctorDrugOrderSheet({
  visible,
  onClose,
  medicalRecordId,
  assignedDoctorId,
  initialGroup,
  medicines = [],
  disabled = false,
  onCreated,
}: DoctorDrugOrderSheetProps): React.JSX.Element {
  const theme = useTheme();

  const [treatmentGroup, setTreatmentGroup] = useState<string>(
    initialGroup ?? 'Khang histamine H1 TH2',
  );
  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('1 lần/ngày');
  const [duration, setDuration] = useState('');
  const [instruction, setInstruction] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<PrescriptionItemFieldErrors>(
    {},
  );
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setTreatmentGroup(initialGroup ?? 'Khang histamine H1 TH2');
      setShowSuggestions(true);
      setFieldErrors({});
      setSubmitError(null);
    }
  }, [visible, initialGroup]);

  const filteredSuggestions = useMemo(() => {
    const query = medicineName.trim().toLowerCase();
    const byGroup =
      treatmentGroup === 'Khac'
        ? medicines
        : medicines.filter(med => {
            if (!med.treatment_group) {
              return false;
            }
            return (
              med.treatment_group.toLowerCase() ===
              treatmentGroup.toLowerCase()
            );
          });

    const pool = byGroup.length > 0 && !query ? byGroup : medicines;
    if (!query) {
      return pool.slice(0, MAX_SUGGESTIONS);
    }
    return medicines
      .filter(med => {
        const nameMatch = med.medicine_name.toLowerCase().includes(query);
        const ingredientMatch =
          med.active_ingredient?.toLowerCase().includes(query) ?? false;
        return nameMatch || ingredientMatch;
      })
      .slice(0, MAX_SUGGESTIONS);
  }, [medicines, medicineName, treatmentGroup]);

  const createMutation = useMutation({
    mutationFn: () =>
      createPrescription(
        {
          medical_record_id: medicalRecordId,
          note:
            formatMedicineTreatmentGroup(treatmentGroup) ?? treatmentGroup,
          items: [
            {
              medicine_name: medicineName.trim(),
              dosage: dosage.trim(),
              frequency: frequency.trim(),
              duration: duration.trim(),
              instruction: instruction.trim() || null,
            },
          ],
        },
        assignedDoctorId ? { assignedDoctorId } : undefined,
      ),
    onSuccess: created => {
      setSubmitError(null);
      setFieldErrors({});
      setMedicineName('');
      setDosage('');
      setFrequency('1 lần/ngày');
      setDuration('');
      setInstruction('');
      onCreated?.(created, treatmentGroup);
      onClose();
    },
    onError: error => {
      setSubmitError(getClinicalErrorMessage(error));
    },
  });

  const handleSelectSuggestion = (med: MedicineCatalogItem) => {
    setMedicineName(med.medicine_name);
    if (med.treatment_group) {
      setTreatmentGroup(med.treatment_group);
    }
    setShowSuggestions(false);
    if (fieldErrors.medicine_name) {
      setFieldErrors(prev => ({ ...prev, medicine_name: undefined }));
    }
  };

  const handleSubmit = () => {
    if (disabled || createMutation.isPending) {
      return;
    }
    const validation = validatePrescriptionPayload({
      medical_record_id: medicalRecordId,
      note: formatMedicineTreatmentGroup(treatmentGroup) ?? treatmentGroup,
      items: [
        {
          medicine_name: medicineName,
          dosage,
          frequency,
          duration,
          instruction: instruction.trim() || null,
        },
      ],
    });

    if (!validation.success) {
      setFieldErrors(validation.itemErrors[0] ?? {});
      if (validation.formError) {
        setSubmitError(validation.formError);
      }
      return;
    }

    setFieldErrors({});
    setSubmitError(null);
    createMutation.mutate();
  };

  return (
    <BottomSheetModal
      testID="drug-order-sheet"
      visible={visible}
      onClose={onClose}
      title="Thêm thuốc / điều trị"
      subtitle="Tìm trong danh mục thuốc hoặc nhập tay liều và thời gian dùng."
    >
      {submitError ? (
        <ErrorBanner
          testID="drug-order-submit-error"
          message={submitError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <Text
        style={[
          styles.fieldLabel,
          {
            color: theme.colors.text,
            fontFamily: theme.typography.fontFamily.semibold,
            fontWeight: theme.typography.fontWeight.semibold,
          },
        ]}
      >
        Nhóm điều trị
      </Text>
      <View
        style={[
          styles.chipWrap,
          { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
        ]}
      >
        {TREATMENT_GROUP_KEYS.map(group => {
          const label = formatMedicineTreatmentGroup(group) ?? group;
          return (
            <FilterChip
              key={group}
              testID={`drug-order-group-${group}`}
              label={label}
              selected={treatmentGroup === group}
              tone="teal"
              disabled={disabled || createMutation.isPending}
              onPress={() => {
                setTreatmentGroup(group);
                setShowSuggestions(true);
              }}
            />
          );
        })}
      </View>

      <FormField
        testID="drug-order-name-input"
        label="Tên thuốc"
        required
        placeholder="Nhập / tìm thuốc"
        value={medicineName}
        editable={!disabled && !createMutation.isPending}
        errorMessage={fieldErrors.medicine_name}
        onFocus={() => setShowSuggestions(true)}
        onChangeText={text => {
          setMedicineName(text);
          setShowSuggestions(true);
          if (fieldErrors.medicine_name) {
            setFieldErrors(prev => ({ ...prev, medicine_name: undefined }));
          }
        }}
        containerStyle={{ marginBottom: theme.spacing.sm }}
      />

      {showSuggestions && filteredSuggestions.length > 0 ? (
        <View
          testID="drug-order-suggestions-list"
          style={[
            styles.suggestionBox,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.md,
              marginBottom: theme.spacing.md,
            },
          ]}
        >
          {filteredSuggestions.map((med, idx) => {
            const isLast = idx === filteredSuggestions.length - 1;
            const groupText = formatMedicineTreatmentGroup(
              med.treatment_group,
            );
            return (
              <Pressable
                key={med.medicine_id}
                testID={`drug-order-suggestion-${med.medicine_id}`}
                onPress={() => handleSelectSuggestion(med)}
                accessibilityRole="button"
                accessibilityLabel={med.medicine_name}
                style={({ pressed }) => [
                  styles.suggestionRow,
                  {
                    minHeight: theme.touchTarget.min,
                    opacity: pressed ? 0.8 : 1,
                  },
                  !isLast && {
                    borderBottomWidth: 1,
                    borderBottomColor: theme.colors.borderSubtle,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.suggestionTitle,
                    {
                      color: theme.colors.text,
                      fontFamily: theme.typography.fontFamily.bold,
                      fontWeight: theme.typography.fontWeight.bold,
                    },
                  ]}
                >
                  {med.medicine_name}
                </Text>
                <Text
                  style={[
                    styles.suggestionMeta,
                    {
                      color: theme.colors.textMuted,
                      fontFamily: theme.typography.fontFamily.regular,
                    },
                  ]}
                >
                  {[med.active_ingredient, groupText]
                    .filter(Boolean)
                    .join(' · ') || 'Danh mục thuốc'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <FormField
          testID="drug-order-dosage-input"
          label="Liều"
          required
          placeholder="VD: 10 mg / 1 viên"
          value={dosage}
          editable={!disabled && !createMutation.isPending}
          errorMessage={fieldErrors.dosage}
          onChangeText={text => {
            setDosage(text);
            if (fieldErrors.dosage) {
              setFieldErrors(prev => ({ ...prev, dosage: undefined }));
            }
          }}
          containerStyle={styles.halfCol}
        />
        <FormField
          testID="drug-order-duration-input"
          label="Thời gian"
          required
          placeholder="VD: 14 ngày"
          value={duration}
          editable={!disabled && !createMutation.isPending}
          errorMessage={fieldErrors.duration}
          onChangeText={text => {
            setDuration(text);
            if (fieldErrors.duration) {
              setFieldErrors(prev => ({ ...prev, duration: undefined }));
            }
          }}
          containerStyle={styles.halfCol}
        />
      </View>

      <FormField
        testID="drug-order-frequency-input"
        label="Tần suất dùng"
        required
        placeholder="VD: 1 lần/ngày"
        value={frequency}
        editable={!disabled && !createMutation.isPending}
        errorMessage={fieldErrors.frequency}
        onChangeText={text => {
          setFrequency(text);
          if (fieldErrors.frequency) {
            setFieldErrors(prev => ({ ...prev, frequency: undefined }));
          }
        }}
        containerStyle={{ marginTop: theme.spacing.sm }}
      />

      <FormField
        testID="drug-order-instruction-input"
        label="Hướng dẫn sử dụng"
        placeholder="VD: Uống buổi tối sau ăn..."
        value={instruction}
        editable={!disabled && !createMutation.isPending}
        onChangeText={setInstruction}
        containerStyle={{
          marginTop: theme.spacing.sm,
          marginBottom: theme.spacing.md,
        }}
      />

      <LargeButton
        testID="drug-order-submit-button"
        label="Lưu"
        variant="primary"
        loading={createMutation.isPending}
        disabled={disabled || createMutation.isPending}
        onPress={handleSubmit}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  fieldLabel: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 7,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  suggestionBox: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    justifyContent: 'center',
  },
  suggestionTitle: {
    fontSize: 14,
    lineHeight: 19,
  },
  suggestionMeta: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  halfCol: {
    flex: 1,
  },
});
