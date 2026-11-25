import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';

export type DoctorPendingQueueScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPendingQueue'
>;

/**
 * Thin Wave 1 stub matching `DoctorWorkspaceStackParamList`.
 * Replaced by Wave 3 (`#13a` / `EPIC-10b1`) without touching `DoctorWorkspaceNavigator.tsx`.
 */
export function DoctorPendingQueueScreen({
  navigation,
}: DoctorPendingQueueScreenProps): React.JSX.Element {
  const theme = useTheme();

  return (
    <ScreenContainer testID="doctor-pending-queue-screen">
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radii.md,
            padding: theme.spacing.lg,
          },
        ]}
      >
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.text,
              fontSize: theme.typography.title,
              marginBottom: theme.spacing.sm,
            },
          ]}
        >
          Hàng đợi hồ sơ chờ tiếp nhận
        </Text>
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.body,
              marginBottom: theme.spacing.lg,
            },
          ]}
        >
          Màn hình hàng đợi hồ sơ (medrec04/07) sẽ được hoàn thiện ở Wave 3.
        </Text>

        <LargeButton
          label="Tìm kiếm bệnh nhân"
          onPress={() => navigation.navigate('DoctorPatientsList')}
          testID="doctor-pending-go-patients-button"
          style={{ marginBottom: theme.spacing.sm }}
        />
        <LargeButton
          label="Tạo mới bệnh nhân"
          variant="outline"
          onPress={() => navigation.navigate('DoctorPatientCreate')}
          testID="doctor-pending-go-create-patient-button"
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    lineHeight: 22,
  },
});
