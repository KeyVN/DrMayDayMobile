import React, { useCallback, useEffect, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { RecordAnswerInput } from '../../../contracts/medicalRecord.contract';
import type { DynamicFormAnswerValue } from '../../../contracts/template.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  ErrorBanner,
  ScreenContainer,
  SegmentedControl,
  StateView,
  type SegmentedOption,
} from '../../../core/ui';
import { DynamicFormWizard } from '../../dynamic-form/components/DynamicFormWizard';
import { TemplatePickerView } from '../../dynamic-form/components/TemplatePickerView';
import { useTemplateCache } from '../../dynamic-form/hooks/useTemplateCache';
import {
  clearFormDraft,
  loadFormDraft,
  saveFormDraft,
  type FormDraftRecord,
} from '../../dynamic-form/storage/formDraftStore';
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
  const queryClient = useQueryClient();
  const userId = useSessionStore(state => state.user?.id ?? '');

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    route.params?.templateId ?? '',
  );
  const [submitStatus, setSubmitStatus] = useState<SubmissionStatus>('pending');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [initialDraft, setInitialDraft] = useState<FormDraftRecord | null>(() =>
    userId && route.params?.templateId
      ? loadFormDraft(userId, route.params.templateId)
      : null,
  );
  const [draftUpdatedAt, setDraftUpdatedAt] = useState<string | null>(
    () => initialDraft?.updatedAt ?? null,
  );
  const [draftResetKey, setDraftResetKey] = useState(0);

  useEffect(() => {
    if (!userId || !selectedTemplateId) {
      setInitialDraft(null);
      setDraftUpdatedAt(null);
      return;
    }
    const restored = loadFormDraft(userId, selectedTemplateId);
    setInitialDraft(restored);
    setDraftUpdatedAt(restored?.updatedAt ?? null);
  }, [selectedTemplateId, userId]);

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
      setDraftUpdatedAt(saved.updatedAt);
    },
    [selectedTemplateId, userId],
  );

  const handleClearDraft = useCallback(() => {
    if (userId && selectedTemplateId) {
      clearFormDraft(userId, selectedTemplateId);
    }
    setInitialDraft(null);
    setDraftUpdatedAt(null);
    setDraftResetKey(prev => prev + 1);
  }, [selectedTemplateId, userId]);

  const { template, isLoading, isError, error, isOffline, refetch } =
    useTemplateCache(selectedTemplateId);

  const createMutation = useMutation({
    mutationFn: (answers: DynamicFormAnswerValue[]) => {
      if (!template) {
        throw new Error('Chưa có mẫu phiếu khám để nộp.');
      }
      return patientRecordRepository.createMedicalRecord({
        template_id: template.id,
        status: submitStatus,
        answers: mapAnswersToPayload(answers),
      });
    },
    onSuccess: created => {
      if (userId && template?.id) {
        clearFormDraft(userId, template.id);
      }
      setInitialDraft(null);
      setDraftUpdatedAt(null);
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
        style={{ marginBottom: theme.spacing.sm }}
      />

      <ErrorBanner
        testID="create-record-error-banner"
        message={submitError}
        style={{ marginBottom: theme.spacing.sm }}
      />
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
          key={`${template.id}:${draftResetKey}`}
          template={template}
          role="patient"
          initialDraft={initialDraft}
          draftUpdatedAt={draftUpdatedAt}
          isSubmitting={createMutation.isPending}
          submitLabel={
            submitStatus === 'draft' ? 'Lưu bản nháp' : 'Nộp bệnh án'
          }
          headerContent={headerContent}
          onDraftSave={handleDraftSave}
          onClearDraft={handleClearDraft}
          onSubmit={handleSubmit}
        />
      )}
    </ScreenContainer>
  );
}
