import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import {
  KeyboardScrollContext,
  useAutoScrollFocusedInput,
  useKeyboardHeight,
  useSafeAreaInsetsSafe,
} from '../../../core/ui/useKeyboardAvoidance';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideNoteCallout,
  SlideOptionCard,
  SlidePillBadge,
} from '../../patient-screening/ui';
import {
  PATIENT_CAREER_OPTIONS,
  PENDING_PATIENT_BIOMETRICS_USER_ID,
  clearPatientLocalBiometrics,
  migratePendingPatientLocalBiometrics,
  savePatientLocalBiometrics,
  validatePatientBiometricsInput,
  type PatientCareerOption,
  type PatientVisitType,
} from '../../profile/storage/patientLocalBiometricsStore';
import { getAuthErrorMessage, useSignupMutation } from '../hooks';
import {
  findHisAccountHint,
  saveHisAccountHint,
} from '../storage/hisAccountHintStore';
import {
  signupFormSchema,
  type SignupFormValues,
} from '../utils/authValidation';

type SignupScreenProps = NativeStackScreenProps<AuthStackParamList, 'Signup'>;

type SignupStep = 1 | 2;
type SignupGender = 'Nam' | 'Nữ';

const GENDER_OPTIONS: ReadonlyArray<{
  value: SignupGender;
  label: string;
  testID: string;
}> = [
  { value: 'Nam', label: 'Nam', testID: 'signup-gender-male' },
  { value: 'Nữ', label: 'Nữ', testID: 'signup-gender-female' },
];

function normalizeBirthInputToDob(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}$/.test(trimmed)) {
    return `${trimmed}-01-01`;
  }
  return trimmed;
}

export function SignupScreen({
  navigation,
}: SignupScreenProps): React.JSX.Element {
  const insets = useSafeAreaInsetsSafe();
  const keyboardHeight = useKeyboardHeight();
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView> | null>(
    null,
  );
  const { onScroll, keyboardScrollValue } = useAutoScrollFocusedInput(
    scrollViewRef,
    keyboardHeight,
    108,
  );
  const { isOffline } = useNetworkStatus();
  const signupMutation = useSignupMutation();

  const [step, setStep] = useState<SignupStep>(1);
  const [visitType, setVisitType] = useState<PatientVisitType>('returning');
  const [hisCode, setHisCode] = useState('');
  const [hisFocused, setHisFocused] = useState(false);

  const [birthInputText, setBirthInputText] = useState('');
  const [heightText, setHeightText] = useState('');
  const [weightText, setWeightText] = useState('');
  const [career, setCareer] = useState<PatientCareerOption | ''>('');
  const [careerOpen, setCareerOpen] = useState(false);
  const [biometricsErrors, setBiometricsErrors] = useState<{
    heightCm?: string;
    weightKg?: string;
  }>({});

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (
        typeof navigation?.isFocused === 'function' &&
        !navigation.isFocused()
      ) {
        return false;
      }
      if (step === 2) {
        setStep(1);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [navigation, step]);

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        safeTop: {
          paddingTop: Math.max(insets.top, 12),
        },
        footerSafeBottom: {
          paddingBottom:
            Platform.OS === 'android' && keyboardHeight > 0
              ? 12
              : Math.max(16, insets.bottom + 12),
        },
        androidKeyboardPad: {
          paddingBottom:
            Platform.OS === 'android' && keyboardHeight > 0
              ? keyboardHeight + 48
              : 36,
        },
      }),
    [insets.bottom, insets.top, keyboardHeight],
  );

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      email: '',
      date_of_birth: '',
      gender: 'Nữ',
      password: '',
      confirm_password: '',
      role: 'PATIENT',
    },
  });

  const handleContinueFromStep1 = () => {
    setSubmitError(null);
    if (visitType === 'returning') {
      const matchedHint = findHisAccountHint(hisCode);
      if (matchedHint) {
        const displayName = matchedHint.fullName
          ? ` (${matchedHint.fullName})`
          : '';
        navigation.navigate('Login', {
          prefillIdentifier: matchedHint.identifier,
          hisNotice: `Đã tìm thấy tài khoản gắn với mã HIS ${matchedHint.hisCode}${displayName}. Chỉ cần nhập mật khẩu để đăng nhập, không cần khai báo lại thông tin.`,
        });
        return;
      }
    }
    setStep(2);
  };

  const onSubmit = async (values: SignupFormValues) => {
    setSubmitError(null);
    const bioValidation = validatePatientBiometricsInput({
      heightText,
      weightText,
    });
    if (!bioValidation.valid) {
      setBiometricsErrors({
        heightCm: bioValidation.heightError,
        weightKg: bioValidation.weightError,
      });
      return;
    }
    setBiometricsErrors({});

    const normalizedHisCode = visitType === 'returning' ? hisCode.trim() : '';

    try {
      savePatientLocalBiometrics(PENDING_PATIENT_BIOMETRICS_USER_ID, {
        visitType,
        hisCode: normalizedHisCode.length > 0 ? normalizedHisCode : null,
        heightCm: bioValidation.heightCm,
        weightKg: bioValidation.weightKg,
        career: career || null,
        pendingPhone: values.phone.trim(),
      });
    } catch {
      // Validation already ran; guard against unexpected storage failures.
    }

    try {
      const session = await signupMutation.mutateAsync({
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        email: values.email?.trim() || undefined,
        date_of_birth: values.date_of_birth?.trim() || undefined,
        gender: values.gender,
        ...(normalizedHisCode.length > 0
          ? { his_code: normalizedHisCode }
          : {}),
        password: values.password,
        confirm_password: values.confirm_password,
        role: 'PATIENT',
      });

      const resolvedUserId =
        session?.user?.id?.trim() ||
        useSessionStore.getState().user?.id?.trim() ||
        '';
      if (normalizedHisCode.length > 0) {
        saveHisAccountHint({
          hisCode: normalizedHisCode,
          identifier: values.phone.trim(),
          fullName: values.full_name.trim(),
        });
      }
      if (resolvedUserId) {
        migratePendingPatientLocalBiometrics(
          resolvedUserId,
          values.phone.trim(),
        );
      }
    } catch (error) {
      clearPatientLocalBiometrics(PENDING_PATIENT_BIOMETRICS_USER_ID);
      setSubmitError(getAuthErrorMessage(error));
    }
  };

  const progressStyle =
    step === 1 ? styles.progressStep1 : styles.progressStep2;
  const isSubmitDisabled = isOffline || signupMutation.isPending;

  return (
    <View
      testID="auth-signup-screen"
      style={[styles.root, dynamicStyles.safeTop]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, progressStyle]} />
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.eyebrow}>
            {step === 1 ? 'BƯỚC 1/4 · ĐỊNH DANH' : 'THÔNG TIN HÀNH CHÍNH'}
          </Text>
          {step === 2 ? (
            <SlidePillBadge
              testID="signup-form-badge"
              label="BA MẠN · A1"
              variant="neutral"
            />
          ) : null}
        </View>

        <KeyboardScrollContext.Provider value={keyboardScrollValue}>
          <ScrollView
            ref={scrollViewRef}
            style={styles.flex}
            contentContainerStyle={[
              styles.scrollContent,
              dynamicStyles.androidKeyboardPad,
            ]}
            showsVerticalScrollIndicator={false}
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === 'ios' ? 'interactive' : 'on-drag'
            }
            onScroll={onScroll}
            scrollEventThrottle={16}
          >
            {step === 1 ? (
              <View style={styles.stepContainer}>
                <Text style={styles.stepTitle}>
                  Bạn đã từng khám tại viện chưa?
                </Text>

                <View style={styles.optionStack}>
                  <SlideOptionCard
                    testID="signup-visit-returning"
                    label="Đã khám — tôi có mã bệnh nhân HIS"
                    selected={visitType === 'returning'}
                    mode="single"
                    tone="teal"
                    onPress={() => setVisitType('returning')}
                  />
                  <SlideOptionCard
                    testID="signup-visit-first-time"
                    label="Lần đầu — tạo hồ sơ mới"
                    selected={visitType === 'first_time'}
                    mode="single"
                    tone="teal"
                    onPress={() => {
                      setVisitType('first_time');
                      setHisCode('');
                    }}
                  />
                </View>

                {visitType === 'returning' ? (
                  <View style={styles.hisBlock}>
                    <Text style={styles.uppercaseLabel}>MÃ BỆNH NHÂN HIS</Text>
                    <TextInput
                      testID="signup-his-code-input"
                      value={hisCode}
                      onChangeText={setHisCode}
                      onFocus={() => setHisFocused(true)}
                      onBlur={() => setHisFocused(false)}
                      placeholder="DL-2026-0••••"
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      autoCapitalize="characters"
                      style={[
                        styles.input,
                        hisFocused ||
                        hisCode.trim().length > 0 ||
                        visitType === 'returning'
                          ? styles.inputTealActive
                          : null,
                      ]}
                    />
                    <Text style={styles.helperText}>
                      Mã in trên sổ khám hoặc phiếu thu của bạn.
                    </Text>
                    <Pressable
                      testID="signup-returning-login-shortcut"
                      accessibilityRole="button"
                      onPress={() => navigation.navigate('Login')}
                      style={({ pressed }) => [
                        styles.hisLoginShortcut,
                        pressed ? styles.pressed : null,
                      ]}
                    >
                      <Text style={styles.hisLoginShortcutText}>
                        Đã có tài khoản Dr Mày Đay với mã HIS này? Đăng nhập
                        ngay
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : (
              <View style={styles.stepContainer}>
                <ErrorBanner
                  testID="signup-error-banner"
                  message={submitError}
                  style={styles.bannerGap}
                />

                <Controller
                  control={control}
                  name="full_name"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldBlock}>
                      <Text style={styles.uppercaseLabel}>HỌ VÀ TÊN</Text>
                      <TextInput
                        testID="signup-fullname-input"
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="Nguyễn Thị M."
                        placeholderTextColor={SLIDE_COLORS.textDisabled}
                        style={[
                          styles.input,
                          errors.full_name ? styles.inputError : null,
                        ]}
                      />
                      {errors.full_name?.message ? (
                        <Text style={styles.errorText}>
                          {errors.full_name.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <View style={styles.twoColRow}>
                  <Controller
                    control={control}
                    name="date_of_birth"
                    render={({ field: { onChange, onBlur } }) => (
                      <View style={styles.halfCol}>
                        <Text style={styles.uppercaseLabel}>NĂM SINH</Text>
                        <TextInput
                          testID="signup-dob-input"
                          value={birthInputText}
                          onChangeText={text => {
                            setBirthInputText(text);
                            onChange(normalizeBirthInputToDob(text));
                          }}
                          onBlur={onBlur}
                          placeholder="1991"
                          placeholderTextColor={SLIDE_COLORS.textDisabled}
                          keyboardType="numbers-and-punctuation"
                          maxLength={10}
                          style={[
                            styles.input,
                            errors.date_of_birth ? styles.inputError : null,
                          ]}
                        />
                        {errors.date_of_birth?.message ? (
                          <Text style={styles.errorText}>
                            {errors.date_of_birth.message}
                          </Text>
                        ) : null}
                      </View>
                    )}
                  />

                  <Controller
                    control={control}
                    name="gender"
                    render={({ field: { onChange, value } }) => (
                      <View style={styles.halfCol}>
                        <Text style={styles.uppercaseLabel}>GIỚI TÍNH</Text>
                        <View
                          testID="signup-gender-control"
                          style={styles.genderRow}
                        >
                          {GENDER_OPTIONS.map(option => {
                            const selected = (value ?? 'Nam') === option.value;
                            return (
                              <Pressable
                                key={option.value}
                                testID={option.testID}
                                accessibilityRole="radio"
                                accessibilityState={{
                                  checked: selected,
                                  selected,
                                }}
                                onPress={() => onChange(option.value)}
                                style={({ pressed }) => [
                                  styles.genderButton,
                                  selected ? styles.genderButtonSelected : null,
                                  pressed ? styles.pressed : null,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.genderLabel,
                                    selected
                                      ? styles.genderLabelSelected
                                      : null,
                                  ]}
                                >
                                  {option.label}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    )}
                  />
                </View>

                <Controller
                  control={control}
                  name="phone"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldBlock}>
                      <Text style={styles.uppercaseLabel}>
                        SỐ ĐIỆN THOẠI LIÊN HỆ
                      </Text>
                      <TextInput
                        testID="signup-phone-input"
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="09•• ••• 421"
                        placeholderTextColor={SLIDE_COLORS.textDisabled}
                        keyboardType="phone-pad"
                        style={[
                          styles.input,
                          errors.phone ? styles.inputError : null,
                        ]}
                      />
                      {errors.phone?.message ? (
                        <Text style={styles.errorText}>
                          {errors.phone.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <View style={styles.twoColRow}>
                  <View style={styles.halfCol}>
                    <Text style={styles.uppercaseLabel}>CHIỀU CAO (cm)</Text>
                    <TextInput
                      testID="signup-height-input"
                      value={heightText}
                      onChangeText={text => {
                        setHeightText(text);
                        if (biometricsErrors.heightCm) {
                          setBiometricsErrors(prev => ({
                            ...prev,
                            heightCm: undefined,
                          }));
                        }
                      }}
                      placeholder="158"
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        biometricsErrors.heightCm ? styles.inputError : null,
                      ]}
                    />
                    {biometricsErrors.heightCm ? (
                      <Text
                        testID="signup-height-error"
                        style={styles.errorText}
                      >
                        {biometricsErrors.heightCm}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.halfCol}>
                    <Text style={styles.uppercaseLabel}>CÂN NẶNG (kg)</Text>
                    <TextInput
                      testID="signup-weight-input"
                      value={weightText}
                      onChangeText={text => {
                        setWeightText(text);
                        if (biometricsErrors.weightKg) {
                          setBiometricsErrors(prev => ({
                            ...prev,
                            weightKg: undefined,
                          }));
                        }
                      }}
                      placeholder="52"
                      placeholderTextColor={SLIDE_COLORS.textDisabled}
                      keyboardType="decimal-pad"
                      style={[
                        styles.input,
                        biometricsErrors.weightKg ? styles.inputError : null,
                      ]}
                    />
                    {biometricsErrors.weightKg ? (
                      <Text
                        testID="signup-weight-error"
                        style={styles.errorText}
                      >
                        {biometricsErrors.weightKg}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={styles.fieldBlock}>
                  <Text style={styles.uppercaseLabel}>NGHỀ NGHIỆP</Text>
                  <Pressable
                    testID="signup-career-selector"
                    accessibilityRole="button"
                    accessibilityLabel="Chọn nghề nghiệp"
                    accessibilityState={{ expanded: careerOpen }}
                    onPress={() => setCareerOpen(prev => !prev)}
                    style={({ pressed }) => [
                      styles.selectTrigger,
                      careerOpen ? styles.inputTealActive : null,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text
                      style={
                        career
                          ? styles.selectValueText
                          : styles.selectPlaceholder
                      }
                    >
                      {career || 'Chọn nghề nghiệp'}
                    </Text>
                    <Text style={styles.caretText}>
                      {careerOpen ? '▴' : '▾'}
                    </Text>
                  </Pressable>

                  {careerOpen ? (
                    <View
                      testID="signup-career-options"
                      style={styles.dropdownPanel}
                    >
                      {PATIENT_CAREER_OPTIONS.map((option, index) => {
                        const selected = career === option;
                        return (
                          <Pressable
                            key={option}
                            testID={`signup-career-option-${index}`}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => {
                              setCareer(option);
                              setCareerOpen(false);
                            }}
                            style={({ pressed }) => [
                              styles.dropdownItem,
                              index > 0 ? styles.dropdownItemDivider : null,
                              selected ? styles.dropdownItemSelected : null,
                              pressed ? styles.pressed : null,
                            ]}
                          >
                            <Text
                              style={[
                                styles.dropdownItemText,
                                selected
                                  ? styles.dropdownItemTextSelected
                                  : null,
                              ]}
                            >
                              {option}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : null}
                </View>

                <SlideNoteCallout
                  testID="signup-his-note"
                  variant="teal"
                  body="Dân tộc, địa chỉ, BHYT, người nhà... lấy tự động từ hệ thống HIS — không hỏi lại."
                />

                <View style={styles.credentialsDivider} />
                <Text style={styles.credentialsHeading}>
                  THÔNG TIN TÀI KHOẢN
                </Text>

                <Controller
                  control={control}
                  name="email"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldBlock}>
                      <Text style={styles.uppercaseLabel}>
                        EMAIL (TÙY CHỌN)
                      </Text>
                      <TextInput
                        testID="signup-email-input"
                        value={value ?? ''}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="Nhập email"
                        placeholderTextColor={SLIDE_COLORS.textDisabled}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        style={[
                          styles.input,
                          errors.email ? styles.inputError : null,
                        ]}
                      />
                      {errors.email?.message ? (
                        <Text style={styles.errorText}>
                          {errors.email.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <Controller
                  control={control}
                  name="password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldBlock}>
                      <Text style={styles.uppercaseLabel}>MẬT KHẨU</Text>
                      <View
                        style={[
                          styles.passwordWrap,
                          errors.password ? styles.inputError : null,
                        ]}
                      >
                        <TextInput
                          testID="signup-password-input"
                          value={value}
                          onChangeText={onChange}
                          onFocus={() => {
                            setTimeout(() => {
                              scrollViewRef.current?.scrollToEnd?.({
                                animated: true,
                              });
                            }, 120);
                          }}
                          onBlur={onBlur}
                          placeholder="Tối thiểu 6 ký tự"
                          placeholderTextColor={SLIDE_COLORS.textDisabled}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          style={styles.passwordInput}
                        />
                        <Pressable
                          testID="signup-password-toggle"
                          accessibilityRole="button"
                          accessibilityLabel={
                            showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
                          }
                          hitSlop={8}
                          onPress={() => setShowPassword(prev => !prev)}
                          style={styles.eyeButton}
                        >
                          <AppIcon
                            name={showPassword ? 'eye-off' : 'eye'}
                            size={18}
                            color={SLIDE_COLORS.textMuted}
                          />
                        </Pressable>
                      </View>
                      {errors.password?.message ? (
                        <Text style={styles.errorText}>
                          {errors.password.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />

                <Controller
                  control={control}
                  name="confirm_password"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <View style={styles.fieldBlock}>
                      <Text style={styles.uppercaseLabel}>
                        XÁC NHẬN MẬT KHẨU
                      </Text>
                      <View
                        style={[
                          styles.passwordWrap,
                          errors.confirm_password ? styles.inputError : null,
                        ]}
                      >
                        <TextInput
                          testID="signup-confirm-password-input"
                          value={value}
                          onChangeText={onChange}
                          onFocus={() => {
                            setTimeout(() => {
                              scrollViewRef.current?.scrollToEnd?.({
                                animated: true,
                              });
                            }, 120);
                          }}
                          onBlur={onBlur}
                          placeholder="Nhập lại mật khẩu"
                          placeholderTextColor={SLIDE_COLORS.textDisabled}
                          secureTextEntry={!showConfirmPassword}
                          autoCapitalize="none"
                          style={styles.passwordInput}
                        />
                        <Pressable
                          testID="signup-confirm-password-toggle"
                          accessibilityRole="button"
                          accessibilityLabel={
                            showConfirmPassword
                              ? 'Ẩn xác nhận mật khẩu'
                              : 'Hiện xác nhận mật khẩu'
                          }
                          hitSlop={8}
                          onPress={() => setShowConfirmPassword(prev => !prev)}
                          style={styles.eyeButton}
                        >
                          <AppIcon
                            name={showConfirmPassword ? 'eye-off' : 'eye'}
                            size={18}
                            color={SLIDE_COLORS.textMuted}
                          />
                        </Pressable>
                      </View>
                      {errors.confirm_password?.message ? (
                        <Text style={styles.errorText}>
                          {errors.confirm_password.message}
                        </Text>
                      ) : null}
                    </View>
                  )}
                />
              </View>
            )}

            <Pressable
              testID="signup-back-to-login-button"
              accessibilityRole="button"
              onPress={() => navigation.navigate('Login')}
              style={styles.backLink}
            >
              <Text style={styles.backLinkPrompt}>
                Đã có tài khoản?{' '}
                <Text style={styles.backLinkText}>Quay lại Đăng nhập</Text>
              </Text>
            </Pressable>
          </ScrollView>
        </KeyboardScrollContext.Provider>

        <View style={[styles.footer, dynamicStyles.footerSafeBottom]}>
          {step === 1 ? (
            <Pressable
              testID="signup-step1-next-button"
              accessibilityRole="button"
              onPress={handleContinueFromStep1}
              style={({ pressed }) => [
                styles.primaryButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={styles.primaryButtonLabel}>Tiếp tục</Text>
            </Pressable>
          ) : (
            <View style={styles.footerSplitRow}>
              <Pressable
                testID="signup-step-back-button"
                accessibilityRole="button"
                accessibilityLabel="Quay lại bước chọn mã HIS"
                onPress={() => setStep(1)}
                style={({ pressed }) => [
                  styles.splitBackButton,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text style={styles.splitBackArrow}>←</Text>
              </Pressable>
              <Pressable
                testID="signup-submit-button"
                accessibilityRole="button"
                accessibilityState={{
                  disabled: isSubmitDisabled,
                  busy: signupMutation.isPending,
                }}
                disabled={isSubmitDisabled}
                onPress={() => {
                  handleSubmit(onSubmit)();
                }}
                style={({ pressed }) => [
                  styles.primaryButton,
                  styles.flex,
                  isSubmitDisabled ? styles.primaryDisabled : null,
                  pressed && !isSubmitDisabled ? styles.pressed : null,
                ]}
              >
                {signupMutation.isPending ? (
                  <ActivityIndicator color={SLIDE_COLORS.onSolid} />
                ) : (
                  <Text style={styles.primaryButtonLabel}>Lưu và tiếp tục</Text>
                )}
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SLIDE_COLORS.background,
  },
  flex: {
    flex: 1,
  },
  progressTrack: {
    height: SLIDE_METRICS.progressHeight,
    backgroundColor: SLIDE_COLORS.trackBg,
    borderRadius: SLIDE_METRICS.radiusBadge,
    marginHorizontal: SLIDE_METRICS.screenPaddingX,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: SLIDE_COLORS.teal,
    borderRadius: SLIDE_METRICS.radiusBadge,
  },
  progressStep1: {
    width: '25%',
  },
  progressStep2: {
    width: '35%',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 10,
  },
  eyebrow: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  scrollContent: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 10,
    paddingBottom: 36,
  },
  stepContainer: {
    gap: 14,
  },
  stepTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.questionTitle.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.questionTitle.lineHeight,
    marginBottom: 4,
  },
  optionStack: {
    gap: 10,
  },
  hisBlock: {
    marginTop: 6,
    gap: 6,
  },
  bannerGap: {
    marginBottom: 2,
  },
  fieldBlock: {
    gap: 6,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  halfCol: {
    flex: 1,
    gap: 6,
  },
  uppercaseLabel: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  input: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  inputTealActive: {
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  inputError: {
    borderColor: SLIDE_COLORS.danger,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  helperText: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.meta.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.meta.lineHeight,
  },
  errorText: {
    color: SLIDE_COLORS.danger,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 12,
    lineHeight: 16,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 8,
  },
  genderButton: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  genderButtonSelected: {
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    backgroundColor: SLIDE_COLORS.tealSoft,
  },
  genderLabel: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: SLIDE_TYPOGRAPHY.optionLabel.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionLabel.lineHeight,
  },
  genderLabelSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  selectTrigger: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectValueText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  selectPlaceholder: {
    color: SLIDE_COLORS.textDisabled,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  caretText: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 13,
  },
  dropdownPanel: {
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    overflow: 'hidden',
  },
  dropdownItem: {
    minHeight: SLIDE_METRICS.touchMin,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  dropdownItemDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: SLIDE_COLORS.divider,
  },
  dropdownItemSelected: {
    backgroundColor: SLIDE_COLORS.tealSoft,
  },
  dropdownItemText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  dropdownItemTextSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  credentialsDivider: {
    height: 1,
    backgroundColor: SLIDE_COLORS.divider,
    marginTop: 4,
  },
  credentialsHeading: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  passwordWrap: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 4,
  },
  passwordInput: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin - 2,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    paddingVertical: 10,
  },
  eyeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backLink: {
    minHeight: SLIDE_METRICS.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  backLinkPrompt: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 14,
    lineHeight: 20,
  },
  backLinkText: {
    color: SLIDE_COLORS.teal,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  footer: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: SLIDE_COLORS.divider,
    backgroundColor: SLIDE_COLORS.background,
  },
  footerSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  splitBackButton: {
    width: SLIDE_METRICS.touchMin,
    height: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitBackArrow: {
    color: SLIDE_COLORS.text,
    fontSize: 20,
    lineHeight: 22,
  },
  primaryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryDisabled: {
    opacity: 0.5,
  },
  primaryButtonLabel: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  pressed: {
    opacity: 0.86,
  },
  hisLoginShortcut: {
    marginTop: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.tealBorder,
  },
  hisLoginShortcutText: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
});
