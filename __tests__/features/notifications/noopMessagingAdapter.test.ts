import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import { messagingAdapter } from '../../../src/features/notifications/adapters/messagingAdapter';
import {
  emitNoopForegroundMessage,
  emitNoopNotificationOpened,
  emitNoopTokenRefresh,
  noopMessagingAdapter,
  resetNoopMessagingAdapter,
  setNoopMessagingConfig,
} from '../../../src/features/notifications/adapters/noopMessagingAdapter';
import { usePushNotificationListener } from '../../../src/features/notifications/hooks/usePushNotificationListener';
import { deepLinkRouter } from '../../../src/features/notifications/services/deepLinkRouter';

function ListenerHarness({ enabled = true }: { enabled?: boolean }) {
  usePushNotificationListener({ enabled });
  return null;
}

describe('noopMessagingAdapter & usePushNotificationListener', () => {
  beforeEach(() => {
    resetNoopMessagingAdapter();
    jest.restoreAllMocks();
  });

  it('implements PushMessagingAdapter safely without native Firebase SDK', async () => {
    expect(messagingAdapter).toBe(noopMessagingAdapter);
    await expect(messagingAdapter.requestPermission()).resolves.toBe(true);
    await expect(messagingAdapter.getToken()).resolves.toBe('mock-fcm-token-noop');

    const tokenListener = jest.fn();
    const unsubToken = messagingAdapter.onTokenRefresh(tokenListener);
    emitNoopTokenRefresh('refreshed-token-1');
    expect(tokenListener).toHaveBeenCalledWith('refreshed-token-1');
    unsubToken();
    emitNoopTokenRefresh('refreshed-token-2');
    expect(tokenListener).toHaveBeenCalledTimes(1);

    setNoopMessagingConfig({
      permissionGranted: false,
      token: null,
      initialNotification: { type: 'lab_result', referenceId: 'medrec-9' },
    });
    await expect(messagingAdapter.requestPermission()).resolves.toBe(false);
    await expect(messagingAdapter.getToken()).resolves.toBeNull();
    await expect(messagingAdapter.getInitialNotification()).resolves.toEqual({
      type: 'lab_result',
      referenceId: 'medrec-9',
    });
    await expect(messagingAdapter.getInitialNotification()).resolves.toBeNull();

    const foregroundListener = jest.fn();
    const unsubForeground =
      messagingAdapter.onForegroundMessage(foregroundListener);
    emitNoopForegroundMessage({
      title: 'Thông báo mới',
      body: 'Kết quả xét nghiệm đã sẵn sàng',
      type: 'lab_result',
      referenceId: 'mr-45',
    });
    expect(foregroundListener).toHaveBeenCalledWith({
      title: 'Thông báo mới',
      body: 'Kết quả xét nghiệm đã sẵn sàng',
      type: 'lab_result',
      referenceId: 'mr-45',
    });
    unsubForeground();
    emitNoopForegroundMessage({
      title: 'Bỏ qua',
      body: 'Đã hủy đăng ký',
      type: 'general',
    });
    expect(foregroundListener).toHaveBeenCalledTimes(1);
  });

  it('usePushNotificationListener routes initial and opened notifications via deepLinkRouter', async () => {
    const openSpy = jest.spyOn(deepLinkRouter, 'open').mockReturnValue({
      ok: false,
      reason: 'NAVIGATION_NOT_READY',
      message: 'not ready',
    });

    setNoopMessagingConfig({
      initialNotification: { type: 'appointment', referenceId: 'medrec-11' },
    });

    const screen = await render(React.createElement(ListenerHarness));

    await waitFor(() => {
      expect(openSpy).toHaveBeenCalledWith({
        type: 'appointment',
        referenceId: 'medrec-11',
      });
    });

    emitNoopNotificationOpened({ type: 'general', referenceId: 'uas7' });
    expect(openSpy).toHaveBeenCalledWith({
      type: 'general',
      referenceId: 'uas7',
    });

    await screen.unmount();

    emitNoopNotificationOpened({ type: 'lab_result', referenceId: 'medrec-22' });
    expect(openSpy).toHaveBeenCalledTimes(2);
  });

  it('does not subscribe when disabled', async () => {
    const openSpy = jest.spyOn(deepLinkRouter, 'open');
    setNoopMessagingConfig({
      initialNotification: { type: 'appointment', referenceId: 'medrec-11' },
    });

    const screen = await render(
      React.createElement(ListenerHarness, { enabled: false }),
    );
    emitNoopNotificationOpened({ type: 'general', referenceId: 'uas7' });
    expect(openSpy).not.toHaveBeenCalled();
    screen.unmount();
  });
});
