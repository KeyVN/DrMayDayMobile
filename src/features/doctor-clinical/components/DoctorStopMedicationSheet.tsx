import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  STOP_MEDICATION_PURPOSES,
  type StopMedicationInstructionInput,
  type StopMedicationPurpose,
} from '../../../contracts/doctorClinicalV3.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  BottomSheetModal,
  ErrorBanner,
  FilterChip,
  FormField,
  LargeButton,
} from '../../../core/ui';

const STOP_PURPOSE_LABELS: Record<StopMedicationPurpose, string> = {
  'Test huyet thanh tu than': 'Test huyết thanh tự thân',
  'Test kich thich': 'Test kích thích',
  Khac: 'Khác',
};

export interface DoctorStopMedicationSheetProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (instruction: StopMedicationInstructionInput) => Promise<void> | void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
  disabled?: boolean;
}

/**
 * BottomSheetModal for recording a stop-medication instruction before the next visit
 * (`thuoc_can_ngung`, `ngung_tu_ngay`, `thoi_gian_ngung_ngay`, `muc_dich`).
 */
export function DoctorStopMedicationSheet({
  visible,
  onClose,
  onSubmit,
  isSubmitting = false,
  errorMessage,
  disabled = false,
}: DoctorStopMedicationSheetProps): React.JSX.Element {
  const theme = useTheme();

  const [drugName, setDrugName] = useState('');
  const [stopDate, setStopDate] = useState('');
  const [stopDays, setStopDays] = useState('');
  const [purpose, setPurpose] = useState<StopMedicationPurpose>(
    'Test kich thich',
  );
  const [otherPurpose, setOtherPurpose] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setValidationError(null);
    }
  }, [visible]);

  const handleConfirm = async () => {
    if (disabled || isSubmitting) {
      return;
    }

    const trimmedName = drugName.trim();
    if (!trimmedName) {
      setValidationError('Vui lòng nhập tên thuốc cần ngừng.');
      return;
    }

    const trimmedDate = stopDate.trim();
    if (trimmedDate && !/^\d{4}-\d{2}-\d{2}$/.test(trimmedDate)) {
      setValidationError('Ngày ngừng thuốc cần theo định dạng YYYY-MM-DD.');
      return;
    }

    const trimmedDays = stopDays.trim();
    let parsedDays: number | null = null;
    if (trimmedDays) {
      const numeric = Number(trimmedDays);
      if (!Number.isFinite(numeric) || numeric <= 0) {
        setValidationError('Số ngày ngừng phải là số dương.');
        return;
      }
      parsedDays = Math.round(numeric);
    }

    if (purpose === 'Khac' && !otherPurpose.trim()) {
      setValidationError('Vui lòng ghi rõ mục đích ngừng thuốc khác.');
      return;
    }

    setValidationError(null);
    await onSubmit({
      thuoc_can_ngung: trimmedName,
      ngung_tu_ngay: trimmedDate || null,
      thoi_gian_ngung_ngay: parsedDays,
      muc_dich: purpose,
      muc_dich_khac_ghi_ro:
        purpose === 'Khac' ? otherPurpose.trim() : null,
    });

    setDrugName('');
    setStopDate('');
    setStopDays('');
    setPurpose('Test kich thich');
    setOtherPurpose('');
  };

  const activeError = validationError ?? errorMessage;

  return (
    <BottomSheetModal
      testID="stop-med-sheet"
      visible={visible}
      onClose={onClose}
      title="Thêm thuốc cần ngừng"
      subtitle="Ghi chỉ dẫn ngừng thuốc trước lần khám sau (làm test da / kích thích)."
    >
      {activeError ? (
        <ErrorBanner
          testID="stop-med-error"
          message={activeError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <FormField
        testID="stop-med-name-input"
        label="Thuốc cần ngừng"
        required
        placeholder="VD: Cetirizine, Prednisolone..."
        value={drugName}
        editable={!disabled && !isSubmitting}
        onChangeText={text => {
          setDrugName(text);
          if (validationError) {
            setValidationError(null);
          }
        }}
        containerStyle={{ marginBottom: theme.spacing.sm }}
      />

      <View style={[styles.row, { gap: theme.spacing.sm }]}>
        <FormField
          testID="stop-med-date-input"
          label="Ngừng từ ngày"
          placeholder="YYYY-MM-DD"
          value={stopDate}
          editable={!disabled && !isSubmitting}
          onChangeText={text => {
            setStopDate(text);
            if (validationError) {
              setValidationError(null);
            }
          }}
          containerStyle={styles.halfCol}
        />
        <FormField
          testID="stop-med-days-input"
          label="Thời gian ngừng"
          unitLabel="ngày"
          keyboardType="numeric"
          placeholder="VD: 3"
          value={stopDays}
          editable={!disabled && !isSubmitting}
          onChangeText={text => {
            setStopDays(text);
            if (validationError) {
              setValidationError(null);
            }
          }}
          containerStyle={styles.halfCol}
        />
      </View>

      <Text
        style={[
          styles.fieldLabel,
          {
            color: theme.colors.text,
            fontFamily: theme.typography.fontFamily.semibold,
            fontWeight: theme.typography.fontWeight.semibold,
            marginTop: theme.spacing.md,
          },
        ]}
      >
        Mục đích ngừng thuốc
      </Text>
      <View
        style={[
          styles.chipWrap,
          { gap: theme.spacing.sm, marginBottom: theme.spacing.md },
        ]}
      >
        {STOP_MEDICATION_PURPOSES.map(item => (
          <FilterChip
            key={item}
            testID={`stop-med-purpose-${item}`}
            label={STOP_PURPOSE_LABELS[item]}
            selected={purpose === item}
            tone="teal"
            disabled={disabled || isSubmitting}
            onPress={() => {
              setPurpose(item);
              if (validationError) {
                setValidationError(null);
              }
            }}
          />
        ))}
      </View>

      {purpose === 'Khac' ? (
        <FormField
          testID="stop-med-other-purpose-input"
          label="Ghi rõ mục đích khác"
          required
          placeholder="Nhập lý do ngừng thuốc..."
          value={otherPurpose}
          editable={!disabled && !isSubmitting}
          onChangeText={text => {
            setOtherPurpose(text);
            if (validationError) {
              setValidationError(null);
            }
          }}
          containerStyle={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <LargeButton
        testID="stop-med-submit-button"
        label="Lưu chỉ dẫn ngừng thuốc"
        variant="primary"
        loading={isSubmitting}
        disabled={disabled || isSubmitting}
        onPress={handleConfirm}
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
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  halfCol: {
    flex: 1,
  },
});
