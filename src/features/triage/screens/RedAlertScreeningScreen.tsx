import React, { useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  DEFAULT_RED_ALERT_CONFIG,
  DEFAULT_RED_ALERT_EMERGENCY_PHONE,
  type RedAlertConfigResponse,
  type RedAlertScreeningResponse,
  type RedAlertSymptomKey,
} from '../../../contracts/triage.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  ErrorBanner,
  LargeButton,
  ScreenContainer,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import { triageRepository } from '../api/triageRepository';

export type RedAlertScreeningScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'RedAlertScreening'
>;

type SymptomSelection = Record<RedAlertSymptomKey, boolean>;

const INITIAL_SYMPTOMS: SymptomSelection = {
  has_breathing_difficulty: false,
  has_dizziness_or_chest_tightness: false,
  has_lip_tongue_or_throat_swelling: false,
  has_abdominal_pain_or_persistent_vomiting: false,
};

function createSessionId(): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `ra-${Date.now()}-${random}`;
}

export function RedAlertScreeningScreen({
  navigation,
  route,
}: RedAlertScreeningScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);

  const startedAtRef = useRef<string>(new Date().toISOString());
  const sessionIdRef = useRef<string>(createSessionId());

  const [symptoms, setSymptoms] = useState<SymptomSelection>(INITIAL_SYMPTOMS);
  const [screeningResult, setScreeningResult] =
    useState<RedAlertScreeningResponse | null>(null);
  const [callRecorded, setCallRecorded] = useState(false);
  const [attachNotice, setAttachNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const configQuery = useQuery<RedAlertConfigResponse, Error>({
    queryKey: ['triage', 'red-alert-config'],
    queryFn: () => triageRepository.getRedAlertConfig(),
  });

  const activeConfig = configQuery.data ?? DEFAULT_RED_ALERT_CONFIG;
  const emergencyPhone =
    screeningResult?.recommended_emergency_phone ||
    activeConfig.default_emergency_phone ||
    DEFAULT_RED_ALERT_EMERGENCY_PHONE;

  const selectedCount = useMemo(
    () => Object.values(symptoms).filter(Boolean).length,
    [symptoms],
  );

  const submitMutation = useMutation({
    mutationFn: async () => {
      const completedAt = new Date().toISOString();
      const result = await triageRepository.submitRedAlert({
        application_session_id: sessionIdRef.current,
        questionnaire_version: activeConfig.questionnaire_version,
        has_breathing_difficulty: symptoms.has_breathing_difficulty,
        has_dizziness_or_chest_tightness:
          symptoms.has_dizziness_or_chest_tightness,
        has_lip_tongue_or_throat_swelling:
          symptoms.has_lip_tongue_or_throat_swelling,
        has_abdominal_pain_or_persistent_vomiting:
          symptoms.has_abdominal_pain_or_persistent_vomiting,
        started_at: startedAtRef.current,
        completed_at: completedAt,
      });

      let finalResult = result;
      let attachedMessage: string | null = null;

      if (sessionUser) {
        try {
          finalResult = await triageRepository.attachRedAlertPatient(
            result.application_session_id,
          );
          attachedMessage = 'Đã gắn kết quả sàng lọc vào hồ sơ của bạn.';
        } catch {
          // Never block emergency guidance if attach-patient returns 1005/network error.
          attachedMessage = null;
        }
      }

      return { finalResult, attachedMessage };
    },
    onSuccess: ({ finalResult, attachedMessage }) => {
      setActionError(null);
      setScreeningResult(finalResult);
      setAttachNotice(attachedMessage);
      setCallRecorded(finalResult.emergency_call_button_pressed);
    },
    onError: err => {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Không thể gửi kết quả sàng lọc. Nếu có triệu chứng nặng, hãy gọi 115 ngay.',
      );
    },
  });

  const emergencyCallMutation = useMutation({
    mutationFn: async () => {
      const targetPhone = emergencyPhone || DEFAULT_RED_ALERT_EMERGENCY_PHONE;
      const pressedAt = new Date().toISOString();

      try {
        await Linking.openURL(`tel:${targetPhone}`);
      } catch {
        // Keep recording the emergency call attempt even if the simulator has no dialer.
      }

      if (!screeningResult) {
        return null;
      }

      return triageRepository.recordEmergencyCall(
        screeningResult.application_session_id,
        {
          confirmed_emergency_call: true,
          emergency_call_button_pressed: true,
          emergency_phone_number: targetPhone,
          emergency_call_pressed_at: pressedAt,
        },
      );
    },
    onSuccess: updated => {
      if (updated) {
        setScreeningResult(updated);
      }
      setCallRecorded(true);
      setActionError(null);
    },
    onError: err => {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Không thể ghi nhận cuộc gọi cấp cứu trên máy chủ.',
      );
    },
  });

  const handleToggleSymptom = (key: RedAlertSymptomKey) => {
    setActionError(null);
    setSymptoms(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleResetScreening = () => {
    startedAtRef.current = new Date().toISOString();
    sessionIdRef.current = createSessionId();
    setSymptoms(INITIAL_SYMPTOMS);
    setScreeningResult(null);
    setCallRecorded(false);
    setAttachNotice(null);
    setActionError(null);
  };

  const handleContinueSafe = () => {
    const returnTo = route.params?.returnTo ?? 'ClassifyStart';
    if (returnTo === 'MedicalRecordHistory') {
      navigation.navigate('MedicalRecordHistory');
      return;
    }
    navigation.navigate('ClassifyStart');
  };

  return (
    <ScreenContainer
      testID="red-alert-screening-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      <ErrorBanner
        testID="red-alert-error-banner"
        message={actionError}
        style={{ marginBottom: theme.spacing.md }}
      />

      {configQuery.isLoading && !configQuery.data ? (
        <StateView
          testID="red-alert-loading"
          status="loading"
          loadingMessage="Đang tải câu hỏi sàng lọc báo động đỏ..."
        />
      ) : screeningResult?.has_anaphylaxis_risk ? (
        <View
          testID="red-alert-danger-result"
          style={{ gap: theme.spacing.md }}
        >
          <WarmCard
            style={[
              styles.dangerCard,
              {
                backgroundColor: theme.colors.dangerSurface,
                borderColor: theme.colors.dangerBorder,
              },
            ]}
          >
            <View
              style={[
                styles.resultHeader,
                { marginBottom: theme.spacing.sm, gap: theme.spacing.sm },
              ]}
            >
              <AppIcon
                name="shield-alert"
                size={theme.icon.lg}
                color={theme.colors.danger}
              />
              <StatusBadge label="Nguy cơ phản vệ cao" tone="danger" />
            </View>
            <Text
              style={{
                color: theme.colors.dangerText,
                fontSize: theme.typography.heading,
                lineHeight: theme.typography.lineHeight.heading,
                fontFamily: theme.typography.fontFamily.extrabold,
                fontWeight: theme.typography.fontWeight.extrabold,
              }}
            >
              {`Cần gọi cấp cứu ${emergencyPhone} ngay`}
            </Text>
            <Text
              style={{
                color: theme.colors.dangerText,
                fontSize: theme.typography.body,
                lineHeight: theme.typography.lineHeight.body,
                fontFamily: theme.typography.fontFamily.regular,
                marginTop: theme.spacing.sm,
              }}
            >
              {activeConfig.emergency_warning_message}
            </Text>
            {attachNotice ? (
              <Text
                testID="red-alert-attach-notice"
                style={{
                  color: theme.colors.dangerText,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontFamily: theme.typography.fontFamily.medium,
                  marginTop: theme.spacing.sm,
                }}
              >
                {attachNotice}
              </Text>
            ) : null}
          </WarmCard>

          <LargeButton
            testID="red-alert-call-115-btn"
            label={`Gọi cấp cứu ${emergencyPhone} ngay`}
            variant="danger"
            loading={emergencyCallMutation.isPending}
            onPress={() => emergencyCallMutation.mutate()}
          />

          {callRecorded ? (
            <AlertBox
              testID="red-alert-call-recorded-banner"
              tone="warn"
              title="Đã ghi nhận thao tác gọi cấp cứu"
              message={`Hệ thống đã lưu lại thời điểm bạn nhấn gọi ${emergencyPhone}. Nếu chưa kết nối được, hãy nhờ người bên cạnh gọi ngay.`}
            />
          ) : null}

          <LargeButton
            testID="red-alert-reset-btn"
            label="Sàng lọc lại"
            variant="surface"
            onPress={handleResetScreening}
          />
        </View>
      ) : screeningResult && !screeningResult.has_anaphylaxis_risk ? (
        <View
          testID="red-alert-safe-result"
          style={{ gap: theme.spacing.md }}
        >
          <AlertBox
            tone="success"
            title="Chưa ghi nhận dấu hiệu phản vệ khẩn cấp"
            message={
              attachNotice ??
              'Bạn có thể tiếp tục bước phân loại triệu chứng để tạo bệnh án. Nếu xuất hiện khó thở hoặc sưng môi/họng, hãy gọi 115 ngay.'
            }
          />

          <LargeButton
            testID="red-alert-continue-classify-btn"
            label={
              route.params?.returnTo === 'MedicalRecordHistory'
                ? 'Quay lại lịch sử bệnh án'
                : 'Tiếp tục phân loại triệu chứng'
            }
            onPress={handleContinueSafe}
          />

          <LargeButton
            testID="red-alert-reset-btn"
            label="Kiểm tra lại triệu chứng"
            variant="surface"
            onPress={handleResetScreening}
          />
        </View>
      ) : (
        <View style={{ gap: theme.spacing.md }}>
          <AlertBox
            tone="danger"
            title="Kiểm tra khẩn cấp trước khi khai báo"
            message={activeConfig.emergency_warning_message}
          />

          <View style={{ gap: theme.spacing.smd }}>
            {activeConfig.questions.map((question, index) => {
              const checked = symptoms[question.key];
              return (
                <Pressable
                  key={question.key}
                  testID={`red-alert-symptom-${question.key}`}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  onPress={() => handleToggleSymptom(question.key)}
                  style={({ pressed }) => [
                    styles.symptomCard,
                    {
                      minHeight: theme.touchTarget.button,
                      borderRadius: theme.radii.card,
                      borderColor: checked
                        ? theme.colors.danger
                        : theme.colors.border,
                      backgroundColor: checked
                        ? theme.colors.dangerSurface
                        : theme.colors.surface,
                      padding: theme.spacing.md,
                      gap: theme.spacing.smd,
                      opacity: pressed ? 0.92 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.checkboxBox,
                      {
                        borderRadius: theme.radii.xs,
                        borderColor: checked
                          ? theme.colors.danger
                          : theme.colors.border,
                        backgroundColor: checked
                          ? theme.colors.danger
                          : theme.colors.surface,
                      },
                    ]}
                  >
                    {checked ? (
                      <AppIcon
                        name="check"
                        size={theme.icon.sm}
                        color={theme.colors.onDanger}
                      />
                    ) : null}
                  </View>

                  <View style={styles.symptomContent}>
                    <Text
                      style={{
                        color: checked
                          ? theme.colors.dangerText
                          : theme.colors.text,
                        fontSize: theme.typography.label,
                        lineHeight: theme.typography.lineHeight.label,
                        fontFamily: theme.typography.fontFamily.bold,
                        fontWeight: theme.typography.fontWeight.bold,
                      }}
                    >
                      {`${index + 1}. ${question.question_text}`}
                    </Text>
                    {question.description ? (
                      <Text
                        style={{
                          color: checked
                            ? theme.colors.dangerText
                            : theme.colors.textMuted,
                          fontSize: theme.typography.caption,
                          lineHeight: theme.typography.lineHeight.caption,
                          fontFamily: theme.typography.fontFamily.regular,
                          marginTop: theme.spacing.xxs,
                        }}
                      >
                        {question.description}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <LargeButton
            testID="red-alert-submit-btn"
            label={
              selectedCount > 0
                ? `Xem cảnh báo (${selectedCount} dấu hiệu)`
                : 'Không có dấu hiệu trên — Tiếp tục'
            }
            variant={selectedCount > 0 ? 'danger' : 'primary'}
            loading={submitMutation.isPending}
            disabled={submitMutation.isPending}
            onPress={() => submitMutation.mutate()}
          />

          <LargeButton
            testID="red-alert-quick-call-btn"
            label={`Gọi khẩn cấp ${emergencyPhone}`}
            variant="outline"
            onPress={() => {
              Linking.openURL(`tel:${emergencyPhone}`).catch(() => undefined);
            }}
          />
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  dangerCard: {
    borderWidth: 1.5,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  symptomCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderWidth: 1.5,
  },
  checkboxBox: {
    width: 24,
    height: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  symptomContent: {
    flex: 1,
  },
});
