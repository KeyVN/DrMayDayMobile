import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { usePatientPrescriptionsCache } from '../hooks/usePatientRecordCache';
import { formatMedicalRecordDate } from '../utils/medicalRecordStatus';

export type PatientPrescriptionScreenProps = NativeStackScreenProps<
  PatientRecordStackParamList,
  'PatientPrescription'
>;

export function PatientPrescriptionScreen({
  route,
}: PatientPrescriptionScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { medicalRecordId } = route.params;

  const {
    prescriptions,
    isLoading,
    isError,
    error,
    isOffline,
    refetch,
  } = usePatientPrescriptionsCache(medicalRecordId);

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
          errorMessage={error?.message ?? 'Không thể tải đơn thuốc.'}
          onRetry={() => {
            refetch().catch(() => undefined);
          }}
        />
      ) : prescriptions.length === 0 ? (
        <StateView
          testID="prescription-state"
          status="empty"
          emptyTitle="Chưa có đơn thuốc"
          emptyDescription="Bác sĩ chưa kê đơn thuốc cho hồ sơ bệnh án này."
        />
      ) : (
        <View style={{ gap: theme.spacing.md }}>
          {prescriptions.map(prescription => (
            <View
              key={prescription.id}
              testID={`prescription-card-${prescription.id}`}
              style={[
                styles.card,
                theme.shadows.sm,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.borderSubtle,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    lineHeight: theme.typography.lineHeight.label,
                    fontWeight: theme.typography.fontWeight.semibold,
                  },
                ]}
              >
                {`Đơn thuốc #${prescription.id}`}
              </Text>
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                    lineHeight: theme.typography.lineHeight.caption,
                    marginTop: theme.spacing.xs,
                  },
                ]}
              >
                {`Ngày kê: ${formatMedicalRecordDate(prescription.created_at)}`}
              </Text>

              {prescription.note ? (
                <View
                  testID={`prescription-note-${prescription.id}`}
                  style={[
                    styles.noteBox,
                    {
                      backgroundColor: theme.colors.warningSurface,
                      borderColor: theme.colors.warningBorder,
                      borderRadius: theme.radii.sm,
                      padding: theme.spacing.sm,
                      marginTop: theme.spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: theme.colors.warning,
                      fontSize: theme.typography.caption,
                      lineHeight: theme.typography.lineHeight.caption,
                      fontWeight: theme.typography.fontWeight.semibold,
                    }}
                  >
                    {`Lời dặn chung: ${prescription.note}`}
                  </Text>
                </View>
              ) : null}

              <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.smd }}>
                {prescription.items.map((item, idx) => (
                  <View
                    key={item.id}
                    testID={`prescription-item-${item.id}`}
                    style={[
                      styles.itemBox,
                      {
                        backgroundColor: theme.colors.surfaceSubtle,
                        borderColor: theme.colors.borderSubtle,
                        borderRadius: theme.radii.sm,
                        padding: theme.spacing.smd,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: theme.colors.primary,
                        fontSize: theme.typography.body,
                        lineHeight: theme.typography.lineHeight.body,
                        fontWeight: theme.typography.fontWeight.semibold,
                      }}
                    >
                      {`${idx + 1}. ${item.medicine_name}`}
                    </Text>
                    <Text
                      style={[
                        styles.tabularNums,
                        {
                          color: theme.colors.text,
                          fontSize: theme.typography.caption,
                          lineHeight: theme.typography.lineHeight.caption,
                          marginTop: theme.spacing.xs,
                        },
                      ]}
                    >
                      {`Liều dùng: ${item.dosage} • Tần suất: ${item.frequency} • Thời gian: ${item.duration}`}
                    </Text>
                    {item.instruction ? (
                      <Text
                        style={{
                          color: theme.colors.textMuted,
                          fontSize: theme.typography.caption,
                          lineHeight: theme.typography.lineHeight.caption,
                          marginTop: theme.spacing.xs,
                        }}
                      >
                        {`Hướng dẫn: ${item.instruction}`}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  noteBox: {
    borderWidth: 1,
  },
  itemBox: {
    borderWidth: 1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});
