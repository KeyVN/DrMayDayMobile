import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { RecordAnswerInput } from '../../../contracts/medicalRecord.contract';
import type { DynamicFormAnswerValue } from '../../../contracts/template.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { DynamicFormWizard } from '../../dynamic-form/components/DynamicFormWizard';
import { TemplatePickerView } from '../../dynamic-form/components/TemplatePickerView';
import { useTemplateCache } from '../../dynamic-form/hooks/useTemplateCache';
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

const SUBMISSION_MODES: ReadonlyArray<{
  value: SubmissionStatus;
  label: string;
}> = [
  { value: 'pending', label: 'Nộp chính thức' },
  { value: 'draft', label: 'Lưu bản nháp' },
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

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    route.params?.templateId ?? '',
  );
  const [submitStatus, setSubmitStatus] = useState<SubmissionStatus>('pending');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    template,
    isLoading,
    isError,
    error,
    isOffline,
    refetch,
  } = useTemplateCache(selectedTemplateId);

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

  return (
    <ScreenContainer
      testID="patient-create-record-screen"
      edges={['left', 'right']}
      scrollable={false}
      isOffline={isOffline}
      showOfflineBanner={false}
    >
      <View
        style={[
          styles.modeTray,
          {
            backgroundColor: theme.colors.surfaceSubtle,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.xs,
            gap: theme.spacing.xs,
            marginBottom: theme.spacing.sm,
          },
        ]}
      >
        {SUBMISSION_MODES.map(mode => {
          const isSelected = submitStatus === mode.value;
          return (
            <Pressable
              key={mode.value}
              testID={`create-record-mode-${mode.value}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              onPress={() => setSubmitStatus(mode.value)}
              style={[
                styles.modeSegment,
                isSelected ? theme.shadows.sm : styles.modeSegmentInactive,
                isSelected ? { backgroundColor: theme.colors.surface } : null,
                {
                  borderRadius: theme.radii.sm,
                  paddingHorizontal: theme.spacing.sm,
                },
              ]}
            >
              <Text
                style={{
                  color: isSelected
                    ? theme.colors.primary
                    : theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontWeight: isSelected
                    ? theme.typography.fontWeight.semibold
                    : theme.typography.fontWeight.medium,
                }}
              >
                {mode.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ErrorBanner
        testID="create-record-error-banner"
        message={submitError}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {isLoading ? (
        <StateView
          testID="create-record-state"
          status="loading"
          loadingMessage="Đang tải mẫu phiếu khám..."
        />
      ) : isError || !template ? (
        <StateView
          testID="create-record-state"
          status="error"
          errorMessage={error?.message ?? 'Không thể tải mẫu phiếu khám.'}
          onRetry={() => {
            refetch().catch(() => undefined);
          }}
        />
      ) : (
        <DynamicFormWizard
          template={template}
          role="patient"
          isSubmitting={createMutation.isPending}
          submitLabel={
            submitStatus === 'draft' ? 'Lưu bản nháp' : 'Nộp bệnh án'
          }
          onSubmit={handleSubmit}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  modeTray: {
    flexDirection: 'row',
    borderWidth: 1,
  },
  modeSegment: {
    flex: 1,
    minHeight: 38,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeSegmentInactive: {
    backgroundColor: 'transparent',
  },
});
