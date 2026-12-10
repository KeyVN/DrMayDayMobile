import type {
  DeepLinkTarget,
  ForegroundPushMessage,
  PushMessagingAdapter,
} from '../../../contracts/notification.contract';

const DEFAULT_MOCK_TOKEN = 'mock-fcm-token-noop';

const tokenRefreshListeners = new Set<(token: string) => void>();
const notificationOpenedListeners = new Set<(target: DeepLinkTarget) => void>();
const foregroundMessageListeners = new Set<
  (message: ForegroundPushMessage) => void
>();

let mockPermissionGranted = true;
let mockToken: string | null = DEFAULT_MOCK_TOKEN;
let mockInitialNotification: DeepLinkTarget | null = null;

/**
 * No-op / safe mock implementation of PushMessagingAdapter for Waves 0-3.
 * Does not import or depend on any native Firebase SDK.
 */
export const noopMessagingAdapter: PushMessagingAdapter = {
  async requestPermission(): Promise<boolean> {
    return mockPermissionGranted;
  },

  async getToken(): Promise<string | null> {
    return mockToken;
  },

  onTokenRefresh(listener: (token: string) => void): () => void {
    tokenRefreshListeners.add(listener);
    return () => {
      tokenRefreshListeners.delete(listener);
    };
  },

  onNotificationOpened(listener: (target: DeepLinkTarget) => void): () => void {
    notificationOpenedListeners.add(listener);
    return () => {
      notificationOpenedListeners.delete(listener);
    };
  },

  onForegroundMessage(
    listener: (message: ForegroundPushMessage) => void,
  ): () => void {
    foregroundMessageListeners.add(listener);
    return () => {
      foregroundMessageListeners.delete(listener);
    };
  },

  async getInitialNotification(): Promise<DeepLinkTarget | null> {
    const initial = mockInitialNotification;
    mockInitialNotification = null;
    return initial;
  },
};

export function setNoopMessagingConfig(config: {
  permissionGranted?: boolean;
  token?: string | null;
  initialNotification?: DeepLinkTarget | null;
}): void {
  if (config.permissionGranted !== undefined) {
    mockPermissionGranted = config.permissionGranted;
  }
  if (config.token !== undefined) {
    mockToken = config.token;
  }
  if (config.initialNotification !== undefined) {
    mockInitialNotification = config.initialNotification;
  }
}

export function emitNoopTokenRefresh(token: string): void {
  tokenRefreshListeners.forEach(listener => listener(token));
}

export function emitNoopNotificationOpened(target: DeepLinkTarget): void {
  notificationOpenedListeners.forEach(listener => listener(target));
}

export function emitNoopForegroundMessage(
  message: ForegroundPushMessage,
): void {
  foregroundMessageListeners.forEach(listener => listener(message));
}

export function resetNoopMessagingAdapter(): void {
  mockPermissionGranted = true;
  mockToken = DEFAULT_MOCK_TOKEN;
  mockInitialNotification = null;
  tokenRefreshListeners.clear();
  notificationOpenedListeners.clear();
  foregroundMessageListeners.clear();
}
