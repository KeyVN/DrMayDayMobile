import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DoctorWorkspaceStackParamList } from '../../../../core/navigation/routeTypes';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';

export type DoctorCaseDetailScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorCaseDetail'
>;

/**
 * Thin Wave 1 stub matching `DoctorWorkspaceStackParamList`.
 * Replaced by Wave 3 (`#13b` / `EPIC-10b2`) without touching `DoctorWorkspaceNavigator.tsx`.
 */
export function DoctorCaseDetailScreen({
  route,
}: DoctorCaseDetailScreenProps): React.JSX.Element {
  const theme = useTheme();
  const { medicalRecordId, patientId } = route.params;

  return (
    <ScreenContainer testID="doctor-case-detail-screen">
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
          Chi tiết ca khám
        </Text>
        <Text
          style={[
            styles.meta,
            {
              color: theme.colors.text,
              fontSize: theme.typography.body,
              marginBottom: theme.spacing.xs,
            },
          ]}
        >
          Mã bệnh án: {medicalRecordId}
        </Text>
        {patientId ? (
          <Text
            style={[
              styles.meta,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.body,
                marginBottom: theme.spacing.md,
              },
            ]}
          >
            Mã bệnh nhân: {patientId}
          </Text>
        ) : null}
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.body,
            },
          ]}
        >
          Màn hình chi tiết ca khám (medrec08/10/11 & UAS7) sẽ được hoàn thiện ở
          Wave 3.
        </Text>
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
  meta: {
    fontWeight: '600',
  },
  subtitle: {
    lineHeight: 22,
  },
});
