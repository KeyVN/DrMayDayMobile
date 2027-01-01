import React, { useCallback, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { RecordAnswerInput } from '../../../contracts/medicalRecord.contract';
import type {
  DynamicFormAnswerValue,
  Template,
} from '../../../contracts/template.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  ErrorBanner,
  LargeButton,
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
import {
  resolveSlideToneForTemplate,
  SLIDE_COLORS,
} from '../../patient-screening/ui';
import { mediaRepository } from '../../media/api/mediaRepository';
import {
  clearPendingLocalUploads,
  listPendingLocalUploads,
} from '../../media/services/pendingLocalUploads';
import { submitUas7DailyScore } from '../../uas7/api/uas7Repository';
import { formatLocalScoreDate } from '../../uas7/utils/uas7Calculator';
import type { Uas7ScoreLevel } from '../../../contracts/uas7.contract';
import {
  isMedicalRecordConflictError,
  patientRecordRepository,
} from '../api/patientRecordRepository';
import {
  PATIENT_RECORD_QUERY_KEYS,
  readMyRecordsFromMmkvCache,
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

function collectLabelQuestionIds(template?: Template | null): Set<string> {
  const ids = new Set<string>();
  if (!template) {
    return ids;
  }
  for (const section of template.sections) {
    for (const question of section.questions) {
      if (question.question_type === 'label') {
        ids.add(question.id);
      }
    }
  }
  return ids;
}

function mapAnswersToPayload(
  answers: DynamicFormAnswerValue[],
  template?: Template | null,
): RecordAnswerInput[] {
  const labelIds = collectLabelQuestionIds(template);
  return answers
    .filter(item => !labelIds.has(item.question_id))
    .map(item => ({
      question_id: item.question_id,
      question_option_id: item.question_option_id ?? null,
      answer_text: item.answer_text ?? null,
      answer_value: item.answer_value ?? null,
    }));
}

async function uploadPendingLocalPhotosBestEffort(
  recordId: string,
  screeningPhotoUri?: string | null,
  screeningAttachmentId?: string | null,
  lesionType?: string | null,
): Promise<void> {
  const pending = listPendingLocalUploads();
  clearPendingLocalUploads();

  const queuedUris = new Set(pending.map(entry => entry.uri));
  const tasks: Array<Promise<unknown>> = pending.map(entry =>
    mediaRepository.uploadMedia({
      uri: entry.uri,
      fileName: entry.fileName,
      mimeType: entry.mimeType,
      sizeBytes: entry.sizeBytes,
      params: {
        ...entry.params,
        record_id: recordId,
      },
    }),
  );

  const trimmedScreeningUri = screeningPhotoUri?.trim();
  if (
    trimmedScreeningUri &&
    !screeningAttachmentId &&
    !queuedUris.has(trimmedScreeningUri)
  ) {
    tasks.push(
      mediaRepository.uploadMedia({
        uri: trimmedScreeningUri,
        fileName: `screening-${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
        sizeBytes: 0,
        params: {
          record_id: recordId,
          category: lesionType === 'angioedema' ? 'phu_mach' : 'lesion',
          purpose_category:
            lesionType === 'angioedema' ? 'phu_mach' : 'lesion_photo',
        },
      }),
    );
  }

  if (tasks.length === 0) {
    return;
  }

  await Promise.race([
    Promise.allSettled(tasks),
    new Promise<void>(resolve => setTimeout(resolve, 8000)),
  ]).catch(() => undefined);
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
  const [isConflictError, setIsConflictError] = useState(false);
  const [conflictRecordId, setConflictRecordId] = useState<string | null>(null);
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
  const slideTone = useMemo(
    () => resolveSlideToneForTemplate(template),
    [template],
  );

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
          answers: mapAnswersToPayload(answers, template),
        },
        {
          useFormBuilderEndpoint: true,
          templateName: template.name,
          template,
        },
      );
    },
    onSuccess: async created => {
      await uploadPendingLocalPhotosBestEffort(
        created.id,
        screeningSession?.photoComparison?.newPhotoUri,
        screeningSession?.photoComparison?.newAttachmentId,
        screeningSession?.lesionType,
      );
      const day1 = screeningSession?.uas7Day1;
      const isChronicRecord =
        (created.record_type ?? '').trim().toUpperCase() === 'MAN';
      if (day1 && isChronicRecord) {
        await submitUas7DailyScore({
          medical_record_id: created.id,
          score_date: formatLocalScoreDate(new Date()),
          hss7: day1.whealScore as Uas7ScoreLevel,
          iss7: day1.itchScore as Uas7ScoreLevel,
        }).catch(() => undefined);
      }
      if (userId) {
        if (template?.id) {
          clearFormDraft(userId, template.id);
        }
        // Only clear screening draft after the record is persisted on the server.
        clearScreeningDraft(userId);
      }
      setIsConflictError(false);
      setConflictRecordId(null);
      setSavedDraftMeta(null);
      setDraftResetKey(prev => prev + 1);
      saveRecordDetailToMmkvCache(created);
      queryClient
        .invalidateQueries({
          queryKey: PATIENT_RECORD_QUERY_KEYS.all,
        })
        .catch(() => undefined);
      navigation.reset({
        index: 1,
        routes: [
          { name: 'MedicalRecordHistory' },
          {
            name: 'MedicalRecordDetail',
            params: { medicalRecordId: created.id },
          },
        ],
      });
    },
    onError: err => {
      if (isMedicalRecordConflictError(err)) {
        setIsConflictError(true);
        setSubmitError(
          'Bạn đã có hồ sơ bệnh án đang hoạt động hoặc đã hoàn tất nên không thể tạo mới.',
        );
        const cachedRecords = readMyRecordsFromMmkvCache();
        const activeFromCache = cachedRecords?.find(
          record =>
            record.status === 'draft' ||
            record.status === 'pending' ||
            record.status === 'in_progress',
        );
        if (activeFromCache) {
          setConflictRecordId(activeFromCache.id);
        } else {
          patientRecordRepository
            .getMyMedicalRecords()
            .then(page => {
              const active = page.items.find(
                record =>
                  record.status === 'draft' ||
                  record.status === 'pending' ||
                  record.status === 'in_progress',
              );
              if (active) {
                setConflictRecordId(active.id);
              }
            })
            .catch(() => undefined);
        }
        return;
      }
      setIsConflictError(false);
      setConflictRecordId(null);
      setSubmitError(
        err instanceof Error ? err.message : 'Không thể nộp hồ sơ bệnh án.',
      );
    },
  });

  const handleOpenExistingRecord = useCallback(() => {
    if (conflictRecordId) {
      navigation.navigate('MedicalRecordDetail', {
        medicalRecordId: conflictRecordId,
      });
      return;
    }
    navigation.navigate('MedicalRecordHistory');
  }, [conflictRecordId, navigation]);

  const handleSubmit = async (answers: DynamicFormAnswerValue[]) => {
    setSubmitError(null);
    setIsConflictError(false);
    setConflictRecordId(null);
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

  const errorContent = submitError ? (
    <>
      <ErrorBanner
        testID="create-record-error-banner"
        message={submitError}
        style={styles.headerItemSpacing}
      />
      {isConflictError ? (
        <LargeButton
          testID="create-record-open-existing-btn"
          label="Mở hồ sơ hiện tại"
          variant="secondary"
          size="compact"
          onPress={handleOpenExistingRecord}
          style={styles.headerItemSpacing}
        />
      ) : null}
    </>
  ) : null;

  const hasWizardReady = !isLoading && !isError && Boolean(template);

  const headerContent = hasWizardReady ? null : (
    <>
      <SegmentedControl
        variant="tabs"
        options={SUBMISSION_MODES}
        value={submitStatus}
        onChange={setSubmitStatus}
        style={styles.headerItemSpacing}
      />

      {errorContent}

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

  return (
    <ScreenContainer
      testID="patient-create-record-screen"
      edges={
        hasWizardReady
          ? ['top', 'bottom', 'left', 'right']
          : ['top', 'left', 'right']
      }
      scrollable={!hasWizardReady}
      isOffline={isOffline}
      showOfflineBanner={false}
      style={hasWizardReady ? styles.slideScreenRoot : undefined}
      contentStyle={hasWizardReady ? styles.slideScreenContent : undefined}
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
          slideTone={slideTone}
          prefilledQuestionIds={prefill.prefilledQuestionIds}
          initialDraft={mergedInitialDraft}
          initialMapOpen={Boolean(route.params?.showOverviewMap)}
          draftUpdatedAt={draftUpdatedAt}
          isSubmitting={createMutation.isPending}
          submitLabel={
            submitStatus === 'draft' ? 'Lưu bản nháp' : 'Hoàn tất bệnh án'
          }
          headerContent={headerContent}
          footerErrorContent={errorContent}
          onDraftSave={handleDraftSave}
          onClearDraft={handleClearDraft}
          onRedAlertTrigger={handleRedAlertTrigger}
          onExitBack={() => navigation.goBack()}
          onShouldHandleHardwareBack={() =>
            typeof navigation?.isFocused === 'function'
              ? navigation.isFocused()
              : true
          }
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
    slideScreenRoot: {
      backgroundColor: SLIDE_COLORS.background,
    },
    slideScreenContent: {
      paddingHorizontal: 0,
      paddingTop: 0,
      paddingBottom: 0,
    },
  });
}
