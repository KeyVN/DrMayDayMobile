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

const STATUS_TEXT_STYLES: Record<'teal' | 'ink', TextStyle> = {
  teal: { color: SLIDE_COLORS.tealDark },
  ink: { color: SLIDE_COLORS.ink },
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
          paddingBottom: Math.max(insets.bottom, 16),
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
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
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
              const statusLabel = STATUS_LABELS[item.status];

              return (
                <Pressable
                  key={item.id}
                  testID={`${testID}-item-${item.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isCurrent }}
                  accessibilityLabel={`${item.title}, ${statusLabel}`}
                  onPress={() => handleSelectItem(item.index)}
                  style={({ pressed }) => [
                    styles.row,
                    isCompleted
                      ? ROW_COMPLETED_STYLES[tone]
                      : isCurrent
                      ? ROW_CURRENT_STYLES[tone]
                      : styles.rowPending,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  <View
                    testID={
                      isCompleted ? `${testID}-check-${item.id}` : undefined
                    }
                    style={[
                      styles.circle,
                      isCompleted || isCurrent
                        ? SOLID_BG_STYLES[tone]
                        : styles.circlePending,
                    ]}
                  >
                    {isCompleted ? (
                      <AppIcon
                        name="check"
                        size={14}
                        color={SLIDE_COLORS.onSolid}
                        strokeWidth={2.5}
                      />
                    ) : (
                      <Text
                        style={[
                          styles.circleText,
                          isCurrent
                            ? styles.circleTextActive
                            : styles.circleTextPending,
                        ]}
                      >
                        {item.index + 1}
                      </Text>
                    )}
                  </View>

                  <Text
                    numberOfLines={2}
                    style={[
                      styles.itemTitle,
                      isCurrent || isCompleted ? styles.itemTitleStrong : null,
                    ]}
                  >
                    {item.title}
                  </Text>

                  <Text
                    testID={`${testID}-status-${item.id}`}
                    style={[
                      styles.statusLabel,
                      isCompleted || isCurrent
                        ? STATUS_TEXT_STYLES[tone]
                        : styles.statusLabelPending,
                    ]}
                  >
                    {statusLabel}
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
    paddingTop: 20,
    paddingBottom: 24,
  },
  header: {
    marginBottom: 16,
  },
  eyebrow: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
    fontSize: SLIDE_TYPOGRAPHY.eyebrow.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.eyebrow.lineHeight,
    letterSpacing: SLIDE_TYPOGRAPHY.eyebrow.letterSpacing,
    textTransform: 'uppercase',
    marginBottom: 6,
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
    fontSize: SLIDE_TYPOGRAPHY.body.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.body.lineHeight,
    marginTop: 6,
  },
  list: {
    gap: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusCard,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  rowPending: {
    backgroundColor: SLIDE_COLORS.surface,
    borderColor: SLIDE_COLORS.border,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circlePending: {
    backgroundColor: SLIDE_COLORS.sand,
  },
  circleText: {
    fontSize: 13,
    lineHeight: 16,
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
    fontSize: SLIDE_TYPOGRAPHY.optionLabel.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.optionLabel.lineHeight,
  },
  itemTitleStrong: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  statusLabel: {
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    fontSize: 11,
    lineHeight: 14,
    flexShrink: 0,
  },
  statusLabelPending: {
    color: SLIDE_COLORS.textMuted,
  },
  footer: {
    paddingHorizontal: SLIDE_METRICS.screenPaddingX,
    paddingTop: 12,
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
