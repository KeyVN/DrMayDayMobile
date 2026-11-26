import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MedicalRecordSummary } from '../../../contracts/medicalRecord.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { MedicalRecordStatusBadge } from './MedicalRecordStatusBadge';

export interface MedicalRecordSummaryCardProps {
  record: MedicalRecordSummary;
  onPress?: () => void;
  testID?: string;
}

function formatIsoDate(iso?: string | null): string {
  if (!iso) {
    return '—';
  }
  return iso.slice(0, 10);
}

/**
 * Summary card for `medrec06` / `medrec13` Medical Record entries.
 */
export function MedicalRecordSummaryCard({
  record,
  onPress,
  testID,
}: MedicalRecordSummaryCardProps): React.JSX.Element {
  const theme = useTheme();

  const content = (
    <View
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
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.text,
              fontSize: theme.typography.label,
            },
          ]}
        >
          {record.template_name ?? 'Phiếu khám bệnh'}
        </Text>
        <MedicalRecordStatusBadge
          status={record.status}
          testID={testID ? `${testID}-status` : undefined}
        />
      </View>

      <Text
        style={[
          styles.metaText,
          {
            color: theme.colors.textMuted,
            fontSize: theme.typography.caption,
            marginTop: theme.spacing.xs,
          },
        ]}
      >
        {`Mã hồ sơ: ${record.id} • Ngày tạo: ${formatIsoDate(record.created_at)}`}
      </Text>

      <Text
        style={[
          styles.metaText,
          {
            color: theme.colors.textMuted,
            fontSize: theme.typography.caption,
            marginTop: theme.spacing.xs,
          },
        ]}
      >
        {record.assigned_doctor_name
          ? `Bác sĩ phụ trách: ${record.assigned_doctor_name}`
          : 'Chưa có bác sĩ tiếp nhận'}
      </Text>

      {record.instructions ? (
        <Text
          style={[
            styles.instructions,
            {
              color: theme.colors.text,
              fontSize: theme.typography.caption,
              marginTop: theme.spacing.sm,
            },
          ]}
          numberOfLines={2}
        >
          {`Chỉ dẫn: ${record.instructions}`}
        </Text>
      ) : null}
    </View>
  );

  if (!onPress) {
    return <View testID={testID}>{content}</View>;
  }

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontWeight: '700',
  },
  metaText: {
    lineHeight: 18,
  },
  instructions: {
    lineHeight: 18,
    fontWeight: '500',
  },
});
