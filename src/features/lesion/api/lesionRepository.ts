import { z } from 'zod';
import type { PaginatedResponse } from '../../../contracts/api.contract';
import type {
  LesionEpisode,
  LesionEpisodeCreatePayload,
  LesionEpisodeListParams,
  LesionLocation,
  LesionLocationCreatePayload,
  LesionPhoto,
  LesionPhotoCreatePayload,
} from '../../../contracts/lesion.contract';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import { zodOptionalStringNumber } from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  lesionMedicationUnitSchema,
  lesionMilestoneSchema,
  lesionSymptomScoreSchema,
  parseContextTags,
  serializeContextTags,
} from '../utils/lesionValidator';
import {
  mockCreateLesionEpisode,
  mockCreateLesionLocation,
  mockCreateLesionPhoto,
  mockDeleteLesionEpisode,
  mockDeleteLesionLocation,
  mockDeleteLesionPhoto,
  mockGetLesionEpisode,
  mockListLesionEpisodes,
  mockListLesionLocationsByEpisode,
  mockListLesionPhotosByLocation,
  mockUpdateLesionEpisode,
  mockUpdateLesionLocation,
  mockUpdateLesionPhoto,
} from './lesionMock';

export const LESION_OFFLINE_ERROR_MESSAGE =
  'Đang ngoại tuyến — Không thể tạo hoặc chỉnh sửa dữ liệu tổn thương khi mất kết nối.';

export const LESION_QUERY_KEYS = {
  all: ['lesion'] as const,
  episodes: (params?: LesionEpisodeListParams) =>
    ['lesion', 'episodes', params ?? {}] as const,
  episode: (episodeId: string) => ['lesion', 'episode', episodeId] as const,
  locations: (episodeId: string) =>
    ['lesion', 'locations', episodeId] as const,
  photos: (locationId: string) => ['lesion', 'photos', locationId] as const,
};

export interface LesionRepositoryOptions {
  useMock?: boolean;
}

const lesionEpisodeSchema: z.ZodType<LesionEpisode> = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  medical_record_id: z.union([z.string(), z.number()]).transform(String),
  name: z.string(),
  occurred_at: z.string(),
  context_tags: z.unknown().transform(parseContextTags),
  context_other: z.string().nullable().optional(),
  medication_name: z.string().nullable().optional(),
  medication_taken_ago: zodOptionalStringNumber.nullable().optional(),
  medication_unit: lesionMedicationUnitSchema.nullable().optional(),
  description: z.string().nullable().optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

const lesionLocationSchema: z.ZodType<LesionLocation> = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  episode_id: z.union([z.string(), z.number()]).transform(String),
  body_part: z.string(),
  context_tags: z
    .unknown()
    .transform(val => (val === undefined ? undefined : parseContextTags(val)))
    .optional(),
  context_other: z.string().nullable().optional(),
  medication_name: z.string().nullable().optional(),
  medication_taken_ago: zodOptionalStringNumber.nullable().optional(),
  medication_unit: lesionMedicationUnitSchema.nullable().optional(),
  description: z.string().nullable().optional(),
  created_at: z.string().optional(),
});

const lesionPhotoSchema: z.ZodType<LesionPhoto> = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  location_id: z.union([z.string(), z.number()]).transform(String),
  attachment_id: z.union([z.string(), z.number()]).transform(String),
  attachment: z
    .object({
      id: z.union([z.string(), z.number()]).transform(String),
      file_url: z.string(),
    })
    .optional(),
  milestone: lesionMilestoneSchema,
  taken_at: z.string(),
  itch_score: lesionSymptomScoreSchema,
  pain_score: lesionSymptomScoreSchema,
  burn_score: lesionSymptomScoreSchema,
  hives_count: zodOptionalStringNumber.nullable().optional(),
  local_auas: zodOptionalStringNumber.nullable().optional(),
  annotated_url: z.string().nullable().optional(),
  created_at: z.string().optional(),
});

function unwrapEnvelopeData(raw: unknown): unknown {
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    return (raw as { data: unknown }).data;
  }
  return raw;
}

function extractItemsArray(raw: unknown): unknown[] {
  const data = unwrapEnvelopeData(raw);
  if (Array.isArray(data)) {
    return data;
  }
  if (typeof data === 'object' && data !== null) {
    const record = data as Record<string, unknown>;
    if (Array.isArray(record.items)) {
      return record.items;
    }
    if (Array.isArray(record.rows)) {
      return record.rows;
    }
  }
  return [];
}

function hasErrorCode(error: unknown, targetCode: string): boolean {
  if (error instanceof ApiError) {
    return error.code === targetCode || error.normalized?.code === targetCode;
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code) === targetCode;
  }
  return false;
}

export function isNoActiveMedicalRecordError(error: unknown): boolean {
  return hasErrorCode(error, '9994');
}

export function isCompletedMedicalRecordError(error: unknown): boolean {
  return hasErrorCode(error, '1010');
}

function assertOnlineForWrite(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(LESION_OFFLINE_ERROR_MESSAGE, {
      code: 'NETWORK_ERROR',
      normalized: {
        code: 'NETWORK_ERROR',
        message: LESION_OFFLINE_ERROR_MESSAGE,
        isAuthExpired: false,
        retryable: true,
      },
    });
  }
}

export async function listLesionEpisodes(
  params: LesionEpisodeListParams = {},
  options: LesionRepositoryOptions = {},
): Promise<PaginatedResponse<LesionEpisode>> {
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockListLesionEpisodes(params);
  }

  const response = await apiClient.get('/api/v1/lesions', { params });
  const rawData = unwrapEnvelopeData(response.data);
  const rawItems = extractItemsArray(response.data);
  const items = rawItems.map(item => lesionEpisodeSchema.parse(item));

  const record =
    typeof rawData === 'object' && rawData !== null
      ? (rawData as Record<string, unknown>)
      : {};

  return {
    items,
    page: Number(record.page ?? params.page ?? 1),
    limit: Number(record.limit ?? params.limit ?? 20),
    total_records: Number(record.total_records ?? items.length),
    total_pages:
      record.total_pages !== undefined ? Number(record.total_pages) : undefined,
  };
}

export async function createLesionEpisode(
  payload: LesionEpisodeCreatePayload,
  options: LesionRepositoryOptions = {},
): Promise<LesionEpisode> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockCreateLesionEpisode(payload);
  }

  const wirePayload = {
    ...payload,
    context_tags: serializeContextTags(payload.context_tags),
  };
  const response = await apiClient.post('/api/v1/lesions', wirePayload);
  return lesionEpisodeSchema.parse(unwrapEnvelopeData(response.data));
}

export async function getLesionEpisode(
  episodeId: string,
  options: LesionRepositoryOptions = {},
): Promise<LesionEpisode> {
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockGetLesionEpisode(episodeId);
  }

  const response = await apiClient.get(`/api/v1/lesions/${episodeId}`);
  return lesionEpisodeSchema.parse(unwrapEnvelopeData(response.data));
}

export async function updateLesionEpisode(
  episodeId: string,
  payload: Partial<LesionEpisodeCreatePayload>,
  options: LesionRepositoryOptions = {},
): Promise<LesionEpisode> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockUpdateLesionEpisode(episodeId, payload);
  }

  const wirePayload = {
    ...payload,
    ...(payload.context_tags !== undefined
      ? { context_tags: serializeContextTags(payload.context_tags) }
      : {}),
  };
  const response = await apiClient.put(
    `/api/v1/lesions/${episodeId}`,
    wirePayload,
  );
  return lesionEpisodeSchema.parse(unwrapEnvelopeData(response.data));
}

export async function deleteLesionEpisode(
  episodeId: string,
  options: LesionRepositoryOptions = {},
): Promise<void> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockDeleteLesionEpisode(episodeId);
  }

  await apiClient.delete(`/api/v1/lesions/${episodeId}`);
}

export async function listLesionLocationsByEpisode(
  episodeId: string,
  options: LesionRepositoryOptions = {},
): Promise<LesionLocation[]> {
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockListLesionLocationsByEpisode(episodeId);
  }

  const response = await apiClient.get(
    `/api/v1/lesion-locations/episode/${episodeId}`,
  );
  return extractItemsArray(response.data).map(item =>
    lesionLocationSchema.parse(item),
  );
}

export async function createLesionLocation(
  payload: LesionLocationCreatePayload,
  options: LesionRepositoryOptions = {},
): Promise<LesionLocation> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockCreateLesionLocation(payload);
  }

  const wirePayload = {
    ...payload,
    ...(payload.context_tags !== undefined
      ? { context_tags: serializeContextTags(payload.context_tags) }
      : {}),
  };
  const response = await apiClient.post(
    '/api/v1/lesion-locations',
    wirePayload,
  );
  return lesionLocationSchema.parse(unwrapEnvelopeData(response.data));
}

export async function updateLesionLocation(
  locationId: string,
  payload: Partial<LesionLocationCreatePayload>,
  options: LesionRepositoryOptions = {},
): Promise<LesionLocation> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockUpdateLesionLocation(locationId, payload);
  }

  const wirePayload = {
    ...payload,
    ...(payload.context_tags !== undefined
      ? { context_tags: serializeContextTags(payload.context_tags) }
      : {}),
  };
  const response = await apiClient.put(
    `/api/v1/lesion-locations/${locationId}`,
    wirePayload,
  );
  return lesionLocationSchema.parse(unwrapEnvelopeData(response.data));
}

export async function deleteLesionLocation(
  locationId: string,
  options: LesionRepositoryOptions = {},
): Promise<void> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockDeleteLesionLocation(locationId);
  }

  await apiClient.delete(`/api/v1/lesion-locations/${locationId}`);
}

/**
 * `lphoto02`: Uses `/api/v1/lesion-photos/location/:location_id` per ADR-0002.
 */
export async function listLesionPhotosByLocation(
  locationId: string,
  options: LesionRepositoryOptions = {},
): Promise<LesionPhoto[]> {
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockListLesionPhotosByLocation(locationId);
  }

  const response = await apiClient.get(
    `/api/v1/lesion-photos/location/${locationId}`,
  );
  return extractItemsArray(response.data).map(item =>
    lesionPhotoSchema.parse(item),
  );
}

export async function createLesionPhoto(
  payload: LesionPhotoCreatePayload,
  options: LesionRepositoryOptions = {},
): Promise<LesionPhoto> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockCreateLesionPhoto(payload);
  }

  const response = await apiClient.post('/api/v1/lesion-photos', payload);
  return lesionPhotoSchema.parse(unwrapEnvelopeData(response.data));
}

export async function updateLesionPhoto(
  photoId: string,
  payload: Partial<LesionPhotoCreatePayload>,
  options: LesionRepositoryOptions = {},
): Promise<LesionPhoto> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockUpdateLesionPhoto(photoId, payload);
  }

  const response = await apiClient.put(
    `/api/v1/lesion-photos/${photoId}`,
    payload,
  );
  return lesionPhotoSchema.parse(unwrapEnvelopeData(response.data));
}

export async function deleteLesionPhoto(
  photoId: string,
  options: LesionRepositoryOptions = {},
): Promise<void> {
  assertOnlineForWrite();
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockDeleteLesionPhoto(photoId);
  }

  await apiClient.delete(`/api/v1/lesion-photos/${photoId}`);
}
