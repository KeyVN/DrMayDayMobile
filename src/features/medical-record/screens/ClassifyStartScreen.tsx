import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { ClassifyQuestion } from '../../../contracts/medicalRecord.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import {
  patientRecordRepository,
  type ClassifyAnswerInput,
} from '../api/patientRecordRepository';
import { PATIENT_RECORD_QUERY_KEYS } from '../hooks/usePatientRecordCache';

export type ClassifyStartScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'ClassifyStart'
>;

export function ClassifyStartScreen({
  navigation,
}: ClassifyStartScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();

  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, ClassifyAnswerInput>
  >({});
  const [validationError, setValidationError] = useState<string | null>(null);

  const questionsQuery = useQuery<ClassifyQuestion[], Error>({
    queryKey: PATIENT_RECORD_QUERY_KEYS.classifyQuestions(),
    queryFn: () => patientRecordRepository.getClassifyQuestions(),
  });

  const classifyMutation = useMutation({
    mutationFn: (answers: ClassifyAnswerInput[]) =>
      patientRecordRepository.classifyTemplate(answers),
    onSuccess: result => {
      navigation.navigate('CreateMedicalRecord', {
        templateId: result.template_id,
      });
    },
  });

  const handleSelectOption = (
    questionId: string,
    optionId: string,
    optionValue: string,
  ) => {
    setValidationError(null);
    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: {
        question_id: questionId,
        option_id: optionId,
        option_value: optionValue,
      },
    }));
  };

  const handleContinue = () => {
    if (isOffline) {
      setValidationError(
        'Đang ngoại tuyến — cần kết nối mạng để phân loại và tạo bệnh án.',
      );
      return;
    }

    const questions = questionsQuery.data ?? [];
    const unanswered = questions.find(q => !selectedAnswers[q.id]);
    if (unanswered) {
      setValidationError('Vui lòng chọn câu trả lời cho tất cả câu hỏi phân loại.');
      return;
    }

    setValidationError(null);
    classifyMutation.mutate(Object.values(selectedAnswers));
  };

  return (
    <ScreenContainer
      testID="patient-classify-start-screen"
      isOffline={isOffline}
      showOfflineBanner
    >
      <Text
        style={[
          styles.heading,
          {
            color: theme.colors.text,
            fontSize: theme.typography.title,
            marginBottom: theme.spacing.xs,
          },
        ]}
      >
        Phân loại triệu chứng ban đầu
      </Text>
      <Text
        style={{
          color: theme.colors.textMuted,
          fontSize: theme.typography.body,
          marginBottom: theme.spacing.md,
        }}
      >
        Trả lời nhanh để hệ thống chọn mẫu phiếu khám phù hợp nhất cho bạn.
      </Text>

      <ErrorBanner
        testID="classify-error-banner"
        message={validationError ?? classifyMutation.error?.message}
        style={{ marginBottom: theme.spacing.md }}
      />

      {questionsQuery.isLoading ? (
        <StateView
          testID="classify-state"
          status="loading"
          loadingMessage="Đang tải câu hỏi phân loại..."
        />
      ) : questionsQuery.isError ? (
        <StateView
          testID="classify-state"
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
          testID="classify-state"
          status="empty"
          emptyTitle="Không có câu hỏi phân loại"
        />
      ) : (
        <View style={{ gap: theme.spacing.md }}>
          {(questionsQuery.data ?? []).map((question, index) => (
            <View
              key={question.id}
              testID={`classify-question-${question.id}`}
              style={[
                styles.questionCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.questionText,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    marginBottom: theme.spacing.sm,
                  },
                ]}
              >
                {`${index + 1}. ${question.question_text}`}
              </Text>

              <View style={{ gap: theme.spacing.sm }}>
                {(question.options ?? []).map(option => {
                  const isSelected =
                    selectedAnswers[question.id]?.option_id === option.id;
                  return (
                    <Pressable
                      key={option.id}
                      testID={`classify-option-${option.id}`}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                      onPress={() =>
                        handleSelectOption(
                          question.id,
                          option.id,
                          option.option_value,
                        )
                      }
                      style={[
                        styles.optionButton,
                        {
                          minHeight: theme.touchTarget.min,
                          borderRadius: theme.radii.sm,
                          borderColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.border,
                          backgroundColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.background,
                          paddingHorizontal: theme.spacing.md,
                          paddingVertical: theme.spacing.sm,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          isSelected ? styles.optionTextSelected : styles.optionText,
                          {
                            color: isSelected
                              ? theme.colors.onPrimary
                              : theme.colors.text,
                            fontSize: theme.typography.body,
                          },
                        ]}
                      >
                        {option.option_label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          <LargeButton
            testID="classify-continue-btn"
            label="Phân loại & Tiếp tục"
            loading={classifyMutation.isPending}
            disabled={isOffline || classifyMutation.isPending}
            onPress={handleContinue}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  heading: {
    fontWeight: '700',
  },
  questionCard: {
    borderWidth: 1,
  },
  questionText: {
    fontWeight: '700',
  },
  optionButton: {
    borderWidth: 1.5,
    justifyContent: 'center',
  },
  optionText: {
    fontWeight: '500',
  },
  optionTextSelected: {
    fontWeight: '700',
  },
});
