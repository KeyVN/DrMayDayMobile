import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ClinicalDraftRecord,
  ExamRecord,
  RecordAttachmentItem,
} from '../../../contracts/doctorClinicalV3.contract';
import type {
  LesionMilestone,
  LesionPhoto,
} from '../../../contracts/lesion.contract';
import type { MedicalRecordStatus } from '../../../contracts/medicalRecord.contract';
import { ApiError } from '../../../core/api/apiClient';
import type {
  DoctorClinicalRouteParams,
  DoctorWorkspaceStackParamList,
} from '../../../core/navigation/routeTypes';
import { useSessionStore } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  AppIcon,
  BottomSheetModal,
  ErrorBanner,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  ToastBanner,
  WarmCard,
} from '../../../core/ui';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getCaseLesionPhotos,
  getDoctorCaseDetail,
} from '../../doctor/api/doctorCaseDetailRepository';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';
import {
  deleteRecordAttachment,
  DOCTOR_CLINICAL_QUERY_KEYS,
  getRecordAttachments,
} from '../api/clinicalCatalogRepository';
import {
  getDoctorClinicalErrorMessage,
  getExamsByRecord,
} from '../api/examRepository';
import {
  ClinicalStepNavBar,
  type ClinicalStepRouteName,
} from '../components/ClinicalStepNavBar';
import { DoctorPhotoCaptureSheet } from '../components/DoctorPhotoCaptureSheet';
import { PatientStrip } from '../components/PatientStrip';

export type DoctorPhotosScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPhotos'
>;

interface UnifiedPhotoItem {
  id: string;
  uri: string;
  purposeLabel: string;
  description: string | null;
  timestamp: string;
  dateKey: string;
  source: 'doctor' | 'patient';
}

const MILESTONE_LABELS: Record<LesionMilestone, string> = {
  start: 'Khởi phát',
  peak: 'Đỉnh điểm',
  normal: 'Hồi phục',
};

function formatDayMonth(dateStr: string): string {
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}`;
  }
  return dateStr;
}

function formatFullDateTime(iso?: string | null): string {
  if (!iso) {
    return 'Chưa rõ thời gian';
  }
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  const hh = String(parsed.getHours()).padStart(2, '0');
  const min = String(parsed.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} · ${hh}:${min}`;
}

function buildUnifiedPhotos(
  attachments: ReadonlyArray<RecordAttachmentItem>,
  lesionPhotos: ReadonlyArray<LesionPhoto>,
  fallbackDateKey: string,
): UnifiedPhotoItem[] {
  const doctorItems: UnifiedPhotoItem[] = attachments.map(att => {
    const ts = att.thoi_diem_tao ?? `${fallbackDateKey}T08:00:00Z`;
    return {
      id: att.attachment_id,
      uri: att.duong_dan_url,
      purposeLabel: att.phan_loai_muc_dich || att.ten_tep_goc || 'Ảnh lâm sàng',
      description: att.mo_ta_tep ?? null,
      timestamp: ts,
      dateKey: ts.slice(0, 10),
      source: 'doctor',
    };
  });

  const patientItems: UnifiedPhotoItem[] = lesionPhotos.map(photo => {
    const ts =
      photo.taken_at || photo.created_at || `${fallbackDateKey}T08:00:00Z`;
    return {
      id: `patient-${photo.id}`,
      uri: photo.attachment?.file_url ?? photo.annotated_url ?? '',
      purposeLabel: MILESTONE_LABELS[photo.milestone] ?? 'BN gửi',
      description: `Ngứa ${photo.itch_score}/10 · Đau ${photo.pain_score}/10`,
      timestamp: ts,
      dateKey: ts.slice(0, 10),
      source: 'patient',
    };
  });

  return [...doctorItems, ...patientItems].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp),
  );
}

function buildCompletedSteps(
  draft: ClinicalDraftRecord | null,
): ClinicalStepRouteName[] {
  const sections = draft?.sections ?? {};
  const map: Array<[string, ClinicalStepRouteName]> = [
    ['group1_storage', 'DoctorClinicalRecordHub'],
    ['wheal', 'DoctorWheal'],
    ['angioedema', 'DoctorAngioedema'],
    ['history', 'DoctorHistory'],
    ['physicalExam', 'DoctorPhysicalExam'],
    ['labs', 'DoctorLabs'],
    ['cindu', 'DoctorCinduTest'],
    ['diagnosis', 'DoctorDiagnosis'],
    ['treatment', 'DoctorTreatment'],
    ['photos', 'DoctorPhotos'],
    ['followUp', 'DoctorFollowUp'],
  ];
  return map
    .filter(([key]) => Boolean(sections[key]))
    .map(([, route]) => route);
}

/**
 * Doctor Clinical Photos screen (`#photos` in V3 mockup).
 * Aggregates doctor attachments and patient-submitted lesion photos grouped by
 * visit date (`Hôm nay` vs `Lần khám trước`), with capture/compression/upload sheet.
 */
export function DoctorPhotosScreen({
  route,
  navigation,
}: DoctorPhotosScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const currentDoctorId = useSessionStore(state => state.user?.id ?? null);
  const {
    medicalRecordId,
    patientId: routePatientId,
    examId: routeExamId,
    assignedDoctorId: routeAssignedDoctorId,
  } = route.params;

  const [draftState, setDraftState] = useState<ClinicalDraftRecord | null>(() =>
    clinicalDraftStore.getDraft(medicalRecordId),
  );
  const [captureSheetVisible, setCaptureSheetVisible] = useState(false);
  const [previewItem, setPreviewItem] = useState<UnifiedPhotoItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
    queryFn: async () => {
      try {
        return await getDoctorCaseDetail(medicalRecordId);
      } catch (err) {
        if (
          err instanceof ApiError &&
          (err.code === '1004' || err.code === '9994' || err.status === 404)
        ) {
          return null;
        }
        throw err;
      }
    },
  });

  const examsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
    queryFn: () => getExamsByRecord(medicalRecordId),
  });

  const attachmentsQuery = useQuery({
    queryKey: DOCTOR_CLINICAL_QUERY_KEYS.recordAttachments(medicalRecordId),
    queryFn: () => getRecordAttachments(medicalRecordId),
  });

  const lesionPhotosQuery = useQuery({
    queryKey: DOCTOR_CASE_QUERY_KEYS.lesionPhotos(medicalRecordId),
    queryFn: async () => {
      try {
        return await getCaseLesionPhotos(medicalRecordId);
      } catch {
        return [];
      }
    },
  });

  const exams: ExamRecord[] = useMemo(
    () => examsQuery.data ?? [],
    [examsQuery.data],
  );
  const activeExam = useMemo(() => {
    if (routeExamId) {
      const matched = exams.find(e => e.exam_id === routeExamId);
      if (matched) {
        return matched;
      }
    }
    return [...exams].sort(
      (a, b) => (b.visit_number ?? 0) - (a.visit_number ?? 0),
    )[0];
  }, [exams, routeExamId]);

  const detail = detailQuery.data;
  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';
  const activeExamId = activeExam?.exam_id ?? routeExamId;
  const recordType = activeExam?.record_type ?? 'MAN';
  const resolvedStatus: MedicalRecordStatus =
    detail?.status ?? (activeExam ? 'in_progress' : 'pending');
  const resolvedAssignedDoctorId =
    detail?.assigned_doctor_id ?? routeAssignedDoctorId ?? null;
  const isOtherDoctorAssigned = Boolean(
    resolvedAssignedDoctorId &&
      currentDoctorId &&
      resolvedAssignedDoctorId !== currentDoctorId,
  );
  const isLocked =
    resolvedStatus === 'completed' || resolvedStatus === 'cancelled';
  const isEditBlocked = isLocked || isOtherDoctorAssigned;

  const actualTodayKey = new Date().toISOString().slice(0, 10);
  const activeExamDateKey =
    activeExam?.exam_date?.slice(0, 10) || actualTodayKey;

  const attachments = useMemo(
    () => attachmentsQuery.data ?? [],
    [attachmentsQuery.data],
  );
  const lesionPhotos = useMemo(
    () => lesionPhotosQuery.data ?? [],
    [lesionPhotosQuery.data],
  );

  const unifiedPhotos = useMemo(
    () => buildUnifiedPhotos(attachments, lesionPhotos, activeExamDateKey),
    [attachments, lesionPhotos, activeExamDateKey],
  );

  const { todayItems, previousGroups } = useMemo(() => {
    const todayList: UnifiedPhotoItem[] = [];
    const prevMap = new Map<string, UnifiedPhotoItem[]>();

    for (const item of unifiedPhotos) {
      if (
        item.dateKey === activeExamDateKey ||
        item.dateKey === actualTodayKey
      ) {
        todayList.push(item);
      } else {
        const list = prevMap.get(item.dateKey) ?? [];
        list.push(item);
        prevMap.set(item.dateKey, list);
      }
    }

    const prevGroups = Array.from(prevMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([dateKey, items]) => ({ dateKey, items }));

    return { todayItems: todayList, previousGroups: prevGroups };
  }, [unifiedPhotos, activeExamDateKey, actualTodayKey]);

  const persistPhotosDraft = (
    doctorCount: number,
    patientCount: number,
    synced: boolean,
  ) => {
    const nextDraft = clinicalDraftStore.saveDraftSection(
      medicalRecordId,
      'photos',
      {
        doctorAttachmentCount: doctorCount,
        patientPhotoCount: patientCount,
        totalCount: doctorCount + patientCount,
        updatedAt: new Date().toISOString(),
      },
      { syncState: synced && !isOffline ? 'synced' : 'local_draft' },
    );
    setDraftState(nextDraft);
  };

  const deleteMutation = useMutation({
    mutationFn: (attachmentId: string) => deleteRecordAttachment(attachmentId),
    onSuccess: (_data, attachmentId) => {
      setActionError(null);
      setPreviewItem(null);
      setToastMessage('Đã xóa ảnh đính kèm.');
      const nextCount = Math.max(0, attachments.length - 1);
      persistPhotosDraft(nextCount, lesionPhotos.length, true);
      queryClient.setQueryData<RecordAttachmentItem[]>(
        DOCTOR_CLINICAL_QUERY_KEYS.recordAttachments(medicalRecordId),
        old => (old ?? []).filter(item => item.attachment_id !== attachmentId),
      );
      queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.recordAttachments(medicalRecordId),
      });
    },
    onError: error => {
      setActionError(getDoctorClinicalErrorMessage(error));
    },
  });

  const forwardParams: DoctorClinicalRouteParams = {
    medicalRecordId,
    patientId: resolvedPatientId || undefined,
    examId: activeExamId,
    assignedDoctorId: resolvedAssignedDoctorId ?? undefined,
  };

  const patientName =
    detail?.patient_name ??
    (resolvedPatientId ? `Bệnh nhân ${resolvedPatientId}` : 'Bệnh nhân');
  const visitNumber = activeExam?.visit_number ?? 1;
  const visitLabel =
    visitNumber > 1 ? `Tái khám #${visitNumber}` : 'Khám lần đầu';

  const isLoading =
    (attachmentsQuery.isLoading || examsQuery.isLoading) &&
    attachments.length === 0 &&
    lesionPhotos.length === 0;

  if (isLoading) {
    return (
      <ScreenContainer
        edges={['left', 'right']}
        testID="doctor-photos-screen"
        isOffline={isOffline}
      >
        <StateView
          status="loading"
          loadingMessage="Đang tải ảnh tổn thương..."
          testID="photos-loading"
        />
      </ScreenContainer>
    );
  }

  const renderPhotoGrid = (items: UnifiedPhotoItem[]) => (
    <View style={styles.photoGrid}>
      {items.map(item => (
        <View
          key={item.id}
          style={[
            styles.photoTile,
            {
              backgroundColor: theme.colors.surfaceSubtle,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.md,
            },
          ]}
        >
          <Pressable
            testID={`photo-tile-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`Xem ảnh ${item.purposeLabel}`}
            onPress={() => setPreviewItem(item)}
            style={styles.photoPressArea}
          >
            {item.uri ? (
              <Image
                source={{ uri: item.uri }}
                style={styles.photoImage}
                resizeMode="cover"
              />
            ) : (
              <View style={styles.photoPlaceholder}>
                <AppIcon name="image" size={22} color={theme.colors.primary} />
              </View>
            )}
            <View style={styles.photoCaptionOverlay}>
              <Text numberOfLines={1} style={styles.photoCaptionText}>
                {item.purposeLabel}
              </Text>
              <Text numberOfLines={1} style={styles.photoSourceTag}>
                {item.source === 'patient' ? 'BN gửi' : 'BS tải'}
              </Text>
            </View>
          </Pressable>

          {item.source === 'doctor' && !isEditBlocked ? (
            <Pressable
              testID={`photo-delete-${item.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Xóa ảnh ${item.purposeLabel}`}
              disabled={isOffline || deleteMutation.isPending}
              onPress={() => deleteMutation.mutate(item.id)}
              style={[
                styles.deleteChip,
                {
                  backgroundColor: isOffline
                    ? theme.colors.disabledBackground
                    : theme.colors.dangerSurface,
                  borderColor: theme.colors.dangerBorder,
                },
              ]}
            >
              <Text
                style={[
                  styles.deleteChipText,
                  {
                    color: isOffline
                      ? theme.colors.disabledText
                      : theme.colors.danger,
                  },
                ]}
              >
                Xóa
              </Text>
            </Pressable>
          ) : null}
        </View>
      ))}
    </View>
  );

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-photos-screen"
      isOffline={isOffline}
    >
      <PatientStrip
        testID="photos-patient-strip"
        medicalRecordId={medicalRecordId}
        patientName={patientName}
        patientCode={resolvedPatientId ? `BN-${resolvedPatientId}` : null}
        visitLabel={visitLabel}
        draftRecord={draftState}
        isOffline={isOffline}
        statusTextOverride={`${unifiedPhotos.length} ảnh`}
        style={{ marginBottom: theme.spacing.sm }}
      />

      <ClinicalStepNavBar
        testID="photos-step-nav"
        currentStep="DoctorPhotos"
        completedSteps={buildCompletedSteps(draftState)}
        recordType={recordType}
        onSelectStep={step => {
          if (step.routeName !== 'DoctorPhotos') {
            navigation.navigate(step.routeName, forwardParams);
          }
        }}
        style={{ marginBottom: theme.spacing.sm }}
      />

      {toastMessage ? (
        <ToastBanner
          testID="photos-toast"
          visible
          message={toastMessage}
          tone="success"
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {actionError ? (
        <ErrorBanner
          testID="photos-error-banner"
          message={actionError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isEditBlocked ? (
        <AlertBox
          testID="photos-readonly-guard"
          tone={isOtherDoctorAssigned ? 'red' : 'info'}
          title={
            isOtherDoctorAssigned
              ? 'Không có quyền chỉnh sửa (1009)'
              : 'Hồ sơ chỉ đọc (1010)'
          }
          message={
            isOtherDoctorAssigned
              ? 'Chỉ bác sĩ phụ trách hồ sơ mới được phép thêm hoặc xóa ảnh.'
              : 'Hồ sơ đã hoàn tất hoặc đã hủy, không thể thay đổi ảnh đính kèm.'
          }
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <SectionHeader
        title={`Hôm nay · ${formatDayMonth(activeExamDateKey)}`}
        rightAccessory={
          <StatusBadge label={`${todayItems.length} ảnh`} tone="info" />
        }
        style={{ marginBottom: theme.spacing.xs }}
      />

      {todayItems.length > 0 ? (
        renderPhotoGrid(todayItems)
      ) : (
        <WarmCard style={{ marginBottom: theme.spacing.sm }}>
          <StateView
            status="empty"
            emptyTitle="Chưa có ảnh trong lần khám hôm nay"
            emptyDescription="Nhấn + Chụp / tải ảnh để bổ sung ảnh tổn thương cho lần khám này."
            testID="photos-today-empty"
          />
        </WarmCard>
      )}

      <LargeButton
        testID="photos-add-button"
        label="+ Chụp / tải ảnh"
        variant="surface"
        disabled={isOffline || isEditBlocked}
        onPress={() => setCaptureSheetVisible(true)}
        style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.md }}
      />

      {previousGroups.map(group => (
        <View key={group.dateKey} style={{ marginBottom: theme.spacing.md }}>
          <SectionHeader
            title={`Lần khám trước · ${formatDayMonth(group.dateKey)}`}
            rightAccessory={
              <StatusBadge label={`${group.items.length} ảnh`} tone="neutral" />
            }
            style={{ marginBottom: theme.spacing.xs }}
          />
          {renderPhotoGrid(group.items)}
        </View>
      ))}

      <AlertBox
        tone="info"
        title="UX proposal"
        message="Nhóm ảnh theo thời điểm để bác sĩ so sánh diễn tiến nhanh giữa các lần khám."
        style={{ marginBottom: theme.spacing.md }}
      />

      <LargeButton
        testID="photos-next-button"
        label="Tiếp: Tái khám & tóm tắt"
        variant="primary"
        onPress={() => {
          persistPhotosDraft(attachments.length, lesionPhotos.length, true);
          navigation.navigate('DoctorFollowUp', forwardParams);
        }}
      />

      <DoctorPhotoCaptureSheet
        visible={captureSheetVisible}
        onClose={() => setCaptureSheetVisible(false)}
        medicalRecordId={medicalRecordId}
        isOffline={isOffline}
        isReadOnly={isEditBlocked}
        onUploaded={uploaded => {
          setActionError(null);
          setToastMessage('Đã tải ảnh tổn thương lên hồ sơ.');
          queryClient.setQueryData<RecordAttachmentItem[]>(
            DOCTOR_CLINICAL_QUERY_KEYS.recordAttachments(medicalRecordId),
            old => [uploaded, ...(old ?? [])],
          );
          queryClient.invalidateQueries({
            queryKey:
              DOCTOR_CLINICAL_QUERY_KEYS.recordAttachments(medicalRecordId),
          });
          persistPhotosDraft(attachments.length + 1, lesionPhotos.length, true);
        }}
        onError={msg => setActionError(msg)}
      />

      <BottomSheetModal
        testID="photo-preview-sheet"
        visible={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem?.purposeLabel ?? 'Chi tiết ảnh'}
        subtitle={
          previewItem ? formatFullDateTime(previewItem.timestamp) : undefined
        }
      >
        {previewItem ? (
          <View>
            {previewItem.uri ? (
              <Image
                source={{ uri: previewItem.uri }}
                style={[
                  styles.previewImage,
                  {
                    borderRadius: theme.radii.md,
                    marginBottom: theme.spacing.sm,
                  },
                ]}
                resizeMode="contain"
              />
            ) : null}
            {previewItem.description ? (
              <Text
                style={{
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.body,
                  marginBottom: theme.spacing.sm,
                }}
              >
                {previewItem.description}
              </Text>
            ) : null}
            <StatusBadge
              label={
                previewItem.source === 'patient'
                  ? 'Ảnh bệnh nhân gửi'
                  : 'Ảnh bác sĩ đính kèm'
              }
              tone={previewItem.source === 'patient' ? 'info' : 'teal'}
              style={{ marginBottom: theme.spacing.md }}
            />
            {previewItem.source === 'doctor' && !isEditBlocked ? (
              <LargeButton
                testID="photo-preview-delete-button"
                label="Xóa ảnh đính kèm"
                variant="danger"
                loading={deleteMutation.isPending}
                disabled={isOffline || deleteMutation.isPending}
                onPress={() => deleteMutation.mutate(previewItem.id)}
                style={{ marginBottom: theme.spacing.sm }}
              />
            ) : null}
            <LargeButton
              label="Đóng"
              variant="surface"
              size="compact"
              onPress={() => setPreviewItem(null)}
            />
          </View>
        ) : null}
      </BottomSheetModal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoTile: {
    width: '31.5%',
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoPressArea: {
    aspectRatio: 1,
    width: '100%',
    position: 'relative',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  photoPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoCaptionOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: 'rgba(22, 33, 31, 0.72)',
  },
  photoCaptionText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  photoSourceTag: {
    color: '#D5E9EA',
    fontSize: 10,
  },
  deleteChip: {
    borderTopWidth: 1,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 34,
  },
  deleteChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  previewImage: {
    width: '100%',
    height: 240,
    backgroundColor: '#F3F0EA',
  },
});
