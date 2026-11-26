import type { PushMessagingAdapter } from '../../../contracts/notification.contract';
import { noopMessagingAdapter } from './noopMessagingAdapter';

/**
 * Single swap point for push messaging adapter.
 * Waves 0-3 use `noopMessagingAdapter`; Wave 4 (EPIC-12b1) swaps in `firebaseMessagingAdapter`.
 */
export const messagingAdapter: PushMessagingAdapter = noopMessagingAdapter;

export default messagingAdapter;
