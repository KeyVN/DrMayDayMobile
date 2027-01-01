import { z } from 'zod';
import type { PaginatedResponse } from '../../../contracts/api.contract';
import type {
  DeviceTokenPayload,
  NotificationItem,
} from '../../../contracts/notification.contract';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import {
  zodOptionalStringNumber,
  zodStringBoolean,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  mockDeleteNotification,
  mockGetNotifications,
  mockMarkNotificationAsRead,
  mockRegisterDeviceToken,
} from './notificationMock';

export const NOTIFICATION_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể thực hiện thay đổi thông báo khi mất kết nối mạng.';

export const NOTIFICATION_QUERY_KEYS = {
  all: ['notifications'] as const,
  list: (page = 1, limit = 20) =>
    ['notifications', 'list', { page, limit }] as const,
};

const deviceTokenPayloadSchema = z.object({
  fcm_token: z.string().trim().min(1, 'fcm_token không được để trống'),
  device_type: z.enum(['android', 'ios']),
});

const KNOWN_NOTIFICATION_TYPES = new Set<string>([
  'appointment',
  'lab_result',
  'general',
]);

const notificationTypeSchema = z
  .string()
  .transform((val): NotificationItem['type'] => {
    const norm = val.trim().toLowerCase();
    return KNOWN_NOTIFICATION_TYPES.has(norm)
      ? (norm as NotificationItem['type'])
      : 'general';
  });

export const notificationItemSchema: z.ZodType<NotificationItem> = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  user_id: z.union([z.string(), z.number()]).optional(),
  title: z.string(),
  body: z.string(),
  type: notificationTypeSchema,
  avatar: z.string().nullable().optional(),
  reference_id: z
    .union([z.string(), z.number()])
    .transform(String)
    .nullable()
    .optional(),
  is_read: zodStringBoolean,
  read_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string().nullable().optional(),
});

const rawPaginatedNotificationsSchema = z
  .object({
    items: z.array(notificationItemSchema).optional(),
    content: z.array(notificationItemSchema).optional(),
    page: zodStringNumber.optional(),
    page_size: zodOptionalStringNumber.optional(),
    limit: zodOptionalStringNumber.optional(),
    size: zodOptionalStringNumber.optional(),
    total_items: zodOptionalStringNumber.optional(),
    total_records: zodOptionalStringNumber.optional(),
    total_elements: zodOptionalStringNumber.optional(),
    totalElements: zodOptionalStringNumber.optional(),
    total_pages: zodOptionalStringNumber.optional(),
    totalPages: zodOptionalStringNumber.optional(),
    last: zodStringBoolean.optional(),
  })
  .refine(
    raw => Array.isArray(raw.items) || Array.isArray(raw.content),
    'Thiếu danh sách thông báo (items hoặc content).',
  );

const paginatedNotificationsSchema: z.ZodType<
  PaginatedResponse<NotificationItem>
> = rawPaginatedNotificationsSchema.transform(raw => {
  const list = raw.items ?? raw.content ?? [];
  const totalPages = raw.total_pages ?? raw.totalPages;
  return {
    items: list,
    page: raw.page ?? 1,
    limit: raw.page_size ?? raw.limit ?? raw.size ?? list.length,
    total_records:
      raw.total_items ??
      raw.total_records ??
      raw.total_elements ??
      raw.totalElements ??
      list.length,
    ...(totalPages !== undefined ? { total_pages: totalPages } : {}),
  };
});

function unwrapEnvelopeData(raw: unknown): unknown {
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    return (raw as { data: unknown }).data;
  }
  return raw;
}

function assertOnlineForMutation(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(NOTIFICATION_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: NOTIFICATION_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }
}

export interface NotificationRepositoryOptions {
  useMock?: boolean;
}

/**
 * `token01`: Register device FCM token with backend (`device_type: 'android' | 'ios'`).
 */
export async function registerDeviceToken(
  payload: DeviceTokenPayload,
  options?: NotificationRepositoryOptions,
): Promise<DeviceTokenPayload> {
  assertOnlineForMutation();
  const validated = deviceTokenPayloadSchema.parse(payload);
  const useMock = options?.useMock ?? isMockEnabled('notifications');

  const rawResponse = useMock
    ? await mockRegisterDeviceToken(validated)
    : (await apiClient.post('/api/v1/notifications/token', validated)).data;

  const data = unwrapEnvelopeData(rawResponse);
  return deviceTokenPayloadSchema.parse(data);
}

/**
 * `notif01`: Fetch paginated notifications with `is_read` coerced via `zodStringBoolean`.
 */
export async function getNotifications(
  params?: { page?: number; page_size?: number; limit?: number },
  options?: NotificationRepositoryOptions,
): Promise<PaginatedResponse<NotificationItem>> {
  const page = params?.page ?? 1;
  const pageSize = params?.page_size ?? params?.limit ?? 20;
  const useMock = options?.useMock ?? isMockEnabled('notifications');

  const rawResponse = useMock
    ? await mockGetNotifications({ page, page_size: pageSize })
    : (
        await apiClient.get('/api/v1/notifications', {
          params: { page, page_size: pageSize },
        })
      ).data;

  const data = unwrapEnvelopeData(rawResponse);
  return paginatedNotificationsSchema.parse(data);
}

/**
 * `notif02`: Mark a notification as read.
 */
export async function markNotificationAsRead(
  id: string,
  options?: NotificationRepositoryOptions,
): Promise<NotificationItem> {
  assertOnlineForMutation();
  const useMock = options?.useMock ?? isMockEnabled('notifications');

  const rawResponse = useMock
    ? await mockMarkNotificationAsRead(id)
    : (
        await apiClient.put(
          `/api/v1/notifications/${encodeURIComponent(id)}/read`,
        )
      ).data;

  const data = unwrapEnvelopeData(rawResponse);
  return notificationItemSchema.parse(data);
}

/**
 * `notif04`: Delete a notification.
 */
export async function deleteNotification(
  id: string,
  options?: NotificationRepositoryOptions,
): Promise<{ id: string; deleted: boolean }> {
  assertOnlineForMutation();
  const useMock = options?.useMock ?? isMockEnabled('notifications');

  if (useMock) {
    await mockDeleteNotification(id);
    return { id, deleted: true };
  }

  await apiClient.delete(`/api/v1/notifications/${encodeURIComponent(id)}`);
  return { id, deleted: true };
}
