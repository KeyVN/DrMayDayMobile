import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { MedicalRecordSummary } from '../../../contracts/medicalRecord.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon, WarmCard, formatDisplayDate } from '../../../core/ui';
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
 * Summary card for `medrec06` / `medrec13` Medical Record entries using V3 WarmCard.
 */
export function MedicalRecordSummaryCard({
  record,
  onPress,
  testID,
}: MedicalRecordSummaryCardProps): React.JSX.Element {
  const theme = useTheme();
  const statusMeta = getMedicalRecordStatusMeta(record.status, theme);

  return (
    <WarmCard
      testID={testID}
      onPress={onPress}
      accentColor={statusMeta.accentColor}
      accessibilityLabel={record.template_name ?? 'Phiếu khám bệnh'}
    >
      <View style={[styles.row, { gap: theme.spacing.smd }]}>
        <View style={styles.cardBody}>
          <View style={[styles.headerRow, { gap: theme.spacing.sm }]}>
            <Text
              style={[
                styles.title,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.label,
                  lineHeight: theme.typography.lineHeight.label,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontWeight: theme.typography.fontWeight.bold,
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
            {`Mã hồ sơ: ${record.id} • Ngày tạo: ${formatMedicalRecordDate(
              record.created_at,
            )}`}
          </Text>

          <Text
            style={{
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
              lineHeight: theme.typography.lineHeight.caption,
              fontFamily: theme.typography.fontFamily.regular,
              marginTop: theme.spacing.xxs,
            }}
          >
            {record.assigned_doctor_name
              ? `Bác sĩ phụ trách: ${record.assigned_doctor_name}`
              : 'Chưa có bác sĩ tiếp nhận'}
          </Text>

          {record.follow_up_date ? (
            <View
              testID={testID ? `${testID}-follow-up` : undefined}
              style={[
                styles.followUpBadge,
                {
                  backgroundColor: theme.colors.primarySoft,
                  borderColor: theme.colors.infoTealBorder,
                  borderRadius: theme.radii.sm,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xs,
                  marginTop: theme.spacing.sm,
                  gap: theme.spacing.xs,
                },
              ]}
            >
              <AppIcon
                name="calendar"
                size={theme.icon.sm}
                color={theme.colors.infoTealText}
              />
              <Text
                style={[
                  styles.tabularNums,
                  {
                    color: theme.colors.infoTealText,
                    fontSize: theme.typography.caption,
                    lineHeight: theme.typography.lineHeight.caption,
                    fontFamily: theme.typography.fontFamily.bold,
                    fontWeight: theme.typography.fontWeight.bold,
                  },
                ]}
              >
                {`Hẹn tái khám: ${formatDisplayDate(record.follow_up_date)}`}
              </Text>
            </View>
          ) : null}

          {record.instructions ? (
            <View
              style={[
                styles.instructionPill,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderRadius: theme.radii.sm,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xs,
                  marginTop: theme.spacing.sm,
                },
              ]}
            >
              <Text
                style={{
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontFamily: theme.typography.fontFamily.medium,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
                numberOfLines={2}
              >
                {`Chỉ dẫn: ${record.instructions}`}
              </Text>
            </View>
          ) : null}
        </View>

        {onPress ? (
          <AppIcon
            name="chevron-right"
            size={theme.icon.md}
            color={theme.colors.chevron}
          />
        ) : null}
      </View>
    </WarmCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    flex: 1,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  followUpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
  },
  instructionPill: {},
});
