import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { SLIDE_COLORS, SLIDE_METRICS, SLIDE_TYPOGRAPHY } from './slideTokens';

export type SlideNoteCalloutVariant = 'sand' | 'teal' | 'danger';

export interface SlideNoteCalloutProps {
  variant?: SlideNoteCalloutVariant;
  title?: string;
  body: string;
  testID?: string;
  children?: ReactNode;
}

const CONTAINER_VARIANTS: Record<SlideNoteCalloutVariant, ViewStyle> = {
  sand: { backgroundColor: SLIDE_COLORS.sand },
  teal: { backgroundColor: SLIDE_COLORS.tealSoft },
  danger: { backgroundColor: SLIDE_COLORS.dangerSoft },
};

const TITLE_VARIANTS: Record<SlideNoteCalloutVariant, TextStyle> = {
  sand: { color: SLIDE_COLORS.ink },
  teal: { color: SLIDE_COLORS.tealDark },
  danger: { color: SLIDE_COLORS.danger },
};

const BODY_VARIANTS: Record<SlideNoteCalloutVariant, TextStyle> = {
  sand: { color: SLIDE_COLORS.textSecondary },
  teal: { color: SLIDE_COLORS.tealNoteText },
  danger: { color: SLIDE_COLORS.dangerText },
};

export function SlideNoteCallout({
  variant = 'sand',
  title,
  body,
  testID,
  children,
}: SlideNoteCalloutProps): React.JSX.Element {
  return (
    <View
      testID={testID}
      style={[styles.container, CONTAINER_VARIANTS[variant]]}
    >
      {title ? (
        <Text style={[styles.title, TITLE_VARIANTS[variant]]}>{title}</Text>
      ) : null}
      <Text style={[styles.body, BODY_VARIANTS[variant]]}>{body}</Text>
      {children ? <View style={styles.extra}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  title: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    marginBottom: 4,
  },
  body: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
  },
  extra: {
    marginTop: 10,
  },
});
