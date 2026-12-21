import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import {
  patientRecordRepository,
  type PatientPrescriptionDetail,
  type PatientPrescriptionStopInstruction,
} from '../api/patientRecordRepository';
import { usePatientPrescriptionsCache } from '../hooks/usePatientRecordCache';
import { formatMedicalRecordDate } from '../utils/medicalRecordStatus';

export type PatientPrescriptionScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'PatientPrescription'
>;

function formatPrescriptionErrorMessage(error: unknown): string {
  if (!error) {
    return 'Không thể tải đơn thuốc.';
  }
  const message =
    error instanceof Error ? error.message.trim() : String(error).trim();
  const isZodPayload =
    (error instanceof Error && error.name === 'ZodError') ||
    (message.startsWith('[') &&
      (message.includes('"expected"') || message.includes('"path"'))) ||
    (message.startsWith('{') && message.includes('"issues"'));
  if (isZodPayload || !message) {
    return 'Không thể hiển thị đơn thuốc do dữ liệu chưa đúng định dạng. Vui lòng thử lại sau.';
  }
  return message;
}

function formatPrescriptionItemMeta(item: {
  dosage: string;
  frequency: string;
  duration: string;
}): string {
  const parts: string[] = [];
  if (item.dosage.trim()) {
    parts.push(`Liều dùng: ${item.dosage.trim()}`);
  }
  if (item.frequency.trim()) {
    parts.push(`Tần suất: ${item.frequency.trim()}`);
  }
  if (item.duration.trim()) {
    parts.push(`Thời gian: ${item.duration.trim()}`);
  }
  return parts.join(' • ');
}

function formatStopInstructionLine(
  instruction: PatientPrescriptionStopInstruction,
): string {
  const details: string[] = [];
  if (instruction.stop_from_date) {
    details.push(`Từ ${formatMedicalRecordDate(instruction.stop_from_date)}`);
  }
  if (instruction.duration_off_days !== null && instruction.duration_off_days !== undefined) {
    details.push(`ngừng ${instruction.duration_off_days} ngày`);
  }
  if (instruction.purpose) {
    details.push(
      instruction.other_purpose_details
        ? `${instruction.purpose} (${instruction.other_purpose_details})`
        : instruction.purpose,
    );
  }
  return details.length > 0
    ? `• ${instruction.medication_to_stop}: ${details.join(' · ')}`
    : `• ${instruction.medication_to_stop}`;
}

export function PatientPrescriptionScreen({
  route,
}: PatientPrescriptionScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { medicalRecordId } = route.params;

  const {
    prescriptions,
    isLoading,
    isError,
    error,
    isOffline,
    refetch,
  } = usePatientPrescriptionsCache(medicalRecordId);

  const detailedPrescriptions = useMemo(
    () => prescriptions as PatientPrescriptionDetail[],
    [prescriptions],
  );
  const prescriptionIdsKey = useMemo(
    () => detailedPrescriptions.map(rx => rx.id).join(','),
    [detailedPrescriptions],
  );

  const stopInstructionsQuery = useQuery<
    Record<string, PatientPrescriptionStopInstruction[]>
  >({
    queryKey: [
      'patient-record',
      'stop-instructions',
      medicalRecordId,
      prescriptionIdsKey,
    ],
    enabled: !isOffline && detailedPrescriptions.length > 0,
    retry: false,
    queryFn: async () => {
      const entries = await Promise.all(
        detailedPrescriptions.map(async rx => {
          const instructions =
            await patientRecordRepository.getStopInstructionsByPrescription(
              rx.id,
            );
          return [rx.id, instructions] as const;
        }),
      );
      return Object.fromEntries(entries);
    },
  });

  const stopInstructionsByRx = stopInstructionsQuery.data ?? {};

  return (
    <ScreenContainer
      testID="patient-prescription-screen"
      edges={['left', 'right']}
      isOffline={isOffline}
      showOfflineBanner
    >
      {isLoading ? (
        <StateView
          testID="prescription-state"
          status="loading"
          loadingMessage="Đang tải đơn thuốc..."
        />
      ) : isError ? (
        <StateView
          testID="prescription-state"
          status="error"
          errorMessage={formatPrescriptionErrorMessage(error)}
          onRetry={() => {
            refetch().catch(() => undefined);
          }}
        />
      ) : detailedPrescriptions.length === 0 ? (
        <StateView
          testID="prescription-state"
          status="empty"
          emptyTitle="Chưa có đơn thuốc"
          emptyDescription="Bác sĩ chưa kê đơn thuốc cho hồ sơ bệnh án này."
        />
      ) : (
        <View style={styles.list}>
          <SectionHeader
            title="Đơn thuốc điện tử"
            rightAccessory={
              <StatusBadge
                label={`${detailedPrescriptions.length} đơn`}
                tone="teal"
              />
            }
          />
          {detailedPrescriptions.map(prescription => {
            const noteText =
              prescription.note?.trim() ||
              prescription.treatment_notes?.trim() ||
              null;
            const fetchedStopInstructions =
              stopInstructionsByRx[prescription.id] ??
              prescription.stop_instructions ??
              [];
            const summaryStopText =
              prescription.medications_to_stop_before_follow_up?.trim() || null;
            const hasStopSection =
              Boolean(prescription.stop_medication_next_time) ||
              Boolean(summaryStopText) ||
              fetchedStopInstructions.length > 0;
            const formattedDate = formatMedicalRecordDate(
              prescription.created_at,
            );

            return (
              <WarmCard
                key={prescription.id}
                testID={`prescription-card-${prescription.id}`}
              >
                <Text style={styles.rxTitle}>
                  {`Đơn thuốc #${prescription.id}`}
                </Text>
                {formattedDate !== '—' ? (
                  <Text style={styles.rxDate}>
                    {`Ngày kê: ${formattedDate}`}
                  </Text>
                ) : null}

                {noteText ? (
                  <AlertBox
                    testID={`prescription-note-${prescription.id}`}
                    tone="warn"
                    message={`Lời dặn chung: ${noteText}`}
                    style={styles.noteBox}
                  />
                ) : null}

                {hasStopSection ? (
                  <View
                    testID={`prescription-stop-instructions-${prescription.id}`}
                    style={styles.stopBox}
                  >
                    <Text style={styles.stopTitle}>
                      Lưu ý ngừng thuốc trước tái khám
                    </Text>
                    {summaryStopText ? (
                      <Text style={styles.stopText}>{summaryStopText}</Text>
                    ) : null}
                    {fetchedStopInstructions.map(instruction => (
                      <Text key={instruction.id} style={styles.stopText}>
                        {formatStopInstructionLine(instruction)}
                      </Text>
                    ))}
                    {!summaryStopText && fetchedStopInstructions.length === 0 ? (
                      <Text style={styles.stopText}>
                        Có yêu cầu ngừng thuốc trước lần tái khám tiếp theo. Vui
                        lòng trao đổi với bác sĩ nếu cần xác nhận chi tiết.
                      </Text>
                    ) : null}
                  </View>
                ) : null}

                <View style={styles.itemsWrap}>
                  {prescription.items.map((item, idx) => {
                    const metaText = formatPrescriptionItemMeta(item);
                    return (
                      <View
                        key={item.id}
                        testID={`prescription-item-${item.id}`}
                        style={styles.drugRow}
                      >
                        <View style={styles.drugDot} />
                        <View style={styles.drugBody}>
                          <Text style={styles.drugName}>
                            {`${idx + 1}. ${item.medicine_name}`}
                          </Text>
                          {metaText ? (
                            <Text style={styles.drugMeta}>{metaText}</Text>
                          ) : null}
                          {item.instruction ? (
                            <Text style={styles.drugInstruction}>
                              {`Hướng dẫn: ${item.instruction}`}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </WarmCard>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    list: {
      gap: theme.spacing.md,
    },
    rxTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
      fontVariant: ['tabular-nums'],
    },
    rxDate: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xs,
      fontVariant: ['tabular-nums'],
    },
    noteBox: {
      marginTop: theme.spacing.sm,
    },
    stopBox: {
      marginTop: theme.spacing.sm,
      backgroundColor: theme.colors.warningSurface,
      borderColor: theme.colors.warningBorder,
      borderWidth: 1,
      borderRadius: theme.radii.sm,
      padding: theme.spacing.sm,
      gap: theme.spacing.xxs,
    },
    stopTitle: {
      color: theme.colors.warning,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    stopText: {
      color: theme.colors.text,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    itemsWrap: {
      gap: theme.spacing.sm,
      marginTop: theme.spacing.smd,
    },
    drugRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
      borderWidth: 1,
      padding: 13,
      backgroundColor: theme.colors.surfaceSubtle,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.md,
    },
    drugDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginTop: 6,
      backgroundColor: theme.colors.primary,
    },
    drugBody: {
      flex: 1,
    },
    drugName: {
      color: theme.colors.primary,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    drugMeta: {
      color: theme.colors.text,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      marginTop: theme.spacing.xs,
      fontVariant: ['tabular-nums'],
    },
    drugInstruction: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      marginTop: theme.spacing.xs,
    },
  });
}
