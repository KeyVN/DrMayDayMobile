import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { MedicalRecordSummary } from '../../../contracts/medicalRecord.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import {
  formatMedicalRecordDate,
  getMedicalRecordStatusMeta,
} from '../utils/medicalRecordStatus';
import { MedicalRecordStatusBadge } from './MedicalRecordStatusBadge';

export interface MedicalRecordSummaryCardProps {
  record: MedicalRecordSummary;
  onPress?: () => void;
  testID?: string;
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
  const statusMeta = getMedicalRecordStatusMeta(record.status, theme);

  const content = (
    <View
      style={[
        styles.card,
        theme.shadows.sm,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.borderSubtle,
          borderRadius: theme.radii.md,
        },
      ]}
    >
      <View style={[styles.cardInner, { borderRadius: theme.radii.md }]}>
        <View
          style={[
            styles.accentBar,
            { backgroundColor: statusMeta.accentColor },
          ]}
        />

        <View style={[styles.cardBody, { padding: theme.spacing.md }]}>
          <View style={[styles.headerRow, { gap: theme.spacing.sm }]}>
            <Text
              style={[
                styles.title,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.label,
                  lineHeight: theme.typography.lineHeight.label,
                  fontWeight: theme.typography.fontWeight.semibold,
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
              styles.tabularNums,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                marginTop: theme.spacing.xs,
              },
            ]}
          >
            {`Mã hồ sơ: ${record.id} • Ngày tạo: ${formatMedicalRecordDate(record.created_at)}`}
          </Text>

          <Text
            style={[
              styles.metaText,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                lineHeight: theme.typography.lineHeight.caption,
                marginTop: theme.spacing.xxs,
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
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontWeight: theme.typography.fontWeight.medium,
                  marginTop: theme.spacing.sm,
                },
              ]}
              numberOfLines={2}
            >
              {`Chỉ dẫn: ${record.instructions}`}
            </Text>
          ) : null}
        </View>

        {onPress ? (
          <View
            style={[
              styles.chevronWrap,
              { paddingRight: theme.spacing.smd },
            ]}
          >
            <AppIcon
              name="chevron-right"
              size={theme.icon.md}
              color={theme.colors.textMuted}
            />
          </View>
        ) : null}
      </View>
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
      style={({ pressed }) => [pressed ? styles.pressed : null]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
  cardInner: {
    flexDirection: 'row',
    alignItems: 'stretch',
    overflow: 'hidden',
  },
  accentBar: {
    width: 3,
  },
  cardBody: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
  },
  metaText: {},
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  instructions: {},
  chevronWrap: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.9,
  },
});
