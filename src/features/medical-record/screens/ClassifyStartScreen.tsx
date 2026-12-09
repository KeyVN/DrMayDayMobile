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
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      <Text
        style={{
          color: theme.colors.textMuted,
          fontSize: theme.typography.body,
          lineHeight: theme.typography.lineHeight.body,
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
                theme.shadows.sm,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.borderSubtle,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.md,
                },
              ]}
            >
              <Text
                style={{
                  color: theme.colors.text,
                  fontSize: theme.typography.label,
                  lineHeight: theme.typography.lineHeight.label,
                  fontWeight: theme.typography.fontWeight.semibold,
                  marginBottom: theme.spacing.smd,
                }}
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
                            ? theme.colors.primaryBorder
                            : theme.colors.border,
                          backgroundColor: isSelected
                            ? theme.colors.primarySoft
                            : theme.colors.surface,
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
                            fontWeight: isSelected
                              ? theme.typography.fontWeight.semibold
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
  questionCard: {
    borderWidth: 1,
  },
  optionButton: {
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
  optionText: {
    flex: 1,
  },
});
