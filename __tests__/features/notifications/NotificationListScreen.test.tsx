import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { navigationRef } from '../../../src/core/navigation/navigationRef';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { CommonActions } from '@react-navigation/native';
import { patientRecordRepository } from '../../../src/features/medical-record/api/patientRecordRepository';
import {
  resetMockNotificationsState,
  setMockNotifications,
} from '../../../src/features/notifications/api/notificationMock';
import { NotificationListScreen } from '../../../src/features/notifications/screens/NotificationListScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: false,
        networkMode: 'online',
      },
    },
  });
}

async function renderNotificationListScreen(pageSize = 20) {
  const client = createTestQueryClient();
  const utils = await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <NotificationListScreen pageSize={pageSize} />
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>,
  );
  return { ...utils, client };
}

describe('NotificationListScreen', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockNotificationsState();
    useSessionStore.setState({
      token: 'patient-token',
      role: 'PATIENT',
      user: { id: 'patient-1', role: 'PATIENT' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  it('renders notification list, unread badge, marks as read on tap, and navigates via deepLinkRouter', async () => {
    const { getByTestId, getByText, unmount, client } =
      await renderNotificationListScreen();

    await waitFor(() => {
      expect(getByTestId('notification-list-screen')).toBeTruthy();
      expect(getByText('2 chưa đọc')).toBeTruthy();
      expect(getByTestId('notification-item-notif-1')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('notification-item-notif-1'));

    await waitFor(() => {
      expect(getByText('1 chưa đọc')).toBeTruthy();
    });
    expect(navigationRef.dispatch).toHaveBeenCalledTimes(1);

    await unmount();
    client.clear();
  });

  it('deletes a notification via notif04', async () => {
    const { getByTestId, queryByTestId, unmount, client } =
      await renderNotificationListScreen();

    await waitFor(() => {
      expect(getByTestId('notification-delete-notif-1')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('notification-delete-notif-1'));

    await waitFor(() => {
      expect(queryByTestId('notification-item-notif-1')).toBeNull();
    });

    await unmount();
    client.clear();
  });

  it('supports pagination controls when total_pages > 1', async () => {
    const { getByTestId, getByText, unmount, client } =
      await renderNotificationListScreen(2);

    await waitFor(() => {
      expect(getByText('Trang 1/2')).toBeTruthy();
      expect(getByTestId('notification-item-notif-1')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('notification-next-page'));

    await waitFor(() => {
      expect(getByText('Trang 2/2')).toBeTruthy();
      expect(getByTestId('notification-item-notif-3')).toBeTruthy();
    });

    await unmount();
    client.clear();
  });

  it('enforces offline read-only mode (ADR-0004): shows OfflineBanner and disables delete', async () => {
    setMockNotifications([
      {
        id: 'cached-1',
        title: 'Thông báo đã lưu',
        body: 'Nội dung đọc ngoại tuyến',
        type: 'general',
        reference_id: 'uas7',
        is_read: '0',
        created_at: '2026-11-26T00:00:00Z',
      },
    ]);
    onlineManager.setOnline(false);

    const { getByTestId, unmount, client } =
      await renderNotificationListScreen();

    await waitFor(() => {
      expect(getByTestId('offline-banner')).toBeTruthy();
      expect(getByTestId('notification-item-cached-1')).toBeTruthy();
    });

    const deleteButton = getByTestId('notification-delete-cached-1');
    expect(
      deleteButton.props.accessibilityState?.disabled ??
        deleteButton.props.disabled,
    ).toBe(true);

    await unmount();
    client.clear();
  });

  it('renders V3 type StatusBadge and filters unread items with FilterChip', async () => {
    const { getByTestId, queryByTestId, unmount, client } =
      await renderNotificationListScreen();

    await waitFor(() => {
      expect(getByTestId('notification-type-badge-notif-1')).toBeTruthy();
      expect(getByTestId('notification-filter-unread')).toBeTruthy();
      expect(getByTestId('notification-item-notif-3')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('notification-filter-unread'));

    await waitFor(() => {
      expect(getByTestId('notification-item-notif-1')).toBeTruthy();
      expect(queryByTestId('notification-item-notif-3')).toBeNull();
    });

    await unmount();
    client.clear();
  });

  it('renders ListHeaderComponent and ListEmptyComponent inside FlatList when empty', async () => {
    setMockNotifications([]);
    const { getByTestId, unmount, client } =
      await renderNotificationListScreen();

    await waitFor(() => {
      expect(getByTestId('notification-flat-list')).toBeTruthy();
      expect(getByTestId('notification-filter-all')).toBeTruthy();
      expect(getByTestId('notification-state-empty')).toBeTruthy();
    });

    await unmount();
    client.clear();
  });

  it('filters prescription notifications and resolves active_record_id / exam_id before navigating', async () => {
    setMockNotifications([
      {
        id: 'notif-rx',
        title: 'Đơn thuốc mới',
        body: 'Bác sĩ đã kê đơn thuốc mới cho hồ sơ của bạn.',
        type: 'general',
        reference_id: 'rx:88',
        is_read: '0',
        created_at: '2026-11-26T10:00:00Z',
      },
      {
        id: 'notif-appt',
        title: 'Lịch hẹn khám',
        body: 'Bạn có lịch khám mới.',
        type: 'appointment',
        reference_id: '2',
        is_read: '0',
        created_at: '2026-11-26T09:00:00Z',
      },
    ]);

    jest.spyOn(patientRecordRepository, 'getMyMedicalRecords').mockResolvedValue({
      items: [
        {
          id: 'mr-active-55',
          patient_id: 'patient-1',
          template_id: 'tpl-1',
          status: 'in_progress',
          exam_id: '2',
          created_at: '2026-11-20T00:00:00Z',
        },
      ],
      page: 1,
      limit: 50,
      total_records: 1,
      total_pages: 1,
    });

    const { getByTestId, queryByTestId, unmount, client } =
      await renderNotificationListScreen();

    await waitFor(() => {
      expect(getByTestId('notification-filter-prescription')).toBeTruthy();
      expect(getByTestId('notification-item-notif-rx')).toBeTruthy();
      expect(getByTestId('notification-item-notif-appt')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('notification-filter-prescription'));
    await waitFor(() => {
      expect(getByTestId('notification-item-notif-rx')).toBeTruthy();
      expect(queryByTestId('notification-item-notif-appt')).toBeNull();
    });

    await fireEvent.press(getByTestId('notification-item-notif-rx'));
    await waitFor(() => {
      expect(navigationRef.dispatch).toHaveBeenCalledWith(
        CommonActions.navigate('PatientTabs', {
          screen: 'HomeRecords',
          params: {
            screen: 'PatientPrescription',
            params: { medicalRecordId: 'mr-active-55' },
          },
        }),
      );
    });

    await fireEvent.press(getByTestId('notification-filter-all'));
    await waitFor(() => {
      expect(getByTestId('notification-item-notif-appt')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('notification-item-notif-appt'));
    await waitFor(() => {
      expect(navigationRef.dispatch).toHaveBeenCalledWith(
        CommonActions.navigate('PatientTabs', {
          screen: 'HomeRecords',
          params: {
            screen: 'MedicalRecordDetail',
            params: { medicalRecordId: 'mr-active-55' },
          },
        }),
      );
    });

    await unmount();
    client.clear();
  });
});
