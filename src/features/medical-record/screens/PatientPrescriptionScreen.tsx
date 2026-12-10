import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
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
          <SectionHeader
            title="Đơn thuốc điện tử"
            rightAccessory={
              <StatusBadge
                label={`${prescriptions.length} đơn`}
                tone="teal"
              />
            }
          />
          {prescriptions.map(prescription => (
            <WarmCard
              key={prescription.id}
              testID={`prescription-card-${prescription.id}`}
            >
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    lineHeight: theme.typography.lineHeight.label,
                    fontFamily: theme.typography.fontFamily.bold,
                    fontWeight: theme.typography.fontWeight.bold,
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
                    fontFamily: theme.typography.fontFamily.regular,
                    marginTop: theme.spacing.xs,
                  },
                ]}
              >
                {`Ngày kê: ${formatMedicalRecordDate(prescription.created_at)}`}
              </Text>

              {prescription.note ? (
                <AlertBox
                  testID={`prescription-note-${prescription.id}`}
                  tone="warn"
                  message={`Lời dặn chung: ${prescription.note}`}
                  style={{ marginTop: theme.spacing.sm }}
                />
              ) : null}

              <View
                style={{ gap: theme.spacing.sm, marginTop: theme.spacing.smd }}
              >
                {prescription.items.map((item, idx) => (
                  <View
                    key={item.id}
                    testID={`prescription-item-${item.id}`}
                    style={[
                      styles.drugRow,
                      styles.drugRowPad,
                      {
                        backgroundColor: theme.colors.surfaceSubtle,
                        borderColor: theme.colors.border,
                        borderRadius: theme.radii.md,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.drugDot,
                        { backgroundColor: theme.colors.primary },
                      ]}
                    />
                    <View style={styles.drugBody}>
                      <Text
                        style={{
                          color: theme.colors.primary,
                          fontSize: theme.typography.body,
                          lineHeight: theme.typography.lineHeight.body,
                          fontFamily: theme.typography.fontFamily.bold,
                          fontWeight: theme.typography.fontWeight.bold,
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
                            fontFamily: theme.typography.fontFamily.medium,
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
                            fontFamily: theme.typography.fontFamily.regular,
                            marginTop: theme.spacing.xs,
                          }}
                        >
                          {`Hướng dẫn: ${item.instruction}`}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            </WarmCard>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  drugRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderWidth: 1,
  },
  drugRowPad: {
    padding: 13,
  },
  drugDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 6,
  },
  drugBody: {
    flex: 1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});
