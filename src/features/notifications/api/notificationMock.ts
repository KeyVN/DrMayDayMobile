import type {
  PaginatedResponse,
  SlideApiEnvelope,
} from '../../../contracts/api.contract';
import type {
  DeviceTokenPayload,
  NotificationType,
} from '../../../contracts/notification.contract';

export interface RawMockNotificationItem {
  id: string;
  title: string;
  body: string;
  type: NotificationType;
  reference_id?: string | null;
  is_read: '0' | '1';
  created_at: string;
}

const INITIAL_MOCK_NOTIFICATIONS: RawMockNotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Kết quả xét nghiệm mới',
    body: 'Phiếu xét nghiệm IgE của bạn đã có kết quả. Nhấn để xem chi tiết.',
    type: 'lab_result',
    reference_id: 'medrec-101',
    is_read: '0',
    created_at: '2026-11-26T09:30:00.000Z',
  },
  {
    id: 'notif-2',
    title: 'Nhắc lịch tái khám',
    body: 'Bạn có lịch tái khám da liễu vào ngày mai lúc 08:30.',
    type: 'appointment',
    reference_id: 'medrec-102',
    is_read: '0',
    created_at: '2026-11-25T15:00:00.000Z',
  },
  {
    id: 'notif-3',
    title: 'Nhắc chấm điểm UAS7',
    body: 'Đừng quên ghi nhận điểm ngứa và mảng sẩn phù hôm nay.',
    type: 'general',
    reference_id: 'uas7',
    is_read: '1',
    created_at: '2026-11-24T07:00:00.000Z',
  },
];

let mockNotifications: RawMockNotificationItem[] = INITIAL_MOCK_NOTIFICATIONS.map(
  item => ({ ...item }),
);
let registeredDeviceTokens: DeviceTokenPayload[] = [];

export function resetMockNotificationsState(): void {
  mockNotifications = INITIAL_MOCK_NOTIFICATIONS.map(item => ({ ...item }));
  registeredDeviceTokens = [];
}

export function setMockNotifications(items: RawMockNotificationItem[]): void {
  mockNotifications = items.map(item => ({ ...item }));
}

export function getRegisteredMockDeviceTokens(): DeviceTokenPayload[] {
  return [...registeredDeviceTokens];
}

export async function mockRegisterDeviceToken(
  payload: DeviceTokenPayload,
): Promise<SlideApiEnvelope<DeviceTokenPayload>> {
  registeredDeviceTokens.push({ ...payload });
  return {
    code: '1000',
    message: 'Đăng ký thiết bị nhận thông báo thành công.',
    data: { ...payload },
  };
}

export async function mockGetNotifications(params: {
  page: number;
  limit: number;
}): Promise<SlideApiEnvelope<PaginatedResponse<RawMockNotificationItem>>> {
  const safePage = Math.max(1, params.page);
  const safeLimit = Math.max(1, params.limit);
  const start = (safePage - 1) * safeLimit;
  const sliced = mockNotifications.slice(start, start + safeLimit);
  const totalRecords = mockNotifications.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / safeLimit));

  return {
    code: '1000',
    message: 'OK',
    data: {
      items: sliced.map(item => ({ ...item })),
      page: safePage,
      limit: safeLimit,
      total_records: totalRecords,
      total_pages: totalPages,
    },
  };
}

export async function mockMarkNotificationAsRead(
  id: string,
): Promise<SlideApiEnvelope<RawMockNotificationItem>> {
  const index = mockNotifications.findIndex(item => item.id === id);
  if (index === -1) {
    const err = new Error('Không tìm thấy thông báo.');
    (err as Error & { response?: unknown }).response = {
      status: 404,
      data: { code: '9994', message: 'Không tìm thấy thông báo.' },
    };
    throw err;
  }
  const updated: RawMockNotificationItem = {
    ...mockNotifications[index],
    is_read: '1',
  };
  mockNotifications[index] = updated;
  return {
    code: '1000',
    message: 'Đã đánh dấu đã đọc.',
    data: { ...updated },
  };
}

export async function mockDeleteNotification(
  id: string,
): Promise<SlideApiEnvelope<{ id: string; deleted: boolean }>> {
  const index = mockNotifications.findIndex(item => item.id === id);
  if (index === -1) {
    const err = new Error('Không tìm thấy thông báo.');
    (err as Error & { response?: unknown }).response = {
      status: 404,
      data: { code: '9994', message: 'Không tìm thấy thông báo.' },
    };
    throw err;
  }
  mockNotifications.splice(index, 1);
  return {
    code: '1000',
    message: 'Đã xóa thông báo.',
    data: { id, deleted: true },
  };
}
