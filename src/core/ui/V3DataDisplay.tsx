import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export interface KeyValueRowProps {
  label: string;
  value: React.ReactNode;
  showDivider?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Clinical summary key-value row matching V3 `.kv`.
 */
export function KeyValueRow({
  label,
  value,
  showDivider = true,
  testID,
  style,
}: KeyValueRowProps): React.JSX.Element {
  const theme = useTheme();
  const isPrimitiveValue =
    typeof value === 'string' || typeof value === 'number';

  return (
    <View
      testID={testID}
      style={[
        styles.kvRow,
        showDivider
          ? [styles.kvDivider, { borderBottomColor: theme.colors.borderSubtle }]
          : null,
        style,
      ]}
    >
      <Text
        style={[
          styles.kvLabel,
          {
            color: theme.colors.textMuted,
            fontFamily: theme.typography.fontFamily.regular,
          },
        ]}
      >
        {label}
      </Text>
      {isPrimitiveValue ? (
        <Text
          style={[
            styles.kvValue,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.bold,
              fontWeight: theme.typography.fontWeight.bold,
            },
          ]}
        >
          {value}
        </Text>
      ) : (
        value
      )}
    </View>
  );
}

export type MetricTileVariant = 'surface' | 'subtle';

export interface MetricTileProps {
  label: string;
  value: string | number;
  variant?: MetricTileVariant;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Compact clinical KPI / stat tile matching V3 `.metric` and `.stat`.
 */
export function MetricTile({
  label,
  value,
  variant = 'surface',
  testID,
  style,
}: MetricTileProps): React.JSX.Element {
  const theme = useTheme();
  const isSubtle = variant === 'subtle';

  return (
    <View
      testID={testID}
      style={[
        styles.metricTile,
        {
          backgroundColor: isSubtle
            ? theme.colors.surfaceSubtle
            : theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radii.metric,
        },
        style,
      ]}
    >
      {isSubtle ? (
        <>
          <Text
            style={[
              styles.metricLabel,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            {label}
          </Text>
          <Text
            style={[
              styles.metricSubtleValue,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              },
            ]}
          >
            {value}
          </Text>
        </>
      ) : (
        <>
          <Text
            style={[
              styles.metricSurfaceValue,
              {
                color: theme.colors.text,
                fontFamily: theme.typography.fontFamily.bold,
                fontWeight: theme.typography.fontWeight.bold,
              },
            ]}
          >
            {value}
          </Text>
          <Text
            style={[
              styles.metricLabel,
              styles.metricSurfaceLabelGap,
              {
                color: theme.colors.textMuted,
                fontFamily: theme.typography.fontFamily.regular,
              },
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </View>
  );
}

export interface ProgressBarProps {
  progress: number;
  height?: number;
  color?: string;
  trackColor?: string;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Horizontal completion bar matching V3 `.progress`.
 */
export function ProgressBar({
  progress,
  height = 7,
  color,
  trackColor,
  accessibilityLabel,
  testID,
  style,
}: ProgressBarProps): React.JSX.Element {
  const theme = useTheme();
  const clamped = Math.max(
    0,
    Math.min(100, Number.isFinite(progress) ? progress : 0),
  );

  return (
    <View
      testID={testID}
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: clamped }}
      style={[
        styles.progressTrack,
        {
          height,
          backgroundColor: trackColor ?? theme.colors.border,
          borderRadius: theme.radii.pill,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.progressFill,
          {
            width: `${clamped}%`,
            backgroundColor: color ?? theme.colors.primary,
            borderRadius: theme.radii.pill,
          },
        ]}
      />
    </View>
  );
}

export interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onActionPress?: () => void;
  rightAccessory?: React.ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Section title row with optional >= 48dp touch-target action link or badge.
 */
export function SectionHeader({
  title,
  actionLabel,
  onActionPress,
  rightAccessory,
  testID,
  style,
}: SectionHeaderProps): React.JSX.Element {
  const theme = useTheme();

  return (
    <View testID={testID} style={[styles.sectionHeader, style]}>
      <Text
        style={[
          styles.sectionTitle,
          {
            color: theme.colors.text,
            fontFamily: theme.typography.fontFamily.extrabold,
            fontWeight: theme.typography.fontWeight.extrabold,
          },
        ]}
      >
        {title}
      </Text>
      {actionLabel && onActionPress ? (
        <Pressable
          testID={testID ? `${testID}-action` : undefined}
          onPress={onActionPress}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [
            styles.sectionAction,
            {
              minHeight: theme.touchTarget.min,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.sectionActionText,
              {
                color: theme.colors.primary,
                fontFamily: theme.typography.fontFamily.semibold,
                fontWeight: theme.typography.fontWeight.semibold,
              },
            ]}
          >
            {actionLabel}
          </Text>
        </Pressable>
      ) : (
        rightAccessory ?? null
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 8,
  },
  kvDivider: {
    borderBottomWidth: 1,
  },
  kvLabel: {
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
  kvValue: {
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
    textAlign: 'right',
  },
  metricTile: {
    borderWidth: 1,
    padding: 13,
  },
  metricLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  metricSubtleValue: {
    fontSize: 16,
    lineHeight: 22,
    marginTop: 5,
  },
  metricSurfaceValue: {
    fontSize: 21,
    lineHeight: 26,
  },
  metricSurfaceLabelGap: {
    marginTop: 3,
  },
  progressTrack: {
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    lineHeight: 20,
    flex: 1,
  },
  sectionAction: {
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  sectionActionText: {
    fontSize: 13,
    lineHeight: 18,
  },
});
