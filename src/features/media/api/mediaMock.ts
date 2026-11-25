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
 * Mock adapter for SLIDE 8 (`img01`: POST /api/v1/image-attachments/upload).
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

  const attachment: MediaAttachment = {
    id,
    file_url: `https://mock.drmayday.local/media/${id}/${encodedName}`,
    media_type: input.params?.media_type ?? 'image',
    category: input.params?.category,
    description: input.params?.description ?? null,
    size_bytes: input.sizeBytes,
    mime_type: input.mimeType,
    created_at: new Date().toISOString(),
  };

  mockAttachmentStore.set(id, attachment);
  input.onProgress?.(100);
  return attachment;
}

/**
 * Mock adapter for SLIDE 8 (`img03`: GET /api/v1/image-attachments/:id).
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
 * Mock adapter for SLIDE 8 (`img05`: DELETE /api/v1/image-attachments/:id).
 */
export async function deleteMediaAttachmentMock(
  attachmentId: string,
): Promise<void> {
  mockAttachmentStore.delete(attachmentId);
}
