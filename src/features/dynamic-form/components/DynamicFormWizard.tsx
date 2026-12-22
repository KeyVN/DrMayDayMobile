import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  DynamicFormAnswerValue,
  DynamicFormWizardProps,
} from '../../../contracts/template.contract';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AppIcon,
  LargeButton,
  OfflineBanner,
  StateView,
  StatusBadge,
} from '../../../core/ui';
import {
  KeyboardScrollContext,
  useAutoScrollFocusedInput,
  useKeyboardHeight,
} from '../../../core/ui/useKeyboardAvoidance';
import {
  answerReducer,
  createInitialDynamicFormState,
  stripHiddenAnswers,
  type DynamicFormAction,
} from '../engine/answerReducer';
import { validateForm, validateSection } from '../engine/formValidator';
import {
  buildQuestionsMap,
  filterVisibleSections,
  getVisibleQuestionsForSection,
  isSectionReadOnlyForRole,
} from '../engine/visibilityEngine';
import {
  detectRedAlertMatch,
  OrganThreeTierSection,
  RedAlertBanner,
} from './OrganThreeTierSection';
import { QuestionItem } from './QuestionItem';
import {
  SectionMapSheet,
  type SectionMapItem,
  type SectionMapItemStatus,
} from './SectionMapSheet';

export interface DynamicFormWizardDraftState {
  answers: Record<string, DynamicFormAnswerValue>;
  currentStep?: number;
  updatedAt?: string;
}

export interface DynamicFormWizardComponentProps
  extends DynamicFormWizardProps {
  footerErrorContent?: React.ReactNode;
  initialDraft?: DynamicFormWizardDraftState | null;
  draftUpdatedAt?: string | null;
  draftDebounceMs?: number;
  onDraftSave?: (draft: {
    answers: Record<string, DynamicFormAnswerValue>;
    currentStep: number;
  }) => void;
  onClearDraft?: () => void;
}

const DEFAULT_DRAFT_DEBOUNCE_MS = 400;

function formatDraftTime(iso?: string | null): string | null {
  if (!iso) {
    return null;
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

function isQuestionAnswered(answer?: DynamicFormAnswerValue): boolean {
  if (!answer) {
    return false;
  }
  if (answer.attachments && answer.attachments.length > 0) {
    return true;
  }
  const raw = (answer.answer_text ?? answer.answer_value ?? '').trim();
  return raw.length > 0 && raw !== '[]';
}

/**
 * 4-tier Multi-step Dynamic Form Wizard (SLIDE 11, ADR-0004, ADR-0005).
 * Matches `DynamicFormWizardProps` from `src/contracts/template.contract.ts`.
 */
export function DynamicFormWizard({
  template,
  role,
  medicalRecordId,
  initialAnswers,
  initialDraft,
  draftUpdatedAt,
  draftDebounceMs = DEFAULT_DRAFT_DEBOUNCE_MS,
  readOnly = false,
  allowEditPatientSections = false,
  isSubmitting = false,
  submitLabel = 'Gửi phiếu khám',
  headerContent,
  footerErrorContent,
  disableInnerScroll = false,
  onSubmit,
  onDraftChange,
  onDraftSave,
  onClearDraft,
  onRedAlertTrigger,
}: DynamicFormWizardComponentProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const keyboardHeight = useKeyboardHeight(!disableInnerScroll);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );
  const [footerHeight, setFooterHeight] = useState(0);
  const { onScroll, keyboardScrollValue } = useAutoScrollFocusedInput(
    scrollViewRef,
    keyboardHeight,
    footerHeight,
  );

  const [state, dispatch] = useReducer(
    answerReducer,
    { initialAnswers, initialDraft },
    seed => {
      if (seed.initialAnswers !== undefined) {
        return createInitialDynamicFormState(seed.initialAnswers);
      }
      if (seed.initialDraft?.answers) {
        return { answers: { ...seed.initialDraft.answers } };
      }
      return createInitialDynamicFormState();
    },
  );
  const [stepIndex, setStepIndex] = useState(
    initialDraft?.currentStep && initialDraft.currentStep > 0
      ? Math.floor(initialDraft.currentStep)
      : 0,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isMapOpen, setIsMapOpen] = useState(false);
  const themedStyles = useMemo(() => createMapButtonStyles(theme), [theme]);
  const isDraftDirtyRef = useRef(false);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visibleSections = useMemo(
    () => filterVisibleSections(template.sections, role, state.answers),
    [template.sections, role, state.answers],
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
    ? isSectionReadOnlyForRole(
        currentSection,
        role,
        readOnly,
        allowEditPatientSections,
      )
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

  const clearPendingDraftTimer = useCallback(() => {
    if (draftTimerRef.current) {
      clearTimeout(draftTimerRef.current);
      draftTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!onDraftSave || readOnly || !isDraftDirtyRef.current) {
      return undefined;
    }
    clearPendingDraftTimer();
    draftTimerRef.current = setTimeout(() => {
      draftTimerRef.current = null;
      onDraftSave({ answers: state.answers, currentStep: safeStepIndex });
    }, draftDebounceMs);

    return clearPendingDraftTimer;
  }, [
    clearPendingDraftTimer,
    draftDebounceMs,
    onDraftSave,
    readOnly,
    safeStepIndex,
    state.answers,
  ]);

  useEffect(() => {
    return () => {
      clearPendingDraftTimer();
    };
  }, [clearPendingDraftTimer]);

  const dispatchWithDraft = useCallback(
    (action: DynamicFormAction) => {
      isDraftDirtyRef.current = true;
      dispatch(action);
      if (onDraftChange) {
        const nextState = answerReducer(state, action);
        onDraftChange(stripHiddenAnswers(template, role, nextState.answers));
      }
    },
    [onDraftChange, role, state, template],
  );

  const handleClearDraft = useCallback(() => {
    clearPendingDraftTimer();
    isDraftDirtyRef.current = false;
    dispatch({ type: 'RESET_ANSWERS' });
    setStepIndex(0);
    setErrors({});
    scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
    onClearDraft?.();
  }, [clearPendingDraftTimer, onClearDraft]);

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
      allowEditPatientSections,
    );
    if (!validation.isValid) {
      setErrors(prev => ({ ...prev, ...validation.errors }));
      return;
    }
    isDraftDirtyRef.current = true;
    setStepIndex(
      Math.min(safeStepIndex + 1, Math.max(0, visibleSections.length - 1)),
    );
    scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [
    allowEditPatientSections,
    currentSection,
    questionsById,
    readOnly,
    role,
    safeStepIndex,
    state.answers,
    visibleSections.length,
  ]);

  const handlePreviousStep = useCallback(() => {
    isDraftDirtyRef.current = true;
    setStepIndex(Math.max(0, safeStepIndex - 1));
    scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [safeStepIndex]);

  const handleSelectSection = useCallback(
    (targetIndex: number) => {
      const clamped = Math.min(
        Math.max(0, targetIndex),
        Math.max(0, visibleSections.length - 1),
      );
      if (!readOnly && clamped !== safeStepIndex) {
        isDraftDirtyRef.current = true;
      }
      setStepIndex(clamped);
      scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
    },
    [readOnly, safeStepIndex, visibleSections.length],
  );

  const sectionMapItems = useMemo<SectionMapItem[]>(() => {
    return visibleSections.map((section, index) => {
      let status: SectionMapItemStatus;
      if (index === safeStepIndex) {
        status = 'current';
      } else {
        const secQuestions = getVisibleQuestionsForSection(
          section,
          questionsById,
          state.answers,
        );
        const hasRequired = secQuestions.some(q => q.is_required);
        const validation = validateSection(
          section,
          questionsById,
          state.answers,
          role,
          false,
          true,
        );
        const hasAnyAnswer = secQuestions.some(q =>
          isQuestionAnswered(state.answers[q.id]),
        );
        status =
          validation.isValid && (hasRequired || hasAnyAnswer)
            ? 'completed'
            : 'pending';
      }

      const isPatientReadOnlyForDoctor =
        role === 'doctor' &&
        section.filled_by === 'patient' &&
        !allowEditPatientSections;

      return {
        id: section.id,
        index,
        title: section.title,
        status,
        readOnlyLabel: isPatientReadOnlyForDoctor ? 'Chỉ đọc' : undefined,
      };
    });
  }, [
    allowEditPatientSections,
    questionsById,
    role,
    safeStepIndex,
    state.answers,
    visibleSections,
  ]);

  const handleFormSubmit = useCallback(async () => {
    if (readOnly || isOffline) {
      return;
    }
    const validation = validateForm(
      template,
      state.answers,
      role,
      readOnly,
      allowEditPatientSections,
    );
    if (!validation.isValid) {
      setErrors(validation.errors);
      if (validation.firstInvalidSectionIndex !== null) {
        setStepIndex(validation.firstInvalidSectionIndex);
      }
      return;
    }
    const stripped = stripHiddenAnswers(template, role, state.answers);
    await onSubmit(stripped);
  }, [
    allowEditPatientSections,
    isOffline,
    onSubmit,
    readOnly,
    role,
    state.answers,
    template,
  ]);

  const isEmpty = visibleSections.length === 0 || !currentSection;
  const isFirstStep = safeStepIndex === 0;
  const isLastStep = safeStepIndex >= Math.max(visibleSections.length - 1, 0);
  const progressPercent = `${Math.round(
    ((safeStepIndex + 1) / Math.max(visibleSections.length, 1)) * 100,
  )}%` as const;

  const showPrevButton = !isEmpty && !isFirstStep;
  const showActionButton = !isEmpty && (!isLastStep || !readOnly);
  const showFooter = showPrevButton || showActionButton;
  const showMapButton = !isEmpty && visibleSections.length > 1;
  const formattedDraftTime = formatDraftTime(
    draftUpdatedAt ?? initialDraft?.updatedAt,
  );
  const showDraftBar = !readOnly && Boolean(formattedDraftTime);

  const currentSectionCodeMatch = currentSection
    ? /^([A-Z]\.(\d+))(?:\.\s*|\s+)/.exec(currentSection.title.trim())
    : null;
  const currentSectionCode = currentSectionCodeMatch?.[1] ?? null;
  const currentSectionCodeNumber = currentSectionCodeMatch
    ? Number(currentSectionCodeMatch[2])
    : null;
  const hasStepCodeMismatch =
    currentSectionCode !== null &&
    currentSectionCodeNumber !== null &&
    currentSectionCodeNumber !== safeStepIndex + 1;
  const stepIndicatorText = hasStepCodeMismatch
    ? `Bước ${safeStepIndex + 1} / ${
        visibleSections.length
      } · ${currentSectionCode}`
    : `Bước ${safeStepIndex + 1} / ${visibleSections.length}`;
  const stepIndicatorAccessibilityLabel = hasStepCodeMismatch
    ? `Bước ${safeStepIndex + 1} trên ${
        visibleSections.length
      }, mục ${currentSectionCode}`
    : `Bước ${safeStepIndex + 1} trên ${visibleSections.length}`;

  const fallbackRedAlertMatch = useMemo(() => {
    if (!currentSection || currentSection.layout_variant === 'organ_3tier') {
      return null;
    }
    return detectRedAlertMatch(currentSection, visibleQuestions, state.answers);
  }, [currentSection, state.answers, visibleQuestions]);

  const handleFooterLayout = (event: LayoutChangeEvent) => {
    const nextHeight = Math.round(event.nativeEvent.layout.height);
    setFooterHeight(prev => (prev === nextHeight ? prev : nextHeight));
  };

  const bodyContent = isEmpty ? (
    <>
      {headerContent}
      <StateView
        testID="dynamic-form-empty"
        status="empty"
        emptyTitle="Không có phần câu hỏi phù hợp"
        emptyDescription="Biểu mẫu này chưa có phần câu hỏi dành cho vai trò của bạn."
      />
    </>
  ) : (
    <>
      {headerContent}

      <OfflineBanner
        testID="dynamic-form-offline-banner"
        isOffline={isOffline}
        style={themedStyles.offlineBanner}
      />

      <View style={themedStyles.stepHeader}>
        <View style={styles.stepMetaRow}>
          <Text
            testID="dynamic-form-step-indicator"
            numberOfLines={1}
            accessibilityLabel={stepIndicatorAccessibilityLabel}
            style={themedStyles.stepIndicator}
          >
            {stepIndicatorText}
          </Text>
          {showMapButton ? (
            <Pressable
              testID="dynamic-form-map-btn"
              accessibilityRole="button"
              accessibilityLabel="Mở bản đồ phần câu hỏi"
              onPress={() => setIsMapOpen(true)}
              style={({ pressed }) => [
                themedStyles.mapButton,
                pressed ? themedStyles.mapButtonPressed : null,
              ]}
            >
              <AppIcon name="layers" size={15} color={theme.colors.primary} />
              <Text numberOfLines={1} style={themedStyles.mapButtonLabel}>
                Bản đồ phần
              </Text>
            </Pressable>
          ) : null}
        </View>
        {showDraftBar ? (
          <View style={themedStyles.draftMetaRow}>
            <Text
              testID="dynamic-form-draft-saved-label"
              numberOfLines={1}
              style={themedStyles.draftSavedLabel}
            >
              {`Đã lưu nháp ${formattedDraftTime}`}
            </Text>
            {onClearDraft ? (
              <Pressable
                testID="dynamic-form-clear-draft-btn"
                accessibilityRole="button"
                accessibilityLabel="Xóa nháp làm lại"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={handleClearDraft}
                style={styles.clearDraftButton}
              >
                <Text numberOfLines={1} style={themedStyles.clearDraftLabel}>
                  Xóa nháp làm lại
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <View
          testID="dynamic-form-progress-track"
          style={themedStyles.progressTrack}
        >
          <View
            testID="dynamic-form-progress-fill"
            style={[
              styles.progressFill,
              themedStyles.progressFill,
              { width: progressPercent },
            ]}
          />
        </View>
        <Text
          testID="dynamic-form-section-title"
          numberOfLines={2}
          style={themedStyles.sectionTitle}
        >
          {currentSection.title}
        </Text>
        {currentSection.description ? (
          <Text style={themedStyles.sectionDescription}>
            {currentSection.description}
          </Text>
        ) : null}
        {role === 'doctor' &&
        currentSection.filled_by === 'patient' &&
        !allowEditPatientSections ? (
          <StatusBadge
            testID="dynamic-form-readonly-badge"
            tone="info"
            label="Phần bệnh nhân khai (Chỉ đọc)"
            style={themedStyles.readOnlyBadge}
          />
        ) : null}
      </View>

      {currentSection.layout_variant === 'organ_3tier' ? (
        <OrganThreeTierSection
          section={currentSection}
          questions={visibleQuestions}
          answers={state.answers}
          readOnly={isCurrentSectionReadOnly}
          isOffline={isOffline}
          medicalRecordId={medicalRecordId}
          errors={errors}
          onTextChange={handleTextChange}
          onRadioSelect={handleRadioSelect}
          onCheckboxToggle={handleCheckboxToggle}
          onAttachmentsChange={handleAttachmentsChange}
          onRedAlertTrigger={onRedAlertTrigger}
        />
      ) : (
        <>
          {fallbackRedAlertMatch ? (
            <View style={themedStyles.fallbackRedAlertWrap}>
              <RedAlertBanner
                match={fallbackRedAlertMatch}
                onRedAlertTrigger={onRedAlertTrigger}
              />
            </View>
          ) : null}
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
        </>
      )}
    </>
  );

  const footerNode = showFooter ? (
    <View
      onLayout={disableInnerScroll ? undefined : handleFooterLayout}
      style={[
        disableInnerScroll ? styles.inlineFooter : null,
        {
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
          paddingTop: theme.spacing.sm,
          ...(disableInnerScroll ? null : { paddingBottom: theme.spacing.xs }),
        },
      ]}
    >
      {footerErrorContent ? (
        <View style={{ marginBottom: theme.spacing.sm }}>
          {footerErrorContent}
        </View>
      ) : null}
      <View
        style={[
          styles.footerButtonsRow,
          {
            gap: theme.spacing.sm,
          },
        ]}
      >
        {showPrevButton ? (
          <LargeButton
            testID="dynamic-form-prev-btn"
            label="Quay lại"
            variant="surface"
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
  ) : null;

  const sectionMapNode = showMapButton ? (
    <SectionMapSheet
      visible={isMapOpen}
      items={sectionMapItems}
      onSelect={handleSelectSection}
      onClose={() => setIsMapOpen(false)}
    />
  ) : null;

  if (disableInnerScroll) {
    return (
      <View testID="dynamic-form-wizard" style={styles.inlineContainer}>
        {bodyContent}
        {footerNode}
        {sectionMapNode}
      </View>
    );
  }

  const androidKeyboardBottomPadding =
    Platform.OS === 'android' && keyboardHeight > 0
      ? keyboardHeight + theme.spacing.lg
      : theme.spacing.xl;

  return (
    <View testID="dynamic-form-wizard" style={styles.container}>
      <KeyboardScrollContext.Provider value={keyboardScrollValue}>
        <ScrollView
          ref={scrollViewRef}
          testID="dynamic-form-scroll"
          style={styles.scrollArea}
          showsVerticalScrollIndicator={false}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={
            Platform.OS === 'ios' ? 'interactive' : 'on-drag'
          }
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerStyle={{
            paddingBottom: androidKeyboardBottomPadding,
          }}
        >
          {bodyContent}
        </ScrollView>
      </KeyboardScrollContext.Provider>

      {footerNode}
      {sectionMapNode}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inlineContainer: {
    width: '100%',
  },
  stepHeader: {
    borderBottomWidth: 1,
  },
  stepMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'nowrap',
  },
  clearDraftButton: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  progressFill: {
    height: '100%',
  },
  scrollArea: {
    flex: 1,
  },
  footerButtonsRow: {
    flexDirection: 'row',
  },
  inlineFooter: {
    paddingBottom: 0,
  },
  footerButton: {
    flex: 1,
  },
});

function createMapButtonStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    offlineBanner: {
      marginBottom: theme.spacing.sm,
    },
    stepHeader: {
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
      paddingBottom: theme.spacing.smd,
      marginBottom: theme.spacing.md,
    },
    stepIndicator: {
      flexShrink: 1,
      color: theme.colors.primary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      fontVariant: ['tabular-nums'],
    },
    draftMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.xs,
    },
    draftSavedLabel: {
      flexShrink: 1,
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontVariant: ['tabular-nums'],
    },
    clearDraftLabel: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    progressTrack: {
      height: 7,
      width: '100%',
      overflow: 'hidden',
      backgroundColor: theme.colors.border,
      borderRadius: theme.radii.pill,
      marginTop: theme.spacing.xs,
    },
    progressFill: {
      backgroundColor: theme.colors.primary,
      borderRadius: theme.radii.pill,
    },
    sectionTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
      marginTop: theme.spacing.sm,
    },
    sectionDescription: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xs,
    },
    readOnlyBadge: {
      marginTop: theme.spacing.xs,
    },
    fallbackRedAlertWrap: {
      marginBottom: theme.spacing.md,
    },
    mapButton: {
      flexShrink: 0,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: theme.touchTarget.min,
      paddingHorizontal: theme.spacing.smd,
      gap: theme.spacing.xs,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      borderColor: theme.colors.primaryBorder,
      backgroundColor: theme.colors.primarySoft,
    },
    mapButtonPressed: {
      opacity: 0.85,
    },
    mapButtonLabel: {
      color: theme.colors.primary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
  });
}
