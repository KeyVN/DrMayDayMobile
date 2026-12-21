import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  PatientScreeningSession,
  RiskAssessmentResult,
  RiskReasonSource,
  ScreeningBranchType,
} from '../../../contracts/patientScreening.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  ErrorBanner,
  LargeButton,
  ScreenContainer,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import { NearestBranchSheet } from '../components/NearestBranchSheet';
import {
  evaluateScreeningRisk,
  RISK_ASSESSMENT_DISCLAIMER,
} from '../engine/riskAssessmentEngine';
import {
  loadScreeningDraft,
  patchScreeningDraft,
} from '../storage/screeningDraftStore';

export type RiskWarningScreeningScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'RiskWarningScreening'
>;

const SOURCE_LABELS: Record<RiskReasonSource, string> = {
  anaphylaxis_history: 'Tiền sử phản vệ',
  comorbidity: 'Bệnh nền',
  photo_comparison: 'So sánh ảnh',
  allergy_trigger: 'Dị nguyên',
  red_alert: 'Báo động đỏ',
};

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
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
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
      setSaveError(
        'Không thể lưu tạm kết quả đánh giá nguy cơ trên thiết bị.',
      );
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
      navigation.navigate(
        'ChronicSubgroupGuidance',
        effectiveTemplateId ? { templateId: effectiveTemplateId } : undefined,
      );
      return;
    }

    navigation.navigate(
      'CreateMedicalRecord',
      effectiveTemplateId ? { templateId: effectiveTemplateId } : undefined,
    );
  };

  const handleOpenBranches = () => {
    setBranchSheetVisible(true);
  };

  const handleCloseBranches = () => {
    setBranchSheetVisible(false);
  };

  const isHighRisk = result.recommendHospital;

  return (
    <ScreenContainer
      testID="risk-warning-screening-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      <View style={styles.stack}>
        {saveError ? (
          <ErrorBanner
            testID="risk-warning-save-error"
            title="Lưu tạm chưa thành công"
            message={saveError}
          />
        ) : null}

        {isHighRisk ? (
          <WarmCard
            testID="risk-warning-high-card"
            variant="default"
            accentColor={theme.colors.danger}
            style={styles.highRiskCard}
          >
            <View style={styles.badgeRow}>
              <StatusBadge
                testID="risk-warning-level-badge"
                label="Nguy cơ cao"
                tone="danger"
                icon="shield-alert"
              />
            </View>
            <Text
              testID="risk-warning-headline"
              accessibilityRole="header"
              style={styles.highRiskTitle}
            >
              Bạn có yếu tố nguy cơ cao — Nên đến cơ sở y tế / nhập viện để được
              đánh giá ngay, không tự theo dõi tại nhà
            </Text>
            <Text style={styles.highRiskBody}>
              Dr Mày Đay phát hiện {result.reasons.length} căn cứ cần bác sĩ
              thăm khám trực tiếp. Vui lòng xem chi tiết bên dưới và chủ động
              đến cơ sở y tế phù hợp.
            </Text>
          </WarmCard>
        ) : (
          <WarmCard
            testID="risk-warning-standard-card"
            variant="summary"
            accentColor={theme.colors.success}
            style={styles.standardCard}
          >
            <View style={styles.badgeRow}>
              <StatusBadge
                testID="risk-warning-level-badge"
                label="Nguy cơ thông thường"
                tone="ok"
                icon="check-circle"
              />
            </View>
            <Text
              testID="risk-warning-headline"
              accessibilityRole="header"
              style={styles.standardTitle}
            >
              Chưa ghi nhận yếu tố nguy cơ cao
            </Text>
            <Text style={styles.standardBody}>
              Từ thông tin sàng lọc trên Dr Mày Đay, chưa phát hiện yếu tố nguy
              cơ nhập viện. Bạn có thể tiếp tục khai báo bệnh án hoặc kiểm tra
              cơ sở y tế gần nhất khi cần.
            </Text>
          </WarmCard>
        )}

        {isHighRisk ? (
          <WarmCard
            testID="risk-warning-reasons-card"
            variant="default"
            style={styles.reasonsCard}
          >
            <View style={styles.reasonsHeader}>
              <View style={styles.reasonsTitleRow}>
                <AppIcon
                  name="alert-circle"
                  size={18}
                  color={theme.colors.danger}
                />
                <Text style={styles.reasonsTitle}>Căn cứ cảnh báo</Text>
              </View>
              <StatusBadge
                testID="risk-warning-reasons-count-badge"
                label={`${result.reasons.length} yếu tố`}
                tone="danger"
                style={styles.inlineBadge}
              />
            </View>

            <View style={styles.reasonList}>
              {result.reasons.map(reason => (
                <View
                  key={reason.code}
                  testID={`risk-reason-item-${reason.code}`}
                  style={styles.reasonItem}
                >
                  <View style={styles.reasonItemHeader}>
                    <Text style={styles.reasonItemTitle}>{reason.title}</Text>
                    <StatusBadge
                      label={SOURCE_LABELS[reason.source]}
                      tone="neutral"
                      style={styles.inlineBadge}
                    />
                  </View>
                  <Text style={styles.reasonItemDetail}>{reason.detail}</Text>
                </View>
              ))}
            </View>
          </WarmCard>
        ) : null}

        <AlertBox
          testID="risk-warning-disclaimer"
          tone={isHighRisk ? 'warning' : 'info'}
          title="Lưu ý chuyên môn"
          message={RISK_ASSESSMENT_DISCLAIMER}
        />

        <View style={styles.actions}>
          {isHighRisk ? (
            <>
              <LargeButton
                testID="risk-warning-open-branches-button"
                label="Xem cơ sở y tế gần nhất"
                variant="danger"
                onPress={handleOpenBranches}
              />
              <LargeButton
                testID="risk-warning-continue-button"
                label="Tiếp tục khai báo bệnh án"
                variant="surface"
                onPress={handleContinue}
              />
            </>
          ) : (
            <>
              <LargeButton
                testID="risk-warning-continue-button"
                label="Tiếp tục khai báo bệnh án"
                variant="primary"
                onPress={handleContinue}
              />
              <LargeButton
                testID="risk-warning-open-branches-button"
                label="Xem cơ sở y tế gần nhất"
                variant="outline"
                onPress={handleOpenBranches}
              />
            </>
          )}
        </View>
      </View>

      <NearestBranchSheet
        visible={branchSheetVisible}
        onClose={handleCloseBranches}
      />
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    stack: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.xl,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    highRiskCard: {
      backgroundColor: theme.colors.dangerSurface,
      borderColor: theme.colors.dangerBorder,
      gap: theme.spacing.sm,
    },
    highRiskTitle: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    highRiskBody: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
    },
    standardCard: {
      gap: theme.spacing.sm,
    },
    standardTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    standardBody: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
    },
    reasonsCard: {
      gap: theme.spacing.smd,
    },
    reasonsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
    },
    inlineBadge: {
      alignSelf: 'flex-start',
      flexShrink: 0,
    },
    reasonsTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.xs,
      flex: 1,
    },
    reasonsTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.button,
      lineHeight: theme.typography.lineHeight.button,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    reasonList: {
      gap: theme.spacing.sm,
    },
    reasonItem: {
      backgroundColor: theme.colors.surfaceSubtle,
      borderColor: theme.colors.border,
      borderWidth: 1,
      borderRadius: theme.radii.md,
      padding: theme.spacing.smd,
      gap: theme.spacing.xs,
    },
    reasonItemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
    reasonItemTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      flexShrink: 1,
    },
    reasonItemDetail: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
    },
    actions: {
      gap: theme.spacing.smd,
    },
  });
}
