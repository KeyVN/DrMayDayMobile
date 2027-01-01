import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  BackHandler,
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
  resolveSlideToneForTemplate,
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlidePillBadge,
  SlideSectionMapView,
} from '../../patient-screening/ui';
import {
  answerReducer,
  createInitialDynamicFormState,
  stripHiddenAnswers,
  type DynamicFormAction,
} from '../engine/answerReducer';
import {
  validateForm,
  validateQuestion,
  validateSection,
} from '../engine/formValidator';
import {
  buildQuestionsMap,
  filterSectionsByRole,
  filterVisibleSections,
  getVisibleQuestionsForSection,
  isRedundantAppScreeningSection,
  isSectionReadOnlyForRole,
} from '../engine/visibilityEngine';

export { isRedundantAppScreeningSection };
import { AcuteSlideSectionRenderer } from './AcuteSlideSectionRenderer';
import {
  CHRONIC_B3_SUBSTEP_QUESTION_IDS,
  CHRONIC_B4_SUBSTEP_QUESTION_IDS,
  ChronicSlideSectionRenderer,
  getChronicSubStepCount,
} from './ChronicSlideSectionRenderer';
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
  /** Patient-only Slide visual tone override ('teal' for Acute A, 'ink' for Chronic B). */
  slideTone?: 'teal' | 'ink';
  /** Enables Slide Mode for patient role (defaults to true). Ignored for doctor role. */
  useSlideMode?: boolean;
  /** Question IDs that were actually prefilled from Step 3 (CR-6 guard for B.7 highlight). */
  prefilledQuestionIds?: readonly string[];
  /** Open the full-screen SlideSectionMapView (A.map / B.map) immediately on mount. */
  initialMapOpen?: boolean;
  onDraftSave?: (draft: {
    answers: Record<string, DynamicFormAnswerValue>;
    currentStep: number;
  }) => void;
  onClearDraft?: () => void;
  /** Optional handler invoked when tapping back from step 0 on A.1 / B.1 split footer. */
  onExitBack?: () => void;
  /** Optional focus guard so hardware back only intercepts when the hosting screen is focused. */
  onShouldHandleHardwareBack?: () => boolean;
}

const SLIDE_EYEBROW_LABELS: Record<string, string> = {
  'A.1': 'A.1 THỜI GIAN DIỄN BIẾN',
  'A.2': 'A.2 DA · 1 / 3',
  'A.3': 'A.3 HÔ HẤP',
  'A.4': 'A.4 TUẦN HOÀN',
  'A.5': 'A.5 TIÊU HOÁ',
  'A.6': 'A.6 NHIỄM TRÙNG GẦN ĐÂY',
  'A.7': 'A.7 ĐIỀU TRỊ ĐÃ DÙNG',
  'A.8': 'A.8 TIỀN SỬ BẢN THÂN',
  'A.9': 'A.9 TIỀN SỬ GIA ĐÌNH',
  'B.1': 'B.1 CHẨN ĐOÁN TRƯỚC ĐÓ',
  'B.2': 'B.2 THỜI GIAN & BIỂU HIỆN',
  'B.5': 'B.5 CÁC ĐỢT TRƯỚC ĐÂY',
  'B.6': 'B.6 THUỐC ĐÃ DÙNG',
  'B.7': 'B.7 TIỀN SỬ BẢN THÂN',
  'B.8': 'B.8 TIỀN SỬ GIA ĐÌNH',
  'B.9': 'B.9 TUÂN THỦ & ĐÁP ỨNG',
  'B.10': 'B.10 ẢNH THEO DÕI TÁI KHÁM',
};

const BRANCH_SECTION_CODE_RE = /^[AB]\.(?:[1-9]|10)$/;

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
  slideTone,
  useSlideMode = true,
  prefilledQuestionIds,
  initialMapOpen = false,
  onSubmit,
  onDraftChange,
  onDraftSave,
  onClearDraft,
  onExitBack,
  onShouldHandleHardwareBack,
  onRedAlertTrigger,
}: DynamicFormWizardComponentProps): React.JSX.Element {
  const theme = useTheme();
  const isSlideMode = role === 'patient' && useSlideMode;
  const resolvedSlideTone: 'teal' | 'ink' =
    slideTone ?? resolveSlideToneForTemplate(template);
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
  const [subStepIndex, setSubStepIndex] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isMapOpen, setIsMapOpen] = useState(
    Boolean(initialMapOpen && isSlideMode),
  );
  const themedStyles = useMemo(() => createMapButtonStyles(theme), [theme]);
  const isDraftDirtyRef = useRef(false);
  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visibleSections = useMemo(() => {
    let filtered = filterVisibleSections(
      template.sections,
      role,
      state.answers,
    );
    if (role === 'patient' && isSlideMode) {
      const withoutAppScreening = filtered.filter(
        sec => !isRedundantAppScreeningSection(sec),
      );
      if (withoutAppScreening.length > 0) {
        filtered = withoutAppScreening;
      }
    }
    if (isSlideMode && resolvedSlideTone === 'teal') {
      const withoutRedundantA0 = filtered.filter(sec => {
        const isA0 = /^A\.0(?:\.|\s|$)/i.test(sec.title.trim());
        const onlyLabel =
          sec.questions.length > 0 &&
          sec.questions.every(q => q.question_type === 'label');
        return !(isA0 && onlyLabel);
      });
      if (withoutRedundantA0.length > 0) {
        return withoutRedundantA0;
      }
    }
    return filtered;
  }, [isSlideMode, resolvedSlideTone, role, state.answers, template.sections]);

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

  const currentSectionCodeMatch = currentSection
    ? /^([A-Z]\.(\d+))(?:\.\s*|\s+)/.exec(currentSection.title.trim())
    : null;
  const currentSectionCode = currentSectionCodeMatch?.[1] ?? null;
  const currentSectionCodeNumber = currentSectionCodeMatch
    ? Number(currentSectionCodeMatch[2])
    : null;
  const isBranchSlideSection = Boolean(
    isSlideMode &&
      currentSectionCode &&
      BRANCH_SECTION_CODE_RE.test(currentSectionCode),
  );
  const subStepCount =
    isSlideMode && resolvedSlideTone === 'ink' && currentSection
      ? getChronicSubStepCount(currentSection)
      : 1;
  const safeSubStepIndex = Math.min(
    Math.max(0, subStepIndex),
    Math.max(0, subStepCount - 1),
  );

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
    setSubStepIndex(0);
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
    if (subStepCount > 1 && safeSubStepIndex < subStepCount - 1) {
      if (!isCurrentSectionReadOnly) {
        const subStepIds =
          currentSection.id === 'cb-sec-b3'
            ? CHRONIC_B3_SUBSTEP_QUESTION_IDS[safeSubStepIndex] ?? []
            : currentSection.id === 'cb-sec-b4'
            ? CHRONIC_B4_SUBSTEP_QUESTION_IDS[safeSubStepIndex] ?? []
            : [];
        const subIdSet = new Set<string>(subStepIds);
        const subErrors: Record<string, string> = {};
        const hasThroat =
          currentSection.id === 'cb-sec-b4' &&
          (state.answers['cb-b4-locations']?.answer_value ?? '').includes(
            'throat_larynx',
          );
        for (const question of visibleQuestions) {
          if (!subIdSet.has(question.id)) {
            continue;
          }
          if (question.id === 'cb-b4-airway-symptoms' && !hasThroat) {
            continue;
          }
          const result = validateQuestion(question, state.answers[question.id]);
          if (!result.valid && result.message) {
            subErrors[question.id] = result.message;
          }
        }
        if (Object.keys(subErrors).length > 0) {
          setErrors(prev => ({ ...prev, ...subErrors }));
          return;
        }
      }
      setSubStepIndex(safeSubStepIndex + 1);
      scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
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
      // On B.4 final sub-step, skip hidden airway requirement if throat_larynx isn't checked
      const filteredErrors = { ...validation.errors };
      if (
        isSlideMode &&
        currentSection.id === 'cb-sec-b4' &&
        !(state.answers['cb-b4-locations']?.answer_value ?? '').includes(
          'throat_larynx',
        )
      ) {
        delete filteredErrors['cb-b4-airway-symptoms'];
      }
      if (Object.keys(filteredErrors).length > 0) {
        setErrors(prev => ({ ...prev, ...filteredErrors }));
        return;
      }
    }
    isDraftDirtyRef.current = true;
    setStepIndex(
      Math.min(safeStepIndex + 1, Math.max(0, visibleSections.length - 1)),
    );
    setSubStepIndex(0);
    scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [
    allowEditPatientSections,
    currentSection,
    isCurrentSectionReadOnly,
    isSlideMode,
    questionsById,
    readOnly,
    role,
    safeStepIndex,
    safeSubStepIndex,
    state.answers,
    subStepCount,
    visibleQuestions,
    visibleSections.length,
  ]);

  const handlePreviousStep = useCallback(() => {
    if (safeSubStepIndex > 0) {
      setSubStepIndex(safeSubStepIndex - 1);
      scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
      return;
    }
    if (safeStepIndex === 0 && onExitBack) {
      onExitBack();
      return;
    }
    isDraftDirtyRef.current = true;
    setStepIndex(Math.max(0, safeStepIndex - 1));
    setSubStepIndex(0);
    scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [onExitBack, safeStepIndex, safeSubStepIndex]);

  useEffect(() => {
    if (!isSlideMode || disableInnerScroll) {
      return undefined;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (onShouldHandleHardwareBack && !onShouldHandleHardwareBack()) {
        return false;
      }
      if (isMapOpen) {
        setIsMapOpen(false);
        return true;
      }
      if (safeSubStepIndex > 0 || safeStepIndex > 0) {
        handlePreviousStep();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    disableInnerScroll,
    handlePreviousStep,
    isMapOpen,
    isSlideMode,
    onShouldHandleHardwareBack,
    safeStepIndex,
    safeSubStepIndex,
  ]);

  const handleSelectSection = useCallback(
    (targetIndex: number) => {
      if (targetIndex < 0) {
        return;
      }
      const clamped = Math.min(
        Math.max(0, targetIndex),
        Math.max(0, visibleSections.length - 1),
      );
      if (!readOnly && clamped !== safeStepIndex) {
        isDraftDirtyRef.current = true;
      }
      setStepIndex(clamped);
      setSubStepIndex(0);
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
    const filterOptions = {
      excludeRedundantAppScreening: role === 'patient' && isSlideMode,
    };
    const validation = validateForm(
      template,
      state.answers,
      role,
      readOnly,
      allowEditPatientSections,
      filterOptions,
    );
    if (!validation.isValid) {
      const filteredErrors = { ...validation.errors };
      const hasThroat = (
        state.answers['cb-b4-locations']?.answer_value ?? ''
      ).includes('throat_larynx');
      if (!hasThroat) {
        delete filteredErrors['cb-b4-airway-symptoms'];
      }
      const remainingErrorIds = Object.keys(filteredErrors);
      if (remainingErrorIds.length > 0) {
        setErrors(filteredErrors);
        const rawInvalidIndex =
          validation.firstInvalidSectionIndex !== null
            ? validation.firstInvalidSectionIndex
            : safeStepIndex;
        const firstSectionIdx = Math.min(
          Math.max(0, rawInvalidIndex),
          Math.max(0, visibleSections.length - 1),
        );
        const targetSection = visibleSections[firstSectionIdx];
        let targetSubStep = 0;
        if (targetSection?.id === 'cb-sec-b3') {
          const foundIdx = CHRONIC_B3_SUBSTEP_QUESTION_IDS.findIndex(ids =>
            ids.some(id => remainingErrorIds.includes(id)),
          );
          targetSubStep = foundIdx >= 0 ? foundIdx : 0;
        } else if (targetSection?.id === 'cb-sec-b4') {
          const foundIdx = CHRONIC_B4_SUBSTEP_QUESTION_IDS.findIndex(ids =>
            ids.some(id => remainingErrorIds.includes(id)),
          );
          targetSubStep = foundIdx >= 0 ? foundIdx : 0;
        }
        setStepIndex(firstSectionIdx);
        setSubStepIndex(targetSubStep);
        scrollViewRef.current?.scrollTo?.({ y: 0, animated: false });
        return;
      }
    }
    const stripped = stripHiddenAnswers(
      template,
      role,
      state.answers,
      filterOptions,
    );
    await onSubmit(stripped);
  }, [
    allowEditPatientSections,
    isOffline,
    isSlideMode,
    onSubmit,
    readOnly,
    role,
    safeStepIndex,
    state.answers,
    template,
    visibleSections,
  ]);

  const chronicAllMapItems = useMemo<SectionMapItem[]>(() => {
    if (!(isSlideMode && resolvedSlideTone === 'ink')) {
      return sectionMapItems;
    }
    const allRoleSections = filterSectionsByRole(
      template.sections,
      role,
    ).filter(sec => !isRedundantAppScreeningSection(sec));
    const statusById = new Map(sectionMapItems.map(item => [item.id, item]));
    return allRoleSections.map((section, idx) => {
      const visibleMatch = statusById.get(section.id);
      if (visibleMatch) {
        return {
          ...visibleMatch,
          displayNumber: idx + 1,
        };
      }
      return {
        id: section.id,
        index: -1,
        displayNumber: idx + 1,
        title: section.title,
        status: 'pending' as SectionMapItemStatus,
        disabled: true,
      };
    });
  }, [
    isSlideMode,
    resolvedSlideTone,
    role,
    sectionMapItems,
    template.sections,
  ]);

  const isEmpty = visibleSections.length === 0 || !currentSection;
  const isFirstStep = safeStepIndex === 0 && safeSubStepIndex === 0;
  const isLastStep =
    safeStepIndex >= Math.max(visibleSections.length - 1, 0) &&
    safeSubStepIndex >= Math.max(subStepCount - 1, 0);
  const progressFraction =
    (safeStepIndex +
      (subStepCount > 1 ? (safeSubStepIndex + 1) / subStepCount : 1)) /
    Math.max(visibleSections.length, 1);
  const progressPercent = `${Math.round(
    Math.min(1, progressFraction) * 100,
  )}%` as const;
  const progressWidthStyle = useMemo(
    () =>
      StyleSheet.create({
        fill: {
          width: progressPercent,
        },
      }),
    [progressPercent],
  );

  const isSplitBackSection =
    isBranchSlideSection &&
    (currentSectionCode === 'A.1' || currentSectionCode === 'B.1');
  const showFooterBackButton = isSlideMode
    ? isSplitBackSection
      ? true
      : !isBranchSlideSection && !isEmpty && !isFirstStep
    : !isEmpty && !isFirstStep;
  const showHeaderBackButton = Boolean(
    isBranchSlideSection && !isSplitBackSection && !isEmpty && !isFirstStep,
  );
  const showActionButton = !isEmpty && (!isLastStep || !readOnly);
  const showFooter = showFooterBackButton || showActionButton;
  const showMapButton = !isEmpty && visibleSections.length > 1;
  const formattedDraftTime = formatDraftTime(
    draftUpdatedAt ?? initialDraft?.updatedAt,
  );
  const showDraftBar = !readOnly && Boolean(formattedDraftTime);

  const hasStepCodeMismatch =
    currentSectionCode !== null &&
    currentSectionCodeNumber !== null &&
    currentSectionCodeNumber !== safeStepIndex + 1;
  const slideEyebrowText = (() => {
    if (!isBranchSlideSection || !currentSectionCode) {
      return null;
    }
    if (currentSectionCode === 'B.3') {
      return `B.3 SẨN PHÙ · ${safeSubStepIndex + 1} / ${subStepCount}`;
    }
    if (currentSectionCode === 'B.4') {
      return `B.4 PHÙ MẠCH · ${safeSubStepIndex + 1} / ${subStepCount}`;
    }
    return SLIDE_EYEBROW_LABELS[currentSectionCode] ?? currentSectionCode;
  })();
  const slideRightBadge = (() => {
    if (!isBranchSlideSection || !currentSectionCode) {
      return null;
    }
    if (currentSectionCode === 'A.1') {
      return <SlidePillBadge label="BA CẤP 2.1" variant="neutral" />;
    }
    if (currentSectionCode === 'B.1') {
      return <SlidePillBadge label="BA MẠN A2" variant="chronic" />;
    }
    if (currentSectionCode === 'B.3' && safeSubStepIndex === 2) {
      return <SlidePillBadge label="MA TRẬN" variant="chronic" />;
    }
    return null;
  })();
  const showSlideFullTitle =
    !isBranchSlideSection ||
    currentSectionCode === 'B.9' ||
    currentSectionCode === 'B.10';
  const stepIndicatorText =
    slideEyebrowText ??
    (hasStepCodeMismatch
      ? `Bước ${safeStepIndex + 1} / ${
          visibleSections.length
        } · ${currentSectionCode}`
      : `Bước ${safeStepIndex + 1} / ${visibleSections.length}`);
  const stepIndicatorAccessibilityLabel =
    slideEyebrowText ??
    (hasStepCodeMismatch
      ? `Bước ${safeStepIndex + 1} trên ${
          visibleSections.length
        }, mục ${currentSectionCode}`
      : `Bước ${safeStepIndex + 1} trên ${visibleSections.length}`);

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

  const renderDefaultSectionBody = (): React.ReactNode => {
    if (!currentSection) {
      return null;
    }
    if (currentSection.layout_variant === 'organ_3tier') {
      return (
        <OrganThreeTierSection
          section={currentSection}
          questions={visibleQuestions}
          answers={state.answers}
          readOnly={isCurrentSectionReadOnly}
          isOffline={isOffline}
          medicalRecordId={medicalRecordId}
          isSlideMode={isSlideMode}
          errors={errors}
          onTextChange={handleTextChange}
          onRadioSelect={handleRadioSelect}
          onCheckboxToggle={handleCheckboxToggle}
          onAttachmentsChange={handleAttachmentsChange}
          onRedAlertTrigger={onRedAlertTrigger}
        />
      );
    }
    return (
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
            isSlideMode={isSlideMode}
            errorMessage={errors[question.id]}
            onTextChange={handleTextChange}
            onRadioSelect={handleRadioSelect}
            onCheckboxToggle={handleCheckboxToggle}
            onAttachmentsChange={handleAttachmentsChange}
          />
        ))}
      </>
    );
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

      <View
        style={
          isSlideMode
            ? isBranchSlideSection && !showSlideFullTitle
              ? styles.slideStepHeaderCompact
              : styles.slideStepHeader
            : themedStyles.stepHeader
        }
      >
        <View
          testID="dynamic-form-progress-track"
          style={
            isSlideMode ? styles.slideProgressTrack : themedStyles.progressTrack
          }
        >
          <View
            testID="dynamic-form-progress-fill"
            style={[
              styles.progressFill,
              isSlideMode
                ? resolvedSlideTone === 'ink'
                  ? styles.slideProgressFillInk
                  : styles.slideProgressFillTeal
                : themedStyles.progressFill,
              progressWidthStyle.fill,
            ]}
          />
        </View>
        <View
          style={[
            styles.stepMetaRow,
            isSlideMode ? styles.slideStepMetaRow : null,
          ]}
        >
          <View style={styles.eyebrowLeftGroup}>
            {showHeaderBackButton ? (
              <Pressable
                testID="dynamic-form-prev-btn"
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={handlePreviousStep}
                style={({ pressed }) => [
                  styles.slideHeaderBackBtn,
                  pressed ? styles.slidePressed : null,
                ]}
              >
                <Text style={styles.slideHeaderBackArrow}>←</Text>
              </Pressable>
            ) : null}
            <Text
              testID="dynamic-form-step-indicator"
              numberOfLines={1}
              accessibilityLabel={stepIndicatorAccessibilityLabel}
              style={
                isSlideMode
                  ? resolvedSlideTone === 'ink'
                    ? styles.slideStepIndicatorInk
                    : styles.slideStepIndicatorTeal
                  : themedStyles.stepIndicator
              }
            >
              {stepIndicatorText}
            </Text>
          </View>
          <View style={styles.eyebrowRightGroup}>
            {slideRightBadge}
            {showMapButton ? (
              <Pressable
                testID="dynamic-form-map-btn"
                accessibilityRole="button"
                accessibilityLabel="Mở bản đồ phần câu hỏi"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={() => setIsMapOpen(true)}
                style={({ pressed }) => [
                  isSlideMode
                    ? isBranchSlideSection
                      ? styles.slideMapIconButton
                      : resolvedSlideTone === 'ink'
                      ? styles.slideMapButtonInk
                      : styles.slideMapButtonTeal
                    : themedStyles.mapButton,
                  pressed ? themedStyles.mapButtonPressed : null,
                ]}
              >
                <AppIcon
                  name="layers"
                  size={15}
                  color={
                    isSlideMode
                      ? resolvedSlideTone === 'ink'
                        ? SLIDE_COLORS.ink
                        : SLIDE_COLORS.tealDark
                      : theme.colors.primary
                  }
                />
                {!isBranchSlideSection ? (
                  <Text
                    numberOfLines={1}
                    style={
                      isSlideMode
                        ? resolvedSlideTone === 'ink'
                          ? styles.slideMapButtonLabelInk
                          : styles.slideMapButtonLabelTeal
                        : themedStyles.mapButtonLabel
                    }
                  >
                    Bản đồ phần
                  </Text>
                ) : null}
              </Pressable>
            ) : null}
          </View>
        </View>
        {showDraftBar && !isSlideMode ? (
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
        {showSlideFullTitle ? (
          <>
            <Text
              testID="dynamic-form-section-title"
              numberOfLines={2}
              style={
                isSlideMode
                  ? styles.slideSectionTitle
                  : themedStyles.sectionTitle
              }
            >
              {currentSection.title}
            </Text>
            {currentSection.description ? (
              <Text
                style={
                  isSlideMode
                    ? styles.slideSectionDescription
                    : themedStyles.sectionDescription
                }
              >
                {currentSection.description}
              </Text>
            ) : null}
          </>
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

      {isSlideMode ? (
        resolvedSlideTone === 'ink' ? (
          <ChronicSlideSectionRenderer
            section={currentSection}
            questions={visibleQuestions}
            answers={state.answers}
            readOnly={isCurrentSectionReadOnly}
            isOffline={isOffline}
            medicalRecordId={medicalRecordId}
            prefilledQuestionIds={prefilledQuestionIds}
            subStepIndex={safeSubStepIndex}
            errors={errors}
            onTextChange={handleTextChange}
            onRadioSelect={handleRadioSelect}
            onCheckboxToggle={handleCheckboxToggle}
            onAttachmentsChange={handleAttachmentsChange}
            onRedAlertTrigger={onRedAlertTrigger}
            fallbackRender={renderDefaultSectionBody}
          />
        ) : (
          <AcuteSlideSectionRenderer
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
            fallbackRender={renderDefaultSectionBody}
          />
        )
      ) : (
        renderDefaultSectionBody()
      )}
    </>
  );

  const footerNode = showFooter ? (
    <View
      onLayout={disableInnerScroll ? undefined : handleFooterLayout}
      style={[
        disableInnerScroll ? styles.inlineFooter : null,
        isSlideMode
          ? styles.slideFooter
          : disableInnerScroll
          ? themedStyles.footerBorderInline
          : themedStyles.footerBorder,
      ]}
    >
      {footerErrorContent ? (
        <View style={themedStyles.footerErrorWrap}>{footerErrorContent}</View>
      ) : null}
      {isSlideMode &&
      currentSection &&
      Object.keys(errors).some(id =>
        visibleQuestions.some(q => q.id === id),
      ) ? (
        <View
          testID="dynamic-form-validation-summary"
          accessibilityRole="alert"
          style={styles.slideValidationSummary}
        >
          <Text style={styles.slideValidationSummaryText}>
            Vui lòng hoàn thành các mục còn thiếu phía trên trước khi tiếp tục.
          </Text>
        </View>
      ) : null}
      <View
        style={[
          styles.footerButtonsRow,
          isSlideMode ? styles.slideFooterButtonsRow : themedStyles.footerGap,
        ]}
      >
        {isSlideMode ? (
          <>
            {showFooterBackButton ? (
              <Pressable
                testID="dynamic-form-prev-btn"
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
                onPress={handlePreviousStep}
                style={({ pressed }) => [
                  styles.slideBackButton,
                  pressed ? styles.slidePressed : null,
                ]}
              >
                <Text style={styles.slideBackArrow}>←</Text>
              </Pressable>
            ) : null}

            {!isLastStep ? (
              <Pressable
                testID="dynamic-form-next-btn"
                accessibilityRole="button"
                onPress={handleNextStep}
                style={({ pressed }) => [
                  styles.slidePrimaryButton,
                  resolvedSlideTone === 'ink'
                    ? styles.slidePrimaryInk
                    : styles.slidePrimaryTeal,
                  pressed ? styles.slidePressed : null,
                ]}
              >
                <Text style={styles.slidePrimaryLabel}>Tiếp tục</Text>
              </Pressable>
            ) : !readOnly ? (
              <Pressable
                testID="dynamic-form-submit-btn"
                accessibilityRole="button"
                accessibilityState={{
                  disabled: isOffline || isSubmitting,
                  busy: isSubmitting,
                }}
                disabled={isOffline || isSubmitting}
                onPress={handleFormSubmit}
                style={({ pressed }) => [
                  styles.slidePrimaryButton,
                  resolvedSlideTone === 'ink'
                    ? styles.slidePrimaryInk
                    : styles.slidePrimaryTeal,
                  isOffline || isSubmitting
                    ? styles.slidePrimaryDisabled
                    : null,
                  pressed && !(isOffline || isSubmitting)
                    ? styles.slidePressed
                    : null,
                ]}
              >
                <Text
                  style={[
                    styles.slidePrimaryLabel,
                    isOffline || isSubmitting
                      ? styles.slidePrimaryLabelDisabled
                      : null,
                  ]}
                >
                  {isSubmitting
                    ? 'Đang gửi...'
                    : currentSectionCode === 'B.8'
                    ? 'Hoàn tất bệnh án'
                    : submitLabel}
                </Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <>
            {showFooterBackButton ? (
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
          </>
        )}
      </View>
    </View>
  ) : null;

  const sectionMapNode = showMapButton ? (
    isSlideMode ? (
      <SlideSectionMapView
        visible={isMapOpen}
        tone={resolvedSlideTone}
        eyebrow={
          resolvedSlideTone === 'ink'
            ? 'BỆNH ÁN MẠN TÍNH'
            : 'BỆNH ÁN MÀY ĐAY CẤP'
        }
        title={
          resolvedSlideTone === 'ink'
            ? `${chronicAllMapItems.length} mục khai báo`
            : `${visibleSections.length} phần khai báo`
        }
        subtitle={
          resolvedSlideTone === 'ink'
            ? 'B.3 và B.4 chỉ hiện theo biểu hiện bạn chọn ở B.2.'
            : 'Bạn có thể dừng giữa chừng, app lưu tự động.'
        }
        items={
          resolvedSlideTone === 'ink' ? chronicAllMapItems : sectionMapItems
        }
        ctaLabel={
          resolvedSlideTone === 'ink'
            ? safeStepIndex === 0 && sectionMapItems[0]?.status !== 'completed'
              ? 'Bắt đầu mục B.1'
              : `Tiếp tục mục ${currentSectionCode ?? safeStepIndex + 1}`
            : `Tiếp tục phần ${currentSectionCode ?? safeStepIndex + 1}`
        }
        testID="section-map-sheet"
        onSelect={handleSelectSection}
        onClose={() => setIsMapOpen(false)}
      />
    ) : (
      <SectionMapSheet
        visible={isMapOpen}
        items={sectionMapItems}
        onSelect={handleSelectSection}
        onClose={() => setIsMapOpen(false)}
      />
    )
  ) : null;

  if (disableInnerScroll) {
    return (
      <View
        testID="dynamic-form-wizard"
        style={[styles.inlineContainer, isSlideMode ? styles.slideRoot : null]}
      >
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
    <View
      testID="dynamic-form-wizard"
      style={[styles.container, isSlideMode ? styles.slideRoot : null]}
    >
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
          contentContainerStyle={[
            isSlideMode ? styles.slideScrollContent : null,
            {
              paddingBottom: androidKeyboardBottomPadding,
            },
          ]}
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
  slideRoot: {
    backgroundColor: SLIDE_COLORS.background,
  },
  slideScrollContent: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 12,
  },
  slideStepHeader: {
    marginBottom: 14,
  },
  slideStepHeaderCompact: {
    marginBottom: 8,
  },
  eyebrowLeftGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  eyebrowRightGroup: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  slideHeaderBackBtn: {
    minWidth: 36,
    minHeight: 36,
    borderRadius: 10,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideHeaderBackArrow: {
    color: SLIDE_COLORS.text,
    fontSize: 16,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  slideMapIconButton: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  slideValidationSummary: {
    marginBottom: 8,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.dangerSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  slideValidationSummaryText: {
    color: SLIDE_COLORS.danger,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  slideProgressTrack: {
    height: SLIDE_METRICS.progressHeight,
    width: '100%',
    overflow: 'hidden',
    backgroundColor: SLIDE_COLORS.trackBg,
    borderRadius: SLIDE_METRICS.radiusBadge,
    marginBottom: 12,
  },
  slideProgressFillTeal: {
    backgroundColor: SLIDE_COLORS.teal,
    borderRadius: SLIDE_METRICS.radiusBadge,
  },
  slideProgressFillInk: {
    backgroundColor: SLIDE_COLORS.ink,
    borderRadius: SLIDE_METRICS.radiusBadge,
  },
  slideStepMetaRow: {
    marginBottom: 8,
  },
  slideStepIndicatorTeal: {
    flexShrink: 1,
    color: SLIDE_COLORS.teal,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    textTransform: 'uppercase',
    fontVariant: ['tabular-nums'],
  },
  slideStepIndicatorInk: {
    flexShrink: 1,
    color: SLIDE_COLORS.ink,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    textTransform: 'uppercase',
    fontVariant: ['tabular-nums'],
  },
  slideMapButtonTeal: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 10,
    gap: 5,
    borderRadius: SLIDE_METRICS.radiusBadge,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.tealBorder,
    backgroundColor: SLIDE_COLORS.tealSoft,
  },
  slideMapButtonInk: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 10,
    gap: 5,
    borderRadius: SLIDE_METRICS.radiusBadge,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.inkBorder,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  slideMapButtonLabelTeal: {
    color: SLIDE_COLORS.tealDark,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.meta.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  slideMapButtonLabelInk: {
    color: SLIDE_COLORS.ink,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.meta.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  slideSectionTitle: {
    color: SLIDE_COLORS.text,
    fontSize: SLIDE_TYPOGRAPHY.questionTitle.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.questionTitle.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    marginTop: 4,
  },
  slideSectionDescription: {
    color: SLIDE_COLORS.textMuted,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    marginTop: 6,
  },
  slideFooter: {
    borderTopWidth: 1,
    borderTopColor: SLIDE_COLORS.divider,
    backgroundColor: SLIDE_COLORS.background,
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 12,
    paddingBottom: 12,
  },
  slideFooterButtonsRow: {
    gap: 10,
    alignItems: 'center',
  },
  slideBackButton: {
    width: SLIDE_METRICS.touchMin,
    height: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  slideBackArrow: {
    color: SLIDE_COLORS.text,
    fontSize: 18,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  slidePrimaryButton: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  slidePrimaryTeal: {
    backgroundColor: SLIDE_COLORS.teal,
  },
  slidePrimaryInk: {
    backgroundColor: SLIDE_COLORS.ink,
  },
  slidePrimaryDisabled: {
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  slidePrimaryLabel: {
    color: SLIDE_COLORS.onSolid,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  slidePrimaryLabelDisabled: {
    color: SLIDE_COLORS.textDisabled,
  },
  slidePressed: {
    opacity: 0.85,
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
    footerBorder: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      paddingTop: theme.spacing.sm,
      paddingBottom: theme.spacing.xs,
    },
    footerBorderInline: {
      borderTopWidth: 1,
      borderTopColor: theme.colors.border,
      paddingTop: theme.spacing.sm,
    },
    footerErrorWrap: {
      marginBottom: theme.spacing.sm,
    },
    footerGap: {
      gap: theme.spacing.sm,
    },
  });
}
