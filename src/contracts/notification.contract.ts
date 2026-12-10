export type DeviceType = 'android' | 'ios';

export interface DeviceTokenPayload {
  fcm_token: string;
  device_type: DeviceType;
}

export type NotificationType = 'appointment' | 'lab_result' | 'general';

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: NotificationType;
  reference_id?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface DeepLinkTarget {
  type: NotificationType;
  referenceId?: string | null;
}

export interface ForegroundPushMessage {
  title: string;
  body: string;
  type: NotificationType;
  referenceId?: string | null;
}

/**
 * Adapter seam for push notifications (No-op/Mock in Waves 0-3, FCM in Wave 4).
 */
export interface PushMessagingAdapter {
  requestPermission(): Promise<boolean>;
  getToken(): Promise<string | null>;
  onTokenRefresh(listener: (token: string) => void): () => void;
  onNotificationOpened(listener: (target: DeepLinkTarget) => void): () => void;
  onForegroundMessage(
    listener: (message: ForegroundPushMessage) => void,
  ): () => void;
  getInitialNotification(): Promise<DeepLinkTarget | null>;
}
