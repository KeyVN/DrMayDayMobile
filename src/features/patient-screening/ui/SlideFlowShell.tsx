import React, { useContext, useMemo, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { AppIcon } from '../../../core/ui/AppIcon';
import { useSafeAreaInsetsSafe } from '../../../core/ui/useKeyboardAvoidance';
import {
  SLIDE_COLORS,
  SLIDE_METRICS,
  SLIDE_TYPOGRAPHY,
  type SlideTone,
} from './slideTokens';

export interface SlideFlowShellProps {
  tone: SlideTone;
  progress?: number;
  eyebrow?: string;
  /** Optional override for the eyebrow text color (e.g. #C8402F on PL-B AAS7). */
  eyebrowColor?: string;
  badges?: ReactNode;
  title?: string;
  subtitle?: string;
  onBack?: () => void;
  onOpenMap?: () => void;
  primaryLabel?: string;
  onPrimaryPress?: () => void;
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
  footerSplitBack?: boolean;
  footerExtra?: ReactNode;
  scrollable?: boolean;
  testID?: string;
  children: ReactNode;
}

const SOLID_BG_STYLES: Record<SlideTone, ViewStyle> = {
  danger: { backgroundColor: SLIDE_COLORS.danger },
  teal: { backgroundColor: SLIDE_COLORS.teal },
  ink: { backgroundColor: SLIDE_COLORS.ink },
};

const EYEBROW_TEXT_STYLES: Record<SlideTone, TextStyle> = {
  danger: { color: SLIDE_COLORS.danger },
  teal: { color: SLIDE_COLORS.teal },
  ink: { color: SLIDE_COLORS.ink },
};

const MAP_BUTTON_STYLES: Record<SlideTone, ViewStyle> = {
  danger: {
    borderColor: SLIDE_COLORS.dangerBorder,
    backgroundColor: SLIDE_COLORS.dangerSoft,
  },
  teal: {
    borderColor: SLIDE_COLORS.tealBorder,
    backgroundColor: SLIDE_COLORS.tealSoft,
  },
  ink: {
    borderColor: SLIDE_COLORS.inkBorder,
    backgroundColor: SLIDE_COLORS.inkSoft,
  },
};

const MAP_TEXT_STYLES: Record<SlideTone, TextStyle> = {
  danger: { color: SLIDE_COLORS.dangerText },
  teal: { color: SLIDE_COLORS.tealDark },
  ink: { color: SLIDE_COLORS.ink },
};

/**
 * Full-screen white slide shell matching Slides 7, 10, and 17.
 * Minimal header, thin 3px progress bar, safe-area insets, and full-width or split `[←] [CTA]` footer.
 */
export function SlideFlowShell({
  tone,
  progress,
  eyebrow,
  eyebrowColor,
  badges,
  title,
  subtitle,
  onBack,
  onOpenMap,
  primaryLabel,
  onPrimaryPress,
  primaryDisabled = false,
  primaryLoading = false,
  secondaryLabel,
  onSecondaryPress,
  footerSplitBack = false,
  footerExtra,
  scrollable = true,
  testID,
  children,
}: SlideFlowShellProps): React.JSX.Element {
  const insets = useSafeAreaInsetsSafe();
  const tabBarHeight = useContext(BottomTabBarHeightContext) ?? 0;
  const clampedProgress =
    progress !== undefined ? Math.min(1, Math.max(0, progress)) : undefined;
  const progressWidthPercent =
    clampedProgress !== undefined
      ? (`${Math.round(clampedProgress * 100)}%` as const)
      : null;

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        safeTop: {
          paddingTop: insets.top,
        },
        safeBottom: {
          paddingBottom:
            tabBarHeight > 0 ? 12 : Math.max(16, insets.bottom + 12),
        },
        progressFill: {
          width: progressWidthPercent ?? '0%',
        },
      }),
    [insets.bottom, insets.top, progressWidthPercent, tabBarHeight],
  );

  const showTopBack = Boolean(onBack && !footerSplitBack);
  const showMetaRow = Boolean(showTopBack || eyebrow || badges || onOpenMap);
  const showHeaderText = Boolean(title || subtitle);
  const showSplitBack = Boolean(footerSplitBack && onBack);
  const showPrimary = Boolean(primaryLabel && onPrimaryPress);
  const showSecondary = Boolean(secondaryLabel && onSecondaryPress);
  const showFooter = Boolean(
    footerExtra || showSplitBack || showPrimary || showSecondary,
  );
  const isPrimaryDisabled = primaryDisabled || primaryLoading;

  const innerContent = (
    <>
      {showHeaderText ? (
        <View style={styles.titleBlock}>
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </>
  );

  return (
    <View testID={testID} style={[styles.root, dynamicStyles.safeTop]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {clampedProgress !== undefined ? (
          <View
            testID={
              testID ? `${testID}-progress-track` : 'slide-progress-track'
            }
            style={styles.progressTrack}
          >
            <View
              testID={
                testID ? `${testID}-progress-fill` : 'slide-progress-fill'
              }
              style={[
                styles.progressFill,
                SOLID_BG_STYLES[tone],
                dynamicStyles.progressFill,
              ]}
            />
          </View>
        ) : null}

        {showMetaRow ? (
          <View style={styles.metaRow}>
            <View style={styles.metaLeft}>
              {showTopBack ? (
                <Pressable
                  testID={testID ? `${testID}-back-btn` : 'slide-back-btn'}
                  accessibilityRole="button"
                  accessibilityLabel="Quay lại"
                  hitSlop={8}
                  onPress={onBack}
                  style={({ pressed }) => [
                    styles.topBackButton,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <Text style={styles.arrowText}>←</Text>
                </Pressable>
              ) : null}
              {eyebrow ? (
                <Text
                  numberOfLines={1}
                  style={[
                    styles.eyebrow,
                    EYEBROW_TEXT_STYLES[tone],
                    eyebrowColor ? { color: eyebrowColor } : null,
                  ]}
                >
                  {eyebrow}
                </Text>
              ) : null}
            </View>

            {badges || onOpenMap ? (
              <View style={styles.metaRight}>
                {badges}
                {onOpenMap ? (
                  <Pressable
                    testID={testID ? `${testID}-map-btn` : 'slide-flow-map-btn'}
                    accessibilityRole="button"
                    accessibilityLabel="Mở bản đồ phần câu hỏi"
                    hitSlop={6}
                    onPress={onOpenMap}
                    style={({ pressed }) => [
                      styles.mapButton,
                      MAP_BUTTON_STYLES[tone],
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <AppIcon
                      name="layers"
                      size={14}
                      color={
                        tone === 'danger'
                          ? SLIDE_COLORS.dangerText
                          : tone === 'teal'
                          ? SLIDE_COLORS.tealDark
                          : SLIDE_COLORS.ink
                      }
                    />
                    <Text
                      numberOfLines={1}
                      style={[styles.mapButtonText, MAP_TEXT_STYLES[tone]]}
                    >
                      Bản đồ
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        {scrollable ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === 'ios' ? 'interactive' : 'on-drag'
            }
          >
            {innerContent}
          </ScrollView>
        ) : (
          <View style={styles.staticContent}>{innerContent}</View>
        )}

        {showFooter ? (
          <View style={[styles.footer, dynamicStyles.safeBottom]}>
            {footerExtra ? (
              <View style={styles.footerExtra}>{footerExtra}</View>
            ) : null}

            {showSplitBack || showPrimary ? (
              <View style={styles.footerActionRow}>
                {showSplitBack ? (
                  <Pressable
                    testID={
                      testID ? `${testID}-back-btn` : 'slide-footer-back-btn'
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Quay lại"
                    onPress={onBack}
                    style={({ pressed }) => [
                      styles.splitBackButton,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.arrowText}>←</Text>
                  </Pressable>
                ) : null}

                {showPrimary ? (
                  <Pressable
                    testID={
                      testID ? `${testID}-primary-btn` : 'slide-primary-btn'
                    }
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: isPrimaryDisabled,
                      busy: primaryLoading,
                    }}
                    disabled={isPrimaryDisabled}
                    onPress={onPrimaryPress}
                    style={({ pressed }) => [
                      styles.primaryButton,
                      SOLID_BG_STYLES[tone],
                      isPrimaryDisabled ? styles.primaryDisabled : null,
                      pressed && !isPrimaryDisabled ? styles.pressed : null,
                    ]}
                  >
                    {primaryLoading ? (
                      <ActivityIndicator color={SLIDE_COLORS.onSolid} />
                    ) : (
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.primaryLabel,
                          isPrimaryDisabled
                            ? styles.primaryLabelDisabled
                            : null,
                        ]}
                      >
                        {primaryLabel}
                      </Text>
                    )}
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {showSecondary ? (
              <Pressable
                testID={
                  testID ? `${testID}-secondary-btn` : 'slide-secondary-btn'
                }
                accessibilityRole="button"
                onPress={onSecondaryPress}
                style={({ pressed }) => [
                  styles.secondaryButton,
                  pressed ? styles.pressed : null,
                ]}
              >
                <Text numberOfLines={1} style={styles.secondaryLabel}>
                  {secondaryLabel}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SLIDE_COLORS.background,
  },
  flex: {
    flex: 1,
  },
  progressTrack: {
    height: SLIDE_METRICS.progressHeight,
    backgroundColor: SLIDE_COLORS.trackBg,
    borderRadius: SLIDE_METRICS.radiusBadge,
    marginHorizontal: SLIDE_METRICS.screenPaddingX,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: SLIDE_METRICS.radiusBadge,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 8,
  },
  metaLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  topBackButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    flexShrink: 1,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
  },
  mapButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: SLIDE_METRICS.radiusBadge,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  mapButtonText: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 12,
    lineHeight: 15,
  },
  scrollContent: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 10,
    paddingBottom: 24,
  },
  staticContent: {
    flex: 1,
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 10,
    paddingBottom: 16,
  },
  titleBlock: {
    marginBottom: 16,
  },
  title: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: SLIDE_TYPOGRAPHY.questionTitle.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.questionTitle.lineHeight,
  },
  subtitle: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    marginTop: 6,
  },
  footer: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 12,
    backgroundColor: SLIDE_COLORS.background,
    borderTopWidth: 1,
    borderTopColor: SLIDE_COLORS.divider,
  },
  footerExtra: {
    marginBottom: 10,
  },
  footerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  splitBackButton: {
    width: SLIDE_METRICS.touchMin,
    height: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.borderStrong,
    backgroundColor: SLIDE_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 18,
    lineHeight: 20,
  },
  primaryButton: {
    flex: 1,
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryDisabled: {
    backgroundColor: SLIDE_COLORS.sandBorder,
  },
  primaryLabel: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  primaryLabelDisabled: {
    color: SLIDE_COLORS.textDisabled,
  },
  secondaryButton: {
    minHeight: 44,
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 15,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.85,
  },
});
