import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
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
import {
  loadScreeningDraft,
  patchScreeningDraft,
} from '../storage/screeningDraftStore';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideNoteCallout,
  SlidePillBadge,
  SlideThreeLevelScale,
} from '../ui';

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

const SLIDE_GROUP_LABELS: Record<AllergyTriggerGroupKey, string> = {
  food: 'THỨC ĂN',
  medication: 'THUỐC',
  insect: 'CÔN TRÙNG ĐỐT / CHÍCH',
  other: 'YẾU TỐ KHÁC',
};

const SLIDE_GROUP_PLACEHOLDERS: Record<AllergyTriggerGroupKey, string> = {
  food: 'Tôm biển — nổi sau 30 phút',
  medication: 'Tên thuốc và thời gian từ lúc dùng...',
  insect: 'Loại và thời gian từ lúc bị đốt...',
  other: 'Mỹ phẩm, hoá chất, phấn hoa...',
};

export function AllergyTriggerScreeningScreen({
  navigation,
  route,
}: AllergyTriggerScreeningScreenProps): React.JSX.Element {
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

  const footerButton = (
    <Pressable
      testID="allergy-screening-continue-btn"
      accessibilityRole="button"
      onPress={handleContinue}
      style={({ pressed }) => [
        styles.primaryButton,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text style={styles.primaryButtonLabel}>Tiếp tục</Text>
    </Pressable>
  );

  return (
    <SlideFlowShell
      testID="allergy-trigger-screening-screen"
      tone="teal"
      progress={0.85}
      eyebrow="TIỀN SỬ DỊ NGUYÊN"
      badges={<SlidePillBadge label="BA CẤP 3.1" variant="neutral" />}
      title="Yếu tố nào bạn nghi ngờ gây ra đợt này?"
      footerExtra={footerButton}
    >
      <View style={styles.contentStack}>
        {isOffline ? (
          <SlideNoteCallout
            testID="allergy-screening-offline-notice"
            variant="sand"
            body="Đang ngoại tuyến. Thông tin sàng lọc vẫn được lưu tạm an toàn trên thiết bị."
          />
        ) : null}

        {saveError ? (
          <SlideNoteCallout
            testID="allergy-screening-save-error"
            variant="danger"
            body={saveError}
          />
        ) : null}

        <View style={styles.groupsStack}>
          {ALLERGY_TRIGGER_GROUPS.map(group => {
            const groupDraft = draft[group.key];
            const isExpanded = expandedGroups[group.key];
            const isFilled = hasGroupContent(draft, group.key);

            return (
              <View
                key={group.key}
                testID={`allergy-group-card-${group.key}`}
                style={styles.groupBlock}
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
                    styles.groupLabelRow,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.groupLabel}>
                    {SLIDE_GROUP_LABELS[group.key]}
                  </Text>
                  <View style={styles.groupMetaRight}>
                    {isFilled ? (
                      <SlidePillBadge label="Đã nhập" variant="acute" />
                    ) : null}
                    <Text style={styles.toggleText}>
                      {isExpanded ? 'Thu gọn' : 'Mở rộng'}
                    </Text>
                  </View>
                </Pressable>

                {isExpanded ? (
                  <View style={styles.groupBody}>
                    <TextInput
                      testID={`allergy-group-${group.key}-agent`}
                      value={groupDraft.suspectedAgent}
                      onChangeText={text =>
                        updateGroupField(group.key, 'suspectedAgent', text)
                      }
                      placeholder={SLIDE_GROUP_PLACEHOLDERS[group.key]}
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      style={styles.flatInput}
                    />

                    <TextInput
                      testID={`allergy-group-${group.key}-duration`}
                      value={groupDraft.exposureDuration}
                      onChangeText={text =>
                        updateGroupField(group.key, 'exposureDuration', text)
                      }
                      placeholder={group.durationPlaceholder}
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      style={styles.durationInput}
                    />

                    <View style={styles.sandReactionBox}>
                      <Text style={styles.reactionQuestion}>
                        Bạn đã từng phản ứng tương tự với yếu tố này chưa?
                      </Text>
                      <SlideThreeLevelScale
                        testID={`allergy-group-${group.key}-reaction`}
                        options={SCREENING_TRI_STATE_OPTIONS}
                        value={groupDraft.previousSimilarReaction}
                        tone="teal"
                        onChange={val =>
                          updateGroupReaction(
                            group.key,
                            val as ScreeningTriState,
                          )
                        }
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.divider} />

        <View
          testID="allergy-anaphylaxis-card"
          style={styles.extraSectionBlock}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Tiền sử phản vệ / dị ứng</Text>
            <SlidePillBadge
              label={`${filledGroupCount}/4 nhóm`}
              variant={filledGroupCount > 0 ? 'acute' : 'neutral'}
            />
          </View>
          <View style={styles.sandReactionBox}>
            <Text style={styles.reactionQuestion}>
              Bạn từng bị phản vệ (khó thở, sưng môi/lưỡi, tụt huyết áp) hoặc dị
              ứng nặng trước đây chưa?
            </Text>
            <SlideThreeLevelScale
              testID="anaphylaxis-history"
              options={SCREENING_TRI_STATE_OPTIONS}
              value={draft.hasAnaphylaxisHistory}
              tone="teal"
              onChange={val =>
                handleAnaphylaxisHistoryChange(val as ScreeningTriState)
              }
            />
          </View>

          {draft.hasAnaphylaxisHistory === 'yes' ? (
            <View style={styles.anaphylaxisDetailBlock}>
              <SlideNoteCallout
                testID="anaphylaxis-detail-hint"
                variant="danger"
                title="Lưu ý an toàn"
                body="Nếu nhớ tác nhân gây phản vệ (thuốc, thức ăn, nọc ong...), hãy ghi rõ để bác sĩ đánh giá nguy cơ. Bạn vẫn có thể tiếp tục nếu chưa nhớ chính xác."
              />
              <TextInput
                testID="anaphylaxis-trigger-detail-input"
                value={draft.anaphylaxisTriggerDetail}
                onChangeText={text =>
                  setDraft(prev => ({
                    ...prev,
                    anaphylaxisTriggerDetail: text,
                  }))
                }
                placeholder="Ví dụ: Sốc phản vệ sau tiêm Penicillin năm 2023"
                placeholderTextColor={SLIDE_COLORS.textDisabled}
                multiline
                numberOfLines={3}
                style={styles.multilineInput}
              />
            </View>
          ) : null}
        </View>

        <View
          testID="allergy-comorbidities-card"
          style={styles.extraSectionBlock}
        >
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Bệnh nền liên quan</Text>
            <SlidePillBadge
              label={`Đã chọn ${draft.comorbidities.length}`}
              variant={draft.comorbidities.length > 0 ? 'acute' : 'neutral'}
            />
          </View>
          <Text style={styles.sectionCaption}>
            Chọn tất cả bệnh nền bạn đang có để bác sĩ cân nhắc mức độ nguy cơ.
          </Text>

          <View style={styles.chipWrap}>
            {SCREENING_COMORBIDITIES.map(item => {
              const selected = draft.comorbidities.includes(item.key);
              return (
                <Pressable
                  key={item.key}
                  testID={`comorbidity-chip-${item.key}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  onPress={() => toggleComorbidity(item.key)}
                  style={({ pressed }) => [
                    styles.chip,
                    selected ? styles.chipSelected : styles.chipUnselected,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipLabel,
                      selected
                        ? styles.chipLabelSelected
                        : styles.chipLabelUnselected,
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.otherComorbidityBlock}>
            <Text style={styles.groupLabel}>BỆNH NỀN KHÁC (NẾU CÓ)</Text>
            <TextInput
              testID="other-comorbidity-detail-input"
              value={draft.otherComorbidityDetail}
              onChangeText={text =>
                setDraft(prev => ({
                  ...prev,
                  otherComorbidityDetail: text,
                }))
              }
              placeholder="Ví dụ: Bệnh tuyến giáp, đái tháo đường..."
              placeholderTextColor={SLIDE_COLORS.textDisabled}
              style={styles.flatInput}
            />
          </View>
        </View>

        <Text style={styles.footerHint}>
          Dữ liệu Bước 3 được dùng chung cho cả nhánh A và B — không hỏi lại ở
          bộ câu hỏi chi tiết.
        </Text>
      </View>
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  contentStack: {
    gap: 16,
    paddingBottom: 8,
  },
  groupsStack: {
    gap: 14,
  },
  groupBlock: {
    gap: 8,
  },
  groupLabelRow: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupLabel: {
    color: SLIDE_COLORS.textMuted,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    textTransform: 'uppercase',
  },
  groupMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleText: {
    color: SLIDE_COLORS.teal,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  groupBody: {
    gap: 8,
  },
  flatInput: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.text,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  durationInput: {
    minHeight: 46,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: SLIDE_COLORS.text,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  sandReactionBox: {
    backgroundColor: SLIDE_COLORS.sand,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
  },
  reactionQuestion: {
    color: SLIDE_COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  divider: {
    height: 1,
    backgroundColor: SLIDE_COLORS.divider,
    marginVertical: 2,
  },
  extraSectionBlock: {
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    flex: 1,
    color: SLIDE_COLORS.text,
    fontSize: 17,
    lineHeight: 23,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  sectionCaption: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  anaphylaxisDetailBlock: {
    gap: 10,
  },
  multilineInput: {
    minHeight: 84,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.text,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    textAlignVertical: 'top',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 42,
    borderRadius: SLIDE_METRICS.radiusBadge,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
  },
  chipSelected: {
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.teal,
  },
  chipLabel: {
    fontSize: 14,
    lineHeight: 19,
  },
  chipLabelUnselected: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  chipLabelSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  otherComorbidityBlock: {
    gap: 6,
    marginTop: 4,
  },
  footerHint: {
    color: SLIDE_COLORS.textMuted,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: 17,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    textAlign: 'center',
    marginTop: 4,
  },
  primaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonLabel: {
    color: SLIDE_COLORS.onSolid,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  pressed: {
    opacity: 0.85,
  },
});
