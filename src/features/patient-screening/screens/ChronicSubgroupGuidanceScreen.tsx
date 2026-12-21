import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  FilterChip,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import {
  CHRONIC_GUIDANCE_COPY,
  CHRONIC_SCALE_DEFINITIONS,
  CHRONIC_SUBGROUP_ORDER,
  CHRONIC_SUBGROUPS,
  resolveChronicSubgroup,
  type ChronicSubgroupKey,
  type SubgroupAccentColorKey,
} from '../content/chronicSubgroupContent';

export type ChronicSubgroupGuidanceScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'ChronicSubgroupGuidance'
>;

function getAccentColor(
  accentKey: SubgroupAccentColorKey,
  theme: ThemeTokens,
): string {
  const map: Record<SubgroupAccentColorKey, string> = {
    primary: theme.colors.primary,
    warning: theme.colors.warning,
    info: theme.colors.info,
    danger: theme.colors.danger,
  };
  return map[accentKey];
}

export function ChronicSubgroupGuidanceScreen({
  navigation,
  route,
}: ChronicSubgroupGuidanceScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [selectedSubgroup, setSelectedSubgroup] = useState<ChronicSubgroupKey>(
    () => resolveChronicSubgroup(route.params?.initialSubgroup),
  );

  const activeSubgroup = CHRONIC_SUBGROUPS[selectedSubgroup];
  const accentColor = getAccentColor(activeSubgroup.accentColorKey, theme);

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
    <ScreenContainer
      testID="chronic-subgroup-guidance-screen"
      edges={['left', 'right']}
      showOfflineBanner={false}
    >
      <WarmCard variant="hero" style={styles.sectionGap}>
        <Text style={styles.heroEyebrow}>
          {CHRONIC_GUIDANCE_COPY.heroEyebrow}
        </Text>
        <Text style={styles.heroTitle}>{CHRONIC_GUIDANCE_COPY.heroTitle}</Text>
        <Text style={styles.heroSubtitle}>
          {CHRONIC_GUIDANCE_COPY.heroSubtitle}
        </Text>
      </WarmCard>

      <Text style={styles.selectorLabel}>
        {CHRONIC_GUIDANCE_COPY.selectorLabel}
      </Text>
      <View
        testID="chronic-subgroup-chip-group"
        style={styles.chipRow}
      >
        {CHRONIC_SUBGROUP_ORDER.map(key => {
          const item = CHRONIC_SUBGROUPS[key];
          return (
            <FilterChip
              key={key}
              testID={`subgroup-chip-${key}`}
              label={item.shortLabel}
              selected={selectedSubgroup === key}
              tone="teal"
              onPress={() => setSelectedSubgroup(key)}
            />
          );
        })}
      </View>

      <WarmCard
        testID="chronic-subgroup-detail-card"
        accentColor={accentColor}
        style={styles.sectionGap}
      >
        <View style={styles.cardHeaderRow}>
          <StatusBadge
            testID="chronic-subgroup-badge"
            label={activeSubgroup.badgeLabel}
            tone={activeSubgroup.badgeTone}
          />
        </View>
        <Text
          testID="chronic-subgroup-title"
          style={styles.subgroupTitle}
        >
          {activeSubgroup.title}
        </Text>
        <Text style={styles.subgroupSubtitle}>{activeSubgroup.subtitle}</Text>
        <Text style={styles.recommendationText}>
          {activeSubgroup.recommendation}
        </Text>
      </WarmCard>

      <AlertBox
        testID="chronic-subgroup-alert"
        tone={activeSubgroup.alertTone}
        title={activeSubgroup.alertTitle}
        message={activeSubgroup.alertMessage}
        style={styles.sectionGap}
      />

      <SectionHeader
        title={CHRONIC_GUIDANCE_COPY.scalesSectionTitle}
        rightAccessory={
          <StatusBadge
            label={`${activeSubgroup.scales.length} thang điểm`}
            tone="neutral"
          />
        }
        style={styles.scalesHeader}
      />

      <View style={styles.scaleList}>
        {activeSubgroup.scales.map(scaleKey => {
          const scale = CHRONIC_SCALE_DEFINITIONS[scaleKey];
          return (
            <WarmCard
              key={scale.key}
              testID={`chronic-scale-card-${scale.key}`}
              variant="subtle"
              style={styles.scaleCard}
            >
              <View style={styles.scaleTopRow}>
                <Text style={styles.scaleCode}>{scale.key}</Text>
                <StatusBadge
                  label={scale.durationOrCount}
                  tone={scale.badgeTone}
                />
              </View>
              <Text style={styles.scaleName}>{scale.name}</Text>
              <Text style={styles.scaleSummary}>{scale.summary}</Text>
            </WarmCard>
          );
        })}
      </View>

      <AlertBox
        testID="chronic-medical-disclaimer"
        tone="info"
        message={CHRONIC_GUIDANCE_COPY.medicalDisclaimer}
        style={styles.sectionGap}
      />

      <Text testID="chronic-prefill-note" style={styles.prefillNote}>
        {CHRONIC_GUIDANCE_COPY.prefillNote}
      </Text>

      <View style={styles.actionsContainer}>
        <LargeButton
          testID="chronic-start-questionnaire-btn"
          label={CHRONIC_GUIDANCE_COPY.ctaLabel}
          variant="primary"
          onPress={handleStartQuestionnaire}
        />
        <LargeButton
          testID="chronic-defer-btn"
          label="Để sau"
          variant="surface"
          onPress={handleDefer}
        />
      </View>
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    sectionGap: {
      marginBottom: theme.spacing.md,
    },
    heroEyebrow: {
      color: theme.colors.primaryBorder,
      fontSize: theme.typography.small,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.xs,
    },
    heroTitle: {
      color: theme.colors.onSecondary,
      fontSize: theme.typography.heading,
      lineHeight: theme.typography.lineHeight.heading,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.xs,
    },
    heroSubtitle: {
      color: theme.colors.borderSubtle,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    selectorLabel: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.sm,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.md,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: theme.spacing.sm,
    },
    subgroupTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.xxs,
    },
    subgroupSubtitle: {
      color: theme.colors.primary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      marginBottom: theme.spacing.sm,
    },
    recommendationText: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    scalesHeader: {
      marginBottom: theme.spacing.sm,
    },
    scaleList: {
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.md,
    },
    scaleCard: {
      padding: theme.spacing.smd,
    },
    scaleTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.xs,
    },
    scaleCode: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    scaleName: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      marginBottom: theme.spacing.xxs,
    },
    scaleSummary: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      fontWeight: theme.typography.fontWeight.regular,
    },
    prefillNote: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
      textAlign: 'center',
      marginBottom: theme.spacing.smd,
    },
    actionsContainer: {
      gap: theme.spacing.smd,
      marginBottom: theme.spacing.lg,
    },
  });
}
