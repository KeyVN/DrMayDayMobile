import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MedicalRecordStatus } from '../../../contracts/medicalRecord.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { getMedicalRecordStatusMeta } from '../utils/medicalRecordStatus';

export interface MedicalRecordStatusBadgeProps {
  status: MedicalRecordStatus;
  testID?: string;
}

export function MedicalRecordStatusBadge({
  status,
  testID = 'medical-record-status-badge',
}: MedicalRecordStatusBadgeProps): React.JSX.Element {
  const theme = useTheme();
  const meta = getMedicalRecordStatusMeta(status, theme);

  return (
    <View
      testID={testID}
      style={[
        styles.badge,
        {
          backgroundColor: meta.backgroundColor,
          borderColor: meta.borderColor,
          borderRadius: theme.radii.pill,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: theme.spacing.xxs,
        },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.label,
          {
            color: meta.textColor,
            fontSize: theme.typography.caption,
            lineHeight: theme.typography.lineHeight.caption,
            fontWeight: theme.typography.fontWeight.semibold,
          },
        ]}
      >
        {meta.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    alignSelf: 'flex-start',
    flexShrink: 0,
  },
  label: {},
});
