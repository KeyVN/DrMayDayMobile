export type DeviceType = 'android' | 'ios';

export interface SetDevTokenRequest {
  fcm_token: string;
  device_type: DeviceType;
}

export type DeviceTokenPayload = SetDevTokenRequest;

export interface FcmTokenResponse {
  id?: number | string;
  user_id?: number | string;
  fcm_token: string;
  device_type: DeviceType;
  created_at?: string | null;
  updated_at?: string | null;
}

export type NotificationType = 'appointment' | 'lab_result' | 'general';

export interface NotificationResponse {
  id: string;
  user_id?: number | string;
  title: string;
  body: string;
  type: NotificationType;
  avatar?: string | null;
  reference_id?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
  updated_at?: string | null;
}

export interface NotificationItem {
  id: string;
  user_id?: number | string;
  title: string;
  body: string;
  type: NotificationType;
  avatar?: string | null;
  reference_id?: string | null;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
  updated_at?: string | null;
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
