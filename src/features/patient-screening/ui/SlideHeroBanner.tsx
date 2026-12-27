import React, { type ReactNode } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  type SlideTone,
} from './slideTokens';

export interface SlideHeroBannerProps {
  tone: SlideTone;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  badgeLabel?: string;
  testID?: string;
  children?: ReactNode;
}

const TONE_BG_STYLES: Record<SlideTone, ViewStyle> = {
  danger: { backgroundColor: SLIDE_COLORS.danger },
  teal: { backgroundColor: SLIDE_COLORS.teal },
  ink: { backgroundColor: SLIDE_COLORS.ink },
};

export function SlideHeroBanner({
  tone,
  eyebrow,
  title,
  subtitle,
  badgeLabel,
  testID,
  children,
}: SlideHeroBannerProps): React.JSX.Element {
  return (
    <View testID={testID} style={[styles.container, TONE_BG_STYLES[tone]]}>
      {eyebrow || badgeLabel ? (
        <View style={styles.metaRow}>
          {eyebrow ? (
            <Text numberOfLines={1} style={styles.eyebrow}>
              {eyebrow}
            </Text>
          ) : (
            <View style={styles.metaSpacer} />
          )}
          {badgeLabel ? (
            <View style={styles.badge}>
              <Text numberOfLines={1} style={styles.badgeText}>
                {badgeLabel}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children ? <View style={styles.childrenWrap}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: SLIDE_METRICS.radiusBanner,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  metaSpacer: {
    flex: 1,
  },
  eyebrow: {
    flexShrink: 1,
    color: SLIDE_COLORS.onSolidMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  badge: {
    backgroundColor: SLIDE_COLORS.onSolidBadgeBg,
    borderRadius: SLIDE_METRICS.radiusBadge,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  badgeText: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.badge.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.badge.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.badge.letterSpacing,
    textTransform: 'uppercase',
  },
  title: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: SLIDE_TYPOGRAPHY.heroTitle.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.heroTitle.lineHeight,
  },
  subtitle: {
    color: SLIDE_COLORS.onSolidMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    marginTop: 6,
  },
  childrenWrap: {
    marginTop: 12,
  },
});
