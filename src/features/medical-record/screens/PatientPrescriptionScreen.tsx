import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { PatientRecordStackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { usePatientPrescriptionsCache } from '../hooks/usePatientRecordCache';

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
      isOffline={isOffline}
      showOfflineBanner
    >
      <Text
        style={[
          styles.heading,
          {
            color: theme.colors.text,
            fontSize: theme.typography.title,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        Đơn thuốc điện tử
      </Text>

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
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.md,
                },
              ]}
            >
              <Text
                style={[
                  styles.cardTitle,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                  },
                ]}
              >
                {`Đơn thuốc #${prescription.id}`}
              </Text>
              <Text
                style={{
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  marginTop: theme.spacing.xs,
                }}
              >
                {`Ngày kê: ${prescription.created_at.slice(0, 10)}`}
              </Text>

              {prescription.note ? (
                <View
                  testID={`prescription-note-${prescription.id}`}
                  style={[
                    styles.noteBox,
                    {
                      backgroundColor: theme.colors.warningSurface,
                      borderColor: theme.colors.warning,
                      borderRadius: theme.radii.sm,
                      padding: theme.spacing.sm,
                      marginTop: theme.spacing.sm,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.noteText,
                      {
                        color: theme.colors.warning,
                        fontSize: theme.typography.caption,
                      },
                    ]}
                  >
                    {`Lời dặn chung: ${prescription.note}`}
                  </Text>
                </View>
              ) : null}

              <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
                {prescription.items.map((item, idx) => (
                  <View
                    key={item.id}
                    testID={`prescription-item-${item.id}`}
                    style={[
                      styles.itemBox,
                      {
                        backgroundColor: theme.colors.background,
                        borderColor: theme.colors.border,
                        borderRadius: theme.radii.sm,
                        padding: theme.spacing.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.medicineName,
                        {
                          color: theme.colors.primary,
                          fontSize: theme.typography.body,
                        },
                      ]}
                    >
                      {`${idx + 1}. ${item.medicine_name}`}
                    </Text>
                    <Text
                      style={{
                        color: theme.colors.text,
                        fontSize: theme.typography.caption,
                        marginTop: theme.spacing.xs,
                      }}
                    >
                      {`Liều dùng: ${item.dosage} • Tần suất: ${item.frequency} • Thời gian: ${item.duration}`}
                    </Text>
                    {item.instruction ? (
                      <Text
                        style={{
                          color: theme.colors.textMuted,
                          fontSize: theme.typography.caption,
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
  heading: {
    fontWeight: '700',
  },
  card: {
    borderWidth: 1,
  },
  cardTitle: {
    fontWeight: '700',
  },
  noteBox: {
    borderWidth: 1,
  },
  itemBox: {
    borderWidth: 1,
  },
  medicineName: {
    fontWeight: '700',
  },
  noteText: {
    fontWeight: '700',
  },
});
