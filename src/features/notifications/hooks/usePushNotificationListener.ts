import { useEffect } from 'react';
import type { PushMessagingAdapter } from '../../../contracts/notification.contract';
import { messagingAdapter } from '../adapters/messagingAdapter';
import { deepLinkRouter } from '../services/deepLinkRouter';

export interface UsePushNotificationListenerOptions {
  adapter?: PushMessagingAdapter;
  enabled?: boolean;
}

/**
 * Listens for push notification opens (foreground/background + cold-start initial notification)
 * and routes via `deepLinkRouter.open()`. Ready to mount in `App.tsx` in Wave 4.
 */
export function usePushNotificationListener(
  options?: UsePushNotificationListenerOptions,
): void {
  const adapter = options?.adapter ?? messagingAdapter;
  const enabled = options?.enabled ?? true;

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    let isMounted = true;

    const unsubscribeOpened = adapter.onNotificationOpened(target => {
      deepLinkRouter.open(target);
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
    };
  }, [adapter, enabled]);
}
