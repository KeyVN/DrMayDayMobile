import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  LargeButton,
  ScreenContainer,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import {
  ACUTE_GUIDANCE_CONTENT,
  type AcuteGuidanceMilestone,
} from '../content/acuteGuidanceContent';

export type AcuteGuidanceScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'AcuteGuidance'
>;

export function AcuteGuidanceScreen({
  navigation,
  route,
}: AcuteGuidanceScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const rawTemplateId = route.params?.templateId;
  const templateId =
    typeof rawTemplateId === 'string' && rawTemplateId.trim().length > 0
      ? rawTemplateId.trim()
      : undefined;
  const hasHighRiskNotice = route.params?.hasHighRiskNotice === true;

  const handleStartRecord = () => {
    if (templateId) {
      navigation.navigate('CreateMedicalRecord', { templateId });
      return;
    }
    navigation.navigate('CreateMedicalRecord');
  };

  const handleDefer = () => {
    navigation.navigate('MedicalRecordHistory');
  };

  const handleOpenRedAlert = () => {
    navigation.navigate('RedAlertScreening', {
      returnTo: 'MedicalRecordHistory',
    });
  };

  const getMilestonePalette = (severity: AcuteGuidanceMilestone['severity']) => {
    switch (severity) {
      case 'danger':
        return {
          surface: theme.colors.dangerSurface,
          border: theme.colors.dangerBorder,
          accent: theme.colors.danger,
          text: theme.colors.dangerText,
        };
      case 'warning':
        return {
          surface: theme.colors.warningSurface,
          border: theme.colors.warningBorder,
          accent: theme.colors.warning,
          text: theme.colors.warningText,
        };
      case 'info':
      default:
        return {
          surface: theme.colors.infoSurface,
          border: theme.colors.infoBorder,
          accent: theme.colors.info,
          text: theme.colors.textSecondary,
        };
    }
  };

  return (
    <ScreenContainer
      testID="acute-guidance-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      {hasHighRiskNotice ? (
        <AlertBox
          testID="acute-guidance-high-risk-notice"
          tone="warning"
          title={ACUTE_GUIDANCE_CONTENT.highRiskBannerTitle}
          message={ACUTE_GUIDANCE_CONTENT.highRiskBannerMessage}
          style={styles.sectionGap}
        />
      ) : null}

      <WarmCard
        testID="acute-guidance-conclusion-card"
        variant={hasHighRiskNotice ? 'default' : 'summary'}
        accentColor={
          hasHighRiskNotice ? theme.colors.warning : theme.colors.success
        }
        style={
          hasHighRiskNotice
            ? [styles.sectionGap, styles.highRiskConclusionCard]
            : styles.sectionGap
        }
      >
        <View style={styles.badgeRow}>
          <StatusBadge
            testID="acute-guidance-branch-badge"
            label={
              hasHighRiskNotice
                ? 'Nhánh A · Cần lưu ý nguy cơ cao'
                : ACUTE_GUIDANCE_CONTENT.badgeLabel
            }
            tone={hasHighRiskNotice ? 'warning' : 'success'}
            icon={hasHighRiskNotice ? 'shield-alert' : 'check-circle'}
          />
          <StatusBadge
            label={ACUTE_GUIDANCE_CONTENT.durationBadgeLabel}
            tone={hasHighRiskNotice ? 'warning' : 'teal'}
            icon="clock"
          />
        </View>

        <Text
          testID="acute-guidance-title"
          accessibilityRole="header"
          style={styles.conclusionTitle}
        >
          {ACUTE_GUIDANCE_CONTENT.conclusionTitle}
        </Text>
        <Text style={styles.conclusionSummary}>
          {ACUTE_GUIDANCE_CONTENT.conclusionSummary}
        </Text>
      </WarmCard>

      <WarmCard
        testID="acute-guidance-home-care-card"
        variant="default"
        style={styles.sectionGap}
      >
        <View style={styles.cardHeaderRow}>
          <AppIcon name="home" size={20} color={theme.colors.primary} />
          <Text style={styles.cardTitle}>
            {ACUTE_GUIDANCE_CONTENT.homeCareTitle}
          </Text>
        </View>

        <View style={styles.bulletList}>
          {ACUTE_GUIDANCE_CONTENT.homeCareItems.map((item, index) => (
            <View
              key={`home-care-${index}`}
              testID={`acute-guidance-home-care-item-${index}`}
              style={styles.bulletRow}
            >
              <View style={styles.bulletDotWrap}>
                <View style={styles.bulletDot} />
              </View>
              <Text style={styles.bulletText}>{item}</Text>
            </View>
          ))}
        </View>
      </WarmCard>

      <WarmCard
        testID="acute-guidance-milestones-card"
        variant="default"
        accentColor={theme.colors.danger}
        style={styles.sectionGap}
      >
        <View style={styles.cardHeaderRow}>
          <AppIcon name="alert-circle" size={20} color={theme.colors.danger} />
          <Text style={styles.milestonesTitle}>
            {ACUTE_GUIDANCE_CONTENT.milestonesTitle}
          </Text>
        </View>
        <Text style={styles.milestonesSubtitle}>
          {ACUTE_GUIDANCE_CONTENT.milestonesSubtitle}
        </Text>

        <View style={styles.milestoneList}>
          {ACUTE_GUIDANCE_CONTENT.milestones.map(milestone => {
            const palette = getMilestonePalette(milestone.severity);
            return (
              <View
                key={milestone.id}
                testID={`acute-guidance-milestone-${milestone.id}`}
                style={[
                  styles.milestoneItem,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.milestoneOrderBadge,
                    { backgroundColor: palette.accent },
                  ]}
                >
                  <Text style={styles.milestoneOrderText}>
                    {milestone.order}
                  </Text>
                </View>

                <View style={styles.milestoneContent}>
                  <View style={styles.milestoneTitleRow}>
                    <AppIcon
                      name={milestone.icon}
                      size={16}
                      color={palette.accent}
                    />
                    <Text
                      style={[
                        styles.milestoneItemTitle,
                        { color: palette.text },
                      ]}
                    >
                      {milestone.title}
                    </Text>
                  </View>
                  <Text style={styles.milestoneDescription}>
                    {milestone.description}
                  </Text>

                  {milestone.redAlertShortcutLabel ? (
                    <Pressable
                      testID="acute-guidance-red-alert-shortcut"
                      accessibilityRole="button"
                      accessibilityLabel={milestone.redAlertShortcutLabel}
                      onPress={handleOpenRedAlert}
                      style={({ pressed }) => [
                        styles.shortcutButton,
                        pressed ? styles.shortcutPressed : null,
                      ]}
                    >
                      <Text style={styles.shortcutLabel}>
                        {milestone.redAlertShortcutLabel}
                      </Text>
                      <AppIcon
                        name="chevron-right"
                        size={16}
                        color={theme.colors.danger}
                      />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>
      </WarmCard>

      <AlertBox
        testID="acute-guidance-disclaimer"
        tone="info"
        title={ACUTE_GUIDANCE_CONTENT.disclaimerTitle}
        message={ACUTE_GUIDANCE_CONTENT.disclaimerMessage}
        style={styles.disclaimerGap}
      />

      <View style={styles.actionsContainer}>
        <LargeButton
          testID="acute-guidance-continue-btn"
          label={ACUTE_GUIDANCE_CONTENT.primaryCtaLabel}
          variant="primary"
          onPress={handleStartRecord}
        />
        <LargeButton
          testID="acute-guidance-defer-btn"
          label={ACUTE_GUIDANCE_CONTENT.secondaryCtaLabel}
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
    highRiskConclusionCard: {
      backgroundColor: theme.colors.warningSurface,
      borderColor: theme.colors.warningBorder,
    },
    disclaimerGap: {
      marginBottom: theme.spacing.lg,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.smd,
    },
    conclusionTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.heading,
      lineHeight: theme.typography.lineHeight.heading,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      marginBottom: theme.spacing.xs,
    },
    conclusionSummary: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
    },
    cardHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.smd,
    },
    cardTitle: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    bulletList: {
      gap: theme.spacing.smd,
    },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.smd,
    },
    bulletDotWrap: {
      height: theme.typography.lineHeight.body,
      justifyContent: 'center',
    },
    bulletDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.colors.primary,
    },
    bulletText: {
      flex: 1,
      color: theme.colors.textSecondary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
    },
    milestonesTitle: {
      flex: 1,
      color: theme.colors.dangerText,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
      letterSpacing: 0.4,
    },
    milestonesSubtitle: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
      marginBottom: theme.spacing.smd,
    },
    milestoneList: {
      gap: theme.spacing.smd,
    },
    milestoneItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      borderWidth: 1,
      borderRadius: theme.radii.md,
      padding: theme.spacing.smd,
      gap: theme.spacing.smd,
    },
    milestoneOrderBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: theme.spacing.xxs,
    },
    milestoneOrderText: {
      color: theme.colors.onDanger,
      fontSize: theme.typography.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    milestoneContent: {
      flex: 1,
      gap: theme.spacing.xs,
    },
    milestoneTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
    },
    milestoneItemTitle: {
      flex: 1,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    milestoneDescription: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.regular,
    },
    shortcutButton: {
      minHeight: theme.touchTarget.min,
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: theme.spacing.xs,
      marginTop: theme.spacing.xs,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radii.pill,
      borderWidth: 1,
      borderColor: theme.colors.dangerBorder,
      backgroundColor: theme.colors.surface,
    },
    shortcutPressed: {
      opacity: 0.85,
    },
    shortcutLabel: {
      color: theme.colors.danger,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    actionsContainer: {
      gap: theme.spacing.smd,
    },
  });
}
