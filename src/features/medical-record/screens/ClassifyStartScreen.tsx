import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { ClassifyQuestion } from '../../../contracts/medicalRecord.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  ErrorBanner,
  LargeButton,
  ScreenContainer,
  StateView,
  WarmCard,
} from '../../../core/ui';
import { resolveBranchTypeFromTemplate } from '../../patient-screening/mappers/screeningPrefillMapper';
import { patchScreeningDraft } from '../../patient-screening/storage/screeningDraftStore';
import { RedAlertBanner } from '../../triage/components/RedAlertBanner';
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
  const userId = useSessionStore(state => state.user?.id?.trim() ?? '');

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
      const branchType = resolveBranchTypeFromTemplate(result);
      if (userId) {
        try {
          patchScreeningDraft(userId, {
            templateId: result.template_id,
            branchType,
          });
        } catch {
          // Best-effort draft persistence; route params still carry templateId & branchType.
        }
      }
      navigation.navigate('PhotoComparisonScreening', {
        templateId: result.template_id,
        branchType,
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
      <RedAlertBanner
        testID="classify-red-alert-banner"
        title="Kiểm tra dấu hiệu báo động đỏ trước"
        description="Nếu có khó thở, sưng môi/họng, chóng mặt hoặc đau bụng, hãy sàng lọc khẩn cấp ngay."
        ctaLabel="Mở sàng lọc báo động đỏ"
        onPress={() =>
          navigation.navigate('RedAlertScreening', {
            returnTo: 'ClassifyStart',
          })
        }
        style={{ marginBottom: theme.spacing.md }}
      />

      <AlertBox
        tone="info"
        message="Trả lời nhanh để hệ thống chọn mẫu phiếu khám phù hợp nhất cho bạn."
        style={{ marginBottom: theme.spacing.md }}
      />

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
        <View style={{ gap: theme.spacing.smd }}>
          {(questionsQuery.data ?? []).map((question, index) => (
            <WarmCard
              key={question.id}
              testID={`classify-question-${question.id}`}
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
            testID="classify-continue-btn"
            label="Phân loại & Tiếp tục"
            loading={classifyMutation.isPending}
            disabled={isOffline || classifyMutation.isPending}
            onPress={handleContinue}
            style={{ marginTop: theme.spacing.xs }}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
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
