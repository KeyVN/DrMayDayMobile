import { apiClient } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { clearMediaMockStore } from '../../../src/features/media/api/mediaMock';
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

      const listed = await mediaRepository.listAttachments('mr-101');
      expect(listed).toHaveLength(1);
      expect(listed[0].attachment_id).toBe(attachment.id);

      await expect(
        mediaRepository.deleteMediaAttachment(attachment.id),
      ).resolves.toBeUndefined();
    });
  });

  describe('real API mode (USE_MOCK.media === false)', () => {
    it('posts multipart/form-data to /api/v1/attachments with query params', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);

      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: 1000,
          message: 'Created',
          data: {
            attachment_id: 99,
            record_id: 202,
            original_file_name: 'compressed.jpg',
            file_url: 'https://cdn.drmayday.vn/att-real-99.jpg',
            file_format: 'jpg',
            media_type: 'image',
            file_size_bytes: 12345,
            purpose_category: 'symptom',
            file_description: 'Ảnh triệu chứng',
          },
        },
      } as never);

      const result = await mediaRepository.uploadMedia({
        uri: 'file:///tmp/compressed.jpg',
        fileName: 'compressed.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 12345,
        params: {
          record_id: '202',
          purpose_category: 'symptom',
          file_description: 'Ảnh triệu chứng',
        },
      });

      expect(postSpy).toHaveBeenCalledTimes(1);
      const [url, body, config] = postSpy.mock.calls[0];
      expect(url).toBe('/api/v1/attachments');
      expect(body).toBeInstanceOf(FormData);
      expect(config?.params).toEqual({
        record_id: '202',
        purpose_category: 'symptom',
        file_description: 'Ảnh triệu chứng',
      });
      expect(config?.headers).toMatchObject({
        'Content-Type': 'multipart/form-data',
      });
      expect(result).toMatchObject({
        id: '99',
        attachment_id: '99',
        record_id: '202',
        original_file_name: 'compressed.jpg',
        file_url: 'https://cdn.drmayday.vn/att-real-99.jpg',
        file_format: 'jpg',
        media_type: 'image',
        file_size_bytes: 12345,
        size_bytes: 12345,
        purpose_category: 'symptom',
        category: 'symptom',
        file_description: 'Ảnh triệu chứng',
        description: 'Ảnh triệu chứng',
      });
    });

    it('calls GET list, GET by id, and DELETE on /api/v1/attachments', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);

      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            code: 1000,
            data: [
              {
                attachment_id: 55,
                record_id: 202,
                file_url: 'https://cdn.drmayday.vn/att-55.jpg',
              },
            ],
          },
        } as never)
        .mockResolvedValueOnce({
          data: {
            code: 1000,
            data: {
              attachment_id: 55,
              file_url: 'https://cdn.drmayday.vn/att-55.jpg',
            },
          },
        } as never);
      const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
        data: { code: 1000, data: null },
      } as never);

      const listed = await mediaRepository.listAttachments('202');
      expect(getSpy).toHaveBeenNthCalledWith(1, '/api/v1/attachments', {
        params: { record_id: '202' },
      });
      expect(listed).toHaveLength(1);
      expect(listed[0].id).toBe('55');

      const attachment = await mediaRepository.getMediaAttachment('55');
      expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v1/attachments/55');
      expect(attachment.id).toBe('55');

      await mediaRepository.deleteMediaAttachment('55');
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/attachments/55');
    });

    it('auto-resolves active record_id from /api/v1/medical-records before POST /api/v1/attachments', async () => {
      jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: 1000,
          data: {
            content: [{ record_id: 11, status: 'pending' }],
          },
        },
      } as never);
      const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
        data: {
          code: 1000,
          data: {
            attachment_id: 88,
            record_id: 11,
            file_url: 'https://cdn.drmayday.vn/att-88.jpg',
          },
        },
      } as never);

      const uploaded = await mediaRepository.uploadMedia({
        uri: 'file:///tmp/photo.jpg',
        fileName: 'photo.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 1234,
        params: { category: 'lesion' },
      });

      expect(getSpy).toHaveBeenCalledWith('/api/v1/medical-records', {
        params: { page: 1, size: 10 },
      });
      expect(postSpy).toHaveBeenCalledWith(
        '/api/v1/attachments',
        expect.anything(),
        expect.objectContaining({
          params: expect.objectContaining({
            record_id: '11',
          }),
        }),
      );
      expect(uploaded.id).toBe('88');
    });
  });
});
