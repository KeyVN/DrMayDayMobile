import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PaginatedResponse } from '../../../contracts/api.contract';
import type { NotificationItem } from '../../../contracts/notification.contract';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { LargeButton } from '../../../core/ui/LargeButton';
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

export interface NotificationListScreenProps {
  pageSize?: number;
}

export function NotificationListScreen({
  pageSize = DEFAULT_PAGE_SIZE,
}: NotificationListScreenProps): React.JSX.Element {
  const theme = useTheme();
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
          style={[
            styles.card,
            {
              backgroundColor: isUnread
                ? theme.colors.surface
                : theme.colors.background,
              borderColor: isUnread ? theme.colors.primary : theme.colors.border,
              borderRadius: theme.radii.md,
              marginBottom: theme.spacing.sm,
              padding: theme.spacing.md,
            },
          ]}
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
              {
                minHeight: theme.touchTarget.min,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <View style={styles.itemHeader}>
              <Text
                style={[
                  styles.itemTitle,
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.body,
                  },
                ]}
              >
                {item.title}
              </Text>
              {isUnread ? (
                <View
                  testID={`notification-unread-dot-${item.id}`}
                  style={[
                    styles.unreadDot,
                    { backgroundColor: theme.colors.primary },
                  ]}
                />
              ) : null}
            </View>
            <Text
              style={[
                styles.itemBody,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.label,
                  marginTop: theme.spacing.xs,
                },
              ]}
            >
              {item.body}
            </Text>
          </Pressable>

          <View style={[styles.itemFooter, { marginTop: theme.spacing.sm }]}>
            <Text
              style={[
                styles.timestamp,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                },
              ]}
            >
              {item.created_at}
            </Text>
            <Pressable
              testID={`notification-delete-${item.id}`}
              onPress={() => handleDeleteNotification(item.id)}
              disabled={isOffline || deleteMutation.isPending}
              accessibilityRole="button"
              accessibilityLabel={`Xóa thông báo ${item.title}`}
              style={({ pressed }) => [
                styles.deleteButton,
                {
                  minHeight: theme.touchTarget.min,
                  borderColor: isOffline
                    ? theme.colors.disabledBackground
                    : theme.colors.danger,
                  borderRadius: theme.radii.sm,
                  paddingHorizontal: theme.spacing.md,
                  opacity: isOffline ? 0.5 : pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.deleteText,
                  {
                    color: isOffline
                      ? theme.colors.disabledText
                      : theme.colors.danger,
                    fontSize: theme.typography.label,
                  },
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
      theme,
    ],
  );

  return (
    <ScreenContainer
      testID="notification-list-screen"
      scrollable={false}
      isOffline={isOffline}
    >
      <View style={[styles.header, { marginBottom: theme.spacing.md }]}>
        <Text
          style={[
            styles.heading,
            {
              color: theme.colors.text,
              fontSize: theme.typography.heading,
            },
          ]}
        >
          Thông báo
        </Text>
        <View
          testID="notification-unread-badge"
          style={[
            styles.badge,
            {
              backgroundColor:
                unreadCount > 0
                  ? theme.colors.primary
                  : theme.colors.disabledBackground,
              borderRadius: theme.radii.lg,
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: theme.spacing.xs,
            },
          ]}
        >
          <Text
            style={[
              styles.badgeText,
              {
                color:
                  unreadCount > 0
                    ? theme.colors.onPrimary
                    : theme.colors.textMuted,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            {`${unreadCount} chưa đọc`}
          </Text>
        </View>
      </View>

      <ErrorBanner
        testID="notification-action-error"
        message={actionError}
        style={{ marginBottom: theme.spacing.sm }}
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
          refreshing={notificationsQuery.isRefetching}
          onRefresh={() => {
            if (!isOffline) {
              notificationsQuery.refetch();
            }
          }}
          ListFooterComponent={
            totalPages > 1 ? (
              <View style={[styles.paginationRow, { marginTop: theme.spacing.sm }]}>
                <LargeButton
                  testID="notification-prev-page"
                  label="Trang trước"
                  variant="secondary"
                  disabled={page <= 1}
                  onPress={() => setPage(prev => Math.max(1, prev - 1))}
                  style={styles.pageButton}
                />
                <Text
                  testID="notification-page-indicator"
                  style={{
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.label,
                  }}
                >
                  {`Trang ${page}/${totalPages}`}
                </Text>
                <LargeButton
                  testID="notification-next-page"
                  label="Trang sau"
                  variant="secondary"
                  disabled={page >= totalPages}
                  onPress={() => setPage(prev => Math.min(totalPages, prev + 1))}
                  style={styles.pageButton}
                />
              </View>
            ) : undefined
          }
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heading: {
    fontWeight: '700',
  },
  badge: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontWeight: '700',
  },
  card: {
    borderWidth: 1,
  },
  itemPressable: {
    justifyContent: 'center',
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemTitle: {
    fontWeight: '700',
    flex: 1,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginLeft: 8,
  },
  itemBody: {
    lineHeight: 20,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timestamp: {
    flex: 1,
  },
  deleteButton: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  deleteText: {
    fontWeight: '600',
  },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  pageButton: {
    minWidth: 110,
  },
});
