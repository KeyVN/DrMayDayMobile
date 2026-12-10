import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ForegroundPushMessage,
  PushMessagingAdapter,
} from '../../../contracts/notification.contract';
import { queryClient } from '../../../core/storage/QueryPersistProvider';
import { messagingAdapter } from '../adapters/messagingAdapter';
import { NOTIFICATION_QUERY_KEYS } from '../api/notificationRepository';
import { deepLinkRouter } from '../services/deepLinkRouter';

export const DEFAULT_FOREGROUND_BANNER_DURATION_MS = 5000;

export interface UsePushNotificationListenerOptions {
  adapter?: PushMessagingAdapter;
  enabled?: boolean;
  autoHideMs?: number;
}

export interface UsePushNotificationListenerResult {
  foregroundMessage: ForegroundPushMessage | null;
  dismissForegroundMessage: () => void;
}

interface ActiveBannerState {
  id: number;
  message: ForegroundPushMessage;
}

/**
 * Listens for push notification opens (background + cold-start) and foreground
 * FCM messages (`onMessage`). Invalidates notification queries and exposes
 * transient banner state for root UI presentation.
 */
export function usePushNotificationListener(
  options?: UsePushNotificationListenerOptions,
): UsePushNotificationListenerResult {
  const adapter = options?.adapter ?? messagingAdapter;
  const enabled = options?.enabled ?? true;
  const autoHideMs =
    options?.autoHideMs ?? DEFAULT_FOREGROUND_BANNER_DURATION_MS;

  const [bannerState, setBannerState] = useState<ActiveBannerState | null>(
    null,
  );
  const seqRef = useRef(0);

  const dismissForegroundMessage = useCallback(() => {
    setBannerState(null);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setBannerState(null);
      return undefined;
    }

    let isMounted = true;

    const unsubscribeOpened = adapter.onNotificationOpened(target => {
      deepLinkRouter.open(target);
    });

    const unsubscribeForeground = adapter.onForegroundMessage(message => {
      if (!isMounted) {
        return;
      }
      queryClient
        .invalidateQueries({
          queryKey: NOTIFICATION_QUERY_KEYS.all,
        })
        .catch(() => {
          // Ignore query invalidation errors on foreground message
        });
      seqRef.current += 1;
      setBannerState({ id: seqRef.current, message });
    });

    adapter
      .getInitialNotification()
      .then(initialTarget => {
        if (isMounted && initialTarget) {
          deepLinkRouter.open(initialTarget);
        }
      })
      .catch(() => {
        // Ignore initial notification read errors so app startup is never blocked
      });

    return () => {
      isMounted = false;
      unsubscribeOpened();
      unsubscribeForeground();
    };
  }, [adapter, enabled]);

  useEffect(() => {
    if (!bannerState || autoHideMs <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setBannerState(null);
    }, autoHideMs);

    return () => {
      clearTimeout(timer);
    };
  }, [bannerState, autoHideMs]);

  return {
    foregroundMessage: bannerState?.message ?? null,
    dismissForegroundMessage,
  };
}
