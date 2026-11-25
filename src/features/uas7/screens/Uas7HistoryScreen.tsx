import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { getUas7History, UAS7_QUERY_KEYS } from '../api/uas7Repository';
import { Uas7ChartCard } from '../components/Uas7ChartCard';

export type Uas7HistoryScreenProps = Partial<
  NativeStackScreenProps<Uas7StackParamList, 'Uas7History'>
> & {
  medicalRecordId?: string;
  useMock?: boolean;
};

export function Uas7HistoryScreen({
  route,
  medicalRecordId,
  useMock,
}: Uas7HistoryScreenProps): React.JSX.Element {
  const theme = useTheme();
  const effectiveMedicalRecordId =
    medicalRecordId ?? route?.params?.medicalRecordId;

  const queryParams = useMemo(
    () =>
      effectiveMedicalRecordId
        ? { medical_record_id: effectiveMedicalRecordId }
        : undefined,
    [effectiveMedicalRecordId],
  );

  const historyQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.history(queryParams),
    queryFn: () => getUas7History(queryParams, { useMock }),
  });

  const entriesNewestFirst = useMemo(
    () => [...(historyQuery.data ?? [])].reverse(),
    [historyQuery.data],
  );

  return (
    <ScreenContainer testID="uas7-history-screen">
      <Uas7ChartCard
        history={historyQuery.data ?? []}
        loading={historyQuery.isLoading}
        errorMessage={
          historyQuery.error instanceof Error
            ? historyQuery.error.message
            : null
        }
        onRetry={() => {
          historyQuery.refetch();
        }}
      />

      {entriesNewestFirst.length > 0 ? (
        <View style={{ marginTop: theme.spacing.lg }}>
          <Text
            style={[
              styles.listTitle,
              {
                color: theme.colors.text,
                fontSize: theme.typography.title,
                marginBottom: theme.spacing.sm,
              },
            ]}
          >
            Nhật ký điểm hằng ngày
          </Text>

          {entriesNewestFirst.map(entry => (
            <View
              key={entry.id}
              testID={`uas7-history-item-${entry.score_date}`}
              style={[
                styles.entryCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.md,
                  marginBottom: theme.spacing.sm,
                },
              ]}
            >
              <View style={styles.entryHeader}>
                <Text
                  style={[
                    styles.entryDate,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.body,
                    },
                  ]}
                >
                  {entry.score_date}
                </Text>
                <Text
                  style={[
                    styles.entryTotal,
                    {
                      color: theme.colors.primary,
                      fontSize: theme.typography.body,
                    },
                  ]}
                >
                  {`${entry.daily_total}/6`}
                </Text>
              </View>
              <Text
                style={{
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  marginTop: theme.spacing.xs,
                }}
              >
                {`HSS7 (Ngứa): ${entry.hss7} · ISS7 (Sẩn phù): ${entry.iss7}`}
              </Text>
              {entry.note ? (
                <Text
                  style={{
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    marginTop: theme.spacing.xs,
                  }}
                >
                  {`Ghi chú: ${entry.note}`}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  listTitle: {
    fontWeight: '700',
  },
  entryCard: {
    borderWidth: 1,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryDate: {
    fontWeight: '700',
  },
  entryTotal: {
    fontWeight: '700',
  },
});
