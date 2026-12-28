import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { AppIcon } from '../../../core/ui/AppIcon';
import { useSafeAreaInsetsSafe } from '../../../core/ui/useKeyboardAvoidance';
import type {
  SectionMapItem,
  SectionMapItemStatus,
} from '../../dynamic-form/components/SectionMapSheet';
import { SLIDE_COLORS, SLIDE_METRICS, SLIDE_TYPOGRAPHY } from './slideTokens';

export interface SlideSectionMapViewProps {
  visible: boolean;
  tone: 'teal' | 'ink';
  eyebrow?: string;
  title: string;
  subtitle?: string;
  items: SectionMapItem[];
  ctaLabel?: string;
  onSelect: (index: number) => void;
  onClose: () => void;
  testID?: string;
}

const STATUS_LABELS: Record<SectionMapItemStatus, string> = {
  completed: 'Đã hoàn thành',
  current: 'Đang điền',
  pending: 'Chưa điền',
};

const EYEBROW_STYLES: Record<'teal' | 'ink', TextStyle> = {
  teal: { color: SLIDE_COLORS.teal },
  ink: { color: SLIDE_COLORS.ink },
};

const SOLID_BG_STYLES: Record<'teal' | 'ink', ViewStyle> = {
  teal: { backgroundColor: SLIDE_COLORS.teal },
  ink: { backgroundColor: SLIDE_COLORS.ink },
};

const ROW_COMPLETED_STYLES: Record<'teal' | 'ink', ViewStyle> = {
  teal: {
    borderColor: SLIDE_COLORS.teal,
    backgroundColor: SLIDE_COLORS.tealSoft,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  ink: {
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.inkSoft,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
};

const ROW_CURRENT_STYLES: Record<'teal' | 'ink', ViewStyle> = {
  teal: {
    borderColor: SLIDE_COLORS.teal,
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
  ink: {
    borderColor: SLIDE_COLORS.ink,
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.selectedBorderWidth,
  },
};

/**
 * Full-screen Slide section map view matching Slide 7 A.map (teal) and Slide 10 B.map (ink).
 * Reuses `SectionMapItem` so Wizard and custom section maps share one data contract.
 */
export function SlideSectionMapView({
  visible,
  tone,
  eyebrow,
  title,
  subtitle,
  items,
  ctaLabel,
  onSelect,
  onClose,
  testID = 'slide-section-map',
}: SlideSectionMapViewProps): React.JSX.Element | null {
  const insets = useSafeAreaInsetsSafe();
  const safeStyles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          paddingTop: insets.top,
        },
        footer: {
          paddingBottom: Math.max(20, insets.bottom + 16),
        },
      }),
    [insets.bottom, insets.top],
  );

  if (!visible) {
    return null;
  }

  const handleSelectItem = (index: number) => {
    onSelect(index);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View testID={testID} style={[styles.root, safeStyles.container]}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            {eyebrow ? (
              <Text style={[styles.eyebrow, EYEBROW_STYLES[tone]]}>
                {eyebrow}
              </Text>
            ) : null}
            <Text style={styles.title}>{title}</Text>
            {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>

          <View style={styles.list}>
            {items.map(item => {
              const isCompleted = item.status === 'completed';
              const isCurrent = item.status === 'current';
              const isDisabled = Boolean(item.disabled);
              const statusLabel = isDisabled
                ? 'Theo B.2'
                : STATUS_LABELS[item.status];
              const cleanTitle = item.title.replace(/^([AB]\.\d+)\.\s*/, '$1 ');
              const numberLabel = item.displayNumber ?? item.index + 1;

              return (
                <Pressable
                  key={item.id}
                  testID={`${testID}-item-${item.id}`}
                  disabled={isDisabled}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: isCurrent,
                    disabled: isDisabled,
                  }}
                  accessibilityLabel={`${cleanTitle}, ${statusLabel}`}
                  onPress={() => handleSelectItem(item.index)}
                  style={({ pressed }) => [
                    styles.row,
                    isDisabled
                      ? styles.rowDisabled
                      : isCompleted
                      ? ROW_COMPLETED_STYLES[tone]
                      : isCurrent
                      ? ROW_CURRENT_STYLES[tone]
                      : styles.rowPending,
                    pressed && !isDisabled ? styles.pressed : null,
                  ]}
                >
                  <View
                    testID={
                      isCompleted ? `${testID}-check-${item.id}` : undefined
                    }
                    style={[
                      styles.circle,
                      isDisabled
                        ? styles.circlePending
                        : isCompleted || isCurrent
                        ? SOLID_BG_STYLES[tone]
                        : styles.circlePending,
                    ]}
                  >
                    {isCompleted && !isDisabled ? (
                      <AppIcon
                        name="check"
                        size={13}
                        color={SLIDE_COLORS.onSolid}
                        strokeWidth={2.5}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.circleText,
                          isCurrent && !isDisabled
                            ? styles.circleTextActive
                            : styles.circleTextPending,
                        ]}
                      >
                        {numberLabel}
                      </Text>
                    )}
                  </View>

                  <Text
                    numberOfLines={1}
                    style={[
                      styles.itemTitle,
                      isCurrent || isCompleted ? styles.itemTitleStrong : null,
                      isDisabled ? styles.itemTitleDisabled : null,
                    ]}
                  >
                    {cleanTitle}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={[styles.footer, safeStyles.footer]}>
          <Pressable
            testID={`${testID}-cta-btn`}
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [
              styles.ctaButton,
              SOLID_BG_STYLES[tone],
              pressed ? styles.pressed : null,
            ]}
          >
            <Text style={styles.ctaLabel}>{ctaLabel ?? 'Đóng bản đồ'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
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
  scrollContent: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 14,
    paddingBottom: 18,
  },
  header: {
    marginBottom: 12,
  },
  eyebrow: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  title: {
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.extrabold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.extrabold,
    fontSize: SLIDE_TYPOGRAPHY.sectionTitle.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.sectionTitle.lineHeight,
  },
  subtitle: {
    color: SLIDE_COLORS.textMuted,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 4,
  },
  list: {
    gap: 7,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  rowPending: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  rowDisabled: {
    backgroundColor: SLIDE_COLORS.surfaceMuted,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    opacity: 0.48,
  },
  circle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circlePending: {
    backgroundColor: SLIDE_COLORS.sand,
  },
  circleText: {
    fontSize: 12,
    lineHeight: 15,
    fontVariant: ['tabular-nums'],
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  circleTextActive: {
    color: SLIDE_COLORS.onSolid,
  },
  circleTextPending: {
    color: SLIDE_COLORS.text,
  },
  itemTitle: {
    flex: 1,
    color: SLIDE_COLORS.text,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
    fontSize: 14,
    lineHeight: 19,
  },
  itemTitleStrong: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  itemTitleDisabled: {
    color: SLIDE_COLORS.textMuted,
  },
  footer: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 10,
    backgroundColor: SLIDE_COLORS.background,
    borderTopWidth: 1,
    borderTopColor: SLIDE_COLORS.divider,
  },
  ctaButton: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  ctaLabel: {
    color: SLIDE_COLORS.onSolid,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
  },
  pressed: {
    opacity: 0.85,
  },
});
