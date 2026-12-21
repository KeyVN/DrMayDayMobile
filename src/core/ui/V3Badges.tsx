import React, { useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme, type ThemeTokens } from '../theme/ThemeProvider';
import { AppIcon, type AppIconName } from './AppIcon';

export type StatusBadgeTone =
  | 'wait'
  | 'warning'
  | 'danger'
  | 'red'
  | 'ok'
  | 'success'
  | 'info'
  | 'teal'
  | 'neutral';

export interface StatusBadgeProps {
  label: string;
  tone?: StatusBadgeTone;
  icon?: AppIconName;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

function getStatusColors(
  tone: StatusBadgeTone,
  theme: ThemeTokens,
): { bg: string; fg: string } {
  const map: Record<StatusBadgeTone, { bg: string; fg: string }> = {
    wait: { bg: theme.colors.warningSurface, fg: theme.colors.warning },
    warning: { bg: theme.colors.warningSurface, fg: theme.colors.warning },
    danger: { bg: theme.colors.dangerSurface, fg: theme.colors.danger },
    red: { bg: theme.colors.dangerSurface, fg: theme.colors.danger },
    ok: { bg: theme.colors.successSurface, fg: theme.colors.success },
    success: { bg: theme.colors.successSurface, fg: theme.colors.success },
    info: { bg: theme.colors.infoSurface, fg: theme.colors.info },
    teal: { bg: theme.colors.primarySoft, fg: theme.colors.primary },
    neutral: { bg: theme.colors.surfaceSubtle, fg: theme.colors.textMuted },
  };
  return map[tone];
}

/**
 * Pill status badge matching V3 `.badge` semantics.
 */
export function StatusBadge({
  label,
  tone = 'neutral',
  icon,
  testID,
  style,
}: StatusBadgeProps): React.JSX.Element {
  const theme = useTheme();
  const palette = getStatusColors(tone, theme);

  return (
    <View
      testID={testID}
      style={[
        styles.pillBadge,
        {
          backgroundColor: palette.bg,
          borderRadius: theme.radii.pill,
        },
        style,
      ]}
    >
      {icon ? <AppIcon name={icon} size={13} color={palette.fg} /> : null}
      <Text
        numberOfLines={1}
        style={{
          color: palette.fg,
          fontSize: theme.typography.small,
          fontFamily: theme.typography.fontFamily.bold,
          fontWeight: theme.typography.fontWeight.bold,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

export type DataSourceType = 'his' | 'patient' | 'system';

export interface SourceBadgeProps {
  source: DataSourceType;
  label?: string;
  icon?: AppIconName;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

function getSourceMeta(
  source: DataSourceType,
  theme: ThemeTokens,
): { bg: string; fg: string; defaultLabel: string } {
  const map: Record<
    DataSourceType,
    { bg: string; fg: string; defaultLabel: string }
  > = {
    his: {
      bg: theme.colors.hisBg,
      fg: theme.colors.hisText,
      defaultLabel: 'HIS',
    },
    patient: {
      bg: theme.colors.patientSourceBg,
      fg: theme.colors.patientSourceText,
      defaultLabel: 'BN nhập',
    },
    system: {
      bg: theme.colors.systemSourceBg,
      fg: theme.colors.systemSourceText,
      defaultLabel: 'Hệ thống',
    },
  };
  return map[source];
}

/**
 * Provenance badge distinguishing HIS, Patient-entered, and System-generated clinical data.
 */
export function SourceBadge({
  source,
  label,
  icon,
  testID,
  style,
}: SourceBadgeProps): React.JSX.Element {
  const theme = useTheme();
  const meta = getSourceMeta(source, theme);

  return (
    <View
      testID={testID}
      style={[
        styles.sourceBadge,
        {
          backgroundColor: meta.bg,
          borderRadius: theme.radii.sm,
        },
        style,
      ]}
    >
      {icon ? <AppIcon name={icon} size={13} color={meta.fg} /> : null}
      <Text
        numberOfLines={1}
        style={{
          color: meta.fg,
          fontSize: theme.typography.small,
          fontFamily: theme.typography.fontFamily.bold,
          fontWeight: theme.typography.fontWeight.bold,
        }}
      >
        {label ?? meta.defaultLabel}
      </Text>
    </View>
  );
}

export type AvatarBadgeVariant = 'doctor' | 'patient';

export interface AvatarBadgeProps {
  initials?: string;
  name?: string;
  imageUrl?: string | null;
  variant?: AvatarBadgeVariant;
  size?: number;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

function deriveInitials(name?: string): string {
  if (!name) {
    return '?';
  }
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return '?';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  const secondLast = parts[parts.length - 2];
  const last = parts[parts.length - 1];
  return `${secondLast.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

/**
 * Rounded-square monogram avatar for Doctor (`ink`) and Patient (`tealL`).
 */
export function AvatarBadge({
  initials,
  name,
  imageUrl,
  variant = 'patient',
  size = 48,
  testID,
  style,
}: AvatarBadgeProps): React.JSX.Element {
  const theme = useTheme();
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const displayInitials = (initials ?? deriveInitials(name)).toUpperCase();
  const isDoctor = variant === 'doctor';
  const backgroundColor = isDoctor
    ? theme.colors.secondary
    : theme.colors.primarySoft;
  const textColor = isDoctor
    ? theme.colors.onSecondary
    : theme.colors.primary;
  const borderRadius = Math.round(size / 3);
  const fontSize = size <= 40 ? 12 : Math.round(size * 0.32);
  const trimmedImageUrl = imageUrl?.trim() || null;
  const showImage =
    trimmedImageUrl !== null && failedImageUrl !== trimmedImageUrl;

  return (
    <View
      testID={testID}
      accessibilityLabel={name ?? displayInitials}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor,
        },
        style,
      ]}
    >
      {showImage ? (
        <Image
          testID={testID ? `${testID}-image` : undefined}
          source={{ uri: trimmedImageUrl }}
          resizeMode="cover"
          onError={() => setFailedImageUrl(trimmedImageUrl)}
          style={styles.avatarImage}
        />
      ) : (
        <Text
          style={{
            color: textColor,
            fontSize,
            fontFamily: theme.typography.fontFamily.extrabold,
            fontWeight: theme.typography.fontWeight.extrabold,
          }}
        >
          {displayInitials}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
});
