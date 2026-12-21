import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { RecordAnswerInput } from '../../../contracts/medicalRecord.contract';
import type { DynamicFormAnswerValue } from '../../../contracts/template.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  ErrorBanner,
  ScreenContainer,
  SegmentedControl,
  StateView,
  type SegmentedOption,
} from '../../../core/ui';
import {
  DynamicFormWizard,
  type DynamicFormWizardDraftState,
} from '../../dynamic-form/components/DynamicFormWizard';
import { TemplatePickerView } from '../../dynamic-form/components/TemplatePickerView';
import { useTemplateCache } from '../../dynamic-form/hooks/useTemplateCache';
import {
  clearFormDraft,
  loadFormDraft,
  saveFormDraft,
  type FormDraftRecord,
} from '../../dynamic-form/storage/formDraftStore';
import {
  buildScreeningPrefillAnswers,
  mergePrefillWithDraft,
} from '../../patient-screening/mappers/screeningPrefillMapper';
import {
  clearScreeningDraft,
  loadScreeningDraft,
} from '../../patient-screening/storage/screeningDraftStore';
import { patientRecordRepository } from '../api/patientRecordRepository';
import {
  PATIENT_RECORD_QUERY_KEYS,
  saveRecordDetailToMmkvCache,
} from '../hooks/usePatientRecordCache';

export type CreateMedicalRecordScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'CreateMedicalRecord'
>;

type SubmissionStatus = 'pending' | 'draft';

const SUBMISSION_MODES: ReadonlyArray<SegmentedOption<SubmissionStatus>> = [
  {
    value: 'pending',
    label: 'Nộp chính thức',
    testID: 'create-record-mode-pending',
  },
  {
    value: 'draft',
    label: 'Lưu bản nháp',
    testID: 'create-record-mode-draft',
  },
];

function mapAnswersToPayload(
  answers: DynamicFormAnswerValue[],
): RecordAnswerInput[] {
  return answers.map(item => ({
    question_id: item.question_id,
    question_option_id: item.question_option_id ?? null,
    answer_text: item.answer_text ?? null,
    answer_value: item.answer_value ?? null,
  }));
}

export function CreateMedicalRecordScreen({
  navigation,
  route,
}: CreateMedicalRecordScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();
  const userId = useSessionStore(state => state.user?.id ?? '');

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    route.params?.templateId ?? '',
  );
  const [submitStatus, setSubmitStatus] = useState<SubmissionStatus>('pending');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [draftResetKey, setDraftResetKey] = useState(0);
  const [savedDraftMeta, setSavedDraftMeta] = useState<{
    templateId: string;
    updatedAt: string;
  } | null>(null);

  // Synchronous MMKV load eliminates mount race when TemplatePickerView selects an already-cached template.
  const initialDraft: FormDraftRecord | null = useMemo(
    () =>
      userId && selectedTemplateId
        ? loadFormDraft(userId, selectedTemplateId)
        : null,
    // draftResetKey intentionally forces re-read after explicit clear/submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedTemplateId, userId, draftResetKey],
  );

  const screeningSession = useMemo(
    () => (userId ? loadScreeningDraft(userId) : null),
    // draftResetKey intentionally forces re-read after explicit submit/reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedTemplateId, userId, draftResetKey],
  );

  const draftUpdatedAt =
    savedDraftMeta && savedDraftMeta.templateId === selectedTemplateId
      ? savedDraftMeta.updatedAt
      : initialDraft?.updatedAt ?? null;

  const handleDraftSave = useCallback(
    (draft: {
      answers: Record<string, DynamicFormAnswerValue>;
      currentStep: number;
    }) => {
      if (!userId || !selectedTemplateId) {
        return;
      }
      const saved = saveFormDraft({
        userId,
        templateId: selectedTemplateId,
        answers: draft.answers,
        currentStep: draft.currentStep,
      });
      setSavedDraftMeta({
        templateId: selectedTemplateId,
        updatedAt: saved.updatedAt,
      });
    },
    [selectedTemplateId, userId],
  );

  const handleClearDraft = useCallback(() => {
    if (userId && selectedTemplateId) {
      clearFormDraft(userId, selectedTemplateId);
    }
    setSavedDraftMeta(null);
    setDraftResetKey(prev => prev + 1);
  }, [selectedTemplateId, userId]);

  const { template, isLoading, isError, error, isOffline, refetch } =
    useTemplateCache(selectedTemplateId);

  const prefill = useMemo(
    () =>
      template
        ? buildScreeningPrefillAnswers(screeningSession, template)
        : { answers: {}, prefilledQuestionIds: [], summaryLabels: [] },
    [screeningSession, template],
  );

  const mergedInitialDraft: DynamicFormWizardDraftState | null = useMemo(() => {
    if (!initialDraft && prefill.prefilledQuestionIds.length === 0) {
      return null;
    }
    return {
      answers: mergePrefillWithDraft(prefill.answers, initialDraft?.answers),
      currentStep: initialDraft?.currentStep ?? 0,
      updatedAt: initialDraft?.updatedAt,
    };
  }, [initialDraft, prefill]);

  const handleRedAlertTrigger = useCallback(() => {
    navigation.navigate('RedAlertScreening', {
      returnTo: 'ClassifyStart',
    });
  }, [navigation]);

  const createMutation = useMutation({
    mutationFn: (answers: DynamicFormAnswerValue[]) => {
      if (!template) {
        throw new Error('Chưa có mẫu phiếu khám để nộp.');
      }
      return patientRecordRepository.createMedicalRecord(
        {
          template_id: template.id,
          status: submitStatus,
          answers: mapAnswersToPayload(answers),
        },
        {
          useFormBuilderEndpoint: true,
          templateName: template.name,
        },
      );
    },
    onSuccess: created => {
      if (userId) {
        if (template?.id) {
          clearFormDraft(userId, template.id);
        }
        // Only clear screening draft after the record is persisted on the server.
        clearScreeningDraft(userId);
      }
      setSavedDraftMeta(null);
      setDraftResetKey(prev => prev + 1);
      saveRecordDetailToMmkvCache(created);
      queryClient
        .invalidateQueries({
          queryKey: PATIENT_RECORD_QUERY_KEYS.all,
        })
        .catch(() => undefined);
      navigation.replace('MedicalRecordDetail', {
        medicalRecordId: created.id,
      });
    },
    onError: err => {
      setSubmitError(
        err instanceof Error ? err.message : 'Không thể nộp hồ sơ bệnh án.',
      );
    },
  });

  const handleSubmit = async (answers: DynamicFormAnswerValue[]) => {
    setSubmitError(null);
    if (isOffline) {
      setSubmitError(
        'Đang ngoại tuyến — không thể nộp bệnh án khi mất kết nối mạng.',
      );
      return;
    }
    try {
      await createMutation.mutateAsync(answers);
    } catch {
      // Error state is handled by createMutation.onError
    }
  };

  if (!selectedTemplateId) {
    return (
      <ScreenContainer
        testID="patient-create-record-screen"
        edges={['left', 'right']}
        isOffline={isOffline}
        showOfflineBanner
      >
        <TemplatePickerView
          onSelectTemplate={selected => setSelectedTemplateId(selected.id)}
        />
      </ScreenContainer>
    );
  }

  const headerContent = (
    <>
      <SegmentedControl
        variant="tabs"
        options={SUBMISSION_MODES}
        value={submitStatus}
        onChange={setSubmitStatus}
        style={styles.headerItemSpacing}
      />

      <ErrorBanner
        testID="create-record-error-banner"
        message={submitError}
        style={styles.headerItemSpacing}
      />

      {prefill.prefilledQuestionIds.length > 0 ? (
        <AlertBox
          testID="create-record-prefill-banner"
          tone="info"
          message={`Đã điền sẵn ${prefill.prefilledQuestionIds.length} mục từ bước sàng lọc (Bước 3: ảnh & yếu tố dị ứng) — bạn có thể kiểm tra hoặc chỉnh sửa trước khi nộp.`}
          style={styles.headerItemSpacing}
        />
      ) : null}
    </>
  );

  const hasWizardReady = !isLoading && !isError && Boolean(template);

  return (
    <ScreenContainer
      testID="patient-create-record-screen"
      edges={['left', 'right']}
      scrollable={!hasWizardReady}
      isOffline={isOffline}
      showOfflineBanner={false}
    >
      {isLoading ? (
        <>
          {headerContent}
          <StateView
            testID="create-record-state"
            status="loading"
            loadingMessage="Đang tải mẫu phiếu khám..."
          />
        </>
      ) : isError || !template ? (
        <>
          {headerContent}
          <StateView
            testID="create-record-state"
            status="error"
            errorMessage={error?.message ?? 'Không thể tải mẫu phiếu khám.'}
            onRetry={() => {
              refetch().catch(() => undefined);
            }}
          />
        </>
      ) : (
        <DynamicFormWizard
          key={`${template.id}:${userId}:${draftResetKey}`}
          template={template}
          role="patient"
          initialDraft={mergedInitialDraft}
          draftUpdatedAt={draftUpdatedAt}
          isSubmitting={createMutation.isPending}
          submitLabel={
            submitStatus === 'draft' ? 'Lưu bản nháp' : 'Nộp bệnh án'
          }
          headerContent={headerContent}
          onDraftSave={handleDraftSave}
          onClearDraft={handleClearDraft}
          onRedAlertTrigger={handleRedAlertTrigger}
          onSubmit={handleSubmit}
        />
      )}
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    headerItemSpacing: {
      marginBottom: theme.spacing.sm,
    },
  });
}
