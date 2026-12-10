import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { PriorMedicationEntry } from '../../../contracts/doctorClinicalV3.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  BottomSheetModal,
  FormField,
  LargeButton,
} from '../../../core/ui';

export interface DoctorDrugHistorySheetPayload {
  id?: string;
  medication_name: string;
  dosage_duration: string | null;
  response_note: string | null;
}

export interface DoctorDrugHistorySheetProps {
  visible: boolean;
  initialEntry?: PriorMedicationEntry | null;
  disabled?: boolean;
  onClose: () => void;
  onSave: (payload: DoctorDrugHistorySheetPayload) => void;
  onDelete?: (medicationId: string) => void;
  testID?: string;
}

/**
 * Bottom sheet modal for adding, editing, and deleting prior medications
 * before the current visit (`drugHistorySheet` in V3 mockup).
 */
export function DoctorDrugHistorySheet({
  visible,
  initialEntry,
  disabled = false,
  onClose,
  onSave,
  onDelete,
  testID = 'drug-history-sheet',
}: DoctorDrugHistorySheetProps): React.JSX.Element | null {
  const theme = useTheme();
  const [medicationName, setMedicationName] = useState('');
  const [dosageDuration, setDosageDuration] = useState('');
  const [responseNote, setResponseNote] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }
    setMedicationName(initialEntry?.medication_name ?? '');
    setDosageDuration(initialEntry?.dosage_duration ?? '');
    setResponseNote(initialEntry?.response_note ?? '');
    setNameError(null);
  }, [visible, initialEntry]);

  const isEditing = Boolean(initialEntry?.id);

  const handleSave = () => {
    if (disabled) {
      return;
    }
    const trimmedName = medicationName.trim();
    if (!trimmedName) {
      setNameError('Vui lòng nhập tên thuốc đã dùng.');
      return;
    }
    setNameError(null);
    onSave({
      id: initialEntry?.id,
      medication_name: trimmedName,
      dosage_duration: dosageDuration.trim() || null,
      response_note: responseNote.trim() || null,
    });
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={isEditing ? 'Cập nhật thuốc đã dùng' : 'Thuốc đã dùng trước khám'}
      subtitle="Ghi nhận tên thuốc, liều/thời gian và mức độ đáp ứng trước khi khám."
      testID={testID}
      footer={
        <View style={[styles.footerCol, { gap: theme.spacing.sm }]}>
          <LargeButton
            testID="drug-sheet-save-button"
            label={isEditing ? 'Cập nhật thuốc' : 'Lưu thuốc'}
            variant="primary"
            disabled={disabled}
            onPress={handleSave}
          />
          {isEditing && initialEntry?.id && onDelete ? (
            <LargeButton
              testID="drug-sheet-delete-button"
              label="Xóa thuốc này"
              variant="danger"
              size="compact"
              disabled={disabled}
              onPress={() => onDelete(initialEntry.id)}
            />
          ) : null}
          <LargeButton
            testID="drug-sheet-cancel-button"
            label="Đóng"
            variant="surface"
            size="compact"
            onPress={onClose}
          />
        </View>
      }
    >
      <FormField
        testID="drug-sheet-name-input"
        label="Tên thuốc"
        required
        placeholder="VD: Cetirizine 10 mg"
        value={medicationName}
        onChangeText={text => {
          setMedicationName(text);
          if (nameError) {
            setNameError(null);
          }
        }}
        errorMessage={nameError}
        editable={!disabled}
        containerStyle={{ marginBottom: theme.spacing.sm }}
      />
      <FormField
        testID="drug-sheet-dosage-input"
        label="Liều / thời gian dùng"
        placeholder="VD: 1 lần/ngày · 10 ngày"
        value={dosageDuration}
        onChangeText={setDosageDuration}
        editable={!disabled}
        containerStyle={{ marginBottom: theme.spacing.sm }}
      />
      <FormField
        testID="drug-sheet-response-input"
        label="Ghi chú đáp ứng & tuân thủ"
        placeholder="VD: Đáp ứng một phần · tuân thủ chưa đều"
        value={responseNote}
        onChangeText={setResponseNote}
        multiline
        numberOfLines={3}
        editable={!disabled}
        style={styles.multilineInput}
        containerStyle={{ marginBottom: theme.spacing.xs }}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  footerCol: {
    flexDirection: 'column',
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: 'top',
  },
});
