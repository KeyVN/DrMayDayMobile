import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { ClassifyQuestion } from '../../../contracts/medicalRecord.contract';
import type { ScreeningBranchType } from '../../../contracts/patientScreening.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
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

type LesionGuideId = 'wheal' | 'angioedema' | 'both';

interface LesionGuideCardConfig {
  id: LesionGuideId;
  title: string;
  description: string;
}

const LESION_GUIDE_CARDS: readonly LesionGuideCardConfig[] = [
  {
    id: 'wheal',
    title: 'Mày đay',
    description: 'Sẩn đỏ, gồ lên mặt da, rất ngứa',
  },
  {
    id: 'angioedema',
    title: 'Phù mạch',
    description: 'Sưng nề sâu, căng tức, ít ngứa',
  },
  {
    id: 'both',
    title: 'Cả hai',
    description: 'Vừa sẩn ngứa, vừa sưng nề',
  },
];

function normalizeClassifyText(raw?: string | null): string {
  if (!raw) {
    return '';
  }
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function hasExplicitBranchToken(raw?: string | null): boolean {
  if (!raw) {
    return false;
  }
  const lower = raw.toLowerCase();
  if (/(?:^|[\s_\-/()])(mạn|mãn|cấp)(?:$|[\s_\-/()])/.test(lower)) {
    return true;
  }
  const normalized = normalizeClassifyText(raw);
  return /(?:^|[\s_\-/()])(acute|chronic|cap[\s_-]*tinh|man[\s_-]*tinh)(?:$|[\s_\-/()])/.test(
    normalized,
  );
}

/**
 * Safely derives a preview branch (`acute` | `chronic`) from currently selected
 * classification options. Returns `null` when answers do not contain a clear
 * duration or branch marker so the UI never guesses blindly.
 */
function resolvePreviewBranch(
  questions: ClassifyQuestion[],
  selectedAnswers: Record<string, ClassifyAnswerInput>,
): ScreeningBranchType | null {
  let matchedBranch: ScreeningBranchType | null = null;

  for (const question of questions) {
    const selected = selectedAnswers[question.id];
    if (!selected) {
      continue;
    }
    const option = (question.options ?? []).find(
      opt => opt.id === selected.option_id,
    );
    const rawCombined = [
      selected.option_value,
      option?.option_value,
      option?.option_label,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const combined = normalizeClassifyText(rawCombined);

    if (
      /(?:^|[\s_\-/()])(mạn|mãn)(?:$|[\s_\-/()])/.test(rawCombined) ||
      /(?:^|[\s_\-/()])(chronic|man[\s_-]*tinh)(?:$|[\s_\-/()])/.test(
        combined,
      ) ||
      /(tu\s*6\s*tuan|tren\s*6\s*tuan|>=?\s*6\s*tuan|≥\s*6\s*tuan|gte_?6w)/.test(
        combined,
      )
    ) {
      matchedBranch = 'chronic';
      continue;
    }

    if (
      /(?:^|[\s_\-/()])cấp(?:$|[\s_\-/()])/.test(rawCombined) ||
      /(?:^|[\s_\-/()])(acute|cap[\s_-]*tinh)(?:$|[\s_\-/()])/.test(combined) ||
      /(duoi\s*6\s*tuan|<\s*6\s*tuan|lt_?6w)/.test(combined)
    ) {
      matchedBranch = 'acute';
      continue;
    }

    if (hasExplicitBranchToken(option?.template_id)) {
      matchedBranch = resolveBranchTypeFromTemplate({
        template_id: option?.template_id,
        template_name: option?.option_label,
      });
    }
  }

  return matchedBranch;
}

function LesionIllustration({
  id,
  theme,
}: {
  id: LesionGuideId;
  theme: ThemeTokens;
}): React.JSX.Element {
  if (id === 'wheal') {
    return (
      <Svg
        width={34}
        height={34}
        viewBox="0 0 36 36"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        <Rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="10"
          fill={theme.colors.dangerSurface}
          stroke={theme.colors.dangerBorder}
          strokeWidth="1"
        />
        <Circle cx="13" cy="14" r="4.5" fill={theme.colors.danger} opacity="0.85" />
        <Circle cx="23" cy="19" r="5" fill={theme.colors.danger} opacity="0.65" />
        <Circle cx="14" cy="24" r="3" fill={theme.colors.danger} opacity="0.75" />
      </Svg>
    );
  }

  if (id === 'angioedema') {
    return (
      <Svg
        width={34}
        height={34}
        viewBox="0 0 36 36"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        <Rect
          x="1"
          y="1"
          width="34"
          height="34"
          rx="10"
          fill={theme.colors.warningSurface}
          stroke={theme.colors.warningBorder}
          strokeWidth="1"
        />
        <Path
          d="M6 22C9 12 27 12 30 22"
          stroke={theme.colors.warning}
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M7 24C11 19 25 19 29 24V27H7V24Z"
          fill={theme.colors.warning}
          opacity="0.35"
        />
      </Svg>
    );
  }

  return (
    <Svg
      width={34}
      height={34}
      viewBox="0 0 36 36"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="10"
        fill={theme.colors.primarySoft}
        stroke={theme.colors.primaryBorder}
        strokeWidth="1"
      />
      <Path
        d="M6 24C9 16 27 16 30 24V27H6V24Z"
        fill={theme.colors.primary}
        opacity="0.28"
      />
      <Circle cx="13" cy="14" r="3.8" fill={theme.colors.danger} opacity="0.8" />
      <Circle cx="23" cy="13" r="3.2" fill={theme.colors.primary} opacity="0.85" />
    </Svg>
  );
}

export function ClassifyStartScreen({
  navigation,
}: ClassifyStartScreenProps): React.JSX.Element {
  const theme = useTheme();
  const themedStyles = useMemo(() => createThemedStyles(theme), [theme]);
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

  const previewBranch = useMemo(
    () => resolvePreviewBranch(questionsQuery.data ?? [], selectedAnswers),
    [questionsQuery.data, selectedAnswers],
  );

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
      <View style={themedStyles.stack}>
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
        />

        <AlertBox
          tone="info"
          message="Trả lời nhanh để hệ thống chọn mẫu phiếu khám phù hợp nhất cho bạn."
        />

        <WarmCard testID="classify-lesion-guide-card">
          <Text style={themedStyles.guideTitle}>
            Phân biệt nhanh 3 loại tổn thương
          </Text>
          <View style={themedStyles.guideList}>
            {LESION_GUIDE_CARDS.map(item => (
              <View
                key={item.id}
                testID={`classify-lesion-card-${item.id}`}
                style={themedStyles.guideItem}
              >
                <LesionIllustration id={item.id} theme={theme} />
                <View style={styles.guideItemTextWrap}>
                  <Text style={themedStyles.guideItemTitle}>{item.title}</Text>
                  <Text style={themedStyles.guideItemDescription}>
                    {item.description}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </WarmCard>

        <ErrorBanner
          testID="classify-error-banner"
          message={validationError ?? classifyMutation.error?.message}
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
          <View style={themedStyles.questionsList}>
            {(questionsQuery.data ?? []).map((question, index) => (
              <WarmCard
                key={question.id}
                testID={`classify-question-${question.id}`}
              >
                <Text style={themedStyles.questionTitle}>
                  {`${index + 1}. ${question.question_text}`}
                </Text>

                <View style={themedStyles.optionsList}>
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
                          themedStyles.optionButton,
                          isSelected
                            ? themedStyles.optionButtonSelected
                            : themedStyles.optionButtonDefault,
                          pressed ? styles.optionButtonPressed : null,
                        ]}
                      >
                        <View
                          style={[
                            styles.radioOuter,
                            themedStyles.radioOuter,
                            isSelected ? themedStyles.radioOuterSelected : null,
                          ]}
                        >
                          {isSelected ? (
                            <View
                              style={[
                                styles.radioInner,
                                themedStyles.radioInner,
                              ]}
                            />
                          ) : null}
                        </View>
                        <Text
                          style={[
                            styles.optionText,
                            isSelected
                              ? themedStyles.optionTextSelected
                              : themedStyles.optionTextDefault,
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

            {previewBranch ? (
              <AlertBox
                testID="classify-branch-preview"
                tone={previewBranch === 'acute' ? 'info' : 'warning'}
                title={
                  previewBranch === 'acute'
                    ? 'Nhánh dự kiến: Nhánh A — Mày đay cấp (< 6 tuần)'
                    : 'Nhánh dự kiến: Nhánh B — Mày đay mạn tính (≥ 6 tuần)'
                }
                message={
                  previewBranch === 'acute'
                    ? 'Bạn sẽ được hướng dẫn sang bộ câu hỏi mày đay cấp (A.1–A.9) sau khi xác nhận.'
                    : 'Bạn sẽ được hướng dẫn sang lộ trình sàng lọc và bộ câu hỏi mày đay mạn tính (B.1–B.10) sau khi xác nhận.'
                }
              />
            ) : null}

            <LargeButton
              testID="classify-continue-btn"
              label="Phân loại & Tiếp tục"
              loading={classifyMutation.isPending}
              disabled={isOffline || classifyMutation.isPending}
              onPress={handleContinue}
            />
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  optionButtonPressed: {
    opacity: 0.9,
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
  guideItemTextWrap: {
    flex: 1,
  },
});

function createThemedStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    stack: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xl,
    },
    questionsList: {
      gap: theme.spacing.md,
    },
    questionTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.smd,
    },
    optionsList: {
      gap: theme.spacing.sm,
    },
    optionButton: {
      minHeight: theme.touchTarget.button,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.smd,
      gap: theme.spacing.smd,
    },
    optionButtonDefault: {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    optionButtonSelected: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    radioOuter: {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    radioOuterSelected: {
      borderColor: theme.colors.primary,
    },
    radioInner: {
      backgroundColor: theme.colors.primary,
    },
    optionTextDefault: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    optionTextSelected: {
      color: theme.colors.primary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    guideTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.smd,
    },
    guideList: {
      gap: theme.spacing.sm,
    },
    guideItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.smd,
      borderWidth: 1,
      borderColor: theme.colors.borderSubtle,
      backgroundColor: theme.colors.background,
      borderRadius: theme.radii.md,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.smd,
    },
    guideItemTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    guideItemDescription: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
  });
}
