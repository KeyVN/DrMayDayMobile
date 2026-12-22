import {
  MEDIA_UPLOAD_CONSTRAINTS,
  type MediaAttachment,
} from '../../../src/contracts/media.contract';
import type { UploadMediaInput } from '../../../src/features/media/api/mediaRepository';
import type { MediaFileInput } from '../../../src/features/media/services/imageValidator';
import { MediaUploadQueue } from '../../../src/features/media/services/mediaUploadQueue';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason?: unknown) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeFile(
  index: number,
  overrides: Partial<MediaFileInput> = {},
): MediaFileInput {
  return {
    uri: `file:///tmp/photo-${index}.jpg`,
    fileName: `photo-${index}.jpg`,
    mimeType: 'image/jpeg',
    sizeBytes: 512 * 1024,
    ...overrides,
  };
}

describe('MediaUploadQueue', () => {
  it('validates file MIME type (1003) and file size <= 10MB (1006) before enqueuing', async () => {
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => ({
        id: `att-${input.fileName}`,
        file_url: `https://cdn.example.com/${input.fileName}`,
      }),
    );

    const queue = new MediaUploadQueue({
      compressor: async uri => uri,
      uploader,
    });

    const result = queue.enqueue([
      makeFile(1, { fileName: 'valid.jpg' }),
      makeFile(2, { fileName: 'doc.pdf', mimeType: 'application/pdf' }),
      makeFile(3, {
        fileName: 'oversize.png',
        mimeType: 'image/png',
        sizeBytes: MEDIA_UPLOAD_CONSTRAINTS.MAX_FILE_SIZE_BYTES + 10,
      }),
    ]);

    expect(result.accepted).toHaveLength(1);
    expect(result.rejected).toHaveLength(2);
    expect(result.rejected[0].error.code).toBe('1003');
    expect(result.rejected[1].error.code).toBe('1006');

    const items = await queue.waitForIdle();
    expect(items).toHaveLength(1);
    expect(items[0].status).toBe('uploaded');
    expect(items[0].attachment?.id).toBe('att-valid.jpg');
    expect(uploader).toHaveBeenCalledTimes(1);
  });

  it('enforces maximum of 10 images in the queue (code 1008)', async () => {
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => ({
        id: `att-${input.fileName}`,
        file_url: `https://cdn.example.com/${input.fileName}`,
      }),
    );

    const queue = new MediaUploadQueue({
      compressor: async uri => uri,
      uploader,
    });

    const twelveFiles = Array.from({ length: 12 }, (_, idx) =>
      makeFile(idx + 1),
    );
    const result = queue.enqueue(twelveFiles);

    expect(result.accepted).toHaveLength(10);
    expect(result.rejected).toHaveLength(2);
    expect(result.limitError?.code).toBe('1008');

    const items = await queue.waitForIdle();
    expect(items).toHaveLength(10);
    expect(queue.getUploadedAttachments()).toHaveLength(10);
    expect(uploader).toHaveBeenCalledTimes(10);
  });

  it('limits concurrent uploads to at most 3 simultaneous requests', async () => {
    let inFlight = 0;
    let peakConcurrency = 0;
    const deferredByFile = new Map<string, Deferred<MediaAttachment>>();

    const uploader = jest.fn((input: UploadMediaInput) => {
      inFlight += 1;
      peakConcurrency = Math.max(peakConcurrency, inFlight);
      const deferred = createDeferred<MediaAttachment>();
      deferredByFile.set(input.fileName, deferred);
      return deferred.promise.finally(() => {
        inFlight -= 1;
      });
    });

    const queue = new MediaUploadQueue({
      compressor: async uri => uri,
      uploader,
    });

    const files = Array.from({ length: 7 }, (_, idx) => makeFile(idx + 1));
    queue.enqueue(files);

    // Flush microtasks so compressor resolves and uploads start
    await Promise.resolve();
    await Promise.resolve();

    expect(inFlight).toBe(3);
    expect(peakConcurrency).toBe(3);
    expect(uploader).toHaveBeenCalledTimes(3);

    // Resolve uploads one by one and verify concurrency never exceeds 3
    for (let i = 1; i <= 7; i += 1) {
      const name = `photo-${i}.jpg`;
      const deferred = deferredByFile.get(name);
      expect(deferred).toBeDefined();
      deferred!.resolve({
        id: `att-${i}`,
        file_url: `https://cdn.example.com/${name}`,
      });
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      expect(inFlight).toBeLessThanOrEqual(3);
      expect(peakConcurrency).toBeLessThanOrEqual(3);
    }

    const finalItems = await queue.waitForIdle();
    expect(peakConcurrency).toBe(3);
    expect(finalItems.every(item => item.status === 'uploaded')).toBe(true);
    expect(uploader).toHaveBeenCalledTimes(7);
  });

  it('retries only the failed image without re-uploading already uploaded images', async () => {
    const uploadCounts: Record<string, number> = {};
    let shouldFailSecond = true;

    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => {
        uploadCounts[input.fileName] = (uploadCounts[input.fileName] ?? 0) + 1;
        input.onProgress?.(50);

        if (input.fileName === 'photo-2.jpg' && shouldFailSecond) {
          throw new Error('Mạng không ổn định');
        }

        input.onProgress?.(100);
        return {
          id: `att-${input.fileName}`,
          file_url: `https://cdn.example.com/${input.fileName}`,
        };
      },
    );

    const queue = new MediaUploadQueue({
      compressor: async uri => uri,
      uploader,
    });

    queue.enqueue([makeFile(1), makeFile(2), makeFile(3)]);
    const afterFirstPass = await queue.waitForIdle();

    const item1 = afterFirstPass.find(i => i.fileName === 'photo-1.jpg')!;
    const item2 = afterFirstPass.find(i => i.fileName === 'photo-2.jpg')!;
    const item3 = afterFirstPass.find(i => i.fileName === 'photo-3.jpg')!;

    expect(item1.status).toBe('uploaded');
    expect(item2.status).toBe('failed');
    expect(item2.errorMessage).toContain('Mạng không ổn định');
    expect(item3.status).toBe('uploaded');

    // Retrying an already-uploaded item must be a no-op
    expect(queue.retryFailedItem(item1.localId)).toBe(false);

    // Now retry only the failed item
    shouldFailSecond = false;
    expect(queue.retryFailedItem(item2.localId)).toBe(true);

    const afterRetry = await queue.waitForIdle();
    expect(afterRetry.every(i => i.status === 'uploaded')).toBe(true);
    expect(afterRetry.find(i => i.localId === item2.localId)?.retryCount).toBe(
      1,
    );

    // Crucial check: photo-1 and photo-3 were uploaded ONLY ONCE, photo-2 was attempted twice
    expect(uploadCounts['photo-1.jpg']).toBe(1);
    expect(uploadCounts['photo-2.jpg']).toBe(2);
    expect(uploadCounts['photo-3.jpg']).toBe(1);
  });

  it('compresses images before uploading and blocks enqueue/retry when offline', async () => {
    let offline = true;
    const compressor = jest.fn(async (uri: string) => `${uri}.compressed.jpg`);
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => ({
        id: `att-${input.fileName}`,
        file_url: `https://cdn.example.com/${input.fileName}`,
      }),
    );

    const queue = new MediaUploadQueue({
      compressor,
      uploader,
      isOffline: () => offline,
    });

    const blockedResult = queue.enqueue([makeFile(1)]);
    expect(blockedResult.offlineBlocked).toBe(true);
    expect(blockedResult.accepted).toHaveLength(0);
    expect(uploader).not.toHaveBeenCalled();

    offline = false;
    const allowedResult = queue.enqueue([makeFile(1)]);
    expect(allowedResult.offlineBlocked).toBe(false);
    expect(allowedResult.accepted).toHaveLength(1);

    await queue.waitForIdle();
    expect(compressor).toHaveBeenCalledWith('file:///tmp/photo-1.jpg');
    expect(uploader).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'file:///tmp/photo-1.jpg.compressed.jpg',
      }),
    );
  });

  it('covers retryFailedItem offline, retryAllFailed, non-Error failures, and uploadParams merge', async () => {
    let offline = false;
    let shouldFail = true;
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => {
        if (shouldFail) {
          throw 'non-error-failure';
        }
        return {
          id: `att-${input.fileName}`,
          file_url: `https://cdn.example.com/${input.fileName}`,
        };
      },
    );

    const queue = new MediaUploadQueue({
      uploadParams: { medical_record_id: 'rec-1' },
      compressor: async uri => uri,
      uploader,
      isOffline: () => offline,
    });

    expect(queue.getRemainingSlots()).toBe(10);
    await expect(queue.waitForIdle()).resolves.toEqual([]);

    const listener = jest.fn();
    const unsubscribe = queue.subscribe(listener);

    queue.enqueue([makeFile(1), makeFile(2)], { question_id: 'q-lesion' });
    expect(queue.getRemainingSlots()).toBe(8);
    await queue.waitForIdle();

    const failedItems = queue.getItems();
    expect(failedItems.every(item => item.status === 'failed')).toBe(true);
    expect(failedItems[0].errorMessage).toBe(
      'Tải ảnh lên thất bại. Vui lòng thử lại.',
    );

    offline = true;
    expect(queue.retryFailedItem(failedItems[0].localId)).toBe(false);
    expect(queue.retryAllFailed()).toBe(0);

    offline = false;
    shouldFail = false;
    expect(queue.retryAllFailed()).toBe(2);
    await queue.waitForIdle();

    expect(queue.getUploadedAttachments()).toHaveLength(2);
    expect(uploader).toHaveBeenLastCalledWith(
      expect.objectContaining({
        params: { medical_record_id: 'rec-1', question_id: 'q-lesion' },
      }),
    );
    expect(listener).toHaveBeenCalled();
    unsubscribe();
  });

  it('handles removeItem, clear, and item removal mid-compression/upload safely', async () => {
    const compDeferred = createDeferred<string>();
    const uploadDeferred = createDeferred<MediaAttachment>();
    let progressCb: ((p: number) => void) | undefined;

    const queue = new MediaUploadQueue({
      compressor: () => compDeferred.promise,
      uploader: input => {
        progressCb = input.onProgress;
        return uploadDeferred.promise;
      },
    });

    // Empty clear / missing removeItem are safe no-ops
    queue.clear();
    expect(queue.removeItem('missing-id')).toBe(false);

    const res1 = queue.enqueue([makeFile(1, { localId: 'mid-comp' })]);
    expect(res1.accepted).toHaveLength(1);
    expect(queue.removeItem('mid-comp')).toBe(true);
    compDeferred.resolve('file:///tmp/compressed.jpg');
    await queue.waitForIdle();

    const queue2 = new MediaUploadQueue({
      compressor: async uri => uri,
      uploader: input => {
        progressCb = input.onProgress;
        return uploadDeferred.promise;
      },
    });
    queue2.enqueue([makeFile(2, { localId: 'mid-up' })]);
    await Promise.resolve();
    await Promise.resolve();

    progressCb?.(45);
    expect(queue2.removeItem('mid-up')).toBe(true);
    progressCb?.(80);
    uploadDeferred.resolve({
      id: 'att-mid-up',
      file_url: 'https://cdn.example.com/mid-up.jpg',
    });
    await queue2.waitForIdle();

    queue2.enqueue([makeFile(3)]);
    queue2.clear();
    await expect(queue2.waitForIdle()).resolves.toEqual([]);
  });

  it('syncs fileName and mimeType when iOS compression transcodes PNG/HEIC to JPEG and normalizes image/jpg', async () => {
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => ({
        id: `att-${input.fileName}`,
        file_url: `https://cdn.example.com/${input.fileName}`,
      }),
    );

    const queue = new MediaUploadQueue({
      compressor: async uri =>
        uri.endsWith('.png')
          ? 'file:///tmp/compressed-png.jpg'
          : 'file:///tmp/compressed-ios.jpg',
      uploader,
    });

    const result = queue.enqueue([
      makeFile(1, {
        uri: 'file:///tmp/screenshot.png',
        fileName: 'screenshot.png',
        mimeType: 'image/png',
      }),
      makeFile(2, {
        uri: 'file:///tmp/IMG_1001.JPG',
        fileName: 'IMG_1001.JPG',
        mimeType: 'image/jpg',
      }),
    ]);

    expect(result.accepted).toHaveLength(2);
    expect(result.rejected).toHaveLength(0);

    const items = await queue.waitForIdle();
    expect(items.every(i => i.status === 'uploaded')).toBe(true);
    expect(uploader).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'file:///tmp/compressed-png.jpg',
        fileName: 'screenshot.jpg',
        mimeType: 'image/jpeg',
      }),
    );
    expect(uploader).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'file:///tmp/compressed-ios.jpg',
        fileName: 'IMG_1001.JPG',
        mimeType: 'image/jpeg',
      }),
    );
  });

  it('falls back to original URI and metadata when image compressor throws', async () => {
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => ({
        id: `att-${input.fileName}`,
        file_url: `https://cdn.example.com/${input.fileName}`,
      }),
    );

    const queue = new MediaUploadQueue({
      compressor: async () => {
        throw new Error('Compressor native failure');
      },
      uploader,
    });

    queue.enqueue([
      makeFile(1, {
        uri: 'file:///tmp/fallback.png',
        fileName: 'fallback.png',
        mimeType: 'image/png',
      }),
    ]);

    const items = await queue.waitForIdle();
    expect(items[0].status).toBe('uploaded');
    expect(uploader).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'file:///tmp/fallback.png',
        fileName: 'fallback.png',
        mimeType: 'image/png',
      }),
    );
  });

  it('marks server errors 1009 (413) and 1010 (415) as non-retryable while keeping 1011 retryable', async () => {
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => {
        if (input.fileName === 'too-big.jpg') {
          throw {
            code: '1009',
            httpStatus: 413,
            message: 'File vượt quá giới hạn dung lượng.',
          };
        }
        if (input.fileName === 'bad-type.jpg') {
          throw {
            normalized: { code: '1010', httpStatus: 415 },
            message: 'Định dạng không được hỗ trợ.',
          };
        }
        throw {
          code: '1011',
          httpStatus: 503,
          message: 'Dịch vụ tạm thời gián đoạn.',
        };
      },
    );

    const queue = new MediaUploadQueue({
      compressor: async uri => uri,
      uploader,
    });

    queue.enqueue([
      makeFile(1, { fileName: 'too-big.jpg', localId: 'id-1009' }),
      makeFile(2, { fileName: 'bad-type.jpg', localId: 'id-1010' }),
      makeFile(3, { fileName: 'transient.jpg', localId: 'id-1011' }),
    ]);

    const items = await queue.waitForIdle();
    const item1009 = items.find(i => i.localId === 'id-1009')!;
    const item1010 = items.find(i => i.localId === 'id-1010')!;
    const item1011 = items.find(i => i.localId === 'id-1011')!;

    expect(item1009.status).toBe('failed');
    expect(item1009.errorCode).toBe('1009');
    expect(item1009.retryable).toBe(false);

    expect(item1010.status).toBe('failed');
    expect(item1010.errorCode).toBe('1010');
    expect(item1010.retryable).toBe(false);

    expect(item1011.status).toBe('failed');
    expect(item1011.errorCode).toBe('1011');
    expect(item1011.retryable).toBe(true);

    expect(queue.retryFailedItem('id-1009')).toBe(false);
    expect(queue.retryFailedItem('id-1010')).toBe(false);
    expect(queue.retryAllFailed()).toBe(1);
    await queue.waitForIdle();
  });

  it('syncs updated default uploadParams onto pending/failed items when retried', async () => {
    let attempt = 0;
    const uploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error('Missing record_id');
        }
        return {
          id: 'att-synced',
          file_url: 'https://cdn.example.com/synced.jpg',
          record_id: input.params?.record_id,
        };
      },
    );

    const queue = new MediaUploadQueue({
      compressor: async uri => uri,
      uploader,
    });

    queue.enqueue([makeFile(1, { localId: 'sync-1' })], {
      category: 'lesion',
    });
    const firstPass = await queue.waitForIdle();
    expect(firstPass[0].status).toBe('failed');

    queue.updateDefaultParams({ record_id: '11' });
    expect(queue.retryFailedItem('sync-1')).toBe(true);
    const secondPass = await queue.waitForIdle();
    expect(secondPass[0].status).toBe('uploaded');
    expect(uploader).toHaveBeenLastCalledWith(
      expect.objectContaining({
        params: expect.objectContaining({
          category: 'lesion',
          record_id: '11',
        }),
      }),
    );
  });
});
