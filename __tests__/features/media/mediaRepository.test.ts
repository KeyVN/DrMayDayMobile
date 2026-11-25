import { apiClient } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import {
  clearMediaMockStore,
} from '../../../src/features/media/api/mediaMock';
import { mediaRepository } from '../../../src/features/media/api/mediaRepository';

describe('mediaRepository', () => {
  beforeEach(() => {
    clearMediaMockStore();
    jest.restoreAllMocks();
  });

  describe('mock mode (USE_MOCK.media === true)', () => {
    it('uploads, retrieves, and deletes a MediaAttachment via mock adapter', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(true);
      const progressUpdates: number[] = [];

      const attachment = await mediaRepository.uploadMedia({
        uri: 'file:///tmp/lesion-1.jpg',
        fileName: 'lesion-1.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 2048,
        params: {
          medical_record_id: 'mr-101',
          question_id: 'q-5',
          media_type: 'lesion',
          category: 'peak',
          description: 'Mảng sẩn ở cẳng tay',
        },
        onProgress: pct => progressUpdates.push(pct),
      });

      expect(attachment.id).toBeTruthy();
      expect(attachment.file_url).toContain('lesion-1.jpg');
      expect(attachment.media_type).toBe('lesion');
      expect(attachment.category).toBe('peak');
      expect(progressUpdates[progressUpdates.length - 1]).toBe(100);

      const fetched = await mediaRepository.getMediaAttachment(attachment.id);
      expect(fetched.id).toBe(attachment.id);

      await expect(
        mediaRepository.deleteMediaAttachment(attachment.id),
      ).resolves.toBeUndefined();
    });
  });

  describe('real API mode (USE_MOCK.media === false)', () => {
    it('posts multipart/form-data to /api/v1/image-attachments/upload with optional metadata', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);

      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: 1001,
          message: 'Created',
          data: {
            id: 'att-real-99',
            file_url: 'https://cdn.drmayday.vn/att-real-99.jpg',
            media_type: 'question_answer',
          },
        },
      } as never);

      const result = await mediaRepository.uploadMedia({
        uri: 'file:///tmp/compressed.jpg',
        fileName: 'compressed.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 12345,
        params: {
          medical_record_id: 'mr-202',
          question_id: 'q-9',
          media_type: 'question_answer',
          category: 'symptom',
          description: 'Ảnh triệu chứng',
        },
      });

      expect(postSpy).toHaveBeenCalledTimes(1);
      const [url, body, config] = postSpy.mock.calls[0];
      expect(url).toBe('/api/v1/image-attachments/upload');
      expect(body).toBeInstanceOf(FormData);
      expect(config?.headers).toMatchObject({
        'Content-Type': 'multipart/form-data',
      });
      expect(result).toEqual({
        id: 'att-real-99',
        file_url: 'https://cdn.drmayday.vn/att-real-99.jpg',
        media_type: 'question_answer',
      });
    });

    it('calls GET (img03) and DELETE (img05) endpoints', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);

      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: 1000,
          data: {
            id: 'att-55',
            file_url: 'https://cdn.drmayday.vn/att-55.jpg',
          },
        },
      } as never);
      const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
        data: { code: 1000, data: null },
      } as never);

      const attachment = await mediaRepository.getMediaAttachment('att-55');
      expect(getSpy).toHaveBeenCalledWith('/api/v1/image-attachments/att-55');
      expect(attachment.id).toBe('att-55');

      await mediaRepository.deleteMediaAttachment('att-55');
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/image-attachments/att-55');
    });
  });
});
