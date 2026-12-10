import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { queryClient } from '../../../src/core/storage/QueryPersistProvider';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  emitNoopForegroundMessage,
  resetNoopMessagingAdapter,
} from '../../../src/features/notifications/adapters/noopMessagingAdapter';
import { NOTIFICATION_QUERY_KEYS } from '../../../src/features/notifications/api/notificationRepository';
import { ForegroundNotificationBanner } from '../../../src/features/notifications/components/ForegroundNotificationBanner';
import { usePushNotificationListener } from '../../../src/features/notifications/hooks/usePushNotificationListener';
import { deepLinkRouter } from '../../../src/features/notifications/services/deepLinkRouter';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function BannerListenerHarness({
  enabled = true,
  autoHideMs,
}: {
  enabled?: boolean;
  autoHideMs?: number;
}) {
  const { foregroundMessage, dismissForegroundMessage } =
    usePushNotificationListener({ enabled, autoHideMs });

  return (
    <ForegroundNotificationBanner
      message={foregroundMessage}
      onDismiss={dismissForegroundMessage}
    />
  );
}

async function renderHarness(props?: { enabled?: boolean; autoHideMs?: number }) {
  return render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <BannerListenerHarness
          enabled={props?.enabled}
          autoHideMs={props?.autoHideMs}
        />
      </ThemeProvider>
    </SafeAreaProvider>,
  );
}

describe('usePushNotificationListener & ForegroundNotificationBanner', () => {
  beforeEach(() => {
    resetNoopMessagingAdapter();
    jest.restoreAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('invalidates notification queries, displays banner on foreground push, and deep-links on tap', async () => {
    const invalidateSpy = jest
      .spyOn(queryClient, 'invalidateQueries')
      .mockResolvedValue(undefined);
    const openSpy = jest.spyOn(deepLinkRouter, 'open').mockReturnValue({
      ok: false,
      reason: 'NAVIGATION_NOT_READY',
      message: 'not ready',
    });

    const screen = await renderHarness();
    expect(screen.queryByTestId('foreground-notification-banner')).toBeNull();

    await act(async () => {
      emitNoopForegroundMessage({
        title: 'Kết quả xét nghiệm mới',
        body: 'Bác sĩ đã cập nhật kết quả IgE.',
        type: 'lab_result',
        referenceId: 'patient_lab:mr-55',
      });
    });

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: NOTIFICATION_QUERY_KEYS.all,
    });
    expect(screen.getByTestId('foreground-notification-banner')).toBeTruthy();
    expect(screen.getByText('Kết quả xét nghiệm mới')).toBeTruthy();
    expect(screen.getByText('Bác sĩ đã cập nhật kết quả IgE.')).toBeTruthy();

    await act(async () => {
      fireEvent.press(
        screen.getByTestId('foreground-notification-banner-press'),
      );
    });

    expect(openSpy).toHaveBeenCalledWith({
      type: 'lab_result',
      referenceId: 'patient_lab:mr-55',
    });
    expect(screen.queryByTestId('foreground-notification-banner')).toBeNull();

    await screen.unmount();
  });

  it('dismisses banner without navigating when dismiss button is pressed', async () => {
    jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);
    const openSpy = jest.spyOn(deepLinkRouter, 'open');

    const screen = await renderHarness();

    await act(async () => {
      emitNoopForegroundMessage({
        title: 'Lịch hẹn sắp tới',
        body: 'Bạn có lịch tái khám vào 09:00.',
        type: 'appointment',
        referenceId: 'mr-12',
      });
    });

    expect(screen.getByTestId('foreground-notification-banner')).toBeTruthy();

    await act(async () => {
      fireEvent.press(
        screen.getByTestId('foreground-notification-banner-dismiss'),
      );
    });

    expect(openSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('foreground-notification-banner')).toBeNull();

    await screen.unmount();
  });

  it('auto-hides foreground banner after configured duration', async () => {
    jest.useFakeTimers();
    jest.spyOn(queryClient, 'invalidateQueries').mockResolvedValue(undefined);

    const screen = await renderHarness({ autoHideMs: 3000 });

    await act(async () => {
      emitNoopForegroundMessage({
        title: 'Tự động ẩn',
        body: 'Banner sẽ đóng sau 3 giây.',
        type: 'general',
      });
    });

    expect(screen.getByTestId('foreground-notification-banner')).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(3000);
    });

    expect(screen.queryByTestId('foreground-notification-banner')).toBeNull();

    await screen.unmount();
  });

  it('does not display banner or invalidate queries when disabled', async () => {
    const invalidateSpy = jest
      .spyOn(queryClient, 'invalidateQueries')
      .mockResolvedValue(undefined);

    const screen = await renderHarness({ enabled: false });

    await act(async () => {
      emitNoopForegroundMessage({
        title: 'Ignored',
        body: 'Disabled listener',
        type: 'general',
      });
    });

    expect(invalidateSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('foreground-notification-banner')).toBeNull();

    await screen.unmount();
  });
});
