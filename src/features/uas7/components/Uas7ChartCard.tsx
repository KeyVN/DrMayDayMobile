import React, { useMemo, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type {
  BarChartPropsType,
  LineChartPropsType,
} from 'react-native-gifted-charts';
import type { Uas7HistoryEntry } from '../../../contracts/uas7.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { StateView } from '../../../core/ui/StateView';
import { getUas7History, UAS7_QUERY_KEYS } from '../api/uas7Repository';
import {
  addDaysToScoreDate,
  buildWeeklyRollups,
  calculateSevenDayTotal,
  getUas7SeverityLabel,
  sortEntriesByDateAsc,
} from '../utils/uas7Calculator';

interface GiftedChartsModule {
  BarChart: React.ComponentType<BarChartPropsType>;
  LineChart: React.ComponentType<LineChartPropsType>;
}

let cachedGiftedCharts: GiftedChartsModule | null | undefined;

function getGiftedCharts(): GiftedChartsModule | null {
  if (cachedGiftedCharts !== undefined) {
    return cachedGiftedCharts;
  }
  try {
    cachedGiftedCharts =
      require('react-native-gifted-charts') as GiftedChartsModule;
  } catch {
    cachedGiftedCharts = null;
  }
  return cachedGiftedCharts;
}

interface FallbackBarItem {
  label: string;
  value: number;
  isEmpty?: boolean;
}

const renderEmptyTopLabel = () => null;

function FallbackChartBars({
  items,
  maxValue,
  barColor,
}: {
  items: readonly FallbackBarItem[];
  maxValue: number;
  barColor: string;
}): React.JSX.Element {
  const theme = useTheme();
  return (
    <View style={styles.fallbackContainer}>
      {items.map((item, idx) => {
        const ratio = maxValue > 0 ? Math.min(1, item.value / maxValue) : 0;
        const barHeight = item.isEmpty ? 0 : Math.max(8, Math.round(ratio * 120));
        return (
          <View key={`${item.label}-${idx}`} style={styles.fallbackColumn}>
            {!item.isEmpty ? (
              <Text
                style={[
                  styles.barTopLabel,
                  styles.tabularNums,
                  { color: theme.colors.text, fontSize: theme.typography.caption },
                ]}
              >
                {item.value}
              </Text>
            ) : null}
            <View
              style={[
                styles.fallbackBar,
                { height: barHeight },
                item.isEmpty
                  ? styles.transparentBg
                  : { backgroundColor: barColor },
              ]}
            />
            <Text
              style={[
                styles.fallbackLabel,
                styles.tabularNums,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                },
              ]}
            >
              {item.label}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

export type Uas7ChartMode = 'daily' | 'weekly';

export interface Uas7ChartCardProps {
  /**
   * Direct history entries. When provided, the card renders purely from props
   * without requiring QueryClient or session state (ideal for Doctor reuse in EPIC-10b2).
   */
  history?: readonly Uas7HistoryEntry[];
  /**
   * Optional patient ID for self-fetching `uas704` when `history` is not provided.
   */
  patientId?: string;
  /**
   * Optional Medical Record ID filter when self-fetching `uas704`.
   */
  medicalRecordId?: string;
  title?: string;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
  useMock?: boolean;
  testID?: string;
}

function formatShortDate(scoreDate: string): string {
  const parts = scoreDate.split('-');
  if (parts.length !== 3) {
    return scoreDate;
  }
  return `${parts[2]}/${parts[1]}`;
}

interface Uas7ChartCardViewProps {
  entries: readonly Uas7HistoryEntry[];
  title: string;
  loading: boolean;
  errorMessage: string | null;
  onRetry?: () => void;
  testID: string;
}

function Uas7ChartCardView({
  entries,
  title,
  loading,
  errorMessage,
  onRetry,
  testID,
}: Uas7ChartCardViewProps): React.JSX.Element {
  const theme = useTheme();
  const [mode, setMode] = useState<Uas7ChartMode>('daily');
  const [chartWidth, setChartWidth] = useState(300);

  const sortedEntries = useMemo(() => sortEntriesByDateAsc(entries), [entries]);
  const weeklyRollups = useMemo(
    () => buildWeeklyRollups(sortedEntries),
    [sortedEntries],
  );
  const latestEntry =
    sortedEntries.length > 0 ? sortedEntries[sortedEntries.length - 1] : null;
  const sevenDayTotal = useMemo(
    () => calculateSevenDayTotal(sortedEntries),
    [sortedEntries],
  );
  const severityLabel = useMemo(
    () => getUas7SeverityLabel(sevenDayTotal),
    [sevenDayTotal],
  );
  const recordedDaysCount = Math.min(sortedEntries.length, 7);

  const giftedCharts = getGiftedCharts();

  const dailyBarData = useMemo(() => {
    const recent = sortedEntries.slice(-7);
    if (recent.length === 0) {
      return [];
    }

    const latestDate = recent[recent.length - 1].score_date;
    const windowStart = addDaysToScoreDate(latestDate, -6);
    const fitsSevenDayCalendarWindow = recent[0].score_date >= windowStart;

    if (fitsSevenDayCalendarWindow) {
      const byDate = new Map(recent.map(entry => [entry.score_date, entry]));
      return Array.from({ length: 7 }, (_, index) => {
        const dateStr = addDaysToScoreDate(windowStart, index);
        const match = byDate.get(dateStr);
        if (!match) {
          return {
            value: 0,
            label: formatShortDate(dateStr),
            frontColor: 'transparent',
            topLabelComponent: renderEmptyTopLabel,
            isEmpty: true,
          };
        }
        return {
          value: match.daily_total,
          label: formatShortDate(match.score_date),
          frontColor: theme.colors.primary,
          isEmpty: false,
        };
      });
    }

    const padded: Array<{
      value: number;
      label: string;
      frontColor: string;
      topLabelComponent?: () => null;
      isEmpty: boolean;
    }> = recent.map(entry => ({
      value: entry.daily_total,
      label: formatShortDate(entry.score_date),
      frontColor: theme.colors.primary,
      isEmpty: false,
    }));

    while (padded.length < 7) {
      padded.push({
        value: 0,
        label: '—',
        frontColor: 'transparent',
        topLabelComponent: renderEmptyTopLabel,
        isEmpty: true,
      });
    }

    return padded;
  }, [sortedEntries, theme.colors.primary]);

  const weeklyLineData = useMemo(
    () =>
      weeklyRollups.map((rollup, index) => ({
        value: rollup.weekly_total,
        label: `T${index + 1}`,
        dataPointText: String(rollup.weekly_total),
      })),
    [weeklyRollups],
  );

  const handleChartLayout = (event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.width);
    if (measured > 0 && measured !== chartWidth) {
      setChartWidth(measured);
    }
  };

  const yAxisWidth = 28;
  const plotWidth = Math.max(chartWidth - yAxisWidth - 8, 220);
  const dailyBarWidth = 22;
  const dailySpacing = Math.max(
    10,
    Math.floor((plotWidth - 7 * dailyBarWidth) / 8),
  );
  const dailyInitialSpacing = Math.max(8, Math.floor(dailySpacing / 2));
  const weeklySpacing =
    weeklyLineData.length <= 1
      ? Math.max(56, Math.floor(plotWidth * 0.45))
      : Math.max(
          48,
          Math.floor((plotWidth - 36) / (weeklyLineData.length - 1)),
        );
  const weeklyInitialSpacing =
    weeklyLineData.length <= 1 ? Math.floor(plotWidth * 0.45) : 18;

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        theme.shadows.sm,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.borderSubtle,
          borderRadius: theme.radii.lg,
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
              fontSize: theme.typography.title,
            },
          ]}
        >
          {title}
        </Text>
      </View>

      {loading ? (
        <StateView
          status="loading"
          loadingMessage="Đang tải biểu đồ UAS7..."
          testID="uas7-chart-state"
        />
      ) : errorMessage ? (
        <StateView
          status="error"
          errorMessage={errorMessage}
          onRetry={onRetry}
          testID="uas7-chart-state"
        />
      ) : sortedEntries.length === 0 ? (
        <StateView
          status="empty"
          emptyTitle="Chưa có dữ liệu UAS7"
          emptyDescription="Chấm điểm HSS7 và ISS7 hằng ngày để theo dõi diễn tiến bệnh mề đay."
          testID="uas7-chart-state"
        />
      ) : (
        <>
          <View
            style={[
              styles.summaryRow,
              {
                marginTop: theme.spacing.sm,
                marginBottom: theme.spacing.md,
                gap: theme.spacing.sm,
              },
            ]}
          >
            <View
              testID="uas7-chart-latest-daily"
              style={[
                styles.metricBox,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.smd,
                },
              ]}
            >
              <Text
                style={[
                  styles.metricLabel,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                Điểm ngày gần nhất
              </Text>
              <Text
                style={[
                  styles.metricValue,
                  styles.tabularNums,
                  {
                    color: theme.colors.primary,
                    fontSize: theme.typography.title,
                  },
                ]}
              >
                {`${latestEntry?.daily_total ?? 0}/6`}
              </Text>
              {latestEntry ? (
                <Text
                  style={[
                    styles.tabularNums,
                    {
                      color: theme.colors.textMuted,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  {`HSS7: ${latestEntry.hss7} · ISS7: ${latestEntry.iss7}`}
                </Text>
              ) : null}
            </View>

            <View
              testID="uas7-chart-seven-day-total"
              style={[
                styles.metricBox,
                {
                  backgroundColor: theme.colors.surfaceSubtle,
                  borderRadius: theme.radii.md,
                  padding: theme.spacing.smd,
                },
              ]}
            >
              <View style={styles.metricHeaderRow}>
                <Text
                  style={[
                    styles.metricLabel,
                    {
                      color: theme.colors.textMuted,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  Tổng chu kỳ 7 ngày
                </Text>
                <Text
                  testID="uas7-chart-recorded-days"
                  style={[
                    styles.recordedDaysBadge,
                    styles.tabularNums,
                    {
                      color: theme.colors.textSecondary,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  {`${recordedDaysCount}/7 ngày`}
                </Text>
              </View>
              <Text
                style={[
                  styles.metricValue,
                  styles.tabularNums,
                  {
                    color: theme.colors.secondary,
                    fontSize: theme.typography.title,
                  },
                ]}
              >
                {`${sevenDayTotal}/42`}
              </Text>
              <Text
                testID="uas7-chart-severity-label"
                style={[
                  styles.severityText,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                {severityLabel}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.segmentedTray,
              {
                backgroundColor: theme.colors.surfaceSubtle,
                borderColor: theme.colors.borderSubtle,
                borderRadius: theme.radii.md,
                padding: theme.spacing.xs,
                marginBottom: theme.spacing.md,
                gap: theme.spacing.xs,
              },
            ]}
          >
            <Pressable
              testID="uas7-chart-mode-daily"
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'daily' }}
              onPress={() => setMode('daily')}
              style={[
                styles.segmentedItem,
                mode === 'daily' ? theme.shadows.sm : theme.shadows.none,
                { borderRadius: theme.radii.sm },
                mode === 'daily'
                  ? { backgroundColor: theme.colors.surface }
                  : styles.transparentBg,
              ]}
            >
              <Text
                style={[
                  mode === 'daily'
                    ? styles.segmentedTextActive
                    : styles.segmentedText,
                  {
                    color:
                      mode === 'daily'
                        ? theme.colors.primary
                        : theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                Theo ngày (0–6)
              </Text>
            </Pressable>

            <Pressable
              testID="uas7-chart-mode-weekly"
              accessibilityRole="button"
              accessibilityState={{ selected: mode === 'weekly' }}
              onPress={() => setMode('weekly')}
              style={[
                styles.segmentedItem,
                mode === 'weekly' ? theme.shadows.sm : theme.shadows.none,
                { borderRadius: theme.radii.sm },
                mode === 'weekly'
                  ? { backgroundColor: theme.colors.surface }
                  : styles.transparentBg,
              ]}
            >
              <Text
                style={[
                  mode === 'weekly'
                    ? styles.segmentedTextActive
                    : styles.segmentedText,
                  {
                    color:
                      mode === 'weekly'
                        ? theme.colors.primary
                        : theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                Theo tuần (0–42)
              </Text>
            </Pressable>
          </View>

          {mode === 'daily' ? (
            <View
              testID="uas7-chart-daily-view"
              style={styles.chartWrapper}
              onLayout={handleChartLayout}
            >
              {giftedCharts ? (
                <giftedCharts.BarChart
                  data={dailyBarData}
                  width={plotWidth}
                  yAxisLabelWidth={yAxisWidth}
                  maxValue={6}
                  noOfSections={6}
                  barWidth={dailyBarWidth}
                  spacing={dailySpacing}
                  initialSpacing={dailyInitialSpacing}
                  endSpacing={dailyInitialSpacing}
                  rulesLength={plotWidth}
                  xAxisLength={plotWidth}
                  rulesColor={theme.colors.borderSubtle}
                  rulesType="dashed"
                  disableScroll
                  roundedTop
                  showValuesAsTopLabel
                  topLabelTextStyle={[
                    styles.barTopLabel,
                    styles.tabularNums,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                  hideRules={false}
                  xAxisColor={theme.colors.border}
                  yAxisColor={theme.colors.border}
                  yAxisTextStyle={[
                    styles.tabularNums,
                    { color: theme.colors.textMuted },
                  ]}
                  xAxisLabelTextStyle={[
                    styles.tabularNums,
                    { color: theme.colors.textMuted },
                  ]}
                  isAnimated={false}
                />
              ) : (
                <FallbackChartBars
                  items={dailyBarData}
                  maxValue={6}
                  barColor={theme.colors.primary}
                />
              )}
            </View>
          ) : (
            <View
              testID="uas7-chart-weekly-view"
              style={styles.chartWrapper}
              onLayout={handleChartLayout}
            >
              {giftedCharts ? (
                <giftedCharts.LineChart
                  data={weeklyLineData}
                  width={plotWidth}
                  yAxisLabelWidth={yAxisWidth}
                  maxValue={42}
                  noOfSections={6}
                  spacing={weeklySpacing}
                  initialSpacing={weeklyInitialSpacing}
                  rulesLength={plotWidth}
                  xAxisLength={plotWidth}
                  rulesColor={theme.colors.borderSubtle}
                  rulesType="dashed"
                  disableScroll
                  color={theme.colors.secondary}
                  thickness={3}
                  dataPointsColor={theme.colors.primary}
                  textColor1={theme.colors.text}
                  xAxisColor={theme.colors.border}
                  yAxisColor={theme.colors.border}
                  yAxisTextStyle={[
                    styles.tabularNums,
                    { color: theme.colors.textMuted },
                  ]}
                  xAxisLabelTextStyle={[
                    styles.tabularNums,
                    { color: theme.colors.textMuted },
                  ]}
                  isAnimated={false}
                />
              ) : (
                <FallbackChartBars
                  items={weeklyLineData}
                  maxValue={42}
                  barColor={theme.colors.secondary}
                />
              )}
            </View>
          )}
        </>
      )}
    </View>
  );
}

function Uas7ChartCardFetcher({
  patientId,
  medicalRecordId,
  title = 'Biểu đồ điểm UAS7',
  useMock,
  testID = 'uas7-chart-card',
}: Omit<Uas7ChartCardProps, 'history' | 'loading' | 'errorMessage' | 'onRetry'>): React.JSX.Element {
  const queryParams = useMemo(
    () => ({
      patient_id: patientId,
      medical_record_id: medicalRecordId,
    }),
    [patientId, medicalRecordId],
  );

  const query = useQuery({
    queryKey: UAS7_QUERY_KEYS.history(queryParams),
    queryFn: () => getUas7History(queryParams, { useMock }),
  });

  return (
    <Uas7ChartCardView
      entries={query.data ?? []}
      title={title}
      loading={query.isLoading}
      errorMessage={query.error instanceof Error ? query.error.message : null}
      onRetry={() => {
        query.refetch();
      }}
      testID={testID}
    />
  );
}

/**
 * Reusable UAS7 daily/weekly chart card built with `react-native-gifted-charts`.
 * Completely decoupled from `sessionStore` so both Patient (`EPIC-07`) and
 * Doctor (`EPIC-10b2`) can render it via `history` or `patientId`/`medicalRecordId`.
 */
export function Uas7ChartCard(props: Uas7ChartCardProps): React.JSX.Element {
  if (props.history !== undefined) {
    return (
      <Uas7ChartCardView
        entries={props.history}
        title={props.title ?? 'Biểu đồ điểm UAS7'}
        loading={props.loading ?? false}
        errorMessage={props.errorMessage ?? null}
        onRetry={props.onRetry}
        testID={props.testID ?? 'uas7-chart-card'}
      />
    );
  }

  return (
    <Uas7ChartCardFetcher
      patientId={props.patientId}
      medicalRecordId={props.medicalRecordId}
      title={props.title}
      useMock={props.useMock}
      testID={props.testID}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontWeight: '700',
  },
  summaryRow: {
    flexDirection: 'row',
  },
  metricBox: {
    flex: 1,
  },
  metricHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
    flexWrap: 'wrap',
  },
  metricLabel: {
    fontWeight: '500',
  },
  recordedDaysBadge: {
    fontWeight: '600',
  },
  metricValue: {
    fontWeight: '700',
    marginVertical: 4,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  severityText: {
    fontWeight: '600',
  },
  segmentedTray: {
    flexDirection: 'row',
    borderWidth: 1,
  },
  segmentedItem: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  transparentBg: {
    backgroundColor: 'transparent',
  },
  segmentedText: {
    fontWeight: '500',
  },
  segmentedTextActive: {
    fontWeight: '600',
  },
  chartWrapper: {
    paddingVertical: 8,
    overflow: 'hidden',
  },
  barTopLabel: {
    fontWeight: '600',
    marginBottom: 4,
  },
  fallbackContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    minHeight: 160,
    paddingTop: 12,
  },
  fallbackColumn: {
    alignItems: 'center',
    flex: 1,
  },
  fallbackBar: {
    width: 24,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  fallbackLabel: {
    marginTop: 4,
  },
});
