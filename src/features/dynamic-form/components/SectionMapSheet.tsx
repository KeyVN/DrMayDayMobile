import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AppIcon,
  BottomSheetModal,
  LargeButton,
  StatusBadge,
  type StatusBadgeTone,
} from '../../../core/ui';

export type SectionMapItemStatus = 'completed' | 'current' | 'pending';

export interface SectionMapItem {
  id: string;
  index: number;
  title: string;
  status: SectionMapItemStatus;
  readOnlyLabel?: string;
  disabled?: boolean;
  displayNumber?: number;
}

export interface SectionMapSheetProps {
  visible: boolean;
  items: SectionMapItem[];
  title?: string;
  subtitle?: string;
  testID?: string;
  onSelect: (index: number) => void;
  onClose: () => void;
}

const STATUS_META: Record<
  SectionMapItemStatus,
  { label: string; tone: StatusBadgeTone }
> = {
  completed: { label: 'Đã hoàn thành', tone: 'ok' },
  current: { label: 'Đang điền', tone: 'teal' },
  pending: { label: 'Chưa điền', tone: 'neutral' },
};

/**
 * Warm Paper & Ink V3 progress map sheet (A.map / B.map).
 * Lists currently visible sections with completion status and lets users jump directly.
 */
export function SectionMapSheet({
  visible,
  items,
  title = 'Bản đồ tiến độ',
  subtitle,
  testID = 'section-map-sheet',
  onSelect,
  onClose,
}: SectionMapSheetProps): React.JSX.Element | null {
  const theme = useTheme();
  const dynamicStyles = useMemo(() => createThemedStyles(theme), [theme]);

  const completedCount = useMemo(
    () => items.filter(item => item.status === 'completed').length,
    [items],
  );
  const currentPosition = useMemo(() => {
    const idx = items.findIndex(item => item.status === 'current');
    return idx >= 0 ? idx + 1 : 0;
  }, [items]);

  const resolvedSubtitle =
    subtitle ??
    `Đã hoàn thành ${completedCount} / ${items.length} phần${
      currentPosition > 0 ? ` • Đang ở bước ${currentPosition}` : ''
    }`;

  const handleSelectItem = (index: number) => {
    onSelect(index);
    onClose();
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title={title}
      subtitle={resolvedSubtitle}
      testID={testID}
      footer={
        <LargeButton
          testID={`${testID}-close-btn`}
          label="Đóng"
          variant="surface"
          onPress={onClose}
        />
      }
    >
      <View testID={`${testID}-summary`} style={dynamicStyles.legendRow}>
        <StatusBadge
          testID={`${testID}-legend-completed`}
          tone="ok"
          icon="check"
          label={`${completedCount} hoàn thành`}
        />
        <StatusBadge
          testID={`${testID}-legend-total`}
          tone="neutral"
          label={`${items.length} phần hiển thị`}
        />
      </View>

      <View style={dynamicStyles.list}>
        {items.map(item => {
          const meta = STATUS_META[item.status];
          const isCompleted = item.status === 'completed';
          const isCurrent = item.status === 'current';

          return (
            <Pressable
              key={item.id}
              testID={`${testID}-item-${item.id}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isCurrent }}
              accessibilityLabel={`${item.title}, ${meta.label}${
                item.readOnlyLabel ? `, ${item.readOnlyLabel}` : ''
              }`}
              onPress={() => handleSelectItem(item.index)}
              style={({ pressed }) => [
                styles.rowBase,
                dynamicStyles.row,
                isCurrent ? dynamicStyles.rowCurrent : null,
                isCompleted ? dynamicStyles.rowCompleted : null,
                pressed ? styles.rowPressed : null,
              ]}
            >
              <View
                testID={isCompleted ? `${testID}-check-${item.id}` : undefined}
                style={[
                  styles.stepBadge,
                  isCompleted
                    ? dynamicStyles.stepBadgeCompleted
                    : isCurrent
                    ? dynamicStyles.stepBadgeCurrent
                    : dynamicStyles.stepBadgePending,
                ]}
              >
                {isCompleted ? (
                  <AppIcon
                    name="check"
                    size={16}
                    color={theme.colors.success}
                  />
                ) : (
                  <Text
                    style={[
                      styles.stepNumber,
                      isCurrent
                        ? dynamicStyles.stepNumberCurrent
                        : dynamicStyles.stepNumberPending,
                    ]}
                  >
                    {item.index + 1}
                  </Text>
                )}
              </View>

              <View style={styles.rowBody}>
                <Text
                  numberOfLines={2}
                  style={[
                    dynamicStyles.rowTitle,
                    isCurrent ? dynamicStyles.rowTitleCurrent : null,
                  ]}
                >
                  {item.title}
                </Text>
                <View style={dynamicStyles.badgeRow}>
                  <StatusBadge
                    testID={`${testID}-status-${item.id}`}
                    tone={meta.tone}
                    label={meta.label}
                  />
                  {item.readOnlyLabel ? (
                    <StatusBadge tone="info" label={item.readOnlyLabel} />
                  ) : null}
                </View>
              </View>

              <AppIcon
                name="chevron-right"
                size={18}
                color={isCurrent ? theme.colors.primary : theme.colors.chevron}
              />
            </Pressable>
          );
        })}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  rowBase: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  rowPressed: {
    opacity: 0.88,
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumber: {
    fontSize: 13,
    lineHeight: 16,
    fontVariant: ['tabular-nums'],
  },
  rowBody: {
    flex: 1,
  },
});

function createThemedStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    legendRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.sm,
      marginBottom: theme.spacing.smd,
    },
    list: {
      gap: theme.spacing.sm,
    },
    row: {
      minHeight: theme.touchTarget.button,
      borderRadius: theme.radii.md,
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surface,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.sm,
      gap: theme.spacing.smd,
    },
    rowCurrent: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.primarySoft,
    },
    rowCompleted: {
      borderColor: theme.colors.successBorder,
      backgroundColor: theme.colors.surface,
    },
    stepBadgeCompleted: {
      borderColor: theme.colors.successBorder,
      backgroundColor: theme.colors.successSurface,
    },
    stepBadgeCurrent: {
      borderColor: theme.colors.primary,
      backgroundColor: theme.colors.surface,
    },
    stepBadgePending: {
      borderColor: theme.colors.border,
      backgroundColor: theme.colors.surfaceSubtle,
    },
    stepNumberCurrent: {
      color: theme.colors.primary,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    stepNumberPending: {
      color: theme.colors.textMuted,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    rowTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      marginBottom: theme.spacing.xs,
    },
    rowTitleCurrent: {
      color: theme.colors.primaryDark,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    badgeRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: theme.spacing.xs,
    },
  });
}
