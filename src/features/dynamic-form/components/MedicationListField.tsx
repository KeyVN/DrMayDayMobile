import React, { useCallback, useMemo, useRef } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  MedicationAdherence,
  MedicationListEntry,
  MedicationResponse,
} from '../../../contracts/template.contract';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { useTheme } from '../../../core/theme/ThemeProvider';
import type { ThemeTokens } from '../../../core/theme/tokens';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import {
  parseMedicationListEntries,
  serializeMedicationListEntries,
} from '../engine/answerReducer';

export interface SavedMedicationAttachment {
  id: string;
  attachment_id: string;
  file_url: string;
}

export interface MedicationListFieldProps {
  questionId: string;
  value?: string | null;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  maxImages?: number | null;
  savedCount?: number;
  savedLinks?: readonly SavedMedicationAttachment[];
  linkError?: string | null;
  errorMessage?: string;
  onChange: (serialized: string) => void;
  onAttachmentsChange: (attachments: MediaAttachment[]) => void;
  onRemoveSavedLink?: (linkId: string) => void;
}

const ADHERENCE_OPTIONS: readonly {
  value: MedicationAdherence;
  label: string;
}[] = [
  { value: 'regular', label: 'Đều' },
  { value: 'irregular', label: 'Không đều' },
  { value: 'unknown', label: 'Không rõ' },
];

const RESPONSE_OPTIONS: readonly {
  value: MedicationResponse;
  label: string;
}[] = [
  { value: 'resolved', label: 'Hết hẳn' },
  { value: 'partial', label: 'Đỡ một phần' },
  { value: 'none', label: 'Không đỡ' },
];

function createEmptyMedicationEntry(id: string): MedicationListEntry {
  return {
    id,
    drugName: '',
    dosage: '',
    duration: '',
    adherence: 'unknown',
    response: 'none',
  };
}

function getNextId(
  entries: readonly MedicationListEntry[],
  counterRef: React.MutableRefObject<number>,
): string {
  const existing = new Set(entries.map(item => item.id));
  let candidate = `med-${counterRef.current}`;
  while (existing.has(candidate)) {
    counterRef.current += 1;
    candidate = `med-${counterRef.current}`;
  }
  counterRef.current += 1;
  return candidate;
}

export function MedicationListField({
  questionId,
  value,
  readOnly,
  isOffline,
  medicalRecordId,
  maxImages,
  savedCount = 0,
  savedLinks = [],
  linkError = null,
  errorMessage,
  onChange,
  onAttachmentsChange,
  onRemoveSavedLink,
}: MedicationListFieldProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const idCounterRef = useRef(1);

  const isUntouched =
    value === undefined || value === null || value.trim() === '';

  const parsedEntries = useMemo(
    () => parseMedicationListEntries(value),
    [value],
  );

  // Show 1 blank card initially when editing an untouched question (brief §7b)
  const displayedEntries = useMemo<MedicationListEntry[]>(() => {
    if (parsedEntries.length > 0) {
      return parsedEntries;
    }
    if (isUntouched && !readOnly) {
      return [createEmptyMedicationEntry('med-1')];
    }
    return [];
  }, [isUntouched, parsedEntries, readOnly]);

  const commitEntries = useCallback(
    (next: readonly MedicationListEntry[]) => {
      onChange(serializeMedicationListEntries(next));
    },
    [onChange],
  );

  const handleUpdateEntry = useCallback(
    <K extends keyof MedicationListEntry>(
      index: number,
      field: K,
      fieldValue: MedicationListEntry[K],
    ) => {
      const next = displayedEntries.map((entry, idx) =>
        idx === index ? { ...entry, [field]: fieldValue } : entry,
      );
      commitEntries(next);
    },
    [commitEntries, displayedEntries],
  );

  const handleAddEntry = useCallback(() => {
    const nextId = getNextId(displayedEntries, idCounterRef);
    commitEntries([...displayedEntries, createEmptyMedicationEntry(nextId)]);
  }, [commitEntries, displayedEntries]);

  const handleRemoveEntry = useCallback(
    (index: number) => {
      const next = displayedEntries.filter((_, idx) => idx !== index);
      commitEntries(next);
    },
    [commitEntries, displayedEntries],
  );

  const effectiveSavedCount = savedCount || savedLinks.length;

  return (
    <View testID={`medication-list-${questionId}`} style={styles.container}>
      {displayedEntries.length === 0 ? (
        <View
          testID={`medication-empty-${questionId}`}
          style={styles.emptyCard}
        >
          <Text style={styles.emptyText}>Chưa khai báo thuốc nào.</Text>
        </View>
      ) : (
        displayedEntries.map((entry, index) => (
          <View
            key={entry.id}
            testID={`medication-card-${questionId}-${index}`}
            style={styles.entryCard}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{`Thuốc ${index + 1}`}</Text>
              {!readOnly ? (
                <Pressable
                  testID={`medication-remove-${questionId}-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa Thuốc ${index + 1}`}
                  onPress={() => handleRemoveEntry(index)}
                  style={styles.removeButton}
                >
                  <Text style={styles.removeButtonText}>Xóa</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.fieldsStack}>
              <FormField
                testID={`medication-name-${questionId}-${index}`}
                label="Tên thuốc"
                accessibilityLabel={`Tên thuốc ${index + 1}`}
                editable={!readOnly}
                value={entry.drugName}
                placeholder={readOnly ? 'Chưa khai báo' : 'Nhập tên thuốc'}
                onChangeText={text =>
                  handleUpdateEntry(index, 'drugName', text)
                }
              />

              <View style={styles.twoColRow}>
                <FormField
                  testID={`medication-dosage-${questionId}-${index}`}
                  label="Liều dùng"
                  accessibilityLabel={`Liều dùng thuốc ${index + 1}`}
                  editable={!readOnly}
                  value={entry.dosage}
                  placeholder={readOnly ? 'Chưa khai báo' : 'Nhập liều dùng'}
                  containerStyle={styles.halfField}
                  onChangeText={text =>
                    handleUpdateEntry(index, 'dosage', text)
                  }
                />
                <FormField
                  testID={`medication-duration-${questionId}-${index}`}
                  label="Thời gian dùng"
                  accessibilityLabel={`Thời gian dùng thuốc ${index + 1}`}
                  editable={!readOnly}
                  value={entry.duration}
                  placeholder={readOnly ? 'Chưa khai báo' : 'Nhập thời gian'}
                  containerStyle={styles.halfField}
                  onChangeText={text =>
                    handleUpdateEntry(index, 'duration', text)
                  }
                />
              </View>

              <View style={styles.chipGroup}>
                <Text style={styles.chipGroupLabel}>Mức độ tuân thủ</Text>
                <View style={styles.chipRow}>
                  {ADHERENCE_OPTIONS.map(opt => {
                    const selected = entry.adherence === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        testID={`medication-adherence-${questionId}-${index}-${opt.value}`}
                        disabled={readOnly}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled: readOnly }}
                        onPress={() =>
                          handleUpdateEntry(index, 'adherence', opt.value)
                        }
                        style={[
                          styles.chip,
                          selected
                            ? styles.chipSelected
                            : readOnly
                            ? styles.chipReadOnly
                            : styles.chipDefault,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected
                              ? styles.chipTextSelected
                              : styles.chipTextDefault,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.chipGroup}>
                <Text style={styles.chipGroupLabel}>Đáp ứng điều trị</Text>
                <View style={styles.chipRow}>
                  {RESPONSE_OPTIONS.map(opt => {
                    const selected = entry.response === opt.value;
                    return (
                      <Pressable
                        key={opt.value}
                        testID={`medication-response-${questionId}-${index}-${opt.value}`}
                        disabled={readOnly}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled: readOnly }}
                        onPress={() =>
                          handleUpdateEntry(index, 'response', opt.value)
                        }
                        style={[
                          styles.chip,
                          selected
                            ? styles.chipSelected
                            : readOnly
                            ? styles.chipReadOnly
                            : styles.chipDefault,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected
                              ? styles.chipTextSelected
                              : styles.chipTextDefault,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
          </View>
        ))
      )}

      {!readOnly ? (
        <Pressable
          testID={`medication-add-${questionId}`}
          accessibilityRole="button"
          accessibilityLabel="Thêm thuốc"
          onPress={handleAddEntry}
          style={styles.addButton}
        >
          <AppIcon name="plus" size={18} color={theme.colors.primary} />
          <Text style={styles.addButtonText}>Thêm thuốc</Text>
        </Pressable>
      ) : null}

      <View
        testID={`medication-photo-section-${questionId}`}
        style={styles.photoCard}
      >
        <Text style={styles.photoHint}>
          Không nhớ tên thuốc? Chụp ảnh vỏ thuốc hoặc đơn cũ
        </Text>

        <ErrorBanner
          testID={`question-image-error-${questionId}`}
          message={linkError}
          style={styles.errorBannerGap}
        />

        {savedLinks.map(link => (
          <View
            key={link.id}
            testID={`saved-attachment-${questionId}-${link.attachment_id}`}
            style={styles.savedImageCard}
          >
            <Image
              source={{ uri: link.file_url }}
              style={styles.savedThumbnail}
            />
            {!readOnly && onRemoveSavedLink ? (
              <Pressable
                testID={`unlink-attachment-${link.attachment_id}`}
                accessibilityRole="button"
                accessibilityLabel={`Gỡ liên kết ảnh ${link.attachment_id}`}
                onPress={() => onRemoveSavedLink(link.id)}
                style={styles.savedRemoveButton}
              >
                <Text style={styles.savedRemoveText}>Xóa</Text>
              </Pressable>
            ) : null}
          </View>
        ))}

        <MediaPickerStrip
          savedCount={effectiveSavedCount}
          testID={`media-picker-${questionId}`}
          label="Ảnh vỏ thuốc / đơn cũ"
          maxFiles={maxImages ?? undefined}
          disabled={readOnly}
          isOffline={isOffline}
          deferUploadWhenNoRecordId={
            !medicalRecordId?.trim() && !isMockEnabled('media')
          }
          uploadParams={{
            medical_record_id: medicalRecordId?.trim() || undefined,
            question_id: questionId,
            category: 'medication_package',
          }}
          onAttachmentsChange={onAttachmentsChange}
        />
      </View>

      {errorMessage ? (
        <Text
          testID={`question-error-${questionId}`}
          accessibilityRole="alert"
          style={styles.errorText}
        >
          {errorMessage}
        </Text>
      ) : null}
    </View>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    container: {
      gap: theme.spacing.smd,
      marginTop: theme.spacing.xs,
    },
    emptyCard: {
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceSubtle,
      padding: theme.spacing.md,
    },
    emptyText: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    entryCard: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.background,
      padding: theme.spacing.smd,
      gap: theme.spacing.sm,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    cardTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    removeButton: {
      minHeight: theme.touchTarget.min,
      paddingHorizontal: theme.spacing.smd,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: theme.radii.sm,
    },
    removeButtonText: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    fieldsStack: {
      gap: theme.spacing.sm,
    },
    twoColRow: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
    },
    halfField: {
      flex: 1,
    },
    chipGroup: {
      gap: theme.spacing.xs,
    },
    chipGroupLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    chip: {
      minHeight: theme.touchTarget.min,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    chipDefault: {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.inputBackground,
    },
    chipReadOnly: {
      borderColor: theme.colors.borderSubtle,
      backgroundColor: theme.colors.surfaceSubtle,
    },
    chipSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    chipText: {
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    chipTextDefault: {
      color: theme.colors.text,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    chipTextSelected: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    addButton: {
      minHeight: theme.touchTarget.button,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.colors.primaryBorder,
      borderRadius: theme.radii.button,
      backgroundColor: theme.colors.primarySoft,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.spacing.xs,
      paddingHorizontal: theme.spacing.md,
    },
    addButtonText: {
      color: theme.colors.primary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    photoCard: {
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.surfaceSubtle,
      padding: theme.spacing.smd,
      gap: theme.spacing.sm,
    },
    photoHint: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
    errorBannerGap: {
      marginBottom: theme.spacing.xs,
    },
    savedImageCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.sm,
      backgroundColor: theme.colors.background,
      padding: theme.spacing.xs,
    },
    savedThumbnail: {
      width: 120,
      height: 96,
      borderRadius: theme.radii.sm,
    },
    savedRemoveButton: {
      minHeight: theme.touchTarget.min,
      paddingHorizontal: theme.spacing.smd,
      justifyContent: 'center',
      alignItems: 'center',
    },
    savedRemoveText: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    errorText: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
  });
}
