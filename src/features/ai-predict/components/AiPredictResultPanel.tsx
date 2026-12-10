import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { AiPredictResult } from '../../../contracts/lesion.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { LargeButton, StatusBadge, WarmCard } from '../../../core/ui';
import type { AiPredictStatus } from '../hooks/useAiPredict';

export interface AiPredictResultPanelProps {
  status: AiPredictStatus;
  result: AiPredictResult | null;
  hivesCount?: number | null;
  localAuas?: number | null;
  isManualOverride?: boolean;
  fallbackMessage?: string | null;
  onRetry?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Displays AI Predict suggestions (hives_count, local_auas, annotated_url) or
 * a non-blocking gentle fallback notice when AI times out or fails (ADR-0006).
 */
export function AiPredictResultPanel({
  status,
  result,
  hivesCount,
  localAuas,
  isManualOverride = false,
  fallbackMessage,
  onRetry,
  testID = 'ai-predict-result-panel',
  style,
}: AiPredictResultPanelProps): React.JSX.Element {
  const theme = useTheme();

  const displayedHives = hivesCount ?? result?.hives_count ?? null;
  const displayedAuas = localAuas ?? result?.local_auas ?? null;
  const annotatedUrl = result?.annotated_url ?? null;

  if (status === 'idle') {
    return (
      <WarmCard
        testID={testID}
        variant="subtle"
        style={[
          styles.leftAccent,
          { borderLeftColor: theme.colors.border },
          style,
        ]}
      >
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          Chưa chạy phân tích AI. Bạn có thể bấm gợi ý AI hoặc tự nhập số nốt
          sẩn và chỉ số AUAS cục bộ.
        </Text>
      </WarmCard>
    );
  }

  if (status === 'predicting') {
    return (
      <WarmCard
        testID={testID}
        variant="summary"
        style={[
          styles.leftAccent,
          { borderLeftColor: theme.colors.primary },
          style,
        ]}
      >
        <View style={styles.loadingRow} accessibilityLiveRegion="polite">
          <ActivityIndicator
            testID={`${testID}-spinner`}
            size="small"
            color={theme.colors.primary}
          />
          <Text
            style={[
              styles.loadingText,
              {
                color: theme.colors.text,
                fontSize: theme.typography.body,
                fontFamily: theme.typography.fontFamily.bold,
                marginLeft: theme.spacing.sm,
              },
            ]}
          >
            Đang phân tích ảnh tổn thương bằng AI...
          </Text>
        </View>
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.infoTealText,
              fontSize: theme.typography.caption,
              fontFamily: theme.typography.fontFamily.regular,
              marginTop: theme.spacing.xs,
            },
          ]}
        >
          Quá trình này tối đa 5 giây. Bạn vẫn có thể tự nhập hoặc lưu ảnh bất
          kỳ lúc nào.
        </Text>
      </WarmCard>
    );
  }

  if (status === 'fallback_timeout' || status === 'fallback_error') {
    const title =
      status === 'fallback_timeout'
        ? 'AI phản hồi quá thời gian chờ'
        : 'AI tạm thời không khả dụng';

    const defaultMessage =
      status === 'fallback_timeout'
        ? 'Dịch vụ AI phản hồi chậm hơn 5 giây. Bạn vẫn có thể tự nhập số nốt sẩn và chỉ số AUAS cục bộ rồi lưu ảnh bình thường.'
        : 'Không thể nhận gợi ý từ AI lúc này. Bạn vẫn có thể tự nhập số nốt sẩn và chỉ số AUAS cục bộ rồi lưu ảnh bình thường.';

    return (
      <View
        testID={testID}
        accessibilityRole="alert"
        style={[
          styles.alertCard,
          styles.alertCardPad,
          {
            backgroundColor: theme.colors.warningSurface,
            borderColor: theme.colors.warningBorder,
            borderLeftColor: theme.colors.warning,
            borderRadius: theme.radii.card,
          },
          style,
        ]}
      >
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.warningText,
              fontSize: theme.typography.label,
              fontFamily: theme.typography.fontFamily.bold,
              marginBottom: theme.spacing.xs,
            },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.warningText,
              fontSize: theme.typography.caption,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          {fallbackMessage ?? defaultMessage}
        </Text>
        {onRetry ? (
          <LargeButton
            testID={`${testID}-retry`}
            label="Thử lại AI"
            variant="surface"
            size="compact"
            onPress={onRetry}
            accessibilityLabel="Thử phân tích AI lại"
            style={[
              styles.retryBtn,
              { marginTop: theme.spacing.sm },
            ]}
          />
        ) : null}
      </View>
    );
  }

  return (
    <WarmCard
      testID={testID}
      style={[
        styles.leftAccent,
        {
          borderColor: theme.colors.successBorder,
          borderLeftColor: theme.colors.success,
        },
        style,
      ]}
    >
      <View style={styles.headerRow}>
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.success,
              fontSize: theme.typography.label,
              fontFamily: theme.typography.fontFamily.bold,
            },
          ]}
        >
          Gợi ý từ AI Predict
        </Text>
        {isManualOverride ? (
          <StatusBadge
            testID={`${testID}-manual-badge`}
            tone="teal"
            label="Đã chỉnh sửa thủ công"
          />
        ) : null}
      </View>

      <View
        style={[
          styles.metricsRow,
          { marginTop: theme.spacing.sm, gap: theme.spacing.sm },
        ]}
      >
        <View
          style={[
            styles.metricItem,
            styles.metricItemPad,
            {
              backgroundColor: theme.colors.surfaceSubtle,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.metric,
            },
          ]}
        >
          <Text
            style={[
              styles.metricLabel,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.small,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            Số nốt sẩn (hives_count)
          </Text>
          <Text
            testID={`${testID}-hives-count`}
            style={[
              styles.metricValue,
              styles.tabularNums,
              {
                color: theme.colors.text,
                fontSize: theme.typography.title,
                fontFamily: theme.typography.fontFamily.extrabold,
              },
            ]}
          >
            {displayedHives !== null ? String(displayedHives) : '—'}
          </Text>
        </View>

        <View
          style={[
            styles.metricItem,
            styles.metricItemPad,
            {
              backgroundColor: theme.colors.surfaceSubtle,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.metric,
            },
          ]}
        >
          <Text
            style={[
              styles.metricLabel,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.small,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            Chỉ số AUAS cục bộ
          </Text>
          <Text
            testID={`${testID}-local-auas`}
            style={[
              styles.metricValue,
              styles.tabularNums,
              {
                color: theme.colors.text,
                fontSize: theme.typography.title,
                fontFamily: theme.typography.fontFamily.extrabold,
              },
            ]}
          >
            {displayedAuas !== null ? String(displayedAuas) : '—'}
          </Text>
        </View>
      </View>

      {annotatedUrl ? (
        <View style={{ marginTop: theme.spacing.sm }}>
          <Text
            style={[
              styles.metricLabel,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                fontFamily: theme.typography.fontFamily.medium,
                marginBottom: theme.spacing.xs,
              },
            ]}
          >
            Ảnh khoanh vùng tổn thương
          </Text>
          <Image
            testID={`${testID}-annotated-image`}
            source={{ uri: annotatedUrl }}
            accessibilityLabel="Ảnh khoanh vùng tổn thương từ AI"
            resizeMode="contain"
            style={[
              styles.annotatedImage,
              {
                borderColor: theme.colors.border,
                borderRadius: theme.radii.md,
              },
            ]}
          />
        </View>
      ) : null}
    </WarmCard>
  );
}

const styles = StyleSheet.create({
  leftAccent: {
    borderLeftWidth: 4,
  },
  alertCard: {
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  alertCardPad: {
    padding: 15,
  },
  retryBtn: {
    alignSelf: 'flex-start',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadingText: {
    fontWeight: '700',
    flexShrink: 1,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    lineHeight: 20,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metricItem: {
    flex: 1,
    borderWidth: 1,
  },
  metricItemPad: {
    padding: 13,
  },
  metricLabel: {
    fontWeight: '500',
  },
  metricValue: {
    fontWeight: '800',
    marginTop: 4,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  annotatedImage: {
    width: '100%',
    height: 180,
    borderWidth: 1,
  },
});
