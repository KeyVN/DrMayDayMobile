import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BackHandler,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  launchCamera,
  launchImageLibrary,
  type Asset,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type {
  ClassifyQuestion,
  ClassifyQuestionOption,
} from '../../../contracts/medicalRecord.contract';
import type { ScreeningBranchType } from '../../../contracts/patientScreening.contract';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { AppIcon, ErrorBanner, StateView } from '../../../core/ui';
import { compressImage } from '../../media/services/imageCompressor';
import {
  mapImagePickerAssetToMediaFile,
  normalizeLocalMediaUri,
  normalizeMediaMimeType,
  validateMediaBatch,
  type MediaFileInput,
} from '../../media/services/imageValidator';
import {
  requestCameraAccess,
  requestLibraryAccess,
  showCameraPermissionDenied,
} from '../../media/services/mediaPermissions';
import {
  registerPendingLocalUpload,
  removePendingLocalUpload,
} from '../../media/services/pendingLocalUploads';
import { resolveBranchTypeFromTemplate } from '../../patient-screening/mappers/screeningPrefillMapper';
import { patchScreeningDraft } from '../../patient-screening/storage/screeningDraftStore';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  SlideFlowShell,
  SlideNoteCallout,
  SlidePillBadge,
} from '../../patient-screening/ui';
import {
  patientRecordRepository,
  type ClassifyAnswerInput,
} from '../api/patientRecordRepository';
import { PATIENT_RECORD_QUERY_KEYS } from '../hooks/usePatientRecordCache';

export type ClassifyStartScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'ClassifyStart'
>;

type ClassifyStep = 1 | 2 | 3;
type LesionGuideId = 'wheal' | 'angioedema' | 'both';
type WhealDurationChoice = 'lt_1h' | '1_24h' | 'gt_24h';

interface LesionGuideCardConfig {
  id: LesionGuideId;
  title: string;
  description: string;
}

interface LocalLesionPhoto {
  localId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

const MAX_STEP2_PHOTOS = 5;

const STEP2_UPLOAD_PARAMS = {
  category: 'lesion',
  media_type: 'image',
  purpose_category: 'lesion_photo',
} as const;

const LESION_GUIDE_CARDS: ReadonlyArray<LesionGuideCardConfig> = [
  {
    id: 'wheal',
    title: 'Mày đay',
    description: 'Sẩn đỏ, gồ lên, rất ngứa',
  },
  {
    id: 'angioedema',
    title: 'Phù mạch',
    description: 'Sưng nề sâu, căng tức, ít ngứa',
  },
  {
    id: 'both',
    title: 'Cả hai',
    description: 'Vừa sẩn ngứa, vừa sưng nề',
  },
];

const WHEAL_DURATION_OPTIONS: ReadonlyArray<{
  id: WhealDurationChoice;
  label: string;
}> = [
  { id: 'lt_1h', label: 'Dưới 1 giờ' },
  { id: '1_24h', label: '1 – 24 giờ' },
  { id: 'gt_24h', label: 'Trên 24 giờ' },
];

function normalizeClassifyText(raw?: string | null): string {
  if (!raw) {
    return '';
  }
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function hasExplicitBranchToken(raw?: string | null): boolean {
  if (!raw) {
    return false;
  }
  const lower = raw.toLowerCase();
  if (/(?:^|[\s_\-/()])(mạn|mãn|cấp)(?:$|[\s_\-/()])/.test(lower)) {
    return true;
  }
  const normalized = normalizeClassifyText(raw);
  return /(?:^|[\s_\-/()])(acute|chronic|cap[\s_-]*tinh|man[\s_-]*tinh)(?:$|[\s_\-/()])/.test(
    normalized,
  );
}

function detectOptionDurationKind(
  option: ClassifyQuestionOption,
): 'chronic' | 'acute' | null {
  const rawCombined =
    `${option.option_value} ${option.option_label}`.toLowerCase();
  const normalized = normalizeClassifyText(rawCombined);
  if (
    /(?:^|[\s_\-/()])(mạn|mãn)(?:$|[\s_\-/()])/.test(rawCombined) ||
    /(?:^|[\s_\-/()])(chronic|man[\s_-]*tinh)(?:$|[\s_\-/()])/.test(
      normalized,
    ) ||
    /(tu\s*6\s*tuan|tren\s*6\s*tuan|>=?\s*6\s*tuan|≥\s*6\s*tuan|gte_?6w)/.test(
      normalized,
    )
  ) {
    return 'chronic';
  }
  if (
    /(?:^|[\s_\-/()])cấp(?:$|[\s_\-/()])/.test(rawCombined) ||
    /(?:^|[\s_\-/()])(acute|cap[\s_-]*tinh)(?:$|[\s_\-/()])/.test(normalized) ||
    /(duoi\s*6\s*tuan|<\s*6\s*tuan|lt_?6w)/.test(normalized)
  ) {
    return 'acute';
  }
  return null;
}

function isBinaryDurationQuestion(question: ClassifyQuestion): boolean {
  const options = question.options ?? [];
  if (options.length !== 2) {
    return false;
  }
  const kinds = options.map(opt => detectOptionDurationKind(opt));
  return kinds.includes('chronic') && kinds.includes('acute');
}

function isWhealDurationQuestion(question: ClassifyQuestion): boolean {
  const norm = normalizeClassifyText(question.question_text);
  return norm.includes('bien mat') || norm.includes('don le');
}

/**
 * Safely derives a preview branch (`acute` | `chronic`) from currently selected
 * classification options. Returns `null` when answers do not contain a clear
 * duration or branch marker so the UI never guesses blindly.
 */
function resolvePreviewBranch(
  questions: ClassifyQuestion[],
  selectedAnswers: Record<string, ClassifyAnswerInput>,
): ScreeningBranchType | null {
  let matchedBranch: ScreeningBranchType | null = null;

  for (const question of questions) {
    const selected = selectedAnswers[question.id];
    if (!selected) {
      continue;
    }
    const option = (question.options ?? []).find(
      opt => opt.id === selected.option_id,
    );
    const rawCombined = [
      selected.option_value,
      option?.option_value,
      option?.option_label,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const combined = normalizeClassifyText(rawCombined);

    if (
      /(?:^|[\s_\-/()])(mạn|mãn)(?:$|[\s_\-/()])/.test(rawCombined) ||
      /(?:^|[\s_\-/()])(chronic|man[\s_-]*tinh)(?:$|[\s_\-/()])/.test(
        combined,
      ) ||
      /(tu\s*6\s*tuan|tren\s*6\s*tuan|>=?\s*6\s*tuan|≥\s*6\s*tuan|gte_?6w)/.test(
        combined,
      )
    ) {
      matchedBranch = 'chronic';
      continue;
    }

    if (
      /(?:^|[\s_\-/()])cấp(?:$|[\s_\-/()])/.test(rawCombined) ||
      /(?:^|[\s_\-/()])(acute|cap[\s_-]*tinh)(?:$|[\s_\-/()])/.test(combined) ||
      /(duoi\s*6\s*tuan|<\s*6\s*tuan|lt_?6w)/.test(combined)
    ) {
      matchedBranch = 'acute';
      continue;
    }

    if (hasExplicitBranchToken(option?.template_id)) {
      matchedBranch = resolveBranchTypeFromTemplate({
        template_id: option?.template_id,
        template_name: option?.option_label,
      });
    }
  }

  return matchedBranch;
}

function mapPickerAssetsToFiles(assets: readonly Asset[]): MediaFileInput[] {
  return assets
    .filter(asset => Boolean(asset.uri))
    .map((asset, index) =>
      mapImagePickerAssetToMediaFile(asset, 'photo', index),
    );
}

function LesionIllustration({ id }: { id: LesionGuideId }): React.JSX.Element {
  if (id === 'wheal') {
    return (
      <Svg
        width={52}
        height={52}
        viewBox="0 0 52 52"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        <Rect
          x="0.5"
          y="0.5"
          width="51"
          height="51"
          rx="10"
          fill={SLIDE_COLORS.sand}
          stroke={SLIDE_COLORS.sandBorder}
          strokeWidth="1"
        />
        <Circle
          cx="18"
          cy="20"
          r="6"
          fill={SLIDE_COLORS.danger}
          opacity="0.72"
        />
        <Circle
          cx="33"
          cy="27"
          r="7.5"
          fill={SLIDE_COLORS.danger}
          opacity="0.5"
        />
        <Circle
          cx="20"
          cy="36"
          r="4.5"
          fill={SLIDE_COLORS.danger}
          opacity="0.62"
        />
      </Svg>
    );
  }

  if (id === 'angioedema') {
    return (
      <Svg
        width={52}
        height={52}
        viewBox="0 0 52 52"
        accessible={false}
        importantForAccessibility="no-hide-descendants"
      >
        <Rect
          x="0.5"
          y="0.5"
          width="51"
          height="51"
          rx="10"
          fill={SLIDE_COLORS.sand}
          stroke={SLIDE_COLORS.sandBorder}
          strokeWidth="1"
        />
        <Path
          d="M9 32C14 16 38 16 43 32"
          stroke={SLIDE_COLORS.teal}
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M10 34C16 26 36 26 42 34V40H10V34Z"
          fill={SLIDE_COLORS.teal}
          opacity="0.28"
        />
      </Svg>
    );
  }

  return (
    <Svg
      width={52}
      height={52}
      viewBox="0 0 52 52"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Rect
        x="0.5"
        y="0.5"
        width="51"
        height="51"
        rx="10"
        fill={SLIDE_COLORS.sand}
        stroke={SLIDE_COLORS.sandBorder}
        strokeWidth="1"
      />
      <Path
        d="M9 34C15 22 37 22 43 34V40H9V34Z"
        fill={SLIDE_COLORS.teal}
        opacity="0.24"
      />
      <Circle
        cx="18"
        cy="19"
        r="5.5"
        fill={SLIDE_COLORS.danger}
        opacity="0.7"
      />
      <Circle cx="34" cy="18" r="4.5" fill={SLIDE_COLORS.teal} opacity="0.72" />
    </Svg>
  );
}

export function ClassifyStartScreen({
  navigation,
}: ClassifyStartScreenProps): React.JSX.Element {
  const { isOffline } = useNetworkStatus();
  const userId = useSessionStore(state => state.user?.id?.trim() ?? '');

  const [step, setStep] = useState<ClassifyStep>(1);
  const [selectedLesion, setSelectedLesion] = useState<LesionGuideId>('wheal');
  const [photos, setPhotos] = useState<LocalLesionPhoto[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [selectedAnswers, setSelectedAnswers] = useState<
    Record<string, ClassifyAnswerInput>
  >({});
  const [whealDuration, setWhealDuration] =
    useState<WhealDurationChoice>('1_24h');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (
        typeof navigation?.isFocused === 'function' &&
        !navigation.isFocused()
      ) {
        return false;
      }
      if (step === 3) {
        setStep(2);
        return true;
      }
      if (step === 2) {
        setStep(1);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [navigation, step]);

  const questionsQuery = useQuery<ClassifyQuestion[], Error>({
    queryKey: PATIENT_RECORD_QUERY_KEYS.classifyQuestions(),
    queryFn: () => patientRecordRepository.getClassifyQuestions(),
  });

  const questions = useMemo(
    () => questionsQuery.data ?? [],
    [questionsQuery.data],
  );

  const hasBackendWhealDuration = useMemo(
    () => questions.some(q => isWhealDurationQuestion(q)),
    [questions],
  );

  const previewBranch = useMemo(
    () => resolvePreviewBranch(questions, selectedAnswers),
    [questions, selectedAnswers],
  );

  const classifyMutation = useMutation({
    mutationFn: (answers: ClassifyAnswerInput[]) =>
      patientRecordRepository.classifyTemplate(answers),
    onSuccess: result => {
      const branchType = resolveBranchTypeFromTemplate(result);
      if (userId) {
        try {
          patchScreeningDraft(userId, {
            templateId: result.template_id,
            branchType,
            lesionType: selectedLesion,
            whealDuration,
          });
        } catch {
          // Best-effort draft persistence; route params still carry templateId & branchType.
        }
      }
      if (selectedLesion === 'angioedema' && photos.length > 0) {
        photos.forEach(entry => {
          registerPendingLocalUpload({
            ...entry,
            params: {
              ...STEP2_UPLOAD_PARAMS,
              category: 'phu_mach',
              purpose_category: 'phu_mach',
            },
          });
        });
      }
      navigation.navigate('PhotoComparisonScreening', {
        templateId: result.template_id,
        branchType,
      });
    },
  });

  const handlePickerResponse = useCallback(
    (response: ImagePickerResponse) => {
      if (response.didCancel) {
        return;
      }
      if (response.errorCode === 'permission') {
        showCameraPermissionDenied();
        return;
      }
      if (response.errorCode) {
        setPhotoError(
          response.errorMessage ??
            'Không thể truy cập máy ảnh hoặc thư viện ảnh.',
        );
        return;
      }
      const assets = response.assets ?? [];
      if (assets.length === 0) {
        return;
      }
      const slotsLeft = Math.max(0, MAX_STEP2_PHOTOS - photos.length);
      if (slotsLeft <= 0) {
        setPhotoError(`Chỉ được đính kèm tối đa ${MAX_STEP2_PHOTOS} ảnh.`);
        return;
      }
      const files = mapPickerAssetsToFiles(assets.slice(0, slotsLeft));
      const validation = validateMediaBatch(
        files,
        photos.length,
        MAX_STEP2_PHOTOS,
      );
      const validationMsg =
        validation.limitError?.message ??
        validation.rejected[0]?.error.message ??
        null;
      setPhotoError(validationMsg);
      if (validation.accepted.length === 0) {
        return;
      }

      validation.accepted.forEach((file, idx) => {
        const normalizedUri = normalizeLocalMediaUri(file.uri);
        const localId = file.localId ?? `classify-photo-${Date.now()}-${idx}`;
        const mimeType =
          normalizeMediaMimeType(
            file.mimeType,
            file.fileName || normalizedUri,
          ) || 'image/jpeg';
        const initialEntry: LocalLesionPhoto = {
          localId,
          uri: normalizedUri,
          fileName: file.fileName,
          mimeType,
          sizeBytes: file.sizeBytes ?? 0,
        };
        const uploadParams =
          selectedLesion === 'angioedema'
            ? {
                ...STEP2_UPLOAD_PARAMS,
                category: 'phu_mach',
                purpose_category: 'phu_mach',
              }
            : { ...STEP2_UPLOAD_PARAMS };
        registerPendingLocalUpload({
          ...initialEntry,
          params: uploadParams,
        });
        setPhotos(prev => [...prev, initialEntry]);

        compressImage(normalizedUri)
          .then(compressedUri => {
            if (
              typeof compressedUri === 'string' &&
              compressedUri.trim().length > 0 &&
              compressedUri !== normalizedUri
            ) {
              const updatedEntry: LocalLesionPhoto = {
                ...initialEntry,
                uri: compressedUri,
              };
              registerPendingLocalUpload({
                ...updatedEntry,
                params: uploadParams,
              });
              setPhotos(prev =>
                prev.map(item =>
                  item.localId === localId ? updatedEntry : item,
                ),
              );
            }
          })
          .catch(() => {
            // Keep validated original URI if compression fails.
          });
      });
    },
    [photos.length, selectedLesion],
  );

  const handleCaptureCamera = useCallback(async () => {
    setPhotoError(null);
    const granted = await requestCameraAccess();
    if (!granted) {
      return;
    }
    try {
      const response = await launchCamera({
        mediaType: 'photo',
        quality: 0.8,
        saveToPhotos: false,
      });
      handlePickerResponse(response);
    } catch {
      setPhotoError('Không thể mở máy ảnh. Vui lòng thử lại.');
    }
  }, [handlePickerResponse]);

  const handlePickLibrary = useCallback(async () => {
    setPhotoError(null);
    const granted = await requestLibraryAccess();
    if (!granted) {
      return;
    }
    const slotsLeft = Math.max(0, MAX_STEP2_PHOTOS - photos.length);
    if (slotsLeft <= 0) {
      setPhotoError(`Chỉ được đính kèm tối đa ${MAX_STEP2_PHOTOS} ảnh.`);
      return;
    }
    try {
      const response = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: slotsLeft,
        assetRepresentationMode: 'compatible',
        quality: 0.8,
      });
      handlePickerResponse(response);
    } catch {
      setPhotoError('Không thể mở thư viện ảnh. Vui lòng thử lại.');
    }
  }, [handlePickerResponse, photos.length]);

  const handleRemovePhoto = useCallback((localId: string) => {
    removePendingLocalUpload(localId);
    setPhotos(prev => prev.filter(item => item.localId !== localId));
  }, []);

  const handleSelectOption = (
    questionId: string,
    optionId: string,
    optionValue: string,
  ) => {
    setValidationError(null);
    setSelectedAnswers(prev => ({
      ...prev,
      [questionId]: {
        question_id: questionId,
        option_id: optionId,
        option_value: optionValue,
      },
    }));
  };

  const handleContinue = () => {
    if (isOffline) {
      setValidationError(
        'Đang ngoại tuyến — cần kết nối mạng để phân loại và tạo bệnh án.',
      );
      return;
    }

    const mergedAnswers: typeof selectedAnswers = {
      ...selectedAnswers,
    };
    const hasBinaryDuration = questions.some(isBinaryDurationQuestion);
    if (hasBinaryDuration) {
      for (const q of questions) {
        if (
          !isBinaryDurationQuestion(q) &&
          !mergedAnswers[q.id] &&
          q.options &&
          q.options.length > 0
        ) {
          mergedAnswers[q.id] = {
            question_id: q.id,
            option_id: q.options[0].id,
            option_value: q.options[0].option_value,
          };
        }
      }
    }

    const unanswered = questions.find(q => !mergedAnswers[q.id]);
    if (unanswered) {
      setValidationError(
        'Vui lòng chọn câu trả lời cho tất cả câu hỏi phân loại.',
      );
      return;
    }

    setValidationError(null);
    classifyMutation.mutate(Object.values(mergedAnswers));
  };

  if (step === 1) {
    return (
      <SlideFlowShell
        testID="patient-classify-start-screen"
        tone="teal"
        progress={0.38}
        eyebrow="BƯỚC 2/4 · LOẠI TỔN THƯƠNG"
        title="Bạn bị nổi sẩn đỏ ngứa, hay sưng nề da không ngứa, hay cả hai?"
        primaryLabel="Tiếp tục"
        onPrimaryPress={() => setStep(2)}
      >
        <View testID="classify-lesion-guide-card" style={styles.lesionCardList}>
          {LESION_GUIDE_CARDS.map(item => {
            const selected = selectedLesion === item.id;
            return (
              <Pressable
                key={item.id}
                testID={`classify-lesion-card-${item.id}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected, selected }}
                onPress={() => setSelectedLesion(item.id)}
                style={({ pressed }) => [
                  styles.lesionCard,
                  selected ? styles.lesionCardSelected : null,
                  pressed ? styles.pressed : null,
                ]}
              >
                <LesionIllustration id={item.id} />
                <View style={styles.lesionTextWrap}>
                  <Text style={styles.lesionTitle}>{item.title}</Text>
                  <Text style={styles.lesionDescription}>
                    {item.description}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </SlideFlowShell>
    );
  }

  if (step === 2) {
    return (
      <SlideFlowShell
        testID="patient-classify-start-screen"
        tone="teal"
        progress={0.46}
        eyebrow="ẢNH TỔN THƯƠNG"
        title="Chụp hoặc tải ảnh tổn thương của bạn lên"
        onBack={() => setStep(1)}
        footerSplitBack
        primaryLabel="Tiếp tục"
        onPrimaryPress={() => setStep(3)}
      >
        <View style={styles.step2Stack}>
          <ErrorBanner testID="classify-photo-error" message={photoError} />

          <Pressable
            testID="classify-photo-camera-btn"
            accessibilityRole="button"
            accessibilityLabel="Chụp ảnh bằng camera"
            onPress={handleCaptureCamera}
            style={({ pressed }) => [
              styles.cameraDropzone,
              pressed ? styles.pressed : null,
            ]}
          >
            <View style={styles.cameraBadge}>
              <AppIcon name="camera" size={24} color={SLIDE_COLORS.onSolid} />
            </View>
            <Text style={styles.dropzoneTitle}>Chụp ảnh bằng camera</Text>
            <Text style={styles.dropzoneSubtitle}>
              Chụp vuông góc, đủ sáng, lấy cả vùng da lành xung quanh để so sánh
              kích thước.
            </Text>
          </Pressable>

          <Pressable
            testID="classify-photo-library-btn"
            accessibilityRole="button"
            onPress={handlePickLibrary}
            style={({ pressed }) => [
              styles.libraryButton,
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.libraryButtonText}>Chọn từ thư viện ảnh</Text>
          </Pressable>

          <View testID="classify-photo-strip" style={styles.thumbnailRow}>
            {photos.map((photo, index) => (
              <View key={photo.localId} style={styles.thumbnailWrap}>
                <Image
                  source={{ uri: photo.uri }}
                  style={styles.thumbnailImage}
                />
                <Pressable
                  testID={`classify-photo-remove-${index}`}
                  accessibilityRole="button"
                  accessibilityLabel="Xóa ảnh"
                  hitSlop={6}
                  onPress={() => handleRemovePhoto(photo.localId)}
                  style={styles.thumbnailRemoveBtn}
                >
                  <Text style={styles.thumbnailRemoveText}>×</Text>
                </Pressable>
              </View>
            ))}

            {photos.length < MAX_STEP2_PHOTOS ? (
              <Pressable
                testID="classify-photo-add-btn"
                accessibilityRole="button"
                accessibilityLabel="Thêm ảnh tổn thương"
                onPress={handlePickLibrary}
                style={({ pressed }) => [
                  styles.thumbnailAddTile,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text style={styles.thumbnailAddPlus}>+</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </SlideFlowShell>
    );
  }

  return (
    <SlideFlowShell
      testID="patient-classify-start-screen"
      tone="teal"
      progress={0.54}
      eyebrow="CÂU PHÂN NHÁNH CHÍNH"
      badges={<SlidePillBadge label="APP" variant="app" />}
      onBack={() => setStep(2)}
      footerSplitBack
      primaryLabel="Tiếp tục"
      primaryLoading={classifyMutation.isPending}
      primaryDisabled={isOffline || classifyMutation.isPending}
      onPrimaryPress={handleContinue}
    >
      <View style={styles.step3Stack}>
        <ErrorBanner
          testID="classify-error-banner"
          message={validationError ?? classifyMutation.error?.message}
        />

        {questionsQuery.isLoading ? (
          <StateView
            testID="classify-state"
            status="loading"
            loadingMessage="Đang tải câu hỏi phân loại..."
          />
        ) : questionsQuery.isError ? (
          <StateView
            testID="classify-state"
            status="error"
            errorMessage={
              questionsQuery.error?.message ??
              'Không thể tải câu hỏi phân loại.'
            }
            onRetry={() => {
              questionsQuery.refetch().catch(() => undefined);
            }}
          />
        ) : questions.length === 0 ? (
          <StateView
            testID="classify-state"
            status="empty"
            emptyTitle="Không có câu hỏi phân loại"
          />
        ) : (
          <View style={styles.questionsStack}>
            {questions
              .filter(
                question =>
                  isBinaryDurationQuestion(question) ||
                  !questions.some(isBinaryDurationQuestion),
              )
              .map(question => {
                if (isBinaryDurationQuestion(question)) {
                  const orderedOptions = [...(question.options ?? [])].sort(
                    (a, b) => {
                      const aChronic =
                        detectOptionDurationKind(a) === 'chronic';
                      const bChronic =
                        detectOptionDurationKind(b) === 'chronic';
                      return aChronic === bChronic ? 0 : aChronic ? -1 : 1;
                    },
                  );
                  return (
                    <View
                      key={question.id}
                      testID={`classify-question-${question.id}`}
                      style={styles.questionSection}
                    >
                      <Text style={styles.questionHeading}>
                        Tình trạng của bạn đã kéo dài trên 6 tuần chưa?
                      </Text>
                      <View style={styles.binaryRow}>
                        {orderedOptions.map(option => {
                          const isSelected =
                            selectedAnswers[question.id]?.option_id ===
                            option.id;
                          const kind = detectOptionDurationKind(option);
                          const primaryText =
                            kind === 'chronic' ? 'Rồi' : 'Chưa';
                          const subText =
                            kind === 'chronic' ? '≥ 6 tuần' : '< 6 tuần';
                          return (
                            <Pressable
                              key={option.id}
                              testID={`classify-option-${option.id}`}
                              accessibilityRole="radio"
                              accessibilityState={{
                                checked: isSelected,
                                selected: isSelected,
                              }}
                              accessibilityLabel={`${primaryText} ${subText}`}
                              onPress={() =>
                                handleSelectOption(
                                  question.id,
                                  option.id,
                                  option.option_value,
                                )
                              }
                              style={({ pressed }) => [
                                styles.binaryCard,
                                isSelected ? styles.binaryCardSelected : null,
                                pressed ? styles.pressed : null,
                              ]}
                            >
                              <Text style={styles.binaryCardTitle}>
                                {primaryText}
                              </Text>
                              <Text
                                style={[
                                  styles.binaryCardSub,
                                  isSelected
                                    ? styles.binaryCardSubSelected
                                    : null,
                                ]}
                              >
                                {subText}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                }

                return (
                  <View
                    key={question.id}
                    testID={`classify-question-${question.id}`}
                    style={styles.questionSection}
                  >
                    <Text style={styles.questionHeading}>
                      {question.question_text}
                    </Text>
                    <View style={styles.optionRowsStack}>
                      {(question.options ?? []).map(option => {
                        const isSelected =
                          selectedAnswers[question.id]?.option_id === option.id;
                        return (
                          <Pressable
                            key={option.id}
                            testID={`classify-option-${option.id}`}
                            accessibilityRole="radio"
                            accessibilityState={{
                              checked: isSelected,
                              selected: isSelected,
                            }}
                            onPress={() =>
                              handleSelectOption(
                                question.id,
                                option.id,
                                option.option_value,
                              )
                            }
                            style={({ pressed }) => [
                              styles.optionRow,
                              isSelected ? styles.optionRowSelected : null,
                              pressed ? styles.pressed : null,
                            ]}
                          >
                            <Text
                              style={[
                                styles.optionRowText,
                                isSelected
                                  ? styles.optionRowTextSelected
                                  : null,
                              ]}
                            >
                              {option.option_label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}

            {!hasBackendWhealDuration ? (
              <View style={styles.questionSection}>
                <Text style={styles.questionHeading}>
                  Mỗi nốt sẩn phù đơn lẻ thường biến mất trong bao lâu?
                </Text>
                <View style={styles.optionRowsStack}>
                  {WHEAL_DURATION_OPTIONS.map(option => {
                    const selected = whealDuration === option.id;
                    return (
                      <Pressable
                        key={option.id}
                        testID={`classify-wheal-duration-${option.id}`}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected, selected }}
                        onPress={() => setWhealDuration(option.id)}
                        style={({ pressed }) => [
                          styles.optionRow,
                          selected ? styles.optionRowSelected : null,
                          pressed ? styles.pressed : null,
                        ]}
                      >
                        <Text
                          style={[
                            styles.optionRowText,
                            selected ? styles.optionRowTextSelected : null,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {previewBranch ? (
              <SlideNoteCallout
                testID="classify-branch-preview"
                variant={previewBranch === 'acute' ? 'teal' : 'sand'}
                body={
                  previewBranch === 'acute'
                    ? 'Hệ thống ghi nhận: nhánh MÀY ĐAY CẤP → tiếp tục Bước 3.'
                    : 'Hệ thống ghi nhận: nhánh MÀY ĐAY MẠN TÍNH → tiếp tục Bước 3.'
                }
              />
            ) : null}
          </View>
        )}
      </View>
    </SlideFlowShell>
  );
}

const styles = StyleSheet.create({
  lesionCardList: {
    gap: 12,
  },
  lesionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 76,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 14,
  },
  lesionCardSelected: {
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    backgroundColor: SLIDE_COLORS.tealSoft,
  },
  lesionTextWrap: {
    flex: 1,
    gap: 2,
  },
  lesionTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  lesionDescription: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  redAlertQuickLink: {
    marginTop: 18,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: SLIDE_METRICS.radiusCard,
    backgroundColor: SLIDE_COLORS.dangerSoft,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  redAlertQuickLinkText: {
    flex: 1,
    color: SLIDE_COLORS.dangerText,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 13,
    lineHeight: 18,
  },
  step2Stack: {
    gap: 14,
  },
  cameraDropzone: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: SLIDE_COLORS.tealBorder,
    backgroundColor: SLIDE_COLORS.tealSoft,
    paddingHorizontal: 22,
    paddingVertical: 38,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  cameraBadge: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropzoneTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  dropzoneSubtitle: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  libraryButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  libraryButtonText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 15,
    lineHeight: 21,
  },
  thumbnailRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  thumbnailWrap: {
    position: 'relative',
    width: 48,
    height: 48,
  },
  thumbnailImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: SLIDE_COLORS.sand,
  },
  thumbnailRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailRemoveText: {
    color: SLIDE_COLORS.onSolid,
    fontSize: 13,
    lineHeight: 15,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
  },
  thumbnailAddTile: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbnailAddPlus: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 22,
    lineHeight: 24,
  },
  step3Stack: {
    gap: 16,
  },
  questionsStack: {
    gap: 20,
  },
  questionSection: {
    gap: 10,
  },
  questionHeading: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 20,
    lineHeight: 27,
  },
  binaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  binaryCard: {
    flex: 1,
    minHeight: 76,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 2,
  },
  binaryCardSelected: {
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    backgroundColor: SLIDE_COLORS.tealSoft,
  },
  binaryCardTitle: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: 16,
    lineHeight: 22,
  },
  binaryCardSub: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 13,
    lineHeight: 18,
  },
  binaryCardSubSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
  },
  optionRowsStack: {
    gap: 8,
  },
  optionRow: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    backgroundColor: SLIDE_COLORS.surface,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  optionRowSelected: {
    borderColor: SLIDE_COLORS.teal,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
    backgroundColor: SLIDE_COLORS.tealSoft,
  },
  optionRowText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontSize: 15,
    lineHeight: 21,
  },
  optionRowTextSelected: {
    color: SLIDE_COLORS.tealDark,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  pressed: {
    opacity: 0.86,
  },
});
