import { getApps } from '@react-native-firebase/app';
import {
  AuthorizationStatus,
  getInitialNotification,
  getMessaging,
  getToken,
  onNotificationOpenedApp,
  onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';
import type {
  DeepLinkTarget,
  NotificationType,
  PushMessagingAdapter,
} from '../../../contracts/notification.contract';
import { noopMessagingAdapter } from './noopMessagingAdapter';

export interface FirebaseRemoteMessageLike {
  data?: Record<string, unknown>;
}

const VALID_NOTIFICATION_TYPES = new Set<NotificationType>([
  'appointment',
  'lab_result',
  'general',
]);

/**
 * Checks whether native Firebase app has been configured
 * (i.e. `google-services.json` on Android or `GoogleService-Info.plist` on iOS).
 */
export function hasFirebaseNativeConfig(): boolean {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

export function parseRemoteMessageToDeepLinkTarget(
  remoteMessage: FirebaseRemoteMessageLike | null | undefined,
): DeepLinkTarget | null {
  const data = remoteMessage?.data;
  if (!data || typeof data !== 'object') {
    return null;
  }

  const rawReferenceId =
    typeof data.reference_id === 'string'
      ? data.reference_id
      : typeof data.referenceId === 'string'
      ? data.referenceId
      : null;
  const referenceId =
    rawReferenceId && rawReferenceId.trim().length > 0
      ? rawReferenceId.trim()
      : null;

  const rawType = typeof data.type === 'string' ? data.type.trim() : '';
  if (VALID_NOTIFICATION_TYPES.has(rawType as NotificationType)) {
    return {
      type: rawType as NotificationType,
      referenceId,
    };
  }

  if (rawType.length === 0 && referenceId !== null) {
    return {
      type: 'general',
      referenceId,
    };
  }

  return null;
}

/**
 * Firebase Cloud Messaging implementation of `PushMessagingAdapter`.
 * Falls back safely to `noopMessagingAdapter` when Firebase native config is absent.
 */
export const firebaseMessagingAdapter: PushMessagingAdapter = {
  async requestPermission(): Promise<boolean> {
    if (!hasFirebaseNativeConfig()) {
      return noopMessagingAdapter.requestPermission();
    }

    try {
      const authStatus = await requestPermission(getMessaging());
      return (
        authStatus === AuthorizationStatus.AUTHORIZED ||
        authStatus === AuthorizationStatus.PROVISIONAL
      );
    } catch {
      return noopMessagingAdapter.requestPermission();
    }
  },

  async getToken(): Promise<string | null> {
    if (!hasFirebaseNativeConfig()) {
      return noopMessagingAdapter.getToken();
    }

    try {
      const token = await getToken(getMessaging());
      return token && token.trim().length > 0 ? token : null;
    } catch {
      return noopMessagingAdapter.getToken();
    }
  },

  onTokenRefresh(listener: (token: string) => void): () => void {
    if (!hasFirebaseNativeConfig()) {
      return noopMessagingAdapter.onTokenRefresh(listener);
    }

    try {
      return onTokenRefresh(getMessaging(), listener);
    } catch {
      return noopMessagingAdapter.onTokenRefresh(listener);
    }
  },

  onNotificationOpened(listener: (target: DeepLinkTarget) => void): () => void {
    if (!hasFirebaseNativeConfig()) {
      return noopMessagingAdapter.onNotificationOpened(listener);
    }

    try {
      return onNotificationOpenedApp(getMessaging(), remoteMessage => {
        const target = parseRemoteMessageToDeepLinkTarget(remoteMessage);
        if (target) {
          listener(target);
        }
      });
    } catch {
      return noopMessagingAdapter.onNotificationOpened(listener);
    }
  },

  async getInitialNotification(): Promise<DeepLinkTarget | null> {
    if (!hasFirebaseNativeConfig()) {
      return noopMessagingAdapter.getInitialNotification();
    }

    try {
      const remoteMessage = await getInitialNotification(getMessaging());
      return parseRemoteMessageToDeepLinkTarget(remoteMessage);
    } catch {
      return noopMessagingAdapter.getInitialNotification();
    }
  },
};
