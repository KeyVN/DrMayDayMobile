import React from 'react';
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { SLIDE_COLORS, SLIDE_METRICS, SLIDE_TYPOGRAPHY } from './slideTokens';

export type SlidePillBadgeVariant =
  | 'app'
  | 'new'
  | 'acute'
  | 'chronic'
  | 'draft'
  | 'auto'
  | 'neutral';

export interface SlidePillBadgeProps {
  label: string;
  variant: SlidePillBadgeVariant;
  testID?: string;
}

const VARIANT_CONTAINER_STYLES: Record<SlidePillBadgeVariant, ViewStyle> = {
  app: { backgroundColor: SLIDE_COLORS.tealSoft },
  new: { backgroundColor: SLIDE_COLORS.newBg },
  acute: { backgroundColor: SLIDE_COLORS.tealSoft },
  chronic: { backgroundColor: SLIDE_COLORS.sandBorder },
  draft: { backgroundColor: SLIDE_COLORS.draftBg },
  auto: { backgroundColor: SLIDE_COLORS.autoBg },
  neutral: { backgroundColor: SLIDE_COLORS.neutralBg },
};

const VARIANT_TEXT_STYLES: Record<SlidePillBadgeVariant, TextStyle> = {
  app: { color: SLIDE_COLORS.tealDark },
  new: { color: SLIDE_COLORS.newText },
  acute: { color: SLIDE_COLORS.teal },
  chronic: { color: SLIDE_COLORS.ink },
  draft: { color: SLIDE_COLORS.draftText },
  auto: { color: SLIDE_COLORS.autoText },
  neutral: { color: SLIDE_COLORS.neutralText },
};

export function SlidePillBadge({
  label,
  variant,
  testID,
}: SlidePillBadgeProps): React.JSX.Element {
  return (
    <View
      testID={testID}
      style={[styles.container, VARIANT_CONTAINER_STYLES[variant]]}
    >
      <Text
        numberOfLines={1}
        style={[styles.label, VARIANT_TEXT_STYLES[variant]]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    borderRadius: SLIDE_METRICS.radiusBadge,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  label: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.badge.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.badge.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.badge.letterSpacing,
    textTransform: 'uppercase',
  },
});
