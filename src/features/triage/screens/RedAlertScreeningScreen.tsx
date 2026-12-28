import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { StateView } from '../../../core/ui/StateView';
import { useSafeAreaInsetsSafe } from '../../../core/ui/useKeyboardAvoidance';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideOptionCard,
  SlidePillBadge,
} from '../../patient-screening/ui';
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
  | 'Signup'
  | 'ClassifyStart'
  | 'MedicalRecordHistory';

export type RedAlertScreeningScreenProps =
  | NativeStackScreenProps<PatientRecordStackParamList, 'RedAlertScreening'>
  | NativeStackScreenProps<AuthStackParamList, 'RedAlertScreening'>;

type SymptomSelection = Record<RedAlertSymptomKey, boolean>;

const EMERGENCY_MAP_QUERY = 'cơ sở y tế cấp cứu gần nhất';

const INITIAL_SYMPTOMS: SymptomSelection = {
  has_breathing_difficulty: false,
  has_dizziness_or_chest_tightness: false,
  has_lip_tongue_or_throat_swelling: false,
  has_abdominal_pain_or_persistent_vomiting: false,
};

const FIRST_AID_SUMMARY =
  'Trong lúc chờ: nằm đầu thấp, kê cao chân, không đứng lên đột ngột. Nếu có bút Adrenalin, tiêm mặt ngoài giữa đùi.';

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
  if (returnTo === 'Login' || returnTo === 'Signup') {
    (
      navigation as NativeStackScreenProps<
        AuthStackParamList,
        'RedAlertScreening'
      >['navigation']
    ).navigate(returnTo);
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

function handleNoOp(): void {
  // Block hardware back dismissal on critical anaphylaxis modal (Slide 3 - 0.2).
}

export function RedAlertScreeningScreen({
  navigation,
  route,
}: RedAlertScreeningScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsetsSafe();
  const { isOffline } = useNetworkStatus();
  const sessionUser = useSessionStore(state => state.user);
  const routeReturnTo = route.params?.returnTo;
  const isPreLogin =
    routeReturnTo === 'Login' || routeReturnTo === 'Signup' || !sessionUser;

  const startedAtRef = useRef<string>(new Date().toISOString());
  const sessionIdRef = useRef<string>(createSessionId());

  const [symptoms, setSymptoms] = useState<SymptomSelection>(INITIAL_SYMPTOMS);
  const [screeningResult, setScreeningResult] =
    useState<RedAlertScreeningResponse | null>(null);
  const [callRecorded, setCallRecorded] = useState(false);
  const [showEmergencyScreen, setShowEmergencyScreen] = useState(false);
  const [hasHelperSupport, setHasHelperSupport] = useState(false);
  const [isOpeningMap, setIsOpeningMap] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);
  const [attachNotice, setAttachNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        modalBackdropInset: {
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(24, insets.bottom + 16),
        },
        emergencySafeInset: {
          paddingTop: Math.max(insets.top, 24),
          paddingBottom: Math.max(24, insets.bottom + 16),
        },
      }),
    [insets.bottom, insets.top],
  );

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
    mutationFn: async (selection: SymptomSelection) => {
      const completedAt = new Date().toISOString();
      const hasAnySymptom =
        selection.has_breathing_difficulty ||
        selection.has_dizziness_or_chest_tightness ||
        selection.has_lip_tongue_or_throat_swelling ||
        selection.has_abdominal_pain_or_persistent_vomiting;

      const result = await triageRepository.submitRedAlert({
        application_session_id: sessionIdRef.current,
        questionnaire_version: activeConfig.questionnaire_version,
        has_breathing_difficulty: selection.has_breathing_difficulty,
        has_dizziness_or_chest_tightness:
          selection.has_dizziness_or_chest_tightness,
        has_lip_tongue_or_throat_swelling:
          selection.has_lip_tongue_or_throat_swelling,
        has_abdominal_pain_or_persistent_vomiting:
          selection.has_abdominal_pain_or_persistent_vomiting,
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
      setShowEmergencyScreen(finalResult.emergency_call_button_pressed);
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
      setShowEmergencyScreen(true);
    },
    mutationFn: async () => {
      const targetPhone = sanitizeEmergencyPhone(emergencyPhone);
      const pressedAt = new Date().toISOString();
      let dialError: string | null = null;

      try {
        await Linking.openURL(`tel:${targetPhone}`);
      } catch {
        // Keep displaying 0.3 emergency guidance when no native dialer is available.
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
      setShowEmergencyScreen(true);
      setActionError(dialError);
    },
    onError: err => {
      setShowEmergencyScreen(true);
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

  const handleSubmitSelected = () => {
    if (selectedCount === 0 || submitMutation.isPending) {
      return;
    }
    submitMutation.mutate(symptoms);
  };

  const handleSubmitNoSymptoms = () => {
    if (submitMutation.isPending) {
      return;
    }
    setSymptoms(INITIAL_SYMPTOMS);
    submitMutation.mutate(INITIAL_SYMPTOMS);
  };

  const handleHelperSupport = () => {
    setHasHelperSupport(true);
    setShowEmergencyScreen(true);
  };

  const handleShareLocation = async () => {
    setIsOpeningMap(true);
    setLocationNotice(null);
    try {
      const url = buildGoogleMapsSearchUrl(EMERGENCY_MAP_QUERY);
      const result = await openSafeMapUrl(url);
      if (!result.opened && result.errorMessage) {
        setActionError(result.errorMessage);
      } else {
        setActionError(null);
        setLocationNotice(
          'Đã mở bản đồ cơ sở y tế để hỗ trợ chia sẻ vị trí với tổng đài.',
        );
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
    setShowEmergencyScreen(false);
    setHasHelperSupport(false);
    setLocationNotice(null);
    setAttachNotice(null);
    setActionError(null);
  };

  const handleContinueSafe = () => {
    if (isPreLogin) {
      navigateToReturnTarget(
        navigation,
        routeReturnTo === 'Login' ? 'Login' : 'Signup',
      );
      return;
    }
    const returnTo = routeReturnTo ?? 'ClassifyStart';
    navigateToReturnTarget(navigation, returnTo);
  };

  const safeContinueLabel = isPreLogin
    ? routeReturnTo === 'Login'
      ? 'Quay lại đăng nhập'
      : 'Tiếp tục tạo tài khoản'
    : routeReturnTo === 'MedicalRecordHistory'
    ? 'Quay lại lịch sử bệnh án'
    : 'Tiếp tục phân loại triệu chứng';

  // State 0.3 — Full-screen red emergency calling view (#C8402F)
  if (screeningResult?.has_anaphylaxis_risk && showEmergencyScreen) {
    return (
      <View
        testID="red-alert-emergency-screen"
        style={[styles.emergencyRoot, dynamicStyles.emergencySafeInset]}
      >
        <StatusBar barStyle="light-content" />

        <View style={styles.emergencyCenter}>
          <Text style={styles.emergencyEyebrow}>ĐANG GỌI</Text>
          <Text
            testID="red-alert-emergency-number"
            style={styles.emergencyPhone}
          >
            {emergencyPhone}
          </Text>
          <Text style={styles.emergencyDescription}>
            Cấp cứu ngoại viện. Giữ điện thoại và nói rõ triệu chứng sưng nề,
            khó thở.
          </Text>

          {callRecorded ? (
            <View
              testID="red-alert-call-recorded-banner"
              style={styles.emergencyStatusPill}
            >
              <Text style={styles.emergencyStatusText}>
                {`Đã ghi nhận cuộc gọi ${emergencyPhone}`}
              </Text>
            </View>
          ) : null}

          {hasHelperSupport ? (
            <View
              testID="red-alert-helper-confirmed-banner"
              style={styles.emergencyStatusPill}
            >
              <Text style={styles.emergencyStatusText}>
                Đã có người hỗ trợ bên cạnh — giữ liên lạc với tổng đài
              </Text>
            </View>
          ) : null}

          {actionError ? (
            <View
              testID="red-alert-error-banner"
              style={styles.emergencyWarningPill}
            >
              <Text style={styles.emergencyStatusText}>{actionError}</Text>
            </View>
          ) : null}

          {locationNotice ? (
            <View
              testID="red-alert-location-notice"
              style={styles.emergencyStatusPill}
            >
              <Text style={styles.emergencyStatusText}>{locationNotice}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.emergencyFooter}>
          <View testID="red-alert-first-aid-panel" style={styles.firstAidGlass}>
            <Text style={styles.firstAidGlassText}>{FIRST_AID_SUMMARY}</Text>
          </View>

          <Pressable
            testID="red-alert-open-map-btn"
            accessibilityRole="button"
            accessibilityLabel="Gửi vị trí cho tổng đài"
            accessibilityState={{ busy: isOpeningMap }}
            disabled={isOpeningMap}
            onPress={() => {
              handleShareLocation().catch(() => undefined);
            }}
            style={({ pressed }) => [
              styles.emergencyWhiteButton,
              pressed ? styles.pressed : null,
            ]}
          >
            {isOpeningMap ? (
              <ActivityIndicator color={SLIDE_COLORS.danger} />
            ) : (
              <Text numberOfLines={1} style={styles.emergencyWhiteButtonText}>
                Gửi vị trí cho tổng đài
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    );
  }

  // Safe screening result view (0 symptoms selected)
  if (screeningResult && !screeningResult.has_anaphylaxis_risk) {
    return (
      <SlideFlowShell
        testID="red-alert-screening-screen"
        tone="teal"
        progress={1}
        eyebrow="KIỂM TRA NHANH"
        badges={
          <SlidePillBadge
            label="APP"
            variant="app"
            testID="red-alert-app-badge"
          />
        }
        primaryLabel={undefined}
        footerExtra={
          <View style={styles.checklistFooter}>
            <Pressable
              testID="red-alert-continue-classify-btn"
              accessibilityRole="button"
              accessibilityLabel={safeContinueLabel}
              onPress={handleContinueSafe}
              style={({ pressed }) => [
                styles.safePrimaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text numberOfLines={1} style={styles.confirmButtonText}>
                {safeContinueLabel}
              </Text>
            </Pressable>

            <Pressable
              testID="red-alert-reset-btn"
              accessibilityRole="button"
              accessibilityLabel="Kiểm tra lại triệu chứng"
              onPress={handleResetScreening}
              style={({ pressed }) => [
                styles.noSymptomButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text numberOfLines={1} style={styles.noSymptomText}>
                Kiểm tra lại triệu chứng
              </Text>
            </Pressable>
          </View>
        }
      >
        <StatusBar barStyle="dark-content" />

        <View testID="red-alert-safe-result" style={styles.safeResultBox}>
          <Text style={styles.safeResultTitle}>
            Chưa ghi nhận dấu hiệu phản vệ khẩn cấp
          </Text>
          <Text style={styles.safeResultBody}>
            {attachNotice ??
              'Bạn có thể tiếp tục bước khai báo. Nếu xuất hiện khó thở hoặc sưng môi/họng, hãy gọi 115 ngay.'}
          </Text>
        </View>

        <ErrorBanner
          testID="red-alert-error-banner"
          message={actionError}
          style={styles.errorBanner}
        />
      </SlideFlowShell>
    );
  }

  const isConfirmDisabled = selectedCount === 0 || submitMutation.isPending;
  const isDangerModalVisible = Boolean(
    screeningResult?.has_anaphylaxis_risk && !showEmergencyScreen,
  );

  // State 0.1 — Checklist 4 dấu hiệu + State 0.2 — Blocking scrim modal (no × button)
  return (
    <>
      <StatusBar barStyle="dark-content" />

      <SlideFlowShell
        testID="red-alert-screening-screen"
        tone="danger"
        progress={0.14}
        eyebrow="KIỂM TRA NHANH"
        badges={
          <SlidePillBadge
            label="APP"
            variant="app"
            testID="red-alert-app-badge"
          />
        }
        title="Bạn có đang gặp phải tình trạng nào sau đây không?"
        subtitle={
          'Chọn tất cả nếu có. Nếu không có dấu hiệu nào, bấm "Không có".'
        }
        footerExtra={
          <View style={styles.checklistFooter}>
            <Pressable
              testID="red-alert-submit-btn"
              accessibilityRole="button"
              accessibilityLabel="Xác nhận"
              accessibilityState={{
                disabled: isConfirmDisabled,
                busy: submitMutation.isPending,
              }}
              disabled={isConfirmDisabled}
              onPress={handleSubmitSelected}
              style={({ pressed }) => [
                styles.confirmButton,
                isConfirmDisabled
                  ? styles.confirmButtonDisabled
                  : styles.confirmButtonActive,
                pressed && !isConfirmDisabled ? styles.pressed : null,
              ]}
            >
              {submitMutation.isPending ? (
                <ActivityIndicator color={SLIDE_COLORS.onSolid} />
              ) : (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.confirmButtonText,
                    isConfirmDisabled ? styles.confirmButtonTextDisabled : null,
                  ]}
                >
                  Xác nhận
                </Text>
              )}
            </Pressable>

            <Pressable
              testID="red-alert-no-symptom-btn"
              accessibilityRole="button"
              accessibilityLabel="Tôi không có dấu hiệu nào"
              disabled={submitMutation.isPending}
              onPress={handleSubmitNoSymptoms}
              style={({ pressed }) => [
                styles.noSymptomButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text numberOfLines={1} style={styles.noSymptomText}>
                Tôi không có dấu hiệu nào
              </Text>
            </Pressable>
          </View>
        }
      >
        {isOffline ? (
          <View testID="red-alert-offline-note" style={styles.offlineNote}>
            <Text style={styles.offlineNoteText}>
              Đang ngoại tuyến. Vẫn có thể gọi cấp cứu 115 trực tiếp nếu cần.
            </Text>
          </View>
        ) : null}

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
        ) : (
          <View style={styles.symptomList}>
            {activeConfig.questions.map(question => (
              <SlideOptionCard
                key={question.key}
                testID={`red-alert-symptom-${question.key}`}
                label={question.question_text}
                selected={symptoms[question.key]}
                mode="multiple"
                tone="danger"
                dangerHighlight
                onPress={() => handleToggleSymptom(question.key)}
              />
            ))}
          </View>
        )}
      </SlideFlowShell>

      <Modal
        testID="red-alert-danger-modal"
        visible={isDangerModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={handleNoOp}
      >
        <View
          testID="red-alert-modal-scrim"
          style={[styles.modalScrim, dynamicStyles.modalBackdropInset]}
        >
          <View
            testID="red-alert-danger-result"
            accessibilityViewIsModal
            style={styles.modalCard}
          >
            <View style={styles.modalBadge}>
              <Text style={styles.modalBadgeText}>!</Text>
            </View>

            <Text style={styles.modalTitle}>NGUY CƠ PHẢN VỆ</Text>

            <Text style={styles.modalBody}>
              {'Đến ngay cơ sở y tế gần nhất hoặc '}
              <Text style={styles.modalBodyStrong}>
                dùng Adrenalin nếu có sẵn
              </Text>
              {'. Không tiếp tục khai báo trong app.'}
            </Text>

            {attachNotice ? (
              <Text
                testID="red-alert-attach-notice"
                style={styles.attachNotice}
              >
                {attachNotice}
              </Text>
            ) : null}

            <View style={styles.modalQuestionBox}>
              <Text style={styles.modalQuestionText}>
                Bạn có muốn gọi cấp cứu ngay bây giờ không?
              </Text>
            </View>

            <ErrorBanner
              testID="red-alert-modal-error-banner"
              message={actionError}
              style={styles.modalErrorBanner}
            />

            <Pressable
              testID="red-alert-call-115-btn"
              accessibilityRole="button"
              accessibilityLabel={`Gọi cấp cứu ${emergencyPhone}`}
              accessibilityState={{ busy: emergencyCallMutation.isPending }}
              disabled={emergencyCallMutation.isPending}
              onPress={() => emergencyCallMutation.mutate()}
              style={({ pressed }) => [
                styles.modalCallButton,
                pressed ? styles.pressed : null,
              ]}
            >
              {emergencyCallMutation.isPending ? (
                <ActivityIndicator color={SLIDE_COLORS.onSolid} />
              ) : (
                <Text numberOfLines={1} style={styles.modalCallButtonText}>
                  {`GỌI CẤP CỨU ${emergencyPhone}`}
                </Text>
              )}
            </Pressable>

            <Pressable
              testID="red-alert-has-helper-btn"
              accessibilityRole="button"
              accessibilityLabel="Tôi đã có người hỗ trợ"
              onPress={handleHelperSupport}
              style={({ pressed }) => [
                styles.modalHelperButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text numberOfLines={1} style={styles.modalHelperButtonText}>
                Tôi đã có người hỗ trợ
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  errorBanner: {
    marginBottom: 12,
  },
  offlineNote: {
    backgroundColor: SLIDE_COLORS.sand,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  offlineNoteText: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 19,
  },
  symptomList: {
    gap: 10,
    marginTop: 4,
  },
  checklistFooter: {
    gap: 6,
  },
  confirmButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  confirmButtonActive: {
    backgroundColor: SLIDE_COLORS.danger,
  },
  safePrimaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  confirmButtonDisabled: {
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  confirmButtonText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  confirmButtonTextDisabled: {
    color: SLIDE_COLORS.textDisabled,
  },
  noSymptomButton: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  noSymptomText: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 14,
    lineHeight: 20,
  },

  // Safe result
  safeResultBox: {
    backgroundColor: SLIDE_COLORS.autoBg,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.tealBorder,
    borderRadius: SLIDE_METRICS.radiusCard,
    padding: 18,
    gap: 8,
    marginTop: 8,
  },
  safeResultTitle: {
    color: SLIDE_COLORS.autoText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 18,
    lineHeight: 24,
  },
  safeResultBody: {
    color: SLIDE_COLORS.textSecondary,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },

  // State 0.2 — Blocking scrim modal (no × button)
  modalScrim: {
    flex: 1,
    backgroundColor: 'rgba(22, 33, 31, 0.58)',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
  },
  modalCard: {
    backgroundColor: SLIDE_COLORS.surface,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
  },
  modalBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: SLIDE_COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  modalBadgeText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 26,
    lineHeight: 30,
  },
  modalTitle: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 10,
  },
  modalBody: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: 22,
  },
  modalBodyStrong: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  attachNotice: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  modalQuestionBox: {
    backgroundColor: SLIDE_COLORS.dangerSoft,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 16,
    marginBottom: 16,
  },
  modalQuestionText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  modalErrorBanner: {
    marginBottom: 12,
  },
  modalCallButton: {
    minHeight: 54,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  modalCallButtonText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  modalHelperButton: {
    minHeight: 54,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  modalHelperButtonText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },

  // State 0.3 — Full-screen red emergency calling screen
  emergencyRoot: {
    flex: 1,
    backgroundColor: SLIDE_COLORS.danger,
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    justifyContent: 'space-between',
  },
  emergencyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  emergencyEyebrow: {
    color: SLIDE_COLORS.onSolidMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  emergencyPhone: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: 64,
    lineHeight: 72,
    marginBottom: 16,
  },
  emergencyDescription: {
    color: SLIDE_COLORS.onSolidMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    maxWidth: 300,
  },
  emergencyStatusPill: {
    backgroundColor: SLIDE_COLORS.onSolidBadgeBg,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 14,
    maxWidth: 320,
  },
  emergencyWarningPill: {
    backgroundColor: 'rgba(22, 33, 31, 0.28)',
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 12,
    maxWidth: 320,
  },
  emergencyStatusText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  emergencyFooter: {
    gap: 14,
  },
  firstAidGlass: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  firstAidGlassText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  emergencyWhiteButton: {
    minHeight: 54,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  emergencyWhiteButtonText: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  pressed: {
    opacity: 0.88,
  },
});
