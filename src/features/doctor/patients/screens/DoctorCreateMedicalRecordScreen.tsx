import React, { useContext, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  QueryClientContext,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  ClassifyQuestion,
  RecordAnswerInput,
} from '../../../../contracts/medicalRecord.contract';
import type { DynamicFormAnswerValue } from '../../../../contracts/template.contract';
import { ApiError } from '../../../../core/api/apiClient';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import {
  queryClient as sharedQueryClient,
  useNetworkStatus,
} from '../../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AvatarBadge,
  ErrorBanner,
  LargeButton,
  ScreenContainer,
  SegmentedControl,
  StateView,
  WarmCard,
  type SegmentedOption,
} from '../../../../core/ui';
import { templateRepository } from '../../../dynamic-form/api/templateRepository';
import { DynamicFormWizard } from '../../../dynamic-form/components/DynamicFormWizard';
import { TemplatePickerView } from '../../../dynamic-form/components/TemplatePickerView';
import { getTriggeredImageOptions } from '../../../dynamic-form/engine/formValidator';
import { buildQuestionsMap } from '../../../dynamic-form/engine/visibilityEngine';
import { useTemplateCache } from '../../../dynamic-form/hooks/useTemplateCache';
import {
  patientRecordRepository,
  type ClassifyAnswerInput,
} from '../../../medical-record/api/patientRecordRepository';
import { PATIENT_RECORD_QUERY_KEYS } from '../../../medical-record/hooks/usePatientRecordCache';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../../../doctor-clinical/api/examRepository';
import { DOCTOR_CASE_QUERY_KEYS } from '../../api/doctorCaseDetailRepository';
import { claimDoctorMedicalRecord } from '../../api/doctorPendingRepository';
import { DOCTOR_PATIENT_RECORDS_QUERY_KEYS } from './DoctorPatientRecordsScreen';

export type DoctorCreateMedicalRecordScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorCreateMedicalRecord'
>;

type TemplateSelectionMode = 'classify' | 'picker';

const SELECTION_MODE_OPTIONS: ReadonlyArray<
  SegmentedOption<TemplateSelectionMode>
> = [
  {
    value: 'classify',
    label: 'Phân loại nhanh',
    testID: 'doctor-create-mode-classify',
  },
  {
    value: 'picker',
    label: 'Chọn mẫu trực tiếp',
    testID: 'doctor-create-mode-picker',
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

function formatCreateError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === '1005' || error.status === 409) {
      return 'Mã lỗi 1005: Bệnh nhân đang có hồ sơ chưa hoàn tất, không thể tạo hồ sơ mới.';
    }
    return `Mã lỗi ${error.code}: ${error.message}`;
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Không thể tạo hồ sơ bệnh án mới. Vui lòng thử lại.';
}

export function DoctorCreateMedicalRecordScreen(
  props: DoctorCreateMedicalRecordScreenProps,
): React.JSX.Element {
  const existingClient = useContext(QueryClientContext);

  if (!existingClient) {
    return (
      <QueryClientProvider client={sharedQueryClient}>
        <DoctorCreateMedicalRecordContent {...props} />
      </QueryClientProvider>
    );
  }

  return <DoctorCreateMedicalRecordContent {...props} />;
}

function DoctorCreateMedicalRecordContent({
  navigation,
  route,
}: DoctorCreateMedicalRecordScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline: networkIsOffline } = useNetworkStatus();

  const { patientId, patientName, templateId } = route.params;

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    templateId ?? '',
  );
  const [selectMode, setSelectMode] =
    useState<TemplateSelectionMode>('classify');
  const [selectedClassifyAnswers, setSelectedClassifyAnswers] = useState<
    Record<string, ClassifyAnswerInput>
  >({});
  const [classifyValidationError, setClassifyValidationError] = useState<
    string | null
  >(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const submittingRef = useRef<boolean>(false);

  const invalidateDoctorRecordCaches = async (
    includeCaseDetail: boolean,
  ): Promise<void> => {
    const invalidations: Array<Promise<void>> = [
      queryClient.invalidateQueries({
        queryKey: DOCTOR_PATIENT_RECORDS_QUERY_KEYS.all,
      }),
      queryClient.invalidateQueries({
        queryKey: ['doctor', 'pending-queue'],
      }),
      queryClient.invalidateQueries({
        queryKey: ['doctor', 'schedule'],
      }),
      queryClient.invalidateQueries({
        queryKey: PATIENT_RECORD_QUERY_KEYS.all,
      }),
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.all,
      }),
    ];
    if (includeCaseDetail) {
      invalidations.push(
        queryClient.invalidateQueries({
          queryKey: DOCTOR_CASE_QUERY_KEYS.all,
        }),
      );
    }
    await Promise.allSettled(invalidations);
  };

  const questionsQuery = useQuery<ClassifyQuestion[], Error>({
    queryKey: PATIENT_RECORD_QUERY_KEYS.classifyQuestions(),
    queryFn: () => patientRecordRepository.getClassifyQuestions(),
    enabled: !selectedTemplateId && selectMode === 'classify',
  });

  const classifyMutation = useMutation({
    mutationFn: (answers: ClassifyAnswerInput[]) =>
      patientRecordRepository.classifyTemplate(answers),
    onSuccess: result => {
      setClassifyValidationError(null);
      setSubmitError(null);
      setSelectedTemplateId(result.template_id);
    },
  });

  const {
    template,
    isLoading: isTemplateLoading,
    isError: isTemplateError,
    error: templateError,
    isOffline: templateIsOffline,
    refetch: refetchTemplate,
  } = useTemplateCache(selectedTemplateId);

  const isOffline = networkIsOffline || templateIsOffline;

  const handleSelectClassifyOption = (
    questionId: string,
    optionId: string,
    optionValue: string,
  ): void => {
    setClassifyValidationError(null);
    setSelectedClassifyAnswers(prev => ({
      ...prev,
      [questionId]: {
        question_id: questionId,
        option_id: optionId,
        option_value: optionValue,
      },
    }));
  };

  const handleClassifyContinue = (): void => {
    if (isOffline) {
      setClassifyValidationError(
        'Đang ngoại tuyến — cần kết nối mạng để phân loại và tạo bệnh án.',
      );
      return;
    }

    const questions = questionsQuery.data ?? [];
    const unanswered = questions.find(q => !selectedClassifyAnswers[q.id]);
    if (unanswered) {
      setClassifyValidationError(
        'Vui lòng chọn câu trả lời cho tất cả câu hỏi phân loại.',
      );
      return;
    }

    setClassifyValidationError(null);
    classifyMutation.mutate(Object.values(selectedClassifyAnswers));
  };

  const handleSubmit = async (
    answers: DynamicFormAnswerValue[],
  ): Promise<void> => {
    if (submittingRef.current) {
      return;
    }
    setSubmitError(null);
    if (isOffline) {
      setSubmitError(
        'Đang ngoại tuyến — không thể tạo bệnh án khi mất kết nối mạng.',
      );
      return;
    }
    if (!template) {
      setSubmitError('Chưa có mẫu phiếu khám để tạo bệnh án.');
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const created = await patientRecordRepository.createMedicalRecord({
        template_id: template.id,
        status: 'pending',
        patient_id: patientId,
        answers: mapAnswersToPayload(answers),
      });

      // Compensate draft answer_images association for the newly created record
      const questionsById = buildQuestionsMap(template.sections);
      let failedImageLinks = 0;
      for (const answer of answers) {
        if (!answer.attachments || answer.attachments.length === 0) {
          continue;
        }
        const question = questionsById.get(answer.question_id);
        const triggered = question
          ? getTriggeredImageOptions(question, answer)
          : [];
        const optionValue = triggered[0]?.option_value ?? null;

        for (const attachment of answer.attachments) {
          try {
            await templateRepository.linkAnswerImage({
              medical_record_id: created.id,
              question_id: answer.question_id,
              option_value: optionValue,
              attachment,
              max_images: question?.max_images ?? null,
            });
          } catch {
            failedImageLinks += 1;
          }
        }
      }

      try {
        const claimed = await claimDoctorMedicalRecord(created.id);
        await invalidateDoctorRecordCaches(true);
        navigation.replace('DoctorClinicalRecordHub', {
          medicalRecordId: claimed.id,
          patientId,
          assignedDoctorId: claimed.assigned_doctor_id ?? undefined,
        });
      } catch {
        await invalidateDoctorRecordCaches(false);
        const imageWarning =
          failedImageLinks > 0
            ? ` (Lưu ý: ${failedImageLinks} ảnh chưa kịp liên kết vào hồ sơ.)`
            : '';
        const fallbackParams = {
          patientId,
          patientName,
          noticeMessage: `Đã tạo bệnh án thành công nhưng chưa thể tự động tiếp nhận ca. Vui lòng nhấn "Tiếp nhận ca" bên dưới.${imageWarning}`,
        };
        if (typeof navigation.popTo === 'function') {
          navigation.popTo('DoctorPatientRecords', fallbackParams, {
            merge: true,
          });
        } else {
          navigation.navigate('DoctorPatientRecords', fallbackParams);
        }
      }
    } catch (error) {
      setSubmitError(formatCreateError(error));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const patientSummaryBanner = (allowChangeTemplate: boolean) => (
    <WarmCard
      variant="subtle"
      testID="doctor-create-record-patient-banner"
      style={{ marginBottom: theme.spacing.sm }}
    >
      <View style={[styles.patientSummaryRow, { gap: theme.spacing.sm }]}>
        <AvatarBadge variant="patient" name={patientName} size={36} />
        <View style={styles.patientSummaryTextWrap}>
          <Text
            numberOfLines={1}
            style={[
              styles.patientSummaryTitle,
              {
                color: theme.colors.text,
                fontSize: theme.typography.label,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              },
            ]}
          >
            {`${patientName} · Mã BN: ${patientId.toUpperCase()}`}
          </Text>
          {template && allowChangeTemplate ? (
            <Text
              numberOfLines={1}
              style={[
                styles.tightTop,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                },
              ]}
            >
              {template.name}
            </Text>
          ) : null}
        </View>
        {allowChangeTemplate ? (
          <Pressable
            testID="doctor-create-record-change-template-btn"
            accessibilityRole="button"
            accessibilityLabel="Đổi mẫu phiếu khám"
            onPress={() => {
              setSubmitError(null);
              setSelectedTemplateId('');
            }}
            style={({ pressed }) => [
              styles.changeTemplateBtn,
              {
                minHeight: theme.touchTarget.min,
                borderRadius: theme.radii.sm,
                borderColor: theme.colors.border,
                backgroundColor: pressed
                  ? theme.colors.surfaceSubtle
                  : theme.colors.surface,
                paddingHorizontal: theme.spacing.smd,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.primary,
                fontSize: theme.typography.caption,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              }}
            >
              Đổi mẫu
            </Text>
          </Pressable>
        ) : null}
      </View>
    </WarmCard>
  );

  if (!selectedTemplateId) {
    return (
      <ScreenContainer
        testID="doctor-create-medical-record-screen"
        edges={['left', 'right']}
        isOffline={isOffline}
        showOfflineBanner
      >
        {patientSummaryBanner(false)}

        <SegmentedControl
          variant="tabs"
          options={SELECTION_MODE_OPTIONS}
          value={selectMode}
          onChange={mode => {
            setClassifyValidationError(null);
            setSelectMode(mode);
          }}
          style={{ marginBottom: theme.spacing.sm }}
        />

        {selectMode === 'picker' ? (
          <TemplatePickerView
            testID="doctor-create-template-picker"
            onSelectTemplate={selected => {
              setSubmitError(null);
              setSelectedTemplateId(selected.id);
            }}
          />
        ) : (
          <View>
            <AlertBox
              tone="info"
              message="Phân loại nhanh triệu chứng để chọn mẫu phiếu phù hợp, hoặc chuyển sang tab Chọn mẫu trực tiếp."
              style={{ marginBottom: theme.spacing.sm }}
            />

            <ErrorBanner
              testID="doctor-create-classify-error-banner"
              message={
                classifyValidationError ?? classifyMutation.error?.message
              }
              style={{ marginBottom: theme.spacing.sm }}
            />

            {questionsQuery.isLoading ? (
              <StateView
                testID="doctor-create-classify-state"
                status="loading"
                loadingMessage="Đang tải câu hỏi phân loại..."
              />
            ) : questionsQuery.isError ? (
              <StateView
                testID="doctor-create-classify-state"
                status="error"
                errorMessage={
                  questionsQuery.error?.message ??
                  'Không thể tải câu hỏi phân loại.'
                }
                onRetry={() => {
                  questionsQuery.refetch().catch(() => undefined);
                }}
              />
            ) : (questionsQuery.data ?? []).length === 0 ? (
              <StateView
                testID="doctor-create-classify-state"
                status="empty"
                emptyTitle="Không có câu hỏi phân loại"
                emptyDescription="Vui lòng chuyển sang tab Chọn mẫu trực tiếp."
              />
            ) : (
              <View style={{ gap: theme.spacing.smd }}>
                {(questionsQuery.data ?? []).map((question, index) => (
                  <WarmCard
                    key={question.id}
                    testID={`doctor-classify-question-${question.id}`}
                  >
                    <Text
                      style={{
                        color: theme.colors.text,
                        fontSize: theme.typography.label,
                        lineHeight: theme.typography.lineHeight.label,
                        fontFamily: theme.typography.fontFamily.bold,
                        fontWeight: theme.typography.fontWeight.bold,
                        marginBottom: theme.spacing.smd,
                      }}
                    >
                      {`${index + 1}. ${question.question_text}`}
                    </Text>

                    <View style={{ gap: theme.spacing.sm }}>
                      {(question.options ?? []).map(option => {
                        const isSelected =
                          selectedClassifyAnswers[question.id]?.option_id ===
                          option.id;
                        return (
                          <Pressable
                            key={option.id}
                            testID={`doctor-classify-option-${option.id}`}
                            accessibilityRole="radio"
                            accessibilityState={{ checked: isSelected }}
                            onPress={() =>
                              handleSelectClassifyOption(
                                question.id,
                                option.id,
                                option.option_value,
                              )
                            }
                            style={({ pressed }) => [
                              styles.optionButton,
                              {
                                minHeight: theme.touchTarget.button,
                                borderRadius: theme.radii.md,
                                borderColor: isSelected
                                  ? theme.colors.primary
                                  : theme.colors.border,
                                backgroundColor: isSelected
                                  ? theme.colors.primarySoft
                                  : theme.colors.surface,
                                paddingHorizontal: theme.spacing.md,
                                paddingVertical: theme.spacing.sm,
                                gap: theme.spacing.smd,
                                opacity: pressed ? 0.9 : 1,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.radioOuter,
                                {
                                  borderColor: isSelected
                                    ? theme.colors.primary
                                    : theme.colors.border,
                                  backgroundColor: theme.colors.surface,
                                },
                              ]}
                            >
                              {isSelected ? (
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
                                styles.optionText,
                                {
                                  color: isSelected
                                    ? theme.colors.primary
                                    : theme.colors.text,
                                  fontSize: theme.typography.body,
                                  lineHeight: theme.typography.lineHeight.body,
                                  fontFamily: isSelected
                                    ? theme.typography.fontFamily.bold
                                    : theme.typography.fontFamily.regular,
                                  fontWeight: isSelected
                                    ? theme.typography.fontWeight.bold
                                    : theme.typography.fontWeight.regular,
                                },
                              ]}
                            >
                              {option.option_label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </WarmCard>
                ))}

                <LargeButton
                  testID="doctor-create-classify-submit-btn"
                  label="Phân loại & Tiếp tục"
                  loading={classifyMutation.isPending}
                  disabled={isOffline || classifyMutation.isPending}
                  onPress={handleClassifyContinue}
                  style={{ marginTop: theme.spacing.xs }}
                />
              </View>
            )}
          </View>
        )}
      </ScreenContainer>
    );
  }

  const wizardHeaderContent = (
    <>
      {patientSummaryBanner(true)}
      <ErrorBanner
        testID="doctor-create-record-error-banner"
        message={submitError}
        style={{ marginBottom: theme.spacing.sm }}
      />
    </>
  );

  const hasWizardReady =
    !isTemplateLoading && !isTemplateError && Boolean(template);

  return (
    <ScreenContainer
      testID="doctor-create-medical-record-screen"
      edges={['left', 'right']}
      scrollable={!hasWizardReady}
      isOffline={isOffline}
      showOfflineBanner={false}
    >
      {isTemplateLoading ? (
        <>
          {wizardHeaderContent}
          <StateView
            testID="doctor-create-record-state"
            status="loading"
            loadingMessage="Đang tải mẫu phiếu khám..."
          />
        </>
      ) : isTemplateError || !template ? (
        <>
          {wizardHeaderContent}
          <StateView
            testID="doctor-create-record-state"
            status="error"
            errorMessage={
              templateError?.message ?? 'Không thể tải mẫu phiếu khám.'
            }
            onRetry={() => {
              refetchTemplate().catch(() => undefined);
            }}
          />
        </>
      ) : (
        <DynamicFormWizard
          template={template}
          role="doctor"
          allowEditPatientSections
          isSubmitting={isSubmitting}
          submitLabel="Tạo & Tiếp nhận bệnh án"
          headerContent={wizardHeaderContent}
          onSubmit={handleSubmit}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  patientSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientSummaryTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  patientSummaryTitle: {
    lineHeight: 20,
  },
  tightTop: {
    marginTop: 2,
  },
  changeTemplateBtn: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  optionText: {
    flex: 1,
  },
});
