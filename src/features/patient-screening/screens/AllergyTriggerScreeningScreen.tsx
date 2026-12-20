import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  ALLERGY_TRIGGER_GROUPS,
  SCREENING_COMORBIDITIES,
  SCREENING_TRI_STATE_OPTIONS,
  createEmptyAllergyTriggersDraft,
  type AllergyTriggerGroupKey,
  type AllergyTriggersDraft,
  type ScreeningComorbidityKey,
  type ScreeningTriState,
} from '../../../contracts/patientScreening.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  FilterChip,
  FormField,
  LargeButton,
  ScreenContainer,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import {
  loadScreeningDraft,
  patchScreeningDraft,
} from '../storage/screeningDraftStore';

export type AllergyTriggerScreeningScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'AllergyTriggerScreening'
>;

type ExpandedGroupsState = Record<AllergyTriggerGroupKey, boolean>;

const INITIAL_EXPANDED_GROUPS: ExpandedGroupsState = {
  food: true,
  medication: true,
  insect: true,
  other: true,
};

function cloneAllergyDraft(draft: AllergyTriggersDraft): AllergyTriggersDraft {
  return {
    food: { ...draft.food },
    medication: { ...draft.medication },
    insect: { ...draft.insect },
    other: { ...draft.other },
    hasAnaphylaxisHistory: draft.hasAnaphylaxisHistory,
    anaphylaxisTriggerDetail: draft.anaphylaxisTriggerDetail,
    comorbidities: [...draft.comorbidities],
    otherComorbidityDetail: draft.otherComorbidityDetail,
  };
}

function hasGroupContent(
  draft: AllergyTriggersDraft,
  groupKey: AllergyTriggerGroupKey,
): boolean {
  const group = draft[groupKey];
  return Boolean(
    group.suspectedAgent.trim() ||
      group.exposureDuration.trim() ||
      group.previousSimilarReaction !== 'unknown',
  );
}

export function AllergyTriggerScreeningScreen({
  navigation,
  route,
}: AllergyTriggerScreeningScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);

  const [draft, setDraft] = useState<AllergyTriggersDraft>(() => {
    const userId = sessionUser?.id?.trim();
    if (userId) {
      const existing = loadScreeningDraft(userId);
      if (existing?.allergyTriggers) {
        return cloneAllergyDraft(existing.allergyTriggers);
      }
    }
    return createEmptyAllergyTriggersDraft();
  });

  const [expandedGroups, setExpandedGroups] = useState<ExpandedGroupsState>(
    INITIAL_EXPANDED_GROUPS,
  );
  const [saveError, setSaveError] = useState<string | null>(null);

  const filledGroupCount = useMemo(
    () =>
      ALLERGY_TRIGGER_GROUPS.filter(group => hasGroupContent(draft, group.key))
        .length,
    [draft],
  );

  const updateGroupField = (
    groupKey: AllergyTriggerGroupKey,
    field: 'suspectedAgent' | 'exposureDuration',
    value: string,
  ) => {
    setSaveError(null);
    setDraft(prev => ({
      ...prev,
      [groupKey]: {
        ...prev[groupKey],
        [field]: value,
      },
    }));
  };

  const updateGroupReaction = (
    groupKey: AllergyTriggerGroupKey,
    value: ScreeningTriState,
  ) => {
    setSaveError(null);
    setDraft(prev => ({
      ...prev,
      [groupKey]: {
        ...prev[groupKey],
        previousSimilarReaction: value,
      },
    }));
  };

  const toggleGroupExpanded = (groupKey: AllergyTriggerGroupKey) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupKey]: !prev[groupKey],
    }));
  };

  const toggleComorbidity = (key: ScreeningComorbidityKey) => {
    setSaveError(null);
    setDraft(prev => {
      const exists = prev.comorbidities.includes(key);
      return {
        ...prev,
        comorbidities: exists
          ? prev.comorbidities.filter(item => item !== key)
          : [...prev.comorbidities, key],
      };
    });
  };

  const handleAnaphylaxisHistoryChange = (value: ScreeningTriState) => {
    setSaveError(null);
    setDraft(prev => ({
      ...prev,
      hasAnaphylaxisHistory: value,
    }));
  };

  const handleContinue = () => {
    const userId = sessionUser?.id?.trim();
    const templateId = route.params?.templateId?.trim() || undefined;
    const branchType = route.params?.branchType;

    try {
      if (userId) {
        patchScreeningDraft(userId, {
          allergyTriggers: draft,
          branchType,
          templateId,
        });
      }
      setSaveError(null);
    } catch {
      setSaveError(
        'Không thể lưu tạm thông tin sàng lọc trên thiết bị. Vui lòng thử lại.',
      );
      return;
    }

    if (templateId) {
      navigation.navigate('RiskWarningScreening', {
        templateId,
        branchType,
      });
      return;
    }
    navigation.goBack();
  };

  return (
    <ScreenContainer
      testID="allergy-trigger-screening-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      <View style={styles.contentStack}>
        <WarmCard variant="summary" testID="allergy-screening-intro-card">
          <View style={styles.introHeaderRow}>
            <Text style={styles.eyebrow}>SÀNG LỌC BƯỚC 3</Text>
            <StatusBadge
              label={`${filledGroupCount}/4 nhóm đã khai`}
              tone={filledGroupCount > 0 ? 'teal' : 'neutral'}
            />
          </View>
          <Text style={styles.introTitle}>
            Yếu tố dị nguyên, phản vệ & bệnh nền
          </Text>
          <Text style={styles.introBody}>
            Khai báo các tác nhân bạn nghi ngờ gây đợt triệu chứng này. Nếu
            không nghi ngờ hoặc chưa rõ, bạn có thể để trống và bấm Tiếp tục.
          </Text>
        </WarmCard>

        {saveError ? (
          <AlertBox
            testID="allergy-screening-save-error"
            tone="danger"
            message={saveError}
          />
        ) : null}

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>4 nhóm dị nguyên nghi ngờ</Text>
          <Text style={styles.sectionCaption}>
            Chạm tiêu đề mỗi thẻ để thu gọn nếu không liên quan.
          </Text>

          {ALLERGY_TRIGGER_GROUPS.map(group => {
            const groupDraft = draft[group.key];
            const isExpanded = expandedGroups[group.key];
            const isFilled = hasGroupContent(draft, group.key);

            return (
              <WarmCard
                key={group.key}
                testID={`allergy-group-card-${group.key}`}
                style={styles.groupCard}
              >
                <Pressable
                  testID={`allergy-group-toggle-${group.key}`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                  accessibilityLabel={`${group.title}, ${
                    isExpanded ? 'đang mở' : 'đang thu gọn'
                  }`}
                  onPress={() => toggleGroupExpanded(group.key)}
                  style={({ pressed }) => [
                    styles.groupHeader,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <View style={styles.groupHeaderTextWrap}>
                    <View style={styles.groupTitleRow}>
                      <Text style={styles.groupTitle}>{group.title}</Text>
                      {isFilled ? (
                        <StatusBadge label="Đã nhập" tone="teal" />
                      ) : null}
                    </View>
                    <Text style={styles.groupSubtitle}>{group.subtitle}</Text>
                  </View>
                  <View style={styles.chevronWrap}>
                    <AppIcon
                      name={isExpanded ? 'chevron-left' : 'chevron-right'}
                      size={theme.icon.md}
                      color={theme.colors.textMuted}
                    />
                  </View>
                </Pressable>

                {isExpanded ? (
                  <View style={styles.groupBody}>
                    <FormField
                      testID={`allergy-group-${group.key}-agent`}
                      label={group.agentLabel}
                      placeholder={group.agentPlaceholder}
                      value={groupDraft.suspectedAgent}
                      onChangeText={text =>
                        updateGroupField(group.key, 'suspectedAgent', text)
                      }
                    />

                    <FormField
                      testID={`allergy-group-${group.key}-duration`}
                      label={group.durationLabel}
                      placeholder={group.durationPlaceholder}
                      helperText={group.durationHelperText}
                      value={groupDraft.exposureDuration}
                      onChangeText={text =>
                        updateGroupField(group.key, 'exposureDuration', text)
                      }
                    />

                    <View style={styles.questionBlock}>
                      <Text style={styles.questionLabel}>
                        Bạn đã từng phản ứng tương tự với yếu tố này chưa?
                      </Text>
                      <View style={styles.chipWrap}>
                        {SCREENING_TRI_STATE_OPTIONS.map(option => (
                          <FilterChip
                            key={option.value}
                            testID={`allergy-group-${group.key}-reaction-${option.value}`}
                            label={option.label}
                            tone="teal"
                            selected={
                              groupDraft.previousSimilarReaction ===
                              option.value
                            }
                            onPress={() =>
                              updateGroupReaction(group.key, option.value)
                            }
                          />
                        ))}
                      </View>
                    </View>
                  </View>
                ) : null}
              </WarmCard>
            );
          })}
        </View>

        <WarmCard
          testID="allergy-anaphylaxis-card"
          style={styles.sectionCard}
        >
          <Text style={styles.sectionTitle}>Tiền sử phản vệ / dị ứng nặng</Text>
          <Text style={styles.sectionCaption}>
            Bạn từng bị phản vệ (sốc phản vệ, khó thở, sưng môi/lưỡi, tụt huyết
            áp) hoặc dị ứng nghiêm trọng trước đây chưa?
          </Text>

          <View style={styles.chipWrap}>
            {SCREENING_TRI_STATE_OPTIONS.map(option => (
              <FilterChip
                key={option.value}
                testID={`anaphylaxis-history-${option.value}`}
                label={option.label}
                tone="teal"
                selected={draft.hasAnaphylaxisHistory === option.value}
                onPress={() => handleAnaphylaxisHistoryChange(option.value)}
              />
            ))}
          </View>

          {draft.hasAnaphylaxisHistory === 'yes' ? (
            <View style={styles.anaphylaxisDetailBlock}>
              <AlertBox
                testID="anaphylaxis-detail-hint"
                tone="warn"
                title="Lưu ý an toàn"
                message="Nếu nhớ tác nhân gây phản vệ (thuốc, thức ăn, nọc ong...), hãy ghi rõ để bác sĩ đánh giá nguy cơ. Bạn vẫn có thể tiếp tục nếu chưa nhớ chính xác."
              />
              <FormField
                testID="anaphylaxis-trigger-detail-input"
                label="Tác nhân / chi tiết phản vệ trước đây"
                placeholder="Ví dụ: Sốc phản vệ sau tiêm Penicillin năm 2023"
                value={draft.anaphylaxisTriggerDetail}
                onChangeText={text =>
                  setDraft(prev => ({
                    ...prev,
                    anaphylaxisTriggerDetail: text,
                  }))
                }
                multiline
                numberOfLines={3}
                style={styles.multilineInput}
              />
            </View>
          ) : null}
        </WarmCard>

        <WarmCard
          testID="allergy-comorbidities-card"
          style={styles.sectionCard}
        >
          <View style={styles.comorbidityHeaderRow}>
            <Text style={styles.sectionTitle}>Bệnh nền liên quan</Text>
            <StatusBadge
              label={`Đã chọn ${draft.comorbidities.length}`}
              tone={draft.comorbidities.length > 0 ? 'teal' : 'neutral'}
            />
          </View>
          <Text style={styles.sectionCaption}>
            Có thể chọn nhiều bệnh nền (giúp bác sĩ cân nhắc mức độ nguy cơ).
          </Text>

          <View style={styles.chipWrap}>
            {SCREENING_COMORBIDITIES.map(item => {
              const selected = draft.comorbidities.includes(item.key);
              return (
                <FilterChip
                  key={item.key}
                  testID={`comorbidity-chip-${item.key}`}
                  label={item.label}
                  tone="teal"
                  selected={selected}
                  onPress={() => toggleComorbidity(item.key)}
                />
              );
            })}
          </View>

          <FormField
            testID="other-comorbidity-detail-input"
            label="Bệnh nền khác (nếu có)"
            placeholder="Ví dụ: Bệnh tuyến giáp, đái tháo đường..."
            value={draft.otherComorbidityDetail}
            onChangeText={text =>
              setDraft(prev => ({
                ...prev,
                otherComorbidityDetail: text,
              }))
            }
          />
        </WarmCard>

        <View style={styles.footerBlock}>
          <LargeButton
            testID="allergy-screening-continue-btn"
            label="Tiếp tục"
            variant="primary"
            onPress={handleContinue}
          />
          <Text style={styles.footerHint}>
            Dữ liệu sàng lọc được lưu tạm an toàn trên thiết bị và tự động xóa
            khi bạn đăng xuất.
          </Text>
        </View>
      </View>
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    contentStack: {
      gap: theme.spacing.md,
    },
    introHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
    },
    eyebrow: {
      color: theme.colors.infoTealText,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      letterSpacing: 0.4,
    },
    introTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.xs,
    },
    introBody: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    sectionBlock: {
      gap: theme.spacing.smd,
    },
    sectionCard: {
      gap: theme.spacing.smd,
    },
    sectionTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    sectionCaption: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    groupCard: {
      gap: theme.spacing.smd,
    },
    groupHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      minHeight: theme.touchTarget.min,
    },
    groupHeaderTextWrap: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    groupTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    groupTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    groupSubtitle: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.regular,
    },
    chevronWrap: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '90deg' }],
    },
    groupBody: {
      gap: theme.spacing.smd,
      paddingTop: theme.spacing.sm,
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderSubtle,
    },
    questionBlock: {
      gap: theme.spacing.sm,
    },
    questionLabel: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    anaphylaxisDetailBlock: {
      gap: theme.spacing.smd,
      paddingTop: theme.spacing.xs,
    },
    multilineInput: {
      minHeight: 84,
      textAlignVertical: 'top',
    },
    comorbidityHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
    },
    footerBlock: {
      gap: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
    },
    footerHint: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.small,
      lineHeight: theme.typography.lineHeight.small,
      fontFamily: theme.typography.fontFamily.regular,
      textAlign: 'center',
    },
    pressed: {
      opacity: 0.78,
    },
  });
}
