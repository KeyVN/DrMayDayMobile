import type { MediaUploadParams } from '../../../contracts/media.contract';

export interface PendingLocalUploadEntry {
  localId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  params?: MediaUploadParams;
}

const pendingUploads = new Map<string, PendingLocalUploadEntry>();

/**
 * Registers a validated & compressed local photo to be uploaded automatically
 * once a Medical Record is created (`POST /api/v1/attachments?record_id=...`).
 */
export function registerPendingLocalUpload(
  entry: PendingLocalUploadEntry,
): void {
  pendingUploads.set(entry.localId, { ...entry });
}

export function removePendingLocalUpload(localId: string): void {
  pendingUploads.delete(localId);
}

export function listPendingLocalUploads(): PendingLocalUploadEntry[] {
  return Array.from(pendingUploads.values()).map(entry => ({ ...entry }));
}

export function clearPendingLocalUploads(): void {
  pendingUploads.clear();
}
