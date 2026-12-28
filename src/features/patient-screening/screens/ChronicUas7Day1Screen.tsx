import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { patchScreeningDraft } from '../storage/screeningDraftStore';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideNoteCallout,
  SlidePillBadge,
} from '../ui';

export type ChronicUas7Day1ScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'ChronicUas7Day1'
>;

interface ScoreChoice {
  value: number;
  label: string;
  scoreLabel?: string;
}

const WHEAL_OPTIONS: ReadonlyArray<ScoreChoice> = [
  { value: 0, label: 'Không có', scoreLabel: '0' },
  { value: 1, label: 'Nhẹ — dưới 20 nốt', scoreLabel: '1' },
  { value: 2, label: 'Trung bình — 20–50 nốt', scoreLabel: '2' },
  { value: 3, label: 'Nhiều — trên 50 nốt', scoreLabel: '3' },
];

const ITCH_OPTIONS: ReadonlyArray<ScoreChoice> = [
  { value: 0, label: 'Không ngứa' },
  { value: 2, label: 'Ngứa vừa — có ảnh hưởng sinh hoạt' },
  { value: 3, label: 'Ngứa nặng — mất ngủ' },
];

/**
 * Slide 9 (Right phone) — `UAS7 · NGÀY 1/7` (`BA MẠN`) inside Chronic / Angioedema record flow.
 * Saves Day 1 score into encrypted screening draft and navigates straight to `B.map` (10 mục khai báo).
 */
export function ChronicUas7Day1Screen({
  navigation,
  route,
}: ChronicUas7Day1ScreenProps): React.JSX.Element {
  const userId = useSessionStore(state => state.user?.id?.trim() ?? '');
  const [whealScore, setWhealScore] = useState<number>(0);
  const [itchScore, setItchScore] = useState<number>(0);

  const navigateToChronicRecord = () => {
    const templateId = route.params?.templateId;
    if (templateId) {
      navigation.navigate('CreateMedicalRecord', {
        templateId,
        showOverviewMap: true,
      });
      return;
    }
    navigation.navigate('CreateMedicalRecord', { showOverviewMap: true });
  };

  const handleSaveDay1 = () => {
    if (userId) {
      try {
        patchScreeningDraft(userId, {
          uas7Day1: {
            whealScore,
            itchScore,
            recordedAt: new Date().toISOString(),
          },
        });
      } catch {
        // Best-effort local persistence; still advance into B.map.
      }
    }
    navigateToChronicRecord();
  };

  return (
    <SlideFlowShell
      testID="chronic-uas7-day1-screen"
      tone="ink"
      progress={0.14}
      eyebrow="UAS7 · NGÀY 1/7"
      badges={<SlidePillBadge label="BA MẠN" variant="chronic" />}
      footerExtra={
        <View style={styles.footerActions}>
          <Pressable
            testID="chronic-uas7-day1-save-btn"
            accessibilityRole="button"
            onPress={handleSaveDay1}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.primaryButtonText}>Lưu ngày 1</Text>
          </Pressable>
          <Pressable
            testID="chronic-uas7-day1-skip-btn"
            accessibilityRole="button"
            onPress={navigateToChronicRecord}
            style={({ pressed }) => [
              styles.skipButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.skipButtonText}>
              Bỏ qua, vào khai báo bệnh án
            </Text>
          </Pressable>
        </View>
      }
    >
      <View style={styles.sectionBlock}>
        <Text style={styles.questionTitle}>
          Hôm nay bạn có bao nhiêu nốt sẩn phù?
        </Text>
        <View style={styles.optionList}>
          {WHEAL_OPTIONS.map(option => {
            const selected = whealScore === option.value;
            return (
              <Pressable
                key={option.value}
                testID={`chronic-uas7-wheal-${option.value}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setWhealScore(option.value)}
                style={({ pressed }) => [
                  styles.optionRow,
                  selected
                    ? styles.optionRowSelected
                    : styles.optionRowUnselected,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text
                  style={[
                    styles.optionLabel,
                    selected ? styles.optionLabelSelected : null,
                  ]}
                >
                  {option.label}
                </Text>
                {option.scoreLabel ? (
                  <Text
                    style={[
                      styles.scoreValue,
                      selected ? styles.scoreValueSelected : null,
                    ]}
                  >
                    {option.scoreLabel}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.sectionBlock}>
        <Text style={styles.questionTitle}>Mức độ ngứa hôm nay</Text>
        <View style={styles.optionList}>
          {ITCH_OPTIONS.map(option => {
            const selected = itchScore === option.value;
            return (
              <Pressable
                key={option.value}
                testID={`chronic-uas7-itch-${option.value}`}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => setItchScore(option.value)}
                style={({ pressed }) => [
                  styles.optionRow,
                  selected
                    ? styles.optionRowSelected
                    : styles.optionRowUnselected,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text
                  style={[
                    styles.optionLabel,
                    selected ? styles.optionLabelSelected : null,
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <SlideNoteCallout
        testID="chronic-uas7-day1-note"
        variant="sand"
        body="Nhắc điền mỗi tối, đủ 7 ngày mới ra điểm UAS7."
      />
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  sectionBlock: {
    marginBottom: 18,
  },
  questionTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 20,
    lineHeight: 27,
    marginBottom: 12,
  },
  optionList: {
    gap: 10,
  },
  optionRow: {
    minHeight: SLIDE_METRICS.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  optionRowUnselected: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
  },
  optionRowSelected: {
    backgroundColor: SLIDE_COLORS.inkSoft,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
  },
  optionLabel: {
    flex: 1,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  optionLabelSelected: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  scoreValue: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 16,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  scoreValueSelected: {
    color: SLIDE_COLORS.ink,
  },
  footerActions: {
    gap: 8,
  },
  primaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 16,
    lineHeight: 20,
  },
  skipButton: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  skipButtonText: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.86,
  },
});
