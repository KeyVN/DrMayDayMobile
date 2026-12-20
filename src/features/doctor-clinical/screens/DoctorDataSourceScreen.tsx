import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '../../../core/api/apiClient';
import type { DoctorWorkspaceStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  KeyValueRow,
  LargeButton,
  ScreenContainer,
  SourceBadge,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import {
  DOCTOR_CASE_QUERY_KEYS,
  getCaseLesionPhotos,
  getDoctorCaseDetail,
} from '../../doctor/api/doctorCaseDetailRepository';
import {
  getUas7History,
  UAS7_QUERY_KEYS,
} from '../../uas7/api/uas7Repository';
import { hisSourceAdapter } from '../adapters/hisSourceAdapter';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../api/clinicalCatalogRepository';
import { getExamsByRecord } from '../api/examRepository';

export type DoctorDataSourceScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorDataSource'
>;

/**
 * Doctor Data Source Transparency Screen (`#source` in V3 mockup).
 * Distinguishes HIS, Patient-entered, and System-generated provenance via `hisSourceAdapter`.
 */
export function DoctorDataSourceScreen({
  route,
  navigation,
}: DoctorDataSourceScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline } = useNetworkStatus();
  const { medicalRecordId, patientId: routePatientId, examId, assignedDoctorId } =
    route.params;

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

  const detail = detailQuery.data;
  const exams = examsQuery.data ?? [];
  const resolvedPatientId = detail?.patient_id ?? routePatientId ?? '';

  const uas7Query = useQuery({
    queryKey: UAS7_QUERY_KEYS.history({
      patient_id: resolvedPatientId,
      medical_record_id: medicalRecordId,
    }),
    queryFn: () =>
      getUas7History({
        patient_id: resolvedPatientId,
        medical_record_id: medicalRecordId,
      }),
    enabled: Boolean(resolvedPatientId),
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

  const storedHis = hisSourceAdapter.getStoredSyncState(medicalRecordId);
  const hisSummary =
    storedHis ??
    hisSourceAdapter.buildSourceSummary({
      medicalRecordId,
      patientId: resolvedPatientId || null,
    });

  const adminProvenance = hisSourceAdapter.getFieldProvenance('administrative');
  const patientProvenance =
    hisSourceAdapter.getFieldProvenance('patient_reported');
  const systemProvenance =
    hisSourceAdapter.getFieldProvenance('system_generated');

  const answerCount = detail?.answers.length ?? 0;
  const photoCount = lesionPhotosQuery.data?.length ?? 0;
  const uas7DaysCount = uas7Query.data?.length ?? 0;
  const recordType =
    exams[0]?.record_type ??
    (detail?.template_name?.toLowerCase().includes('cấp') ? 'CAP' : 'MAN');

  const hisStatusText =
    hisSummary.status === 'linked'
      ? `Đã liên kết HIS (${hisSummary.hisCode ?? 'OK'})`
      : hisSummary.status === 'sync_error'
      ? `Lỗi đồng bộ HIS: ${hisSummary.errorMessage ?? 'Không xác định'}`
      : 'Chưa liên kết HIS — dùng dữ liệu khai báo trên DrMayDay';

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-data-source-screen"
      isOffline={isOffline}
    >
      <View style={styles.headerBlock}>
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
            },
          ]}
        >
          Dữ liệu đã có
        </Text>
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textMuted,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          Nguồn HIS / Bệnh nhân / Hệ thống
        </Text>
      </View>

      {/* HIS Source Card */}
      <WarmCard
        testID="data-source-his-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <View style={styles.cardRow}>
          <SourceBadge source="his" label={adminProvenance.label} />
          <View style={styles.cardBody}>
            <View style={styles.cardTitleRow}>
              <Text
                style={[
                  styles.cardTitle,
                  {
                    color: theme.colors.text,
                    fontFamily: theme.typography.fontFamily.extrabold,
                    fontWeight: theme.typography.fontWeight.extrabold,
                  },
                ]}
              >
                Hành chính
              </Text>
              <StatusBadge
                label={
                  hisSummary.status === 'linked'
                    ? 'Đã liên kết'
                    : hisSummary.status === 'sync_error'
                    ? 'Lỗi HIS'
                    : 'Chưa liên kết'
                }
                tone={
                  hisSummary.status === 'linked'
                    ? 'ok'
                    : hisSummary.status === 'sync_error'
                    ? 'red'
                    : 'wait'
                }
              />
            </View>
            <Text
              style={[
                styles.cardDesc,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              {adminProvenance.description}
            </Text>
            <Text
              style={[
                styles.cardStatusLine,
                {
                  color:
                    hisSummary.status === 'sync_error'
                      ? theme.colors.danger
                      : theme.colors.textSecondary,
                  fontFamily: theme.typography.fontFamily.medium,
                },
              ]}
            >
              {hisStatusText}
            </Text>
          </View>
        </View>
      </WarmCard>

      {/* Patient-Reported Source Card */}
      <WarmCard
        testID="data-source-patient-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <View style={styles.cardRow}>
          <SourceBadge source="patient" label={patientProvenance.label} />
          <View style={styles.cardBody}>
            <Text
              style={[
                styles.cardTitle,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Triệu chứng trước khám
            </Text>
            <Text
              style={[
                styles.cardDesc,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              {patientProvenance.description}
            </Text>
            <View style={{ marginTop: theme.spacing.xs }}>
              <KeyValueRow
                label="Mục khai báo đã nhận"
                value={`${answerCount} mục`}
              />
              <KeyValueRow
                label="Ảnh tổn thương & UAS7"
                value={`${photoCount} ảnh · ${uas7DaysCount} ngày UAS7`}
                showDivider={false}
              />
            </View>
          </View>
        </View>
      </WarmCard>

      {/* System-Generated Source Card */}
      <WarmCard
        testID="data-source-system-card"
        style={{ marginBottom: theme.spacing.sm }}
      >
        <View style={styles.cardRow}>
          <SourceBadge source="system" label={systemProvenance.label} />
          <View style={styles.cardBody}>
            <Text
              style={[
                styles.cardTitle,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.extrabold,
                  fontWeight: theme.typography.fontWeight.extrabold,
                },
              ]}
            >
              Mã hồ sơ & trạng thái
            </Text>
            <Text
              style={[
                styles.cardDesc,
                {
                  color: theme.colors.textMuted,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              {systemProvenance.description}
            </Text>
            <View style={{ marginTop: theme.spacing.xs }}>
              <KeyValueRow label="Mã hồ sơ" value={`HS-${medicalRecordId}`} />
              <KeyValueRow
                label="Phân loại"
                value={recordType}
                showDivider={false}
              />
            </View>
          </View>
        </View>
      </WarmCard>

      {/* UX Principle Alert */}
      <AlertBox
        testID="data-source-ux-alert"
        tone="info"
        title="Nguyên tắc UX"
        message="Dữ liệu đã có được prefill; bác sĩ chỉ xác nhận/chỉnh sửa khi cần, không nhập lại từ đầu."
        style={{ marginBottom: theme.spacing.md }}
      />

      <View style={[styles.ctaRow, { gap: theme.spacing.sm }]}>
        <LargeButton
          testID="data-source-back-button"
          label="Tóm tắt ca"
          variant="surface"
          onPress={() => navigation.goBack()}
          style={styles.ctaCol}
        />
        <LargeButton
          testID="data-source-open-record-button"
          label="Mở bệnh án"
          variant="primary"
          onPress={() =>
            navigation.navigate('DoctorClinicalRecordHub', {
              medicalRecordId,
              patientId: resolvedPatientId || undefined,
              examId: examId ?? exams[0]?.exam_id,
              assignedDoctorId:
                detail?.assigned_doctor_id ?? assignedDoctorId,
            })
          }
          style={styles.ctaCol}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  headerBlock: {
    marginBottom: 14,
  },
  title: {
    fontSize: 22,
    lineHeight: 26,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  cardStatusLine: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  ctaCol: {
    flex: 1,
  },
});
