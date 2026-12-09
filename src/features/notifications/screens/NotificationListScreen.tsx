import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PaginatedResponse } from '../../../contracts/api.contract';
import type { NotificationItem } from '../../../contracts/notification.contract';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { LargeButton } from '../../../core/ui/LargeButton';
import { OfflineBanner } from '../../../core/ui/OfflineBanner';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import {
  deleteNotification,
  getNotifications,
  markNotificationAsRead,
  NOTIFICATION_QUERY_KEYS,
} from '../api/notificationRepository';
import { deepLinkRouter } from '../services/deepLinkRouter';

const DEFAULT_PAGE_SIZE = 20;
const NOTIFICATION_SCREEN_EDGES = ['top', 'left', 'right'] as const;

export interface NotificationListScreenProps {
  pageSize?: number;
}

function formatNotificationTimestamp(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return rawValue;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return rawValue;
  }
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${hours}:${minutes} • ${day}/${month}/${year}`;
}

export function NotificationListScreen({
  pageSize = DEFAULT_PAGE_SIZE,
}: NotificationListScreenProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);

  const queryKey = useMemo(
    () => NOTIFICATION_QUERY_KEYS.list(page, pageSize),
    [page, pageSize],
  );

  const notificationsQuery = useQuery({
    queryKey,
    queryFn: () => getNotifications({ page, limit: pageSize }),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => markNotificationAsRead(id),
    onSuccess: updatedItem => {
      queryClient.setQueryData<PaginatedResponse<NotificationItem>>(
        queryKey,
        prev => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            items: prev.items.map(item =>
              item.id === updatedItem.id ? updatedItem : item,
            ),
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });
    },
    onError: error => {
      const msg =
        error instanceof Error
          ? error.message
          : 'Không thể đánh dấu thông báo đã đọc.';
      setActionError(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteNotification(id),
    onSuccess: ({ id }) => {
      queryClient.setQueryData<PaginatedResponse<NotificationItem>>(
        queryKey,
        prev => {
          if (!prev) {
            return prev;
          }
          return {
            ...prev,
            items: prev.items.filter(item => item.id !== id),
            total_records: Math.max(0, prev.total_records - 1),
          };
        },
      );
      queryClient.invalidateQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });
    },
    onError: error => {
      const msg =
        error instanceof Error ? error.message : 'Không thể xóa thông báo.';
      setActionError(msg);
    },
  });

  const items = useMemo(
    () => notificationsQuery.data?.items ?? [],
    [notificationsQuery.data],
  );

  const unreadCount = useMemo(
    () => items.filter(item => !item.is_read).length,
    [items],
  );

  const totalPages = notificationsQuery.data?.total_pages ?? 1;

  const handlePressNotification = useCallback(
    async (item: NotificationItem) => {
      setActionError(null);

      if (!isOffline && !item.is_read) {
        try {
          await markReadMutation.mutateAsync(item.id);
        } catch {
          // Error is handled by onError; continue to deep-link if possible
        }
      }

      const routeResult = deepLinkRouter.open({
        type: item.type,
        referenceId: item.reference_id,
      });

      if (!routeResult.ok && routeResult.reason !== 'NAVIGATION_NOT_READY') {
        setActionError(routeResult.message);
      }
    },
    [isOffline, markReadMutation],
  );

  const handleDeleteNotification = useCallback(
    (id: string) => {
      if (isOffline) {
        return;
      }
      setActionError(null);
      deleteMutation.mutate(id);
    },
    [deleteMutation, isOffline],
  );

  const renderItem = useCallback(
    ({ item }: { item: NotificationItem }) => {
      const isUnread = !item.is_read;
      return (
        <View
          style={[styles.card, isUnread ? styles.cardUnread : styles.cardRead]}
        >
          <Pressable
            testID={`notification-item-${item.id}`}
            onPress={() => {
              handlePressNotification(item);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}${isUnread ? ', chưa đọc' : ''}`}
            style={({ pressed }) => [
              styles.itemPressable,
              pressed && styles.itemPressablePressed,
            ]}
          >
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{item.title}</Text>
              {isUnread ? (
                <View
                  testID={`notification-unread-dot-${item.id}`}
                  style={styles.unreadDot}
                />
              ) : null}
            </View>
            <Text style={styles.itemBody}>{item.body}</Text>
          </Pressable>

          <View style={styles.itemFooter}>
            <Text style={styles.timestamp}>
              {formatNotificationTimestamp(item.created_at)}
            </Text>
            <Pressable
              testID={`notification-delete-${item.id}`}
              onPress={() => handleDeleteNotification(item.id)}
              disabled={isOffline || deleteMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel={`Xóa thông báo ${item.title}`}
              style={({ pressed }) => [
                styles.deleteButton,
                isOffline
                  ? styles.deleteButtonDisabled
                  : pressed
                  ? styles.deleteButtonPressed
                  : undefined,
              ]}
            >
              <Text
                style={[
                  styles.deleteText,
                  isOffline && styles.deleteTextDisabled,
                ]}
              >
                Xóa
              </Text>
            </Pressable>
          </View>
        </View>
      );
    },
    [
      deleteMutation.isPending,
      handleDeleteNotification,
      handlePressNotification,
      isOffline,
      styles,
    ],
  );

  return (
    <ScreenContainer
      testID="notification-list-screen"
      scrollable={false}
      showOfflineBanner={false}
      edges={NOTIFICATION_SCREEN_EDGES}
      style={styles.safeAreaSurface}
      contentStyle={styles.screenContent}
    >
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Thông báo</Text>
        <View
          testID="notification-unread-badge"
          style={[
            styles.badge,
            unreadCount > 0 ? styles.badgeActive : styles.badgeInactive,
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              unreadCount > 0
                ? styles.badgeTextActive
                : styles.badgeTextInactive,
            ]}
          >
            {`${unreadCount} chưa đọc`}
          </Text>
        </View>
      </View>

      <View style={styles.bodyContainer}>
        <OfflineBanner isOffline={isOffline} style={styles.bannerGap} />

        <ErrorBanner
          testID="notification-action-error"
          message={actionError}
          style={styles.bannerGap}
        />

        {notificationsQuery.isLoading ? (
          <StateView
            status="loading"
            loadingMessage="Đang tải danh sách thông báo..."
            testID="notification-state"
          />
        ) : notificationsQuery.isError ? (
          <StateView
            status="error"
            errorMessage={
              notificationsQuery.error instanceof Error
                ? notificationsQuery.error.message
                : 'Không thể tải danh sách thông báo.'
            }
            onRetry={() => {
              notificationsQuery.refetch();
            }}
            testID="notification-state"
          />
        ) : items.length === 0 ? (
          <StateView
            status="empty"
            emptyTitle="Chưa có thông báo nào"
            emptyDescription="Các cập nhật về lịch khám và kết quả xét nghiệm sẽ xuất hiện tại đây."
            testID="notification-state"
          />
        ) : (
          <FlatList
            testID="notification-flat-list"
            data={items}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            contentContainerStyle={styles.listContent}
            refreshing={notificationsQuery.isRefetching}
            onRefresh={() => {
              if (!isOffline) {
                notificationsQuery.refetch();
              }
            }}
            ListFooterComponent={
              totalPages > 1 ? (
                <View style={styles.paginationRow}>
                  <LargeButton
                    testID="notification-prev-page"
                    label="Trang trước"
                    variant="secondary"
                    size="compact"
                    disabled={page <= 1}
                    onPress={() => setPage(prev => Math.max(1, prev - 1))}
                    style={styles.pageButton}
                  />
                  <Text
                    testID="notification-page-indicator"
                    style={styles.pageIndicator}
                  >
                    {`Trang ${page}/${totalPages}`}
                  </Text>
                  <LargeButton
                    testID="notification-next-page"
                    label="Trang sau"
                    variant="secondary"
                    size="compact"
                    disabled={page >= totalPages}
                    onPress={() =>
                      setPage(prev => Math.min(totalPages, prev + 1))
                    }
                    style={styles.pageButton}
                  />
                </View>
              ) : undefined
            }
          />
        )}
      </View>
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    safeAreaSurface: {
      backgroundColor: theme.colors.surface,
    },
    screenContent: {
      paddingHorizontal: 0,
      paddingTop: 0,
      paddingBottom: 0,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.borderSubtle,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.smd,
      minHeight: 56,
    },
    topBarTitle: {
      color: theme.colors.text,
      fontSize: 17,
      lineHeight: 24,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    badge: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: theme.radii.pill,
      paddingHorizontal: theme.spacing.smd,
      paddingVertical: theme.spacing.xs,
    },
    badgeActive: {
      backgroundColor: theme.colors.primarySoft,
    },
    badgeInactive: {
      backgroundColor: theme.colors.surfaceSubtle,
    },
    badgeText: {
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    badgeTextActive: {
      color: theme.colors.primary,
    },
    badgeTextInactive: {
      color: theme.colors.textMuted,
    },
    bodyContainer: {
      flex: 1,
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.md,
    },
    bannerGap: {
      marginBottom: theme.spacing.md,
    },
    listContent: {
      paddingBottom: theme.spacing.lg,
    },
    card: {
      borderWidth: 1,
      borderColor: theme.colors.border,
      borderRadius: theme.radii.lg,
      padding: theme.spacing.md,
      marginBottom: theme.spacing.sm,
      ...theme.shadows.sm,
    },
    cardUnread: {
      backgroundColor: theme.colors.primarySoft,
    },
    cardRead: {
      backgroundColor: theme.colors.surface,
    },
    itemPressable: {
      minHeight: theme.touchTarget.min,
      justifyContent: 'center',
    },
    itemPressablePressed: {
      opacity: 0.85,
    },
    itemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    itemTitle: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontWeight: theme.typography.fontWeight.semibold,
    },
    unreadDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.colors.primary,
      marginLeft: theme.spacing.sm,
    },
    itemBody: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      marginTop: theme.spacing.xs,
    },
    itemFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: theme.spacing.sm,
      paddingTop: theme.spacing.xs,
      borderTopWidth: 1,
      borderTopColor: theme.colors.borderSubtle,
    },
    timestamp: {
      flex: 1,
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
    },
    deleteButton: {
      minHeight: theme.touchTarget.min,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: theme.spacing.smd,
      borderRadius: theme.radii.sm,
    },
    deleteButtonPressed: {
      backgroundColor: theme.colors.dangerSurface,
    },
    deleteButtonDisabled: {
      opacity: 0.5,
    },
    deleteText: {
      color: theme.colors.danger,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontWeight: theme.typography.fontWeight.medium,
    },
    deleteTextDisabled: {
      color: theme.colors.disabledText,
    },
    paginationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: theme.spacing.sm,
      marginTop: theme.spacing.sm,
    },
    pageButton: {
      minWidth: 110,
    },
    pageIndicator: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
    },
  });
}
