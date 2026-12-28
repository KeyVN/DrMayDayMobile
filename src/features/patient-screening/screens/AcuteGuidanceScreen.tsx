import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { OfflineBanner } from '../../../core/ui';
import { ACUTE_GUIDANCE_CONTENT } from '../content/acuteGuidanceContent';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideHeroBanner,
  SlideNoteCallout,
} from '../ui';

export type AcuteGuidanceScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'AcuteGuidance'
>;

/**
 * Màn tư vấn A.0 (Nhánh A — Mày đay cấp) khớp 1:1 Slide 7:
 * - Nền trắng #FFFFFF, hero Teal #1F7D86
 * - 3 thẻ trắng phẳng "HÃY ĐẾN CƠ SỞ Y TẾ NẾU" (không icon, không đổ bóng)
 * - Hộp ghi chú cát ấm phẳng #F1EEE8 chờ bác sĩ duyệt câu chữ
 * - Nút chính Teal "Khai báo chi tiết bệnh án" + link phụ "Để sau"
 */
export function AcuteGuidanceScreen({
  navigation,
  route,
}: AcuteGuidanceScreenProps): React.JSX.Element {
  const { isOffline } = useNetworkStatus();

  const rawTemplateId = route.params?.templateId;
  const templateId =
    typeof rawTemplateId === 'string' && rawTemplateId.trim().length > 0
      ? rawTemplateId.trim()
      : undefined;
  const hasHighRiskNotice = route.params?.hasHighRiskNotice === true;

  const handleStartRecord = () => {
    if (templateId) {
      navigation.navigate('CreateMedicalRecord', {
        templateId,
        showOverviewMap: true,
      });
      return;
    }
    navigation.navigate('CreateMedicalRecord', { showOverviewMap: true });
  };

  const handleDefer = () => {
    navigation.navigate('MedicalRecordHistory');
  };

  const handleOpenRedAlert = () => {
    navigation.navigate('RedAlertScreening', {
      returnTo: 'MedicalRecordHistory',
    });
  };

  const footerActions = (
    <View style={styles.footerActions}>
      <Pressable
        testID="acute-guidance-continue-btn"
        accessibilityRole="button"
        accessibilityLabel={ACUTE_GUIDANCE_CONTENT.primaryCtaLabel}
        onPress={handleStartRecord}
        style={({ pressed }) => [
          styles.primaryButton,
          pressed ? styles.pressed : null,
        ]}
      >
        <Text numberOfLines={1} style={styles.primaryLabel}>
          {ACUTE_GUIDANCE_CONTENT.primaryCtaLabel}
        </Text>
      </Pressable>

      <Pressable
        testID="acute-guidance-defer-btn"
        accessibilityRole="button"
        accessibilityLabel={ACUTE_GUIDANCE_CONTENT.secondaryCtaLabel}
        onPress={handleDefer}
        style={({ pressed }) => [
          styles.secondaryButton,
          pressed ? styles.pressed : null,
        ]}
      >
        <Text numberOfLines={1} style={styles.secondaryLabel}>
          {ACUTE_GUIDANCE_CONTENT.secondaryCtaLabel}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <SlideFlowShell
      tone="teal"
      testID="acute-guidance-screen"
      footerExtra={footerActions}
    >
      <View style={styles.content}>
        {isOffline ? (
          <OfflineBanner
            testID="acute-guidance-offline-banner"
            isOffline={isOffline}
          />
        ) : null}

        {hasHighRiskNotice ? (
          <SlideNoteCallout
            testID="acute-guidance-high-risk-notice"
            variant="danger"
            title={ACUTE_GUIDANCE_CONTENT.highRiskBannerTitle}
            body={ACUTE_GUIDANCE_CONTENT.highRiskBannerMessage}
          />
        ) : null}

        <View testID="acute-guidance-conclusion-card">
          <SlideHeroBanner
            tone="teal"
            eyebrow={
              hasHighRiskNotice
                ? 'NHÁNH A · CẦN LƯU Ý NGUY CƠ CAO'
                : ACUTE_GUIDANCE_CONTENT.heroEyebrow
            }
            title={ACUTE_GUIDANCE_CONTENT.conclusionTitle}
            subtitle={ACUTE_GUIDANCE_CONTENT.conclusionSummary}
          />
        </View>

        <View
          testID="acute-guidance-milestones-card"
          style={styles.milestonesSection}
        >
          <Text style={styles.milestonesEyebrow}>
            {ACUTE_GUIDANCE_CONTENT.milestonesTitle}
          </Text>

          <View style={styles.milestoneList}>
            {ACUTE_GUIDANCE_CONTENT.milestones.map(milestone => {
              const isRedFlag = milestone.id === 'red_flag';

              if (isRedFlag) {
                return (
                  <Pressable
                    key={milestone.id}
                    testID="acute-guidance-red-alert-shortcut"
                    accessibilityRole="button"
                    accessibilityLabel={`${milestone.title}. ${
                      milestone.redAlertShortcutLabel ?? ''
                    }`}
                    onPress={handleOpenRedAlert}
                    style={({ pressed }) => [
                      styles.milestoneCard,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      testID={`acute-guidance-milestone-${milestone.id}`}
                      style={styles.milestoneText}
                    >
                      {milestone.title}
                    </Text>
                  </Pressable>
                );
              }

              return (
                <View
                  key={milestone.id}
                  testID={`acute-guidance-milestone-${milestone.id}`}
                  style={styles.milestoneCard}
                >
                  <Text style={styles.milestoneText}>{milestone.title}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <SlideNoteCallout
          testID="acute-guidance-disclaimer"
          variant="sand"
          body={ACUTE_GUIDANCE_CONTENT.disclaimerMessage}
        />
      </View>
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingTop: 12,
    gap: 18,
  },
  milestonesSection: {
    gap: 10,
  },
  milestonesEyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  milestoneList: {
    gap: 10,
  },
  milestoneCard: {
    minHeight: SLIDE_METRICS.touchMin,
    justifyContent: 'center',
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.sandBorder,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  milestoneText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  footerActions: {
    gap: 6,
  },
  primaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryLabel: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  secondaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  secondaryLabel: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  pressed: {
    opacity: 0.86,
  },
});
