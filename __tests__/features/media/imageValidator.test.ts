import { MEDIA_UPLOAD_CONSTRAINTS } from '../../../src/contracts/media.contract';
import {
  validateMediaBatch,
  validateMediaFile,
  type MediaFileInput,
} from '../../../src/features/media/services/imageValidator';

function makeFile(overrides: Partial<MediaFileInput> = {}): MediaFileInput {
  return {
    uri: 'file:///tmp/photo.jpg',
    fileName: 'photo.jpg',
    mimeType: 'image/jpeg',
    sizeBytes: 1024 * 500, // 500KB
    ...overrides,
  };
}

describe('imageValidator', () => {
  describe('validateMediaFile', () => {
    it.each(MEDIA_UPLOAD_CONSTRAINTS.ALLOWED_MIME_TYPES)(
      'accepts allowed MIME type %s within 10MB limit',
      mimeType => {
        const result = validateMediaFile(
          makeFile({
            mimeType,
            sizeBytes: MEDIA_UPLOAD_CONSTRAINTS.MAX_FILE_SIZE_BYTES,
          }),
        );
        expect(result).toEqual({ valid: true });
      },
    );

    it('normalizes uppercase MIME types', () => {
      const result = validateMediaFile(makeFile({ mimeType: 'IMAGE/JPEG' }));
      expect(result).toEqual({ valid: true });
    });

    it('accepts iOS image/jpg and image/heif MIME aliases and missing fileSize metadata', () => {
      expect(
        validateMediaFile(
          makeFile({
            fileName: 'IMG_0001.JPG',
            mimeType: 'image/jpg',
            sizeBytes: undefined,
          }),
        ),
      ).toEqual({ valid: true });

      expect(
        validateMediaFile(
          makeFile({
            fileName: 'IMG_0002.HEIC',
            mimeType: 'image/heif',
            sizeBytes: 512000,
          }),
        ),
      ).toEqual({ valid: true });
    });

    it('rejects unsupported file formats with Slide error code 1003', () => {
      const pdfResult = validateMediaFile(
        makeFile({ fileName: 'report.pdf', mimeType: 'application/pdf' }),
      );
      expect(pdfResult.valid).toBe(false);
      if (!pdfResult.valid) {
        expect(pdfResult.error.code).toBe('1003');
        expect(pdfResult.error.fileName).toBe('report.pdf');
      }

      const gifResult = validateMediaFile(
        makeFile({ fileName: 'anim.gif', mimeType: 'image/gif' }),
      );
      expect(gifResult.valid).toBe(false);
      if (!gifResult.valid) {
        expect(gifResult.error.code).toBe('1003');
      }
    });

    it('rejects files larger than 10MB with Slide error code 1006', () => {
      const oversized = validateMediaFile(
        makeFile({
          fileName: 'huge.png',
          mimeType: 'image/png',
          sizeBytes: MEDIA_UPLOAD_CONSTRAINTS.MAX_FILE_SIZE_BYTES + 1,
        }),
      );
      expect(oversized.valid).toBe(false);
      if (!oversized.valid) {
        expect(oversized.error.code).toBe('1006');
        expect(oversized.error.fileName).toBe('huge.png');
      }
    });

    it('rejects zero or negative byte files with code 1003', () => {
      const emptyFile = validateMediaFile(makeFile({ sizeBytes: 0 }));
      expect(emptyFile.valid).toBe(false);
      if (!emptyFile.valid) {
        expect(emptyFile.error.code).toBe('1003');
      }
    });
  });

  describe('validateMediaBatch', () => {
    it('enforces maximum 10 images including existing queue items with code 1008', () => {
      const incoming = Array.from({ length: 5 }, (_, idx) =>
        makeFile({
          uri: `file:///tmp/img-${idx}.jpg`,
          fileName: `img-${idx}.jpg`,
        }),
      );

      const result = validateMediaBatch(incoming, 8);
      expect(result.accepted).toHaveLength(2);
      expect(result.rejected).toHaveLength(3);
      expect(result.limitError?.code).toBe('1008');
      expect(result.rejected.every(r => r.error.code === '1008')).toBe(true);
    });

    it('separates invalid MIME (1003) and oversized (1006) files from valid files in a batch', () => {
      const files: MediaFileInput[] = [
        makeFile({
          fileName: 'ok.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 1000,
        }),
        makeFile({
          fileName: 'bad.txt',
          mimeType: 'text/plain',
          sizeBytes: 1000,
        }),
        makeFile({
          fileName: 'big.webp',
          mimeType: 'image/webp',
          sizeBytes: MEDIA_UPLOAD_CONSTRAINTS.MAX_FILE_SIZE_BYTES + 50,
        }),
      ];

      const result = validateMediaBatch(files, 0);
      expect(result.accepted.map(f => f.fileName)).toEqual(['ok.jpg']);
      expect(result.rejected).toHaveLength(2);
      expect(result.rejected[0].error.code).toBe('1003');
      expect(result.rejected[1].error.code).toBe('1006');
      expect(result.limitError).toBeUndefined();
    });
  });
});
