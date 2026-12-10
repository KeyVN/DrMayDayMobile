import React, { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  TemplateQuestion,
} from '../../../contracts/template.contract';
import { ApiError } from '../../../core/api/apiClient';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { DatePickerField } from '../../../core/ui/DatePickerField';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { MediaPickerStrip } from '../../media/components/MediaPickerStrip';
import { templateRepository } from '../api/templateRepository';
import { parseCheckboxValues } from '../engine/answerReducer';
import { getTriggeredImageOptions } from '../engine/formValidator';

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

export interface QuestionItemProps {
  question: TemplateQuestion;
  answer?: DynamicFormAnswerValue;
  readOnly: boolean;
  isOffline: boolean;
  medicalRecordId?: string;
  errorMessage?: string;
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
  onTextChange,
  onRadioSelect,
  onCheckboxToggle,
  onAttachmentsChange,
}: QuestionItemProps): React.JSX.Element {
  const theme = useTheme();
  const [linkError, setLinkError] = useState<string | null>(null);
  const linkIdMapRef = useRef<Map<string, string>>(new Map());
  const attachments = useMemo(
    () => answer?.attachments ?? [],
    [answer?.attachments],
  );

  const triggeredOptions = useMemo(
    () => getTriggeredImageOptions(question, answer),
    [question, answer],
  );

  const showImageSection =
    question.question_type === 'image_upload' ||
    question.allow_image ||
    triggeredOptions.length > 0;

  const activeOptionValue = triggeredOptions[0]?.option_value ?? null;

  const selectedCheckboxValues = useMemo(
    () =>
      question.question_type === 'checkbox'
        ? parseCheckboxValues(answer?.answer_value)
        : [],
    [question.question_type, answer?.answer_value],
  );

  const handleMediaAttachmentsChange = useCallback(
    async (nextAttachments: MediaAttachment[]) => {
      if (
        question.max_images !== undefined &&
        question.max_images !== null &&
        nextAttachments.length > question.max_images
      ) {
        setLinkError(
          `Mã lỗi 1008: Vượt quá số lượng ảnh tối đa (${question.max_images}).`,
        );
        return;
      }

      setLinkError(null);

      // Link newly added attachments via ansimg01
      const currentIds = new Set(attachments.map(a => a.id));
      const nextIds = new Set(nextAttachments.map(a => a.id));

      for (const att of nextAttachments) {
        if (!currentIds.has(att.id) && !linkIdMapRef.current.has(att.id)) {
          try {
            const linked = await templateRepository.linkAnswerImage({
              medical_record_id: medicalRecordId,
              question_id: question.id,
              option_value: activeOptionValue,
              attachment: att,
              max_images: question.max_images,
            });
            linkIdMapRef.current.set(att.id, linked.id);
          } catch (err) {
            const msg =
              err instanceof ApiError
                ? `Mã lỗi ${err.code}: ${err.message}`
                : 'Không thể gắn ảnh vào câu trả lời.';
            setLinkError(msg);
            return;
          }
        }
      }

      // Unlink removed attachments via ansimg04 (preserving physical attachment)
      for (const prev of attachments) {
        if (!nextIds.has(prev.id)) {
          const linkId = linkIdMapRef.current.get(prev.id);
          if (linkId) {
            await templateRepository.unlinkAnswerImage(linkId);
            linkIdMapRef.current.delete(prev.id);
          }
        }
      }

      onAttachmentsChange(question.id, nextAttachments);
    },
    [
      activeOptionValue,
      attachments,
      medicalRecordId,
      onAttachmentsChange,
      question.id,
      question.max_images,
    ],
  );

  const handleUnlinkSingleAttachment = useCallback(
    async (attachmentId: string) => {
      if (readOnly) {
        return;
      }
      const linkId = linkIdMapRef.current.get(attachmentId);
      if (linkId) {
        await templateRepository.unlinkAnswerImage(linkId);
        linkIdMapRef.current.delete(attachmentId);
      }
      onAttachmentsChange(
        question.id,
        attachments.filter(item => item.id !== attachmentId),
      );
    },
    [attachments, onAttachmentsChange, question.id, readOnly],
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

          {errorMessage ? (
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

          <MediaPickerStrip
            testID={`media-picker-${question.id}`}
            label="Ảnh đính kèm câu trả lời"
            maxFiles={question.max_images ?? undefined}
            disabled={readOnly}
            isOffline={isOffline}
            uploadParams={{
              medical_record_id: medicalRecordId,
              question_id: question.id,
              category: activeOptionValue ?? 'dynamic_form',
            }}
            onAttachmentsChange={handleMediaAttachmentsChange}
          />

          {attachments.length > 0 ? (
            <View
              style={{ marginTop: theme.spacing.sm, gap: theme.spacing.xs }}
            >
              {attachments.map(att => (
                <View
                  key={att.id}
                  testID={`linked-attachment-${question.id}-${att.id}`}
                  style={[
                    styles.linkedRow,
                    {
                      borderColor: theme.colors.border,
                      borderRadius: theme.radii.sm,
                      padding: theme.spacing.sm,
                      backgroundColor: theme.colors.background,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.linkedUrl,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.caption,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {att.file_url}
                  </Text>
                  {!readOnly ? (
                    <Pressable
                      testID={`unlink-attachment-${att.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Gỡ liên kết ảnh ${att.id}`}
                      onPress={() => handleUnlinkSingleAttachment(att.id)}
                      style={{ paddingHorizontal: theme.spacing.sm }}
                    >
                      <Text
                        style={[
                          styles.unlinkText,
                          {
                            color: theme.colors.danger,
                            fontSize: theme.typography.caption,
                          },
                        ]}
                      >
                        Gỡ liên kết
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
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
  linkedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  linkedUrl: {
    flex: 1,
  },
  unlinkText: {
    fontWeight: '600',
  },
});
