import React, { useCallback, useMemo, useReducer, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type { DynamicFormWizardProps } from '../../../contracts/template.contract';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { LargeButton } from '../../../core/ui/LargeButton';
import { OfflineBanner } from '../../../core/ui/OfflineBanner';
import { StateView } from '../../../core/ui/StateView';
import {
  answerReducer,
  createInitialDynamicFormState,
  stripHiddenAnswers,
  type DynamicFormAction,
} from '../engine/answerReducer';
import { validateForm, validateSection } from '../engine/formValidator';
import {
  buildQuestionsMap,
  filterSectionsByRole,
  getVisibleQuestionsForSection,
  isSectionReadOnlyForRole,
} from '../engine/visibilityEngine';
import { QuestionItem } from './QuestionItem';

/**
 * 4-tier Multi-step Dynamic Form Wizard (SLIDE 11, ADR-0004, ADR-0005).
 * Matches `DynamicFormWizardProps` from `src/contracts/template.contract.ts`.
 */
export function DynamicFormWizard({
  template,
  role,
  medicalRecordId,
  initialAnswers,
  readOnly = false,
  isSubmitting = false,
  submitLabel = 'Gửi phiếu khám',
  onSubmit,
  onDraftChange,
}: DynamicFormWizardProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();

  const [state, dispatch] = useReducer(
    answerReducer,
    initialAnswers,
    createInitialDynamicFormState,
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const visibleSections = useMemo(
    () => filterSectionsByRole(template.sections, role),
    [template.sections, role],
  );

  const questionsById = useMemo(
    () => buildQuestionsMap(visibleSections),
    [visibleSections],
  );

  const safeStepIndex = Math.min(
    stepIndex,
    Math.max(0, visibleSections.length - 1),
  );
  const currentSection = visibleSections[safeStepIndex];

  const isCurrentSectionReadOnly = currentSection
    ? isSectionReadOnlyForRole(currentSection, role, readOnly)
    : true;

  const visibleQuestions = useMemo(() => {
    if (!currentSection) {
      return [];
    }
    return getVisibleQuestionsForSection(
      currentSection,
      questionsById,
      state.answers,
    );
  }, [currentSection, questionsById, state.answers]);

  const dispatchWithDraft = useCallback(
    (action: DynamicFormAction) => {
      dispatch(action);
      if (onDraftChange) {
        const nextState = answerReducer(state, action);
        onDraftChange(stripHiddenAnswers(template, role, nextState.answers));
      }
    },
    [onDraftChange, role, state, template],
  );

  const handleTextChange = useCallback(
    (questionId: string, value: string) => {
      setErrors(prev => {
        if (!prev[questionId]) {
          return prev;
        }
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      dispatchWithDraft({ type: 'SET_TEXT_ANSWER', questionId, value });
    },
    [dispatchWithDraft],
  );

  const handleRadioSelect = useCallback(
    (questionId: string, optionId: string | null, optionValue: string) => {
      setErrors(prev => {
        if (!prev[questionId]) {
          return prev;
        }
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      dispatchWithDraft({
        type: 'SET_RADIO_ANSWER',
        questionId,
        optionId,
        optionValue,
      });
    },
    [dispatchWithDraft],
  );

  const handleCheckboxToggle = useCallback(
    (questionId: string, optionValue: string) => {
      setErrors(prev => {
        if (!prev[questionId]) {
          return prev;
        }
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      dispatchWithDraft({
        type: 'TOGGLE_CHECKBOX_ANSWER',
        questionId,
        optionValue,
      });
    },
    [dispatchWithDraft],
  );

  const handleAttachmentsChange = useCallback(
    (questionId: string, attachments: MediaAttachment[]) => {
      setErrors(prev => {
        if (!prev[questionId]) {
          return prev;
        }
        const next = { ...prev };
        delete next[questionId];
        return next;
      });
      dispatchWithDraft({ type: 'SET_ATTACHMENTS', questionId, attachments });
    },
    [dispatchWithDraft],
  );

  const handleNextStep = useCallback(() => {
    if (!currentSection) {
      return;
    }
    const validation = validateSection(
      currentSection,
      questionsById,
      state.answers,
      role,
      readOnly,
    );
    if (!validation.isValid) {
      setErrors(prev => ({ ...prev, ...validation.errors }));
      return;
    }
    setStepIndex(prev => Math.min(prev + 1, visibleSections.length - 1));
  }, [
    currentSection,
    questionsById,
    readOnly,
    role,
    state.answers,
    visibleSections.length,
  ]);

  const handlePreviousStep = useCallback(() => {
    setStepIndex(prev => Math.max(0, prev - 1));
  }, []);

  const handleFormSubmit = useCallback(async () => {
    if (readOnly || isOffline) {
      return;
    }
    const validation = validateForm(template, state.answers, role, readOnly);
    if (!validation.isValid) {
      setErrors(validation.errors);
      if (validation.firstInvalidSectionIndex !== null) {
        setStepIndex(validation.firstInvalidSectionIndex);
      }
      return;
    }
    const stripped = stripHiddenAnswers(template, role, state.answers);
    await onSubmit(stripped);
  }, [isOffline, onSubmit, readOnly, role, state.answers, template]);

  if (visibleSections.length === 0 || !currentSection) {
    return (
      <StateView
        testID="dynamic-form-empty"
        status="empty"
        emptyTitle="Không có phần câu hỏi phù hợp"
        emptyDescription="Biểu mẫu này chưa có phần câu hỏi dành cho vai trò của bạn."
      />
    );
  }

  const isFirstStep = safeStepIndex === 0;
  const isLastStep = safeStepIndex === visibleSections.length - 1;
  const progressPercent = `${Math.round(
    ((safeStepIndex + 1) / visibleSections.length) * 100,
  )}%` as const;

  return (
    <View testID="dynamic-form-wizard" style={styles.container}>
      <OfflineBanner
        testID="dynamic-form-offline-banner"
        isOffline={isOffline}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <View
        style={[
          styles.stepHeader,
          {
            borderBottomColor: theme.colors.borderSubtle,
            paddingBottom: theme.spacing.sm,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <Text
          testID="dynamic-form-step-indicator"
          style={[
            styles.tabularNums,
            {
              color: theme.colors.primary,
              fontSize: theme.typography.caption,
              lineHeight: theme.typography.lineHeight.caption,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          {`Bước ${safeStepIndex + 1} / ${visibleSections.length}`}
        </Text>
        <View
          testID="dynamic-form-progress-track"
          style={[
            styles.progressTrack,
            {
              backgroundColor: theme.colors.surfaceSubtle,
              borderRadius: theme.radii.pill,
              marginTop: theme.spacing.xs,
            },
          ]}
        >
          <View
            testID="dynamic-form-progress-fill"
            style={[
              styles.progressFill,
              {
                width: progressPercent,
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radii.pill,
              },
            ]}
          />
        </View>
        <Text
          testID="dynamic-form-section-title"
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.title,
            lineHeight: theme.typography.lineHeight.title,
            fontWeight: theme.typography.fontWeight.semibold,
            marginTop: theme.spacing.sm,
          }}
        >
          {currentSection.title}
        </Text>
        {currentSection.description ? (
          <Text
            style={{
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
              lineHeight: theme.typography.lineHeight.caption,
              marginTop: theme.spacing.xs,
            }}
          >
            {currentSection.description}
          </Text>
        ) : null}
        {role === 'doctor' && currentSection.filled_by === 'patient' ? (
          <View
            testID="dynamic-form-readonly-badge"
            style={[
              styles.readOnlyBadge,
              {
                backgroundColor: theme.colors.infoSurface,
                borderColor: theme.colors.infoBorder,
                borderRadius: theme.radii.pill,
                marginTop: theme.spacing.xs,
                paddingHorizontal: theme.spacing.sm,
                paddingVertical: theme.spacing.xxs,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.info,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                fontWeight: theme.typography.fontWeight.semibold,
              }}
            >
              Phần bệnh nhân khai (Chỉ đọc)
            </Text>
          </View>
        ) : null}
      </View>

      <ScrollView
        style={styles.scrollArea}
        nestedScrollEnabled
        contentContainerStyle={{ paddingBottom: theme.spacing.xl }}
      >
        {visibleQuestions.map(question => (
          <QuestionItem
            key={question.id}
            question={question}
            answer={state.answers[question.id]}
            readOnly={isCurrentSectionReadOnly}
            isOffline={isOffline}
            medicalRecordId={medicalRecordId}
            errorMessage={errors[question.id]}
            onTextChange={handleTextChange}
            onRadioSelect={handleRadioSelect}
            onCheckboxToggle={handleCheckboxToggle}
            onAttachmentsChange={handleAttachmentsChange}
          />
        ))}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            gap: theme.spacing.sm,
            paddingTop: theme.spacing.sm,
            borderTopColor: theme.colors.borderSubtle,
          },
        ]}
      >
        {!isFirstStep ? (
          <LargeButton
            testID="dynamic-form-prev-btn"
            label="Quay lại"
            variant="outline"
            onPress={handlePreviousStep}
            style={styles.footerButton}
          />
        ) : null}

        {!isLastStep ? (
          <LargeButton
            testID="dynamic-form-next-btn"
            label="Tiếp theo"
            variant="primary"
            onPress={handleNextStep}
            style={styles.footerButton}
          />
        ) : !readOnly ? (
          <LargeButton
            testID="dynamic-form-submit-btn"
            label={submitLabel}
            variant="primary"
            loading={isSubmitting}
            disabled={isOffline || isSubmitting}
            onPress={handleFormSubmit}
            style={styles.footerButton}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  stepHeader: {
    borderBottomWidth: 1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 4,
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  readOnlyBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
  },
  scrollArea: {
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  footerButton: {
    flex: 1,
  },
});
