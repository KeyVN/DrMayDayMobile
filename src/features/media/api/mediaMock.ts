import type {
  MediaAttachment,
  MediaUploadParams,
} from '../../../contracts/media.contract';

export interface MockUploadMediaInput {
  uri: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  params?: MediaUploadParams;
  onProgress?: (progressPercent: number) => void;
}

let mockCounter = 0;
const mockAttachmentStore = new Map<string, MediaAttachment>();

export function clearMediaMockStore(): void {
  mockCounter = 0;
  mockAttachmentStore.clear();
}

/**
 * Mock adapter for POST /api/v1/attachments.
 */
export async function uploadMediaMock(
  input: MockUploadMediaInput,
): Promise<MediaAttachment> {
  input.onProgress?.(25);
  await Promise.resolve();
  input.onProgress?.(75);
  await Promise.resolve();

  mockCounter += 1;
  const id = `att-mock-${mockCounter}`;
  const encodedName = encodeURIComponent(input.fileName);
  const recordId = input.params?.record_id ?? input.params?.medical_record_id;
  const purposeCategory =
    input.params?.purpose_category ?? input.params?.category;
  const fileDescription =
    input.params?.file_description ?? input.params?.description ?? null;

  const attachment: MediaAttachment = {
    id,
    attachment_id: id,
    ...(recordId !== undefined ? { record_id: recordId } : {}),
    original_file_name: input.fileName,
    file_url: `https://mock.drmayday.local/media/${id}/${encodedName}`,
    media_type: input.params?.media_type ?? 'image',
    ...(purposeCategory !== undefined
      ? { purpose_category: purposeCategory, category: purposeCategory }
      : {}),
    file_description: fileDescription,
    description: fileDescription,
    file_size_bytes: input.sizeBytes,
    size_bytes: input.sizeBytes,
    mime_type: input.mimeType,
    created_at: new Date().toISOString(),
  };

  mockAttachmentStore.set(id, attachment);
  input.onProgress?.(100);
  return attachment;
}

/**
 * Mock adapter for GET /api/v1/attachments?record_id=.
 */
export async function listAttachmentsMock(
  recordId?: string,
): Promise<MediaAttachment[]> {
  const all = Array.from(mockAttachmentStore.values());
  if (!recordId) {
    return all;
  }
  return all.filter(item => item.record_id === recordId);
}

/**
 * Mock adapter for GET /api/v1/attachments/:attachment_id.
 */
export async function getMediaAttachmentMock(
  attachmentId: string,
): Promise<MediaAttachment> {
  const found = mockAttachmentStore.get(attachmentId);
  if (!found) {
    throw new Error(`Không tìm thấy tệp đính kèm (${attachmentId}).`);
  }
  return found;
}

/**
 * Mock adapter for DELETE /api/v1/attachments/:attachment_id.
 */
export async function deleteMediaAttachmentMock(
  attachmentId: string,
): Promise<void> {
  mockAttachmentStore.delete(attachmentId);
}
