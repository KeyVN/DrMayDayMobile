import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  PatientScreeningSession,
  RiskAssessmentResult,
  ScreeningBranchType,
} from '../../../contracts/patientScreening.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { ErrorBanner } from '../../../core/ui';
import { NearestBranchSheet } from '../components/NearestBranchSheet';
import {
  evaluateScreeningRisk,
  RISK_ASSESSMENT_DISCLAIMER,
} from '../engine/riskAssessmentEngine';
import {
  loadScreeningDraft,
  patchScreeningDraft,
} from '../storage/screeningDraftStore';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideHeroBanner,
  SlideNoteCallout,
} from '../ui';

export type RiskWarningScreeningScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'RiskWarningScreening'
>;

function resolveInitialAssessment(userId: string | undefined): {
  session: PatientScreeningSession | null;
  result: RiskAssessmentResult;
} {
  const session = userId ? loadScreeningDraft(userId) : null;
  const result = evaluateScreeningRisk(session ?? {});
  return { session, result };
}

export function RiskWarningScreeningScreen({
  navigation,
  route,
}: RiskWarningScreeningScreenProps): React.JSX.Element {
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);
  const userId = sessionUser?.id?.trim() || undefined;

  const [{ session, result }] = useState(() =>
    resolveInitialAssessment(userId),
  );
  const [branchSheetVisible, setBranchSheetVisible] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) {
      return;
    }
    try {
      patchScreeningDraft(userId, { riskAssessment: result });
      setSaveError(null);
    } catch {
      setSaveError('Không thể lưu tạm kết quả đánh giá nguy cơ trên thiết bị.');
    }
  }, [result, userId]);

  const effectiveBranchType: ScreeningBranchType | undefined =
    route.params?.branchType ?? session?.branchType;
  const effectiveTemplateId =
    route.params?.templateId?.trim() ||
    session?.templateId?.trim() ||
    undefined;

  const handleContinue = () => {
    if (effectiveBranchType === 'acute') {
      navigation.navigate('AcuteGuidance', {
        templateId: effectiveTemplateId,
        hasHighRiskNotice: result.recommendHospital,
      });
      return;
    }

    if (effectiveBranchType === 'chronic') {
      const initialSubgroup =
        session?.lesionType === 'angioedema' ? 'angioedema_only' : undefined;
      navigation.navigate(
        'ChronicSubgroupGuidance',
        effectiveTemplateId || initialSubgroup
          ? {
              ...(effectiveTemplateId
                ? { templateId: effectiveTemplateId }
                : {}),
              ...(initialSubgroup ? { initialSubgroup } : {}),
            }
          : undefined,
      );
      return;
    }

    navigation.navigate(
      'CreateMedicalRecord',
      effectiveTemplateId
        ? { templateId: effectiveTemplateId, showOverviewMap: true }
        : { showOverviewMap: true },
    );
  };

  const handleOpenBranches = () => {
    setBranchSheetVisible(true);
  };

  const handleCloseBranches = () => {
    setBranchSheetVisible(false);
  };

  const isHighRisk = result.recommendHospital;

  const footerActions = (
    <View style={styles.footerActions}>
      {isHighRisk ? (
        <>
          <Pressable
            testID="risk-warning-open-branches-button"
            accessibilityRole="button"
            onPress={handleOpenBranches}
            style={({ pressed }) => [
              styles.dangerPrimaryBtn,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.solidBtnLabel}>Xem cơ sở y tế gần nhất</Text>
          </Pressable>
          <Pressable
            testID="risk-warning-continue-button"
            accessibilityRole="button"
            onPress={handleContinue}
            style={({ pressed }) => [
              styles.tealTextLinkBtn,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.tealTextLinkLabel}>
              Tiếp tục khai báo bệnh án
            </Text>
          </Pressable>
        </>
      ) : (
        <>
          <Pressable
            testID="risk-warning-continue-button"
            accessibilityRole="button"
            onPress={handleContinue}
            style={({ pressed }) => [
              styles.tealPrimaryBtn,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.solidBtnLabel}>Tiếp tục khai báo bệnh án</Text>
          </Pressable>
          <Pressable
            testID="risk-warning-open-branches-button"
            accessibilityRole="button"
            onPress={handleOpenBranches}
            style={({ pressed }) => [
              styles.tealTextLinkBtn,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.tealTextLinkLabel}>
              Xem cơ sở y tế gần nhất
            </Text>
          </Pressable>
        </>
      )}
    </View>
  );

  return (
    <>
      <SlideFlowShell
        testID="risk-warning-screening-screen"
        tone={isHighRisk ? 'danger' : 'teal'}
        footerExtra={footerActions}
      >
        <View style={styles.stack}>
          {isOffline ? (
            <SlideNoteCallout
              testID="risk-warning-offline-notice"
              variant="sand"
              body="Đang ngoại tuyến. Bạn vẫn có thể xem căn cứ cảnh báo và tiếp tục khai báo bệnh án."
            />
          ) : null}

          {saveError ? (
            <ErrorBanner
              testID="risk-warning-save-error"
              title="Lưu tạm chưa thành công"
              message={saveError}
            />
          ) : null}

          {isHighRisk ? (
            <View testID="risk-warning-high-card">
              <SlideHeroBanner
                tone="danger"
                eyebrow="HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ"
                title="Bạn có yếu tố nguy cơ cao"
                subtitle="Nên đến cơ sở y tế / nhập viện để được đánh giá ngay, không tự theo dõi tại nhà."
              />
            </View>
          ) : (
            <View testID="risk-warning-standard-card">
              <SlideHeroBanner
                tone="teal"
                eyebrow="HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ"
                title="Chưa ghi nhận yếu tố nguy cơ cao"
                subtitle="Từ thông tin sàng lọc trên Dr Mày Đay, chưa phát hiện yếu tố nguy cơ nhập viện. Bạn có thể tiếp tục khai báo bệnh án hoặc kiểm tra cơ sở y tế gần nhất khi cần."
              />
            </View>
          )}

          {isHighRisk ? (
            <View
              testID="risk-warning-reasons-card"
              style={styles.reasonsSection}
            >
              <Text style={styles.reasonsEyebrow}>CĂN CỨ CẢNH BÁO</Text>

              <View style={styles.reasonList}>
                {result.reasons.map(reason => (
                  <View
                    key={reason.code}
                    testID={`risk-reason-item-${reason.code}`}
                    style={styles.reasonCard}
                  >
                    <View style={styles.redDot} />
                    <Text numberOfLines={2} style={styles.reasonItemTitle}>
                      {reason.title}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <SlideNoteCallout
            testID="risk-warning-disclaimer"
            variant="sand"
            body={RISK_ASSESSMENT_DISCLAIMER}
          />
        </View>
      </SlideFlowShell>

      <NearestBranchSheet
        visible={branchSheetVisible}
        onClose={handleCloseBranches}
      />
    </>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 16,
    paddingBottom: 8,
  },
  heroMetaStack: {
    gap: 8,
  },
  heroLevelPill: {
    alignSelf: 'flex-start',
    backgroundColor: SLIDE_COLORS.onSolidBadgeBg,
    borderRadius: SLIDE_METRICS.radiusBadge,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  heroLevelText: {
    color: SLIDE_COLORS.onSolid,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  heroSummaryText: {
    color: SLIDE_COLORS.onSolidMuted,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  reasonsSection: {
    gap: 10,
  },
  reasonsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reasonsEyebrow: {
    color: SLIDE_COLORS.textMuted,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    textTransform: 'uppercase',
  },
  reasonList: {
    gap: 10,
  },
  reasonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  redDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: SLIDE_COLORS.danger,
    flexShrink: 0,
  },
  reasonItemTitle: {
    flex: 1,
    color: SLIDE_COLORS.text,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  footerActions: {
    gap: 4,
  },
  dangerPrimaryBtn: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  tealPrimaryBtn: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  solidBtnLabel: {
    color: SLIDE_COLORS.onSolid,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  tealTextLinkBtn: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  tealTextLinkLabel: {
    color: SLIDE_COLORS.teal,
    fontSize: 15,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  pressed: {
    opacity: 0.85,
  },
});
