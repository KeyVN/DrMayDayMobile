import React, { useMemo, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  DEFAULT_RED_ALERT_CONFIG,
  type RedAlertConfigResponse,
  type RedAlertScreeningResponse,
  type RedAlertSymptomKey,
} from '../../../contracts/triage.contract';
import type {
  AuthStackParamList,
  PatientRecordStackParamList,
} from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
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
import {
  buildGoogleMapsSearchUrl,
  openSafeMapUrl,
} from '../../patient-screening/utils/safeMapUrl';
import {
  sanitizeEmergencyPhone,
  triageRepository,
} from '../api/triageRepository';
import {
  clearPendingRedAlertSession,
  savePendingRedAlertSession,
} from '../storage/pendingRedAlertStore';

export type RedAlertReturnTo =
  | 'Login'
  | 'ClassifyStart'
  | 'MedicalRecordHistory';

export type RedAlertScreeningScreenProps =
  | NativeStackScreenProps<PatientRecordStackParamList, 'RedAlertScreening'>
  | NativeStackScreenProps<AuthStackParamList, 'RedAlertScreening'>;

type SymptomSelection = Record<RedAlertSymptomKey, boolean>;

const SCREEN_EDGES = ['left', 'right'] as const;
const EMERGENCY_MAP_QUERY = 'cơ sở y tế cấp cứu gần nhất';

const INITIAL_SYMPTOMS: SymptomSelection = {
  has_breathing_difficulty: false,
  has_dizziness_or_chest_tightness: false,
  has_lip_tongue_or_throat_swelling: false,
  has_abdominal_pain_or_persistent_vomiting: false,
};

interface FirstAidStep {
  id: string;
  title: string;
  detail: string;
}

const FIRST_AID_STEPS: readonly FirstAidStep[] = [
  {
    id: 'posture',
    title: '1. Tư thế nằm đầu thấp, kê cao chân',
    detail:
      'Cho người bệnh nằm ngửa đầu thấp, kê cao hai chân. Tuyệt đối không đứng lên đột ngột để tránh tụt huyết áp nặng.',
  },
  {
    id: 'adrenaline',
    title: '2. Tiêm bút Adrenalin (nếu có sẵn)',
    detail:
      'Nếu có bút tiêm Adrenalin, tiêm bắp ngay vào mặt ngoài giữa đùi theo đúng hướng dẫn sử dụng trên bút.',
  },
  {
    id: 'airway',
    title: '3. Giữ đường thở thông thoáng',
    detail:
      'Nới lỏng quần áo vùng cổ và ngực. Nếu có nôn ói, nhẹ nhàng cho người bệnh nằm nghiêng để tránh sặc.',
  },
  {
    id: 'monitor',
    title: '4. Theo dõi liên tục trong lúc chờ 115',
    detail:
      'Luôn có người ở cạnh theo dõi ý thức, nhịp thở; mở sẵn cửa đón xe cấp cứu hoặc mở bản đồ tìm cơ sở y tế gần nhất.',
  },
];

export function createSessionId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
    const rand = Math.floor(Math.random() * 16);
    const val = ch === 'x' ? rand : (rand % 4) + 8;
    return val.toString(16);
  });
}

function navigateToReturnTarget(
  navigation: RedAlertScreeningScreenProps['navigation'],
  returnTo: RedAlertReturnTo,
): void {
  if (returnTo === 'Login') {
    (
      navigation as NativeStackScreenProps<
        AuthStackParamList,
        'RedAlertScreening'
      >['navigation']
    ).navigate('Login');
    return;
  }

  const patientNav = navigation as NativeStackScreenProps<
    PatientRecordStackParamList,
    'RedAlertScreening'
  >['navigation'];
  if (returnTo === 'MedicalRecordHistory') {
    patientNav.navigate('MedicalRecordHistory');
    return;
  }
  patientNav.navigate('ClassifyStart');
}

export function RedAlertScreeningScreen({
  navigation,
  route,
}: RedAlertScreeningScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);
  const isPreLogin = route.params?.returnTo === 'Login' || !sessionUser;

  const startedAtRef = useRef<string>(new Date().toISOString());
  const sessionIdRef = useRef<string>(createSessionId());

  const [symptoms, setSymptoms] = useState<SymptomSelection>(INITIAL_SYMPTOMS);
  const [screeningResult, setScreeningResult] =
    useState<RedAlertScreeningResponse | null>(null);
  const [callRecorded, setCallRecorded] = useState(false);
  const [showFirstAid, setShowFirstAid] = useState(false);
  const [hasHelperSupport, setHasHelperSupport] = useState(false);
  const [isOpeningMap, setIsOpeningMap] = useState(false);
  const [attachNotice, setAttachNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const configQuery = useQuery<RedAlertConfigResponse, Error>({
    queryKey: ['triage', 'red-alert-config'],
    queryFn: () => triageRepository.getRedAlertConfig(),
  });

  const activeConfig = configQuery.data ?? DEFAULT_RED_ALERT_CONFIG;
  const emergencyPhone = sanitizeEmergencyPhone(
    screeningResult?.recommended_emergency_phone ||
      activeConfig.default_emergency_phone,
  );

  const selectedCount = useMemo(
    () => Object.values(symptoms).filter(Boolean).length,
    [symptoms],
  );

  const submitMutation = useMutation({
    mutationFn: async () => {
      const completedAt = new Date().toISOString();
      const hasAnySymptom =
        symptoms.has_breathing_difficulty ||
        symptoms.has_dizziness_or_chest_tightness ||
        symptoms.has_lip_tongue_or_throat_swelling ||
        symptoms.has_abdominal_pain_or_persistent_vomiting;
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
        ...(hasAnySymptom
          ? {
              confirmed_emergency_call: false,
              emergency_call_button_pressed: false,
            }
          : {}),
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
          clearPendingRedAlertSession();
          attachedMessage = 'Đã gắn kết quả sàng lọc vào hồ sơ của bạn.';
        } catch {
          // Never block emergency guidance if attach-patient returns 1005/network error.
          attachedMessage = null;
        }
      } else {
        savePendingRedAlertSession(result.application_session_id);
        attachedMessage =
          'Kết quả đã được lưu tạm và sẽ tự động gắn vào hồ sơ sau khi bạn đăng nhập.';
      }

      return { finalResult, attachedMessage };
    },
    onSuccess: ({ finalResult, attachedMessage }) => {
      setActionError(null);
      setScreeningResult(finalResult);
      setAttachNotice(attachedMessage);
      setCallRecorded(finalResult.emergency_call_button_pressed);
      setShowFirstAid(finalResult.emergency_call_button_pressed);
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
    onMutate: () => {
      setShowFirstAid(true);
    },
    mutationFn: async () => {
      const targetPhone = sanitizeEmergencyPhone(emergencyPhone);
      const pressedAt = new Date().toISOString();
      let dialError: string | null = null;

      try {
        await Linking.openURL(`tel:${targetPhone}`);
      } catch {
        // Keep displaying first-aid guidance and recording the call attempt when no dialer exists.
        dialError = `Không thể mở trình quay số trên thiết bị này. Vui lòng gọi trực tiếp ${targetPhone} và thực hiện hướng dẫn sơ cứu bên dưới.`;
      }

      if (!screeningResult) {
        return { updated: null, dialError };
      }

      const updated = await triageRepository.recordEmergencyCall(
        screeningResult.application_session_id,
        {
          confirmed_emergency_call: true,
          emergency_call_button_pressed: true,
          emergency_phone_number: targetPhone,
          emergency_call_pressed_at: pressedAt,
        },
      );
      return { updated, dialError };
    },
    onSuccess: ({ updated, dialError }) => {
      if (updated) {
        setScreeningResult(updated);
      }
      setCallRecorded(true);
      setShowFirstAid(true);
      setActionError(dialError);
    },
    onError: err => {
      setShowFirstAid(true);
      setActionError(
        err instanceof Error
          ? err.message
          : 'Không thể ghi nhận cuộc gọi cấp cứu trên máy chủ. Hãy tiếp tục sơ cứu theo hướng dẫn bên dưới.',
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

  const handleHelperSupport = () => {
    setHasHelperSupport(true);
    setShowFirstAid(true);
  };

  const handleOpenEmergencyMap = async () => {
    setIsOpeningMap(true);
    try {
      const url = buildGoogleMapsSearchUrl(EMERGENCY_MAP_QUERY);
      const result = await openSafeMapUrl(url);
      if (!result.opened && result.errorMessage) {
        setActionError(result.errorMessage);
      } else {
        setActionError(null);
      }
    } finally {
      setIsOpeningMap(false);
    }
  };

  const handleResetScreening = () => {
    startedAtRef.current = new Date().toISOString();
    sessionIdRef.current = createSessionId();
    setSymptoms(INITIAL_SYMPTOMS);
    setScreeningResult(null);
    setCallRecorded(false);
    setShowFirstAid(false);
    setHasHelperSupport(false);
    setAttachNotice(null);
    setActionError(null);
  };

  const handleContinueSafe = () => {
    if (isPreLogin) {
      navigateToReturnTarget(navigation, 'Login');
      return;
    }
    const returnTo = route.params?.returnTo ?? 'ClassifyStart';
    navigateToReturnTarget(navigation, returnTo);
  };

  const safeContinueLabel = isPreLogin
    ? 'Quay lại đăng nhập'
    : route.params?.returnTo === 'MedicalRecordHistory'
    ? 'Quay lại lịch sử bệnh án'
    : 'Tiếp tục phân loại triệu chứng';

  return (
    <ScreenContainer
      testID="red-alert-screening-screen"
      edges={SCREEN_EDGES}
      isOffline={isOffline}
      showOfflineBanner
    >
      <ErrorBanner
        testID="red-alert-error-banner"
        message={actionError}
        style={styles.errorBanner}
      />

      {configQuery.isLoading && !configQuery.data ? (
        <StateView
          testID="red-alert-loading"
          status="loading"
          loadingMessage="Đang tải câu hỏi sàng lọc báo động đỏ..."
        />
      ) : screeningResult?.has_anaphylaxis_risk ? (
        <View testID="red-alert-danger-result" style={styles.sectionGap}>
          <WarmCard style={styles.dangerCard}>
            <View style={styles.resultHeader}>
              <AppIcon
                name="shield-alert"
                size={theme.icon.lg}
                color={theme.colors.danger}
              />
              <StatusBadge label="Nguy cơ phản vệ cao" tone="danger" />
            </View>
            <Text style={styles.dangerTitle}>
              {`Cần gọi cấp cứu ${emergencyPhone} ngay`}
            </Text>
            <Text style={styles.dangerBody}>
              {activeConfig.emergency_warning_message}
            </Text>
            {attachNotice ? (
              <Text
                testID="red-alert-attach-notice"
                style={styles.attachNotice}
              >
                {attachNotice}
              </Text>
            ) : null}
          </WarmCard>

          <LargeButton
            testID="red-alert-call-115-btn"
            label={`GỌI CẤP CỨU ${emergencyPhone}`}
            variant="danger"
            loading={emergencyCallMutation.isPending}
            onPress={() => emergencyCallMutation.mutate()}
          />

          <LargeButton
            testID="red-alert-has-helper-btn"
            label="Tôi đã có người hỗ trợ"
            variant="surface"
            onPress={handleHelperSupport}
          />

          {callRecorded ? (
            <AlertBox
              testID="red-alert-call-recorded-banner"
              tone="warn"
              title="Đã ghi nhận thao tác gọi cấp cứu"
              message={`Hệ thống đã lưu lại thời điểm bạn nhấn gọi ${emergencyPhone}. Nếu chưa kết nối được, hãy nhờ người bên cạnh gọi ngay.`}
            />
          ) : null}

          {hasHelperSupport ? (
            <AlertBox
              testID="red-alert-helper-confirmed-banner"
              tone="info"
              title="Đã có người hỗ trợ bên cạnh"
              message="Nhờ người hỗ trợ giữ liên lạc với 115, mở cửa đón xe cấp cứu và thực hiện các bước sơ cứu dưới đây."
            />
          ) : null}

          {showFirstAid ? (
            <WarmCard
              testID="red-alert-first-aid-panel"
              style={styles.firstAidCard}
            >
              <View style={styles.firstAidHeader}>
                <AppIcon
                  name="activity"
                  size={theme.icon.md}
                  color={theme.colors.danger}
                />
                <Text style={styles.firstAidHeading}>
                  Hướng dẫn sơ cứu trong lúc chờ 115
                </Text>
              </View>

              <View style={styles.firstAidList}>
                {FIRST_AID_STEPS.map(step => (
                  <View key={step.id} style={styles.firstAidStep}>
                    <Text style={styles.firstAidStepTitle}>{step.title}</Text>
                    <Text style={styles.firstAidStepDetail}>{step.detail}</Text>
                  </View>
                ))}
              </View>

              <LargeButton
                testID="red-alert-open-map-btn"
                label="Xem bản đồ / Chia sẻ vị trí cơ sở y tế"
                variant="outline"
                loading={isOpeningMap}
                onPress={() => {
                  handleOpenEmergencyMap().catch(() => undefined);
                }}
              />
            </WarmCard>
          ) : null}

          <LargeButton
            testID="red-alert-reset-btn"
            label="Sàng lọc lại"
            variant="surface"
            onPress={handleResetScreening}
          />
        </View>
      ) : screeningResult && !screeningResult.has_anaphylaxis_risk ? (
        <View testID="red-alert-safe-result" style={styles.sectionGap}>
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
            label={safeContinueLabel}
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
        <View style={styles.sectionGap}>
          <AlertBox
            tone="danger"
            title="Kiểm tra khẩn cấp trước khi khai báo"
            message={activeConfig.emergency_warning_message}
          />

          <View style={styles.symptomList}>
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
                    checked
                      ? styles.symptomCardChecked
                      : styles.symptomCardDefault,
                    pressed ? styles.symptomCardPressed : null,
                  ]}
                >
                  <View
                    style={[
                      styles.checkboxBox,
                      checked
                        ? styles.checkboxBoxChecked
                        : styles.checkboxBoxDefault,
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
                      style={[
                        styles.symptomTitle,
                        checked
                          ? styles.symptomTitleChecked
                          : styles.symptomTitleDefault,
                      ]}
                    >
                      {`${index + 1}. ${question.question_text}`}
                    </Text>
                    {question.description ? (
                      <Text
                        style={[
                          styles.symptomDesc,
                          checked
                            ? styles.symptomDescChecked
                            : styles.symptomDescDefault,
                        ]}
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

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    errorBanner: {
      marginBottom: theme.spacing.md,
    },
    sectionGap: {
      gap: theme.spacing.md,
    },
    dangerCard: {
      borderWidth: 1.5,
      backgroundColor: theme.colors.dangerSurface,
      borderColor: theme.colors.dangerBorder,
    },
    resultHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: theme.spacing.sm,
      gap: theme.spacing.sm,
    },
    dangerTitle: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.heading,
      lineHeight: theme.typography.lineHeight.heading,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
    },
    dangerBody: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.sm,
    },
    attachNotice: {
      color: theme.colors.dangerText,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      marginTop: theme.spacing.sm,
    },
    firstAidCard: {
      borderWidth: 1.5,
      borderColor: theme.colors.warningBorder,
      backgroundColor: theme.colors.warningSurface,
      gap: theme.spacing.smd,
    },
    firstAidHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: theme.spacing.sm,
    },
    firstAidHeading: {
      flex: 1,
      color: theme.colors.warningText,
      fontSize: theme.typography.title,
      lineHeight: theme.typography.lineHeight.title,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
    },
    firstAidList: {
      gap: theme.spacing.smd,
    },
    firstAidStep: {
      backgroundColor: theme.colors.surface,
      borderWidth: 1,
      borderColor: theme.colors.warningBorder,
      borderRadius: theme.radii.md,
      padding: theme.spacing.smd,
      gap: theme.spacing.xxs,
    },
    firstAidStepTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    firstAidStepDetail: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    symptomList: {
      gap: theme.spacing.smd,
    },
    symptomCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      borderWidth: 1.5,
      minHeight: theme.touchTarget.button,
      borderRadius: theme.radii.card,
      padding: theme.spacing.md,
      gap: theme.spacing.smd,
    },
    symptomCardDefault: {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    symptomCardChecked: {
      borderColor: theme.colors.danger,
      backgroundColor: theme.colors.dangerSurface,
    },
    symptomCardPressed: {
      opacity: 0.92,
    },
    checkboxBox: {
      width: 24,
      height: 24,
      borderWidth: 1.5,
      borderRadius: theme.radii.xs,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    checkboxBoxDefault: {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
    },
    checkboxBoxChecked: {
      borderColor: theme.colors.danger,
      backgroundColor: theme.colors.danger,
    },
    symptomContent: {
      flex: 1,
    },
    symptomTitle: {
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    symptomTitleDefault: {
      color: theme.colors.text,
    },
    symptomTitleChecked: {
      color: theme.colors.dangerText,
    },
    symptomDesc: {
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xxs,
    },
    symptomDescDefault: {
      color: theme.colors.textMuted,
    },
    symptomDescChecked: {
      color: theme.colors.dangerText,
    },
  });
}
