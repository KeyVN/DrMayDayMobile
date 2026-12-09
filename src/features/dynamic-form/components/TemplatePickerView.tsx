import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Template } from '../../../contracts/template.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../core/ui/AppIcon';
import { OfflineBanner } from '../../../core/ui/OfflineBanner';
import { StateView } from '../../../core/ui/StateView';
import { useTemplateListCache } from '../hooks/useTemplateCache';

export interface TemplatePickerViewProps {
  selectedTemplateId?: string;
  onSelectTemplate: (template: Template) => void;
  testID?: string;
}

/**
 * Displays active 4-tier `Template` choices backed by MMKV offline cache (ADR-0004).
 */
export function TemplatePickerView({
  selectedTemplateId,
  onSelectTemplate,
  testID = 'template-picker-view',
}: TemplatePickerViewProps): React.JSX.Element {
  const theme = useTheme();
  const { templates, isLoading, isError, error, isOffline, refetch } =
    useTemplateListCache();

  if (isLoading) {
    return (
      <StateView
        testID={`${testID}-state`}
        status="loading"
        loadingMessage="Đang tải danh sách mẫu phiếu khám..."
      />
    );
  }

  if (isError) {
    return (
      <StateView
        testID={`${testID}-state`}
        status="error"
        errorMessage={
          error?.message ?? 'Không thể tải danh sách mẫu phiếu khám.'
        }
        onRetry={() => {
          refetch();
        }}
      />
    );
  }

  if (templates.length === 0) {
    return (
      <StateView
        testID={`${testID}-state`}
        status="empty"
        emptyTitle="Chưa có mẫu phiếu khám"
        emptyDescription="Hiện chưa có mẫu biểu mẫu động nào khả dụng."
      />
    );
  }

  return (
    <View testID={testID} style={{ gap: theme.spacing.sm }}>
      <OfflineBanner
        testID={`${testID}-offline-banner`}
        isOffline={isOffline}
      />

      {templates.map(template => {
        const isSelected = template.id === selectedTemplateId;
        return (
          <Pressable
            key={template.id}
            testID={`template-option-${template.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelectTemplate(template)}
            style={[
              styles.item,
              theme.shadows.sm,
              {
                minHeight: theme.touchTarget.min,
                borderColor: isSelected
                  ? theme.colors.primaryBorder
                  : theme.colors.borderSubtle,
                backgroundColor: isSelected
                  ? theme.colors.primarySoft
                  : theme.colors.surface,
                borderRadius: theme.radii.md,
                padding: theme.spacing.md,
                gap: theme.spacing.sm,
              },
            ]}
          >
            <View style={styles.itemBody}>
              <Text
                style={{
                  color: isSelected ? theme.colors.primary : theme.colors.text,
                  fontSize: theme.typography.label,
                  lineHeight: theme.typography.lineHeight.label,
                  fontWeight: theme.typography.fontWeight.semibold,
                }}
              >
                {template.name}
              </Text>
              {template.description ? (
                <Text
                  style={{
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                    lineHeight: theme.typography.lineHeight.caption,
                    marginTop: theme.spacing.xs,
                  }}
                >
                  {template.description}
                </Text>
              ) : null}
            </View>
            <AppIcon
              name="chevron-right"
              size={theme.icon.md}
              color={isSelected ? theme.colors.primary : theme.colors.textMuted}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  itemBody: {
    flex: 1,
  },
});
