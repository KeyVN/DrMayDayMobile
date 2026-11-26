import type { PushMessagingAdapter } from '../../../contracts/notification.contract';
import {
  firebaseMessagingAdapter,
  hasFirebaseNativeConfig,
} from './firebaseMessagingAdapter';
import { noopMessagingAdapter } from './noopMessagingAdapter';

/**
 * Single swap point for push messaging adapter.
 * Wave 4 (EPIC-12b1) uses `firebaseMessagingAdapter` when native Firebase config
 * is present, falling back safely to `noopMessagingAdapter` when absent.
 */
export const messagingAdapter: PushMessagingAdapter = hasFirebaseNativeConfig()
  ? firebaseMessagingAdapter
  : noopMessagingAdapter;

export default messagingAdapter;
