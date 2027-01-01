import React, { useCallback, useMemo, useRef } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  MedicationAdherence,
  MedicationListEntry,
  MedicationResponse,
} from '../../../contracts/template.contract';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideDashedButton,
} from '../../patient-screening/ui';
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
  photoQuestionId?: string;
  value?: string | null;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  maxImages?: number | null;
  savedCount?: number;
  savedLinks?: readonly SavedMedicationAttachment[];
  linkError?: string | null;
  errorMessage?: string;
  isSlideMode?: boolean;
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
  photoQuestionId,
  value,
  readOnly,
  isOffline,
  medicalRecordId,
  maxImages,
  savedCount = 0,
  savedLinks = [],
  linkError = null,
  errorMessage,
  isSlideMode = true,
  onChange,
  onAttachmentsChange,
  onRemoveSavedLink,
}: MedicationListFieldProps): React.JSX.Element {
  const theme = useTheme();
  const doctorOverride = !isSlideMode;
  const doctorStyles = useMemo(
    () =>
      StyleSheet.create({
        entryCard: {
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
        },
        sandInput: {
          backgroundColor: theme.colors.surfaceSubtle,
          borderColor: theme.colors.border,
          borderWidth: 1,
          color: theme.colors.text,
        },
      }),
    [theme],
  );
  const idCounterRef = useRef(1);

  const isUntouched =
    value === undefined || value === null || value.trim() === '';

  const parsedEntries = useMemo(() => {
    const parsed = parseMedicationListEntries(value);
    if (parsed.length > 0) {
      return parsed;
    }
    const trimmed = value?.trim() ?? '';
    if (trimmed && !trimmed.startsWith('[') && !trimmed.startsWith('{')) {
      return [
        {
          id: 'med-1',
          drugName: trimmed,
          dosage: '',
          duration: '',
          adherence: 'unknown' as const,
          response: 'none' as const,
        },
      ];
    }
    return [];
  }, [value]);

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

  const effectivePhotoQuestionId = photoQuestionId ?? questionId;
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
            style={[
              styles.entryCard,
              doctorOverride ? doctorStyles.entryCard : null,
            ]}
          >
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>{`Thuốc ${index + 1}`}</Text>
              {!readOnly ? (
                <Pressable
                  testID={`medication-remove-${questionId}-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa Thuốc ${index + 1}`}
                  onPress={() => handleRemoveEntry(index)}
                  style={({ pressed }) => [
                    styles.removeButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.removeButtonText}>Xoá</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.fieldsStack}>
              <TextInput
                testID={`medication-name-${questionId}-${index}`}
                accessibilityLabel={`Tên thuốc ${index + 1}`}
                editable={!readOnly}
                value={entry.drugName}
                placeholder={readOnly ? 'Chưa khai báo' : 'Tên thuốc...'}
                placeholderTextColor={SLIDE_COLORS.textDisabled}
                onChangeText={text =>
                  handleUpdateEntry(index, 'drugName', text)
                }
                style={[
                  styles.sandInput,
                  doctorOverride ? doctorStyles.sandInput : null,
                  readOnly ? styles.inputDisabled : null,
                ]}
              />

              <View style={styles.twoColRow}>
                <TextInput
                  testID={`medication-dosage-${questionId}-${index}`}
                  accessibilityLabel={`Liều dùng thuốc ${index + 1}`}
                  editable={!readOnly}
                  value={entry.dosage}
                  placeholder={
                    readOnly ? 'Chưa khai báo' : 'Liều (1 viên/ngày)'
                  }
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  onChangeText={text =>
                    handleUpdateEntry(index, 'dosage', text)
                  }
                  style={[
                    styles.sandInput,
                    styles.halfField,
                    readOnly ? styles.inputDisabled : null,
                  ]}
                />
                <TextInput
                  testID={`medication-duration-${questionId}-${index}`}
                  accessibilityLabel={`Thời gian dùng thuốc ${index + 1}`}
                  editable={!readOnly}
                  value={entry.duration}
                  placeholder={
                    readOnly ? 'Chưa khai báo' : 'Thời gian (3 tuần)'
                  }
                  placeholderTextColor={SLIDE_COLORS.textDisabled}
                  onChangeText={text =>
                    handleUpdateEntry(index, 'duration', text)
                  }
                  style={[
                    styles.sandInput,
                    styles.halfField,
                    readOnly ? styles.inputDisabled : null,
                  ]}
                />
              </View>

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
                      style={({ pressed }) => [
                        styles.chipFlex,
                        selected
                          ? styles.chipSelected
                          : readOnly
                          ? styles.chipReadOnly
                          : styles.chipDefault,
                        pressed && !readOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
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
                      style={({ pressed }) => [
                        styles.chipFlex,
                        selected
                          ? styles.chipSelected
                          : readOnly
                          ? styles.chipReadOnly
                          : styles.chipDefault,
                        pressed && !readOnly ? styles.pressed : null,
                      ]}
                    >
                      <Text
                        numberOfLines={1}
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
        ))
      )}

      {!readOnly ? (
        <SlideDashedButton
          testID={`medication-add-${questionId}`}
          label="+ Thêm thuốc"
          tone="ink"
          onPress={handleAddEntry}
        />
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
                <Text style={styles.savedRemoveText}>Xoá</Text>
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
          tone={isSlideMode ? 'ink' : 'default'}
          deferUploadWhenNoRecordId={
            !medicalRecordId?.trim() && !isMockEnabled('media')
          }
          uploadParams={{
            record_id: medicalRecordId?.trim() || undefined,
            medical_record_id: medicalRecordId?.trim() || undefined,
            question_id: effectivePhotoQuestionId,
            category: 'medication_package',
            purpose_category: 'medication_package',
            file_description: `question:${effectivePhotoQuestionId}`,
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

const styles = StyleSheet.create({
  container: {
    gap: 12,
    marginTop: 4,
  },
  emptyCard: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.sand,
    padding: 16,
  },
  emptyText: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  entryCard: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 16,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: {
    color: SLIDE_COLORS.ink,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  removeButton: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  removeButtonText: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  fieldsStack: {
    gap: 8,
  },
  sandInput: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.sand,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.text,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  inputDisabled: {
    opacity: 0.72,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 8,
  },
  halfField: {
    flex: 1,
  },
  chipRow: {
    flexDirection: 'row',
    gap: 8,
  },
  chipFlex: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipDefault: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  chipReadOnly: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
  },
  chipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  chipText: {
    fontSize: 12,
    lineHeight: 16,
  },
  chipTextDefault: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  chipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  photoCard: {
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.sand,
    padding: 14,
    gap: 10,
  },
  photoHint: {
    color: SLIDE_COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  errorBannerGap: {
    marginBottom: 4,
  },
  savedImageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.surface,
    padding: 6,
  },
  savedThumbnail: {
    width: 112,
    height: 84,
    borderRadius: 8,
  },
  savedRemoveButton: {
    minHeight: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  savedRemoveText: {
    color: SLIDE_COLORS.danger,
    fontSize: 13,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  errorText: {
    color: SLIDE_COLORS.danger,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  pressed: {
    opacity: 0.84,
  },
});
