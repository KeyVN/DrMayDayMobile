import {
  AuthorizationStatus,
  getMessaging,
  getToken,
} from '@react-native-firebase/messaging';
import {
  firebaseMessagingAdapter,
  hasFirebaseNativeConfig,
  parseRemoteMessageToDeepLinkTarget,
} from '../../../src/features/notifications/adapters/firebaseMessagingAdapter';
import {
  emitNoopNotificationOpened,
  emitNoopTokenRefresh,
  resetNoopMessagingAdapter,
  setNoopMessagingConfig,
} from '../../../src/features/notifications/adapters/noopMessagingAdapter';

const firebaseAppMock = require('@react-native-firebase/app');
const firebaseMessagingMock = require('@react-native-firebase/messaging');

describe('firebaseMessagingAdapter (EPIC-12b1)', () => {
  beforeEach(() => {
    resetNoopMessagingAdapter();
  });

  describe('fallback to noopMessagingAdapter when Firebase native config is absent', () => {
    it('reports hasFirebaseNativeConfig() === false and delegates permission, token, and listeners to noop', async () => {
      expect(hasFirebaseNativeConfig()).toBe(false);

      setNoopMessagingConfig({
        permissionGranted: true,
        token: 'noop-fallback-token',
        initialNotification: {
          type: 'lab_result',
          referenceId: 'lab-101',
        },
      });

      await expect(firebaseMessagingAdapter.requestPermission()).resolves.toBe(
        true,
      );
      await expect(firebaseMessagingAdapter.getToken()).resolves.toBe(
        'noop-fallback-token',
      );
      await expect(
        firebaseMessagingAdapter.getInitialNotification(),
      ).resolves.toEqual({
        type: 'lab_result',
        referenceId: 'lab-101',
      });

      const refreshedTokens: string[] = [];
      const unsubToken = firebaseMessagingAdapter.onTokenRefresh(token => {
        refreshedTokens.push(token);
      });
      emitNoopTokenRefresh('refreshed-noop-token');
      expect(refreshedTokens).toEqual(['refreshed-noop-token']);
      unsubToken();

      const openedTargets: Array<{
        type: string;
        referenceId?: string | null;
      }> = [];
      const unsubOpened = firebaseMessagingAdapter.onNotificationOpened(
        target => {
          openedTargets.push(target);
        },
      );
      emitNoopNotificationOpened({
        type: 'appointment',
        referenceId: 'appt-22',
      });
      expect(openedTargets).toEqual([
        { type: 'appointment', referenceId: 'appt-22' },
      ]);
      unsubOpened();

      expect(getMessaging).not.toHaveBeenCalled();
    });
  });

  describe('native Firebase mode when Firebase app is initialized', () => {
    beforeEach(() => {
      firebaseAppMock.__setMockFirebaseApps([{ name: '[DEFAULT]' }]);
    });

    it('requests permission for AUTHORIZED, PROVISIONAL, and DENIED statuses', async () => {
      expect(hasFirebaseNativeConfig()).toBe(true);

      firebaseMessagingMock.__setMockFirebaseMessagingState({
        permissionStatus: AuthorizationStatus.AUTHORIZED,
      });
      await expect(firebaseMessagingAdapter.requestPermission()).resolves.toBe(
        true,
      );

      firebaseMessagingMock.__setMockFirebaseMessagingState({
        permissionStatus: AuthorizationStatus.PROVISIONAL,
      });
      await expect(firebaseMessagingAdapter.requestPermission()).resolves.toBe(
        true,
      );

      firebaseMessagingMock.__setMockFirebaseMessagingState({
        permissionStatus: AuthorizationStatus.DENIED,
      });
      await expect(firebaseMessagingAdapter.requestPermission()).resolves.toBe(
        false,
      );
    });

    it('returns FCM token from native messaging and handles empty/error fallback', async () => {
      firebaseMessagingMock.__setMockFirebaseMessagingState({
        fcmToken: 'fcm-live-token-xyz',
      });
      await expect(firebaseMessagingAdapter.getToken()).resolves.toBe(
        'fcm-live-token-xyz',
      );

      firebaseMessagingMock.__setMockFirebaseMessagingState({
        fcmToken: '',
      });
      await expect(firebaseMessagingAdapter.getToken()).resolves.toBeNull();

      (getToken as jest.Mock).mockRejectedValueOnce(
        new Error('Native FCM unavailable'),
      );
      setNoopMessagingConfig({ token: 'safe-noop-token' });
      await expect(firebaseMessagingAdapter.getToken()).resolves.toBe(
        'safe-noop-token',
      );
    });

    it('parses cold-start getInitialNotification and background onNotificationOpenedApp', async () => {
      firebaseMessagingMock.__setMockFirebaseMessagingState({
        initialNotification: {
          data: {
            type: 'lab_result',
            reference_id: 'patient_lab:mr-77',
          },
        },
      });
      await expect(
        firebaseMessagingAdapter.getInitialNotification(),
      ).resolves.toEqual({
        type: 'lab_result',
        referenceId: 'patient_lab:mr-77',
      });

      const openedTargets: Array<{
        type: string;
        referenceId?: string | null;
      }> = [];
      const unsubscribe = firebaseMessagingAdapter.onNotificationOpened(
        target => {
          openedTargets.push(target);
        },
      );

      firebaseMessagingMock.__emitMockNotificationOpenedApp({
        data: {
          type: 'appointment',
          referenceId: 'doctor_case:mr-88',
        },
      });
      firebaseMessagingMock.__emitMockNotificationOpenedApp({
        data: {
          type: 'unknown_type',
          reference_id: 'ignored',
        },
      });

      expect(openedTargets).toEqual([
        { type: 'appointment', referenceId: 'doctor_case:mr-88' },
      ]);
      unsubscribe();
    });

    it('parseRemoteMessageToDeepLinkTarget handles missing/partial payloads safely', () => {
      expect(parseRemoteMessageToDeepLinkTarget(null)).toBeNull();
      expect(parseRemoteMessageToDeepLinkTarget({})).toBeNull();
      expect(
        parseRemoteMessageToDeepLinkTarget({
          data: { reference_id: 'uas7:today' },
        }),
      ).toEqual({
        type: 'general',
        referenceId: 'uas7:today',
      });
      expect(
        parseRemoteMessageToDeepLinkTarget({
          data: { type: 'general' },
        }),
      ).toEqual({
        type: 'general',
        referenceId: null,
      });
    });
  });
});
