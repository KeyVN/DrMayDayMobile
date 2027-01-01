import React, {
  useCallback,
  useMemo,
  useRef,
  useState,
  useEffect,
} from 'react';
import { Pressable, StyleSheet, Text, View, Image } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  TemplateQuestion,
} from '../../../contracts/template.contract';
import { ApiError } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { DatePickerField } from '../../../core/ui/DatePickerField';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import {
  templateRepository,
  type AnswerImageLink,
} from '../api/templateRepository';
import { parseCheckboxValues } from '../engine/answerReducer';
import { getTriggeredImageOptions } from '../engine/formValidator';
import { MatrixCardField } from './MatrixCardField';
import { MedicationListField } from './MedicationListField';

const EXAMPLE_HINT_PATTERN = /^(?:ví\s*dụ|vd)(?:[\s:.\-–—]|$)/i;

/**
 * Strips backend-supplied example hints ("Ví dụ: ...", "VD: ...") so forms
 * only show concise field labels and truly necessary guidance.
 */
export function sanitizeExampleHint(text?: string | null): string | undefined {
  if (typeof text !== 'string') {
    return undefined;
  }
  const trimmed = text.trim();
  if (!trimmed || EXAMPLE_HINT_PATTERN.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

export function resolveQuestionPhotoPurpose(
  question: TemplateQuestion,
): string {
  const id = question.id ?? '';
  const text = question.question_text ?? '';
  if (/(?:phu_mach|angio|man_b4)/i.test(id) || /phù\s*mạch/i.test(text)) {
    return 'phu_mach';
  }
  if (
    /(?:thuoc|med|man_b6|cap_a7)/i.test(id) ||
    /vỏ\s*thuốc|đơn\s*thuốc/i.test(text)
  ) {
    return 'medication_package';
  }
  if (
    /(?:san_phu|wheal|man_b3|cap_a1|cap_a2)/i.test(id) ||
    /sẩn\s*phù|tổn\s*thương/i.test(text)
  ) {
    return 'san_phu';
  }
  return 'dynamic_form';
}

export interface QuestionItemProps {
  question: TemplateQuestion;
  answer?: DynamicFormAnswerValue;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  errorMessage?: string;
  isSlideMode?: boolean;
  onTextChange: (questionId: string, value: string) => void;
  onRadioSelect: (
    questionId: string,
    optionId: string | null,
    optionValue: string,
  ) => void;
  onCheckboxToggle: (questionId: string, optionValue: string) => void;
  onAttachmentsChange: (
    questionId: string,
    attachments: MediaAttachment[],
  ) => void;
}

function QuestionItemComponent({
  question,
  answer,
  readOnly,
  isOffline,
  medicalRecordId,
  errorMessage,
  isSlideMode = false,
  onTextChange,
  onRadioSelect,
  onCheckboxToggle,
  onAttachmentsChange,
}: QuestionItemProps): React.JSX.Element {
  const theme = useTheme();
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkIdMapRef = useRef<Map<string, string>>(new Map());

  const triggeredOptions = useMemo(
    () => getTriggeredImageOptions(question, answer),
    [question, answer],
  );

  const normalizedRecordId =
    typeof medicalRecordId === 'string' && medicalRecordId.trim().length > 0
      ? medicalRecordId.trim()
      : undefined;

  const isMedicationList =
    question.question_type === 'medication_list' ||
    question.question_type === 'repeatable_list';
  const isMatrixCards = question.question_type === 'matrix_cards';

  const shouldShowImagePicker =
    isMedicationList ||
    question.question_type === 'image_upload' ||
    question.allow_image ||
    triggeredOptions.length > 0;

  const shouldLoadSavedImages =
    shouldShowImagePicker && Boolean(normalizedRecordId);

  const showImageSection = !isMedicationList && shouldShowImagePicker;

  const activeOptionValue = triggeredOptions[0]?.option_value ?? null;

  const selectedCheckboxValues = useMemo(
    () =>
      question.question_type === 'checkbox'
        ? parseCheckboxValues(answer?.answer_value)
        : [],
    [question.question_type, answer?.answer_value],
  );

  const syncRef = useRef<Promise<void>>(Promise.resolve());
  const [savedLinks, setSavedLinks] = useState<AnswerImageLink[]>([]);
  const savedRef = useRef<AnswerImageLink[]>([]);
  const newRef = useRef<MediaAttachment[]>([]);
  const changeRef = useRef(onAttachmentsChange);
  changeRef.current = onAttachmentsChange;

  const publish = useCallback(() => {
    changeRef.current(question.id, [
      ...savedRef.current.map(l => l.attachment),
      ...newRef.current,
    ]);
  }, [question.id]);

  useEffect(() => {
    newRef.current = [];
    savedRef.current = [];
    setSavedLinks([]);
    setLinkError(null);
    linkIdMapRef.current.clear();
  }, [normalizedRecordId, question.id]);

  // Nạp ảnh đã lưu
  useEffect(() => {
    if (!shouldLoadSavedImages || !normalizedRecordId) {
      return;
    }
    let active = true;
    templateRepository
      .getAnswerImages({
        question_id: question.id,
        medical_record_id: normalizedRecordId,
      })
      .then(links => {
        if (!active) {
          return;
        }
        const old = links.filter(
          l =>
            l.medical_record_id === normalizedRecordId &&
            !linkIdMapRef.current.has(l.attachment_id),
        );
        savedRef.current = old;
        setSavedLinks(old);
        if (old.length > 0) {
          publish();
        }
      })
      .catch(() => {
        if (!active) {
          return;
        }
        setLinkError('Không thể tải ảnh đã lưu.');
      });
    return () => {
      active = false;
    };
  }, [normalizedRecordId, question.id, shouldLoadSavedImages, publish]);

  const removeSaved = useCallback(
    async (linkId: string) => {
      try {
        await templateRepository.unlinkAnswerImage(linkId);
        savedRef.current = savedRef.current.filter(l => l.id !== linkId);
        setSavedLinks(savedRef.current);
        setLinkError(null);
        publish();
      } catch {
        setLinkError('Không thể xóa ảnh.');
      }
    },
    [publish],
  );

  const handleMediaAttachmentsChange = useCallback(
    (nextAttachments: MediaAttachment[]) => {
      syncRef.current = syncRef.current.then(async () => {
        try {
          if (
            question.max_images !== undefined &&
            question.max_images !== null &&
            savedRef.current.length + nextAttachments.length >
              question.max_images
          ) {
            setLinkError(
              `Vượt quá số lượng ảnh tối đa (${question.max_images}).`,
            );
            return;
          }

          setLinkError(null);

          const nextIds = new Set(nextAttachments.map(a => a.id));

          for (const [attId, linkId] of Array.from(linkIdMapRef.current)) {
            if (!nextIds.has(attId)) {
              await templateRepository.unlinkAnswerImage(linkId);
              linkIdMapRef.current.delete(attId);
            }
          }

          for (const att of nextAttachments) {
            if (!linkIdMapRef.current.has(att.id)) {
              const linked = await templateRepository.linkAnswerImage({
                medical_record_id: medicalRecordId,
                question_id: question.id,
                option_value: activeOptionValue,
                attachment: att,
                max_images: question.max_images,
              });
              linkIdMapRef.current.set(att.id, linked.id);
            }
          }

          newRef.current = nextAttachments;
          publish();
        } catch (err) {
          setLinkError(
            err instanceof ApiError
              ? err.message
              : 'Không thể cập nhật ảnh của câu trả lời.',
          );
        }
      });
    },
    [
      activeOptionValue,
      medicalRecordId,
      publish,
      question.id,
      question.max_images,
    ],
  );

  const sortedOptions = useMemo(
    () =>
      [...(question.options ?? [])].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      ),
    [question.options],
  );

  const displayLabel = question.is_required
    ? `${question.question_text}\u00A0*`
    : question.question_text;

  const isTextOrNumber =
    question.question_type === 'text' || question.question_type === 'number';
  const isDate = question.question_type === 'date';

  const cleanPlaceholder = sanitizeExampleHint(question.placeholder);
  const cleanHelpText = sanitizeExampleHint(question.help_text);

  return (
    <View
      testID={`question-card-${question.id}`}
      style={[
        styles.card,
        styles.cardPad,
        {
          backgroundColor: theme.colors.surface,
          borderColor: errorMessage
            ? theme.colors.dangerBorder
            : theme.colors.border,
          borderRadius: theme.radii.card,
        },
      ]}
    >
      {isDate ? (
        <DatePickerField
          testID={`question-input-${question.id}`}
          label={displayLabel}
          accessibilityLabel={question.question_text}
          editable={!readOnly}
          clearable={!question.is_required}
          value={answer?.answer_text ?? answer?.answer_value ?? ''}
          placeholder={
            readOnly ? 'Chưa khai báo' : cleanPlaceholder ?? 'Chọn ngày'
          }
          helperText={readOnly ? undefined : cleanHelpText}
          errorMessage={errorMessage}
          onChange={val => onTextChange(question.id, val)}
        />
      ) : isTextOrNumber ? (
        <FormField
          testID={`question-input-${question.id}`}
          label={displayLabel}
          accessibilityLabel={question.question_text}
          required={false}
          editable={!readOnly}
          value={answer?.answer_text ?? answer?.answer_value ?? ''}
          placeholder={readOnly ? 'Chưa khai báo' : cleanPlaceholder}
          helperText={readOnly ? undefined : cleanHelpText}
          errorMessage={errorMessage}
          keyboardType={
            question.question_type === 'number' ? 'numeric' : 'default'
          }
          style={
            question.question_type === 'number' ? styles.tabularNums : undefined
          }
          onChangeText={text => onTextChange(question.id, text)}
        />
      ) : (
        <View>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.label,
              lineHeight: theme.typography.lineHeight.label,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
              marginBottom: theme.spacing.xs,
            }}
          >
            {displayLabel}
          </Text>

          {cleanHelpText && !readOnly ? (
            <Text
              testID={`question-help-${question.id}`}
              style={{
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                fontFamily: theme.typography.fontFamily.regular,
                marginBottom: theme.spacing.sm,
              }}
            >
              {cleanHelpText}
            </Text>
          ) : null}

          {question.question_type === 'radio' ? (
            <View
              style={{ gap: theme.spacing.xs, marginTop: theme.spacing.xs }}
            >
              {sortedOptions.map(opt => {
                const selected = answer?.answer_value === opt.option_value;
                return (
                  <Pressable
                    key={opt.id}
                    testID={`question-${question.id}-option-${opt.option_value}`}
                    disabled={readOnly}
                    accessibilityRole="radio"
                    accessibilityState={{ selected, disabled: readOnly }}
                    onPress={() =>
                      onRadioSelect(question.id, opt.id, opt.option_value)
                    }
                    style={[
                      styles.optionRow,
                      {
                        minHeight: theme.touchTarget.button,
                        borderColor: selected
                          ? theme.colors.primary
                          : readOnly
                          ? theme.colors.borderSubtle
                          : theme.colors.border,
                        backgroundColor: selected
                          ? theme.colors.primarySoft
                          : readOnly
                          ? theme.colors.surfaceSubtle
                          : theme.colors.inputBackground,
                        borderRadius: theme.radii.md,
                        paddingHorizontal: theme.spacing.md,
                        paddingVertical: theme.spacing.sm,
                        gap: theme.spacing.smd,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.radioOuter,
                        {
                          borderColor: selected
                            ? theme.colors.primary
                            : theme.colors.border,
                          backgroundColor: theme.colors.surface,
                        },
                      ]}
                    >
                      {selected ? (
                        <View
                          style={[
                            styles.radioInner,
                            { backgroundColor: theme.colors.primary },
                          ]}
                        />
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.optionTextWrap,
                        {
                          color: selected
                            ? theme.colors.primary
                            : theme.colors.text,
                          fontSize: theme.typography.body,
                          lineHeight: theme.typography.lineHeight.body,
                          fontFamily: selected
                            ? theme.typography.fontFamily.bold
                            : theme.typography.fontFamily.regular,
                          fontWeight: selected
                            ? theme.typography.fontWeight.bold
                            : theme.typography.fontWeight.regular,
                        },
                      ]}
                    >
                      {opt.option_label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {question.question_type === 'checkbox' ? (
            <View
              style={{ gap: theme.spacing.xs, marginTop: theme.spacing.xs }}
            >
              {sortedOptions.map(opt => {
                const checked = selectedCheckboxValues.includes(
                  opt.option_value,
                );
                return (
                  <Pressable
                    key={opt.id}
                    testID={`question-${question.id}-option-${opt.option_value}`}
                    disabled={readOnly}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked, disabled: readOnly }}
                    onPress={() =>
                      onCheckboxToggle(question.id, opt.option_value)
                    }
                    style={[
                      styles.optionRow,
                      {
                        minHeight: theme.touchTarget.button,
                        borderColor: checked
                          ? theme.colors.primary
                          : readOnly
                          ? theme.colors.borderSubtle
                          : theme.colors.border,
                        backgroundColor: checked
                          ? theme.colors.primarySoft
                          : readOnly
                          ? theme.colors.surfaceSubtle
                          : theme.colors.inputBackground,
                        borderRadius: theme.radii.md,
                        paddingHorizontal: theme.spacing.md,
                        paddingVertical: theme.spacing.sm,
                        gap: theme.spacing.smd,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.checkboxBox,
                        {
                          borderColor: checked
                            ? theme.colors.primary
                            : theme.colors.border,
                          backgroundColor: checked
                            ? theme.colors.primary
                            : theme.colors.surface,
                        },
                      ]}
                    >
                      {checked ? (
                        <Svg
                          width={12}
                          height={12}
                          viewBox="0 0 24 24"
                          fill="none"
                        >
                          <Polyline
                            points="20 6 9 17 4 12"
                            stroke={theme.colors.onPrimary}
                            strokeWidth={3}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      ) : null}
                    </View>
                    <Text
                      style={[
                        styles.optionTextWrap,
                        {
                          color: checked
                            ? theme.colors.primary
                            : theme.colors.text,
                          fontSize: theme.typography.body,
                          lineHeight: theme.typography.lineHeight.body,
                          fontFamily: checked
                            ? theme.typography.fontFamily.bold
                            : theme.typography.fontFamily.regular,
                          fontWeight: checked
                            ? theme.typography.fontWeight.bold
                            : theme.typography.fontWeight.regular,
                        },
                      ]}
                    >
                      {opt.option_label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {isMedicationList ? (
            <MedicationListField
              questionId={question.id}
              value={answer?.answer_value ?? answer?.answer_text}
              readOnly={readOnly}
              isOffline={isOffline}
              medicalRecordId={medicalRecordId}
              maxImages={question.max_images}
              savedCount={savedLinks.length}
              savedLinks={savedLinks.map(link => ({
                id: link.id,
                attachment_id: link.attachment_id,
                file_url: link.attachment.file_url,
              }))}
              linkError={linkError}
              errorMessage={errorMessage}
              onChange={serialized => onTextChange(question.id, serialized)}
              onAttachmentsChange={handleMediaAttachmentsChange}
              onRemoveSavedLink={removeSaved}
              isSlideMode={isSlideMode}
            />
          ) : null}

          {isMatrixCards ? (
            <MatrixCardField
              questionId={question.id}
              value={answer?.answer_value ?? answer?.answer_text}
              readOnly={readOnly}
              errorMessage={errorMessage}
              onChange={serialized => onTextChange(question.id, serialized)}
              isSlideMode={isSlideMode}
            />
          ) : null}

          {errorMessage && !isMedicationList && !isMatrixCards ? (
            <Text
              testID={`question-error-${question.id}`}
              accessibilityRole="alert"
              style={{
                color: theme.colors.danger,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                fontFamily: theme.typography.fontFamily.medium,
                fontWeight: theme.typography.fontWeight.medium,
                marginTop: theme.spacing.xs,
              }}
            >
              {errorMessage}
            </Text>
          ) : null}
        </View>
      )}

      {showImageSection ? (
        <View
          testID={`question-image-upload-${question.id}`}
          style={{ marginTop: theme.spacing.md }}
        >
          {triggeredOptions.length > 0 ? (
            <Text
              testID={`question-trigger-hint-${question.id}`}
              style={[
                styles.triggerHint,
                {
                  color: theme.colors.primary,
                  fontSize: theme.typography.caption,
                  marginBottom: theme.spacing.xs,
                },
              ]}
            >
              {`Yêu cầu ảnh cho lựa chọn: ${triggeredOptions
                .map(opt => opt.option_label)
                .join(', ')}`}
            </Text>
          ) : null}

          <ErrorBanner
            testID={`question-image-error-${question.id}`}
            message={linkError}
            style={{ marginBottom: theme.spacing.sm }}
          />
          {savedLinks.map(link => (
            <View
              key={link.id}
              testID={`saved-attachment-${question.id}-${link.attachment_id}`}
              style={[
                styles.savedImageCard,
                {
                  marginBottom: theme.spacing.sm,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.sm,
                  backgroundColor: theme.colors.background,
                  padding: theme.spacing.xs,
                },
              ]}
            >
              <Image
                source={{ uri: link.attachment.file_url }}
                style={[
                  styles.savedThumbnail,
                  { borderRadius: theme.radii.sm },
                ]}
              />
              {!readOnly ? (
                <Pressable
                  testID={`unlink-attachment-${link.attachment_id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Gỡ liên kết ảnh ${link.attachment_id}`}
                  onPress={() => removeSaved(link.id)}
                  style={styles.savedRemoveButton}
                >
                  <Text
                    style={[
                      styles.savedRemoveText,
                      {
                        color: theme.colors.danger,
                        fontSize: theme.typography.caption,
                      },
                    ]}
                  >
                    Xóa
                  </Text>
                </Pressable>
              ) : null}
            </View>
          ))}
          <MediaPickerStrip
            savedCount={savedLinks.length}
            testID={`media-picker-${question.id}`}
            label="Ảnh đính kèm câu trả lời"
            maxFiles={question.max_images ?? undefined}
            disabled={readOnly}
            isOffline={isOffline}
            deferUploadWhenNoRecordId={
              !normalizedRecordId && !isMockEnabled('media')
            }
            uploadParams={{
              record_id: normalizedRecordId,
              medical_record_id: normalizedRecordId,
              question_id: question.id,
              purpose_category: resolveQuestionPhotoPurpose(question),
              file_description: `question:${question.id}`,
              category:
                activeOptionValue ?? resolveQuestionPhotoPurpose(question),
            }}
            onAttachmentsChange={handleMediaAttachmentsChange}
          />
        </View>
      ) : null}
    </View>
  );
}

export const QuestionItem = React.memo(QuestionItemComponent);

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  cardPad: {
    padding: 15,
    marginBottom: 10,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  checkboxBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTextWrap: {
    flex: 1,
  },
  triggerHint: {
    fontWeight: '600',
  },
  savedImageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  savedThumbnail: {
    width: 120,
    height: 96,
  },
  savedRemoveButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  savedRemoveText: {
    fontWeight: '600',
  },
});
