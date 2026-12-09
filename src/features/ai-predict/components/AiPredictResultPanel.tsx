import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { AiPredictResult } from '../../../contracts/lesion.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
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
      <View
        testID={testID}
        style={[
          styles.card,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderLeftColor: theme.colors.border,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
          },
          style,
        ]}
      >
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
            },
          ]}
        >
          Chưa chạy phân tích AI. Bạn có thể bấm gợi ý AI hoặc tự nhập số nốt
          sẩn và chỉ số AUAS cục bộ.
        </Text>
      </View>
    );
  }

  if (status === 'predicting') {
    return (
      <View
        testID={testID}
        accessibilityLiveRegion="polite"
        style={[
          styles.card,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.primaryBorder,
            borderLeftColor: theme.colors.primary,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
          },
          style,
        ]}
      >
        <View style={styles.loadingRow}>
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
              color: theme.colors.textMuted,
              fontSize: theme.typography.caption,
              marginTop: theme.spacing.xs,
            },
          ]}
        >
          Quá trình này tối đa 5 giây. Bạn vẫn có thể tự nhập hoặc lưu ảnh bất
          kỳ lúc nào.
        </Text>
      </View>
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
          styles.card,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.warningBorder,
            borderLeftColor: theme.colors.warning,
            borderRadius: theme.radii.md,
            padding: theme.spacing.md,
          },
          style,
        ]}
      >
        <Text
          style={[
            styles.title,
            {
              color: theme.colors.warning,
              fontSize: theme.typography.label,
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
              color: theme.colors.textSecondary,
              fontSize: theme.typography.body,
            },
          ]}
        >
          {fallbackMessage ?? defaultMessage}
        </Text>
        {onRetry ? (
          <Pressable
            testID={`${testID}-retry`}
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel="Thử phân tích AI lại"
            style={({ pressed }) => [
              styles.retryButton,
              {
                minHeight: theme.touchTarget.min,
                backgroundColor: theme.colors.warningSurface,
                borderColor: theme.colors.warningBorder,
                borderRadius: theme.radii.sm,
                marginTop: theme.spacing.sm,
                paddingHorizontal: theme.spacing.md,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.retryText,
                {
                  color: theme.colors.warning,
                  fontSize: theme.typography.label,
                },
              ]}
            >
              Thử lại AI
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        theme.shadows.sm,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.successBorder,
          borderLeftColor: theme.colors.success,
          borderRadius: theme.radii.md,
          padding: theme.spacing.md,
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
            },
          ]}
        >
          Gợi ý từ AI Predict
        </Text>
        {isManualOverride ? (
          <Text
            testID={`${testID}-manual-badge`}
            style={[
              styles.badge,
              {
                color: theme.colors.primary,
                backgroundColor: theme.colors.primarySoft,
                borderRadius: theme.radii.pill,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            Đã chỉnh sửa thủ công
          </Text>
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
            {
              backgroundColor: theme.colors.surfaceSubtle,
              borderRadius: theme.radii.sm,
              padding: theme.spacing.sm,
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
              },
            ]}
          >
            {displayedHives !== null ? String(displayedHives) : '—'}
          </Text>
        </View>

        <View
          style={[
            styles.metricItem,
            {
              backgroundColor: theme.colors.surfaceSubtle,
              borderRadius: theme.radii.sm,
              padding: theme.spacing.sm,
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
                borderRadius: theme.radii.sm,
              },
            ]}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderLeftWidth: 4,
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
    fontWeight: '600',
    flexShrink: 1,
  },
  title: {
    fontWeight: '700',
  },
  badge: {
    fontWeight: '600',
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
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
  },
  metricLabel: {
    fontWeight: '500',
  },
  metricValue: {
    fontWeight: '700',
    marginTop: 2,
  },
  tabularNums: {
    fontVariant: ['tabular-nums'],
  },
  annotatedImage: {
    width: '100%',
    height: 180,
    borderWidth: 1,
  },
  retryButton: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  retryText: {
    fontWeight: '700',
  },
});
