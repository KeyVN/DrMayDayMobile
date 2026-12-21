import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PaginatedResponse } from '../../../contracts/api.contract';
import type {
  NotificationItem,
  NotificationType,
} from '../../../contracts/notification.contract';
import { getSessionState } from '../../../core/session/sessionStore';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { patientRecordRepository } from '../../medical-record/api/patientRecordRepository';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FilterChip } from '../../../core/ui/FilterChip';
import { LargeButton } from '../../../core/ui/LargeButton';
import { OfflineBanner } from '../../../core/ui/OfflineBanner';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { StatusBadge, type StatusBadgeTone } from '../../../core/ui/V3Badges';
import { WarmCard } from '../../../core/ui/WarmCard';
import {
  deleteNotification,
  getNotifications,
  markNotificationAsRead,
  NOTIFICATION_QUERY_KEYS,
} from '../api/notificationRepository';
import {
  deepLinkRouter,
  findRecordIdForNotification,
  isPrescriptionNotification,
} from '../services/deepLinkRouter';

const DEFAULT_PAGE_SIZE = 20;
const NOTIFICATION_SCREEN_EDGES = ['top', 'left', 'right'] as const;

type NotificationFilter =
  | 'all'
  | 'unread'
  | 'appointment'
  | 'lab_result'
  | 'prescription';

const FILTER_OPTIONS: Array<{
  value: NotificationFilter;
  label: string;
  testID: string;
}> = [
  { value: 'all', label: 'Tất cả', testID: 'notification-filter-all' },
  { value: 'unread', label: 'Chưa đọc', testID: 'notification-filter-unread' },
  {
    value: 'prescription',
    label: 'Đơn thuốc',
    testID: 'notification-filter-prescription',
  },
  {
    value: 'appointment',
    label: 'Lịch khám',
    testID: 'notification-filter-appointment',
  },
  {
    value: 'lab_result',
    label: 'Xét nghiệm',
    testID: 'notification-filter-lab',
  },
];

function getNotificationTypeMeta(item: {
  type: NotificationType;
  reference_id?: string | null;
  title?: string | null;
  body?: string | null;
}): {
  label: string;
  tone: StatusBadgeTone;
} {
  if (
    isPrescriptionNotification({
      type: item.type,
      referenceId: item.reference_id,
      title: item.title,
      body: item.body,
    })
  ) {
    return { label: 'Đơn thuốc', tone: 'wait' };
  }
  switch (item.type) {
    case 'appointment':
      return { label: 'Lịch khám', tone: 'info' };
    case 'lab_result':
      return { label: 'Xét nghiệm', tone: 'teal' };
    case 'general':
    default:
      return { label: 'Hệ thống', tone: 'neutral' };
  }
}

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
  const [activeFilter, setActiveFilter] = useState<NotificationFilter>('all');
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

  const filteredItems = useMemo(() => {
    switch (activeFilter) {
      case 'unread':
        return items.filter(item => !item.is_read);
      case 'appointment':
        return items.filter(item => item.type === 'appointment');
      case 'lab_result':
        return items.filter(item => item.type === 'lab_result');
      case 'prescription':
        return items.filter(item =>
          isPrescriptionNotification({
            type: item.type,
            referenceId: item.reference_id,
            title: item.title,
            body: item.body,
          }),
        );
      case 'all':
      default:
        return items;
    }
  }, [activeFilter, items]);

  const totalPages = notificationsQuery.data?.total_pages ?? 1;

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handlePressNotification = useCallback(
    async (item: NotificationItem) => {
      setActionError(null);
      const initialToken = getSessionState().token;

      if (!isOffline && !item.is_read) {
        try {
          await markReadMutation.mutateAsync(item.id);
        } catch {
          // Error is handled by onError; continue to deep-link if possible
        }
      }

      if (!isMountedRef.current || getSessionState().token !== initialToken) {
        return;
      }

      const sessionRole = getSessionState().role;
      const descriptor = {
        type: item.type,
        referenceId: item.reference_id,
        title: item.title,
        body: item.body,
      };
      const needsRecordResolve =
        sessionRole === 'PATIENT' &&
        (isPrescriptionNotification(descriptor) ||
          (item.type === 'appointment' &&
            Boolean(item.reference_id && item.reference_id.trim().length > 0)));

      let resolvedRecordId: string | null | undefined;
      if (needsRecordResolve && !isOffline) {
        try {
          const recordList = await patientRecordRepository.getMyMedicalRecords({
            page: 1,
            limit: 50,
          });
          if (
            !isMountedRef.current ||
            getSessionState().token !== initialToken
          ) {
            return;
          }
          resolvedRecordId = findRecordIdForNotification(
            recordList.items,
            descriptor,
          );
        } catch {
          resolvedRecordId = null;
        }
      } else if (needsRecordResolve) {
        resolvedRecordId = null;
      }

      if (!isMountedRef.current || getSessionState().token !== initialToken) {
        return;
      }

      const routeResult = deepLinkRouter.open(
        {
          type: item.type,
          referenceId: item.reference_id,
        },
        needsRecordResolve
          ? { title: item.title, body: item.body, resolvedRecordId }
          : { title: item.title, body: item.body },
      );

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
      const typeMeta = getNotificationTypeMeta(item);

      return (
        <WarmCard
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
            <View style={styles.badgeRow}>
              <StatusBadge
                testID={`notification-type-badge-${item.id}`}
                label={typeMeta.label}
                tone={typeMeta.tone}
              />
              {isUnread ? (
                <View
                  testID={`notification-unread-dot-${item.id}`}
                  style={styles.unreadDot}
                />
              ) : null}
            </View>
            <View style={styles.itemHeader}>
              <Text style={styles.itemTitle}>{item.title}</Text>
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
        </WarmCard>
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

  const showListItems =
    !notificationsQuery.isLoading && !notificationsQuery.isError;

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>Thông báo</Text>
        <StatusBadge
          testID="notification-unread-badge"
          label={`${unreadCount} chưa đọc`}
          tone={unreadCount > 0 ? 'teal' : 'neutral'}
        />
      </View>

      <View style={styles.headerBody}>
        <OfflineBanner isOffline={isOffline} style={styles.bannerGap} />

        <ErrorBanner
          testID="notification-action-error"
          message={actionError}
          style={styles.bannerGap}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.filterScroll}
        >
          {FILTER_OPTIONS.map(option => (
            <FilterChip
              key={option.value}
              testID={option.testID}
              label={option.label}
              selected={activeFilter === option.value}
              onPress={() => setActiveFilter(option.value)}
            />
          ))}
        </ScrollView>
      </View>
    </View>
  );

  const listEmpty = notificationsQuery.isLoading ? (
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
  ) : (
    <StateView
      status="empty"
      emptyTitle={
        items.length === 0
          ? 'Chưa có thông báo nào'
          : 'Không có thông báo phù hợp'
      }
      emptyDescription={
        items.length === 0
          ? 'Các cập nhật về lịch khám và kết quả xét nghiệm sẽ xuất hiện tại đây.'
          : 'Thử chuyển sang bộ lọc Tất cả để xem toàn bộ thông báo.'
      }
      testID="notification-state"
    />
  );

  return (
    <ScreenContainer
      testID="notification-list-screen"
      scrollable={false}
      showOfflineBanner={false}
      edges={NOTIFICATION_SCREEN_EDGES}
      style={styles.safeAreaBackground}
      contentStyle={styles.screenContent}
    >
      <FlatList
        testID="notification-flat-list"
        data={showListItems ? filteredItems : []}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        stickyHeaderIndices={[0]}
        ListEmptyComponent={listEmpty}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        refreshing={notificationsQuery.isRefetching}
        onRefresh={() => {
          if (!isOffline) {
            notificationsQuery.refetch();
          }
        }}
        ListFooterComponent={
          showListItems && filteredItems.length > 0 && totalPages > 1 ? (
            <View style={styles.paginationRow}>
              <LargeButton
                testID="notification-prev-page"
                label="Trang trước"
                variant="surface"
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
                variant="surface"
                size="compact"
                disabled={page >= totalPages}
                onPress={() => setPage(prev => Math.min(totalPages, prev + 1))}
                style={styles.pageButton}
              />
            </View>
          ) : undefined
        }
      />
    </ScreenContainer>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    safeAreaBackground: {
      backgroundColor: theme.colors.background,
    },
    screenContent: {
      paddingHorizontal: 0,
      paddingTop: 0,
      paddingBottom: 0,
    },
    listHeader: {
      marginHorizontal: -theme.spacing.md,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: theme.colors.background,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.border,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.smd,
      minHeight: 60,
    },
    topBarTitle: {
      color: theme.colors.text,
      fontSize: 22,
      lineHeight: 28,
      letterSpacing: -0.3,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
    },
    headerBody: {
      backgroundColor: theme.colors.background,
      paddingHorizontal: theme.spacing.md,
      paddingTop: theme.spacing.md,
    },
    bannerGap: {
      marginBottom: theme.spacing.md,
    },
    filterScroll: {
      flexGrow: 0,
      marginHorizontal: -theme.spacing.md,
      marginBottom: theme.spacing.smd,
    },
    filterRow: {
      gap: theme.spacing.sm,
      paddingLeft: theme.spacing.md,
      paddingRight: theme.spacing.xl,
    },
    listContent: {
      flexGrow: 1,
      paddingHorizontal: theme.spacing.md,
      paddingBottom: theme.spacing.lg,
    },
    card: {
      marginBottom: theme.spacing.sm,
    },
    cardUnread: {
      backgroundColor: theme.colors.primarySoft,
      borderColor: theme.colors.primaryBorder,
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
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: theme.spacing.xs,
    },
    itemHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    itemTitle: {
      flex: 1,
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: 21,
      fontFamily: theme.typography.fontFamily.extrabold,
      fontWeight: theme.typography.fontWeight.extrabold,
    },
    unreadDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: theme.colors.primary,
      marginLeft: theme.spacing.sm,
    },
    itemBody: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: 20,
      fontFamily: theme.typography.fontFamily.regular,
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
      fontSize: theme.typography.small,
      lineHeight: 17,
      fontFamily: theme.typography.fontFamily.regular,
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
      fontSize: theme.typography.caption,
      lineHeight: 18,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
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
      fontSize: theme.typography.caption,
      lineHeight: 18,
      fontFamily: theme.typography.fontFamily.medium,
    },
  });
}
