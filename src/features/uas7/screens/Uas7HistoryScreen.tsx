import React, { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { Uas7StackParamList } from '../../../core/navigation/routeTypes';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  ScreenContainer,
  SectionHeader,
  StatusBadge,
  WarmCard,
  type StatusBadgeTone,
} from '../../../core/ui';
import {
  getUas7CycleDetail,
  getUas7Cycles,
  getUas7History,
  UAS7_QUERY_KEYS,
} from '../api/uas7Repository';
import { Uas7ChartCard } from '../components/Uas7ChartCard';
import { Uas7SevenDayStrip } from '../components/Uas7SevenDayStrip';

export type Uas7HistoryScreenProps = Partial<
  NativeStackScreenProps<Uas7StackParamList, 'Uas7History'>
> & {
  medicalRecordId?: string;
  useMock?: boolean;
};

export function Uas7HistoryScreen({
  navigation,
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

  const cyclesQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.cycles(),
    queryFn: () => getUas7Cycles(undefined, { useMock }),
  });

  const activeCycle = useMemo(() => {
    const list = cyclesQuery.data ?? [];
    return (
      list.find(
        c =>
          c.cycle_status === 'DANG_HOAT_DONG' ||
          c.cycle_status === 'DANG_THEO_DOI',
      ) ??
      list[list.length - 1] ??
      null
    );
  }, [cyclesQuery.data]);

  const activeCycleId = activeCycle?.cycle_id ?? '';
  const cycleDetailQuery = useQuery({
    queryKey: UAS7_QUERY_KEYS.cycleDetail(activeCycleId),
    queryFn: () => getUas7CycleDetail(activeCycleId, { useMock }),
    enabled: Boolean(activeCycleId),
  });

  const { refetch: refetchHistory } = historyQuery;
  const { refetch: refetchCycles } = cyclesQuery;
  const { refetch: refetchCycleDetail } = cycleDetailQuery;

  useEffect(() => {
    const unsubscribe = navigation?.addListener?.('focus', () => {
      refetchHistory();
      refetchCycles();
      if (activeCycleId) {
        refetchCycleDetail();
      }
    });
    return unsubscribe;
  }, [
    activeCycleId,
    navigation,
    refetchCycleDetail,
    refetchCycles,
    refetchHistory,
  ]);

  const entriesNewestFirst = useMemo(
    () => [...(historyQuery.data ?? [])].reverse(),
    [historyQuery.data],
  );

  return (
    <ScreenContainer testID="uas7-history-screen" edges={['left', 'right']}>
      <View style={{ marginBottom: theme.spacing.md }}>
        <Uas7SevenDayStrip
          entries={historyQuery.data ?? []}
          cycle={cycleDetailQuery.data ?? activeCycle}
        />
      </View>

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
          <SectionHeader
            title="Nhật ký điểm hằng ngày"
            rightAccessory={
              <StatusBadge
                label={`${entriesNewestFirst.length} ngày`}
                tone="neutral"
              />
            }
            style={{ marginBottom: theme.spacing.sm }}
          />

          {entriesNewestFirst.map(entry => {
            const scoreAccent =
              entry.daily_total === 0
                ? theme.colors.severity0
                : entry.daily_total <= 2
                ? theme.colors.severity1
                : entry.daily_total <= 4
                ? theme.colors.severity2
                : theme.colors.severity3;

            const badgeTone: StatusBadgeTone =
              entry.daily_total === 0
                ? 'ok'
                : entry.daily_total <= 2
                ? 'teal'
                : entry.daily_total <= 4
                ? 'wait'
                : 'danger';

            return (
              <WarmCard
                key={entry.id}
                testID={`uas7-history-item-${entry.score_date}`}
                accentColor={scoreAccent}
                style={{ marginBottom: theme.spacing.sm }}
              >
                <View style={styles.entryHeader}>
                  <Text
                    style={[
                      styles.entryDate,
                      styles.tabularNums,
                      {
                        color: theme.colors.text,
                        fontSize: theme.typography.body,
                        fontFamily: theme.typography.fontFamily.bold,
                      },
                    ]}
                  >
                    {entry.score_date}
                  </Text>
                  <StatusBadge
                    tone={badgeTone}
                    label={`${entry.daily_total}/6`}
                  />
                </View>
                <Text
                  style={[
                    styles.tabularNums,
                    {
                      color: theme.colors.textMuted,
                      fontSize: theme.typography.caption,
                      fontFamily: theme.typography.fontFamily.regular,
                      marginTop: theme.spacing.xs,
                    },
                  ]}
                >
                  {`HSS7 (Ngứa): ${entry.hss7} · ISS7 (Sẩn phù): ${entry.iss7}`}
                </Text>
                {entry.note ? (
                  <Text
                    style={{
                      color: theme.colors.textSecondary,
                      fontSize: theme.typography.caption,
                      fontFamily: theme.typography.fontFamily.medium,
                      marginTop: theme.spacing.xs,
                    }}
                  >
                    {`Ghi chú: ${entry.note}`}
                  </Text>
                ) : null}
              </WarmCard>
            );
          })}
        </View>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryDate: {
    fontWeight: '700',
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
});
