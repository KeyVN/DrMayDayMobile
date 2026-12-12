import { Image as CompressorImage } from 'react-native-compressor';

export interface CompressImageOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

export type ImageCompressorFn = (
  uri: string,
  options?: CompressImageOptions,
) => Promise<string>;

const DEFAULT_COMPRESS_OPTIONS: Required<CompressImageOptions> = {
  maxWidth: 1920,
  maxHeight: 1920,
  quality: 0.8,
};

/**
 * Client-side image compression before uploading (ADR-0006).
 * Uses `react-native-compressor` with auto compression and sensible defaults.
 */
export async function compressImage(
  uri: string,
  options?: CompressImageOptions,
): Promise<string> {
  const merged = {
    ...DEFAULT_COMPRESS_OPTIONS,
    ...options,
  };

  return CompressorImage.compress(uri, {
    compressionMethod: 'auto',
    output: 'jpg',
    maxWidth: merged.maxWidth,
    maxHeight: merged.maxHeight,
    quality: merged.quality,
  });
}
