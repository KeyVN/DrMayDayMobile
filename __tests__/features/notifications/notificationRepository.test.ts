import { onlineManager } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import {
  getRegisteredMockDeviceTokens,
  resetMockNotificationsState,
  setMockNotifications,
} from '../../../src/features/notifications/api/notificationMock';
import {
  deleteNotification,
  getNotifications,
  markNotificationAsRead,
  registerDeviceToken,
} from '../../../src/features/notifications/api/notificationRepository';

describe('notificationRepository', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockNotificationsState();
    jest.restoreAllMocks();
  });

  it('notif01 coerces is_read from "0" and "1" to boolean and paginates results', async () => {
    setMockNotifications([
      {
        id: 'n1',
        title: 'T1',
        body: 'B1',
        type: 'lab_result',
        reference_id: 'm1',
        is_read: '0',
        created_at: '2026-11-26T08:00:00Z',
      },
      {
        id: 'n2',
        title: 'T2',
        body: 'B2',
        type: 'appointment',
        reference_id: 'm2',
        is_read: '1',
        created_at: '2026-11-26T09:00:00Z',
      },
      {
        id: 'n3',
        title: 'T3',
        body: 'B3',
        type: 'general',
        reference_id: null,
        is_read: '0',
        created_at: '2026-11-26T10:00:00Z',
      },
    ]);

    const page1 = await getNotifications({ page: 1, limit: 2 });
    expect(page1.page).toBe(1);
    expect(page1.limit).toBe(2);
    expect(page1.total_records).toBe(3);
    expect(page1.total_pages).toBe(2);
    expect(page1.items).toHaveLength(2);
    expect(page1.items[0].is_read).toBe(false);
    expect(page1.items[1].is_read).toBe(true);

    const page2 = await getNotifications({ page: 2, limit: 2 });
    expect(page2.items).toHaveLength(1);
    expect(page2.items[0].id).toBe('n3');
    expect(page2.items[0].is_read).toBe(false);
  });

  it('notif02 marks notification as read and blocks when offline', async () => {
    const updated = await markNotificationAsRead('notif-1');
    expect(updated.id).toBe('notif-1');
    expect(updated.is_read).toBe(true);

    const list = await getNotifications({ page: 1, limit: 10 });
    expect(list.items.find(i => i.id === 'notif-1')?.is_read).toBe(true);

    onlineManager.setOnline(false);
    await expect(markNotificationAsRead('notif-2')).rejects.toThrow(ApiError);
  });

  it('notif04 deletes notification and blocks when offline', async () => {
    const res = await deleteNotification('notif-1');
    expect(res).toEqual({ id: 'notif-1', deleted: true });

    const list = await getNotifications({ page: 1, limit: 10 });
    expect(list.items.some(i => i.id === 'notif-1')).toBe(false);

    onlineManager.setOnline(false);
    await expect(deleteNotification('notif-2')).rejects.toThrow(ApiError);
  });

  it('token01 registers fcm_token with device_type android/ios and validates payload', async () => {
    const androidRes = await registerDeviceToken({
      fcm_token: 'fcm-android-123',
      device_type: 'android',
    });
    expect(androidRes).toEqual({
      fcm_token: 'fcm-android-123',
      device_type: 'android',
    });

    const iosRes = await registerDeviceToken({
      fcm_token: 'fcm-ios-456',
      device_type: 'ios',
    });
    expect(iosRes).toEqual({
      fcm_token: 'fcm-ios-456',
      device_type: 'ios',
    });

    expect(getRegisteredMockDeviceTokens()).toHaveLength(2);

    await expect(
      registerDeviceToken({
        fcm_token: '   ',
        device_type: 'android',
      }),
    ).rejects.toThrow();

    onlineManager.setOnline(false);
    await expect(
      registerDeviceToken({
        fcm_token: 'fcm-offline',
        device_type: 'ios',
      }),
    ).rejects.toThrow(ApiError);
  });

  it('calls real apiClient endpoints when useMock is false', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: { fcm_token: 'real-tok', device_type: 'ios' },
      },
    });
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          items: [
            {
              id: 42,
              title: 'Real',
              body: 'Body',
              type: 'general',
              reference_id: null,
              is_read: '0',
              created_at: '2026-11-26T00:00:00Z',
            },
          ],
          page: '1',
          limit: '10',
          total_records: '1',
          total_pages: '1',
        },
      },
    });

    const tokenRes = await registerDeviceToken(
      { fcm_token: 'real-tok', device_type: 'ios' },
      { useMock: false },
    );
    expect(postSpy).toHaveBeenCalledWith('/api/v1/notifications/token', {
      fcm_token: 'real-tok',
      device_type: 'ios',
    });
    expect(tokenRes.device_type).toBe('ios');

    const listRes = await getNotifications({ page: 1, limit: 10 }, { useMock: false });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/notifications', {
      params: { page: 1, page_size: 10 },
    });
    expect(listRes.items[0].id).toBe('42');
    expect(listRes.items[0].is_read).toBe(false);
  });
});
