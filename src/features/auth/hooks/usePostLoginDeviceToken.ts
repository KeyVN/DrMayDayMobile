import { useCallback } from 'react';
import { Platform } from 'react-native';
import type {
  DeviceType,
  PushMessagingAdapter,
} from '../../../contracts/notification.contract';
import { messagingAdapter } from '../../notifications/adapters/messagingAdapter';
import { registerDeviceToken } from '../../notifications/api/notificationRepository';

export type PostLoginTokenResult =
  | {
      registered: true;
      token: string;
      deviceType: DeviceType;
    }
  | {
      registered: false;
      reason: 'PERMISSION_DENIED' | 'NO_TOKEN' | 'ERROR';
    };

export interface UsePostLoginDeviceTokenOptions {
  adapter?: PushMessagingAdapter;
  useMock?: boolean;
}

export function resolveDeviceType(): DeviceType {
  return Platform.OS === 'ios' ? 'ios' : 'android';
}

/**
 * Requests notification permission, fetches FCM token, and registers `token01`
 * after login succeeds. Never throws so missing Firebase config or permission
 * denial cannot break the login flow.
 */
export async function registerPostLoginDeviceToken(
  options?: UsePostLoginDeviceTokenOptions,
): Promise<PostLoginTokenResult> {
  const adapter = options?.adapter ?? messagingAdapter;
  const deviceType = resolveDeviceType();

  try {
    const granted = await adapter.requestPermission();
    if (!granted) {
      return { registered: false, reason: 'PERMISSION_DENIED' };
    }

    const token = await adapter.getToken();
    if (!token || token.trim().length === 0) {
      return { registered: false, reason: 'NO_TOKEN' };
    }

    await registerDeviceToken(
      {
        fcm_token: token.trim(),
        device_type: deviceType,
      },
      options?.useMock !== undefined ? { useMock: options.useMock } : undefined,
    );

    return {
      registered: true,
      token: token.trim(),
      deviceType,
    };
  } catch {
    return { registered: false, reason: 'ERROR' };
  }
}

/**
 * Hook returning a safe post-login `token01` registration callback for `LoginScreen`.
 */
export function usePostLoginDeviceToken(
  options?: UsePostLoginDeviceTokenOptions,
) {
  const adapter = options?.adapter;
  const useMock = options?.useMock;

  const registerDeviceTokenAfterLogin = useCallback(async () => {
    return registerPostLoginDeviceToken({ adapter, useMock });
  }, [adapter, useMock]);

  return { registerDeviceTokenAfterLogin };
}
