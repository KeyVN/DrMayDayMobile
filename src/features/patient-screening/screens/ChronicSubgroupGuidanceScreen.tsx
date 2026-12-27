import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import {
  CHRONIC_GUIDANCE_COPY,
  CHRONIC_SCALE_DEFINITIONS,
  CHRONIC_SUBGROUP_ORDER,
  CHRONIC_SUBGROUPS,
  resolveChronicSubgroup,
  type ChronicSubgroupKey,
} from '../content/chronicSubgroupContent';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideHeroBanner,
  SlideNoteCallout,
  SlidePillBadge,
} from '../ui';

export type ChronicSubgroupGuidanceScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'ChronicSubgroupGuidance'
>;

export function ChronicSubgroupGuidanceScreen({
  navigation,
  route,
}: ChronicSubgroupGuidanceScreenProps): React.JSX.Element {
  const [selectedSubgroup, setSelectedSubgroup] = useState<ChronicSubgroupKey>(
    () => resolveChronicSubgroup(route.params?.initialSubgroup),
  );

  const activeSubgroup = CHRONIC_SUBGROUPS[selectedSubgroup];

  const handleStartQuestionnaire = () => {
    const templateId = route.params?.templateId;
    if (templateId) {
      navigation.navigate('CreateMedicalRecord', { templateId });
      return;
    }
    navigation.navigate('CreateMedicalRecord');
  };

  const handleDefer = () => {
    navigation.navigate('MedicalRecordHistory');
  };

  return (
    <SlideFlowShell
      testID="chronic-subgroup-guidance-screen"
      tone="ink"
      footerExtra={
        <View style={styles.footerButtons}>
          <Pressable
            testID="chronic-start-questionnaire-btn"
            accessibilityRole="button"
            onPress={handleStartQuestionnaire}
            style={({ pressed }) => [
              styles.primaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.primaryButtonText}>
              {CHRONIC_GUIDANCE_COPY.ctaLabel}
            </Text>
          </Pressable>
          <Pressable
            testID="chronic-defer-btn"
            accessibilityRole="button"
            onPress={handleDefer}
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {CHRONIC_GUIDANCE_COPY.deferLabel}
            </Text>
          </Pressable>
        </View>
      }
    >
      <View style={styles.sectionGap}>
        <SlideHeroBanner
          testID="chronic-subgroup-detail-card"
          tone="ink"
          eyebrow={CHRONIC_GUIDANCE_COPY.heroEyebrow}
          title={activeSubgroup.heroTitle}
          subtitle={activeSubgroup.heroSubtitle}
        />
      </View>

      <Text style={styles.eyebrow}>{CHRONIC_GUIDANCE_COPY.scalesSectionTitle}</Text>
      <View style={styles.scaleList}>
        {activeSubgroup.scales.map(scaleKey => {
          const scale = CHRONIC_SCALE_DEFINITIONS[scaleKey];
          return (
            <View
              key={scale.key}
              testID={`chronic-scale-card-${scale.key}`}
              style={styles.scaleRow}
            >
              <Text style={styles.scaleRowLabel}>{scale.rowLabel}</Text>
              <Text style={styles.scaleRowMeta}>{scale.rowMeta}</Text>
            </View>
          );
        })}
      </View>

      <Text style={styles.eyebrow}>{CHRONIC_GUIDANCE_COPY.selectorLabel}</Text>
      <View testID="chronic-subgroup-chip-group" style={styles.chipRow}>
        {CHRONIC_SUBGROUP_ORDER.map(key => {
          const item = CHRONIC_SUBGROUPS[key];
          const isSelected = selectedSubgroup === key;
          return (
            <Pressable
              key={key}
              testID={`subgroup-chip-${key}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, checked: isSelected }}
              onPress={() => setSelectedSubgroup(key)}
              style={({ pressed }) => [
                styles.chip,
                isSelected ? styles.chipSelected : styles.chipDefault,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  isSelected ? styles.chipTextSelected : styles.chipTextDefault,
                ]}
              >
                {item.shortLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.detailSummary}>
        <View style={styles.detailBadgeRow}>
          <SlidePillBadge
            testID="chronic-subgroup-badge"
            label={activeSubgroup.badgeLabel}
            variant={
              activeSubgroup.badgeTone === 'danger' ? 'new' : 'chronic'
            }
          />
        </View>
        <Text testID="chronic-subgroup-title" style={styles.subgroupTitle}>
          {activeSubgroup.title}
        </Text>
        <Text style={styles.subgroupSubtitle}>{activeSubgroup.subtitle}</Text>
      </View>

      <View style={styles.sectionGap}>
        <SlideNoteCallout
          testID="chronic-subgroup-alert"
          variant={activeSubgroup.alertTone === 'danger' ? 'danger' : 'sand'}
          title={activeSubgroup.alertTitle}
          body={activeSubgroup.alertMessage}
        />
      </View>

      <View style={styles.disclaimerWrap}>
        <SlideNoteCallout
          testID="chronic-medical-disclaimer"
          variant="sand"
          body={CHRONIC_GUIDANCE_COPY.medicalDisclaimer}
        />
      </View>

      <Text testID="chronic-prefill-note" style={styles.prefillNote}>
        {CHRONIC_GUIDANCE_COPY.prefillNote}
      </Text>
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  sectionGap: {
    marginBottom: 18,
  },
  eyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  scaleList: {
    gap: 10,
    marginBottom: 20,
  },
  scaleRow: {
    minHeight: SLIDE_METRICS.touchMin,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  scaleRowLabel: {
    flex: 1,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  scaleRowMeta: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: SLIDE_METRICS.radiusBadge,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipDefault: {
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
  },
  chipSelected: {
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
  chipText: {
    fontSize: 13,
    lineHeight: 18,
  },
  chipTextDefault: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  chipTextSelected: {
    color: SLIDE_COLORS.ink,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  detailSummary: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.sandBorder,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  detailBadgeRow: {
    marginBottom: 8,
  },
  subgroupTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 4,
  },
  subgroupSubtitle: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  disclaimerWrap: {
    marginBottom: 12,
  },
  prefillNote: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    marginBottom: 8,
  },
  footerButtons: {
    gap: 10,
  },
  primaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  primaryButtonText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  secondaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  secondaryButtonText: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.optionLabel.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionLabel.lineHeight,
  },
  pressed: {
    opacity: 0.85,
  },
});
