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
  locations: (episodeId: string) => ['lesion', 'locations', episodeId] as const,
  photos: (locationId: string) => ['lesion', 'photos', locationId] as const,
};

export interface LesionRepositoryOptions {
  useMock?: boolean;
}

const lesionEpisodeSchema: z.ZodType<LesionEpisode> = z
  .record(z.string(), z.unknown())
  .transform((raw, ctx) => {
    const idRaw = raw.episode_id ?? raw.id;
    const recordIdRaw = raw.chronic_record_id ?? raw.medical_record_id;
    const nameRaw = raw.lesion_episode_name ?? raw.name;
    const occurredAtRaw = raw.onset_at ?? raw.occurred_at;

    if (
      idRaw === undefined ||
      idRaw === null ||
      recordIdRaw === undefined ||
      recordIdRaw === null ||
      typeof nameRaw !== 'string' ||
      typeof occurredAtRaw !== 'string'
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Phản hồi đợt tổn thương không hợp lệ.',
      });
      return z.NEVER;
    }

    const durationRaw =
      raw.medication_duration_before_onset ?? raw.medication_taken_ago;
    const medicationTakenAgo =
      durationRaw === undefined
        ? undefined
        : durationRaw === null
        ? null
        : zodOptionalStringNumber.parse(durationRaw);

    const unitRaw = raw.time_unit ?? raw.medication_unit;
    const medicationUnit = (() => {
      if (unitRaw === undefined) return undefined;
      if (unitRaw === null) return null;
      const lower = String(unitRaw).trim().toLowerCase();
      if (lower === 'hour' || lower === 'hours' || lower === 'gio')
        return 'hour' as const;
      if (lower === 'day' || lower === 'days' || lower === 'ngay')
        return 'day' as const;
      return null;
    })();

    return {
      id: String(idRaw),
      medical_record_id: String(recordIdRaw),
      name: nameRaw,
      occurred_at: occurredAtRaw,
      context_tags: parseContextTags(
        raw.occurrence_context ?? raw.context_tags,
      ),
      context_other: (raw.other_occurrence_context ??
        raw.context_other ??
        undefined) as string | null | undefined,
      medication_name: (raw.medication_used_near_onset ??
        raw.medication_name ??
        undefined) as string | null | undefined,
      medication_taken_ago: medicationTakenAgo,
      medication_unit: medicationUnit,
      description: (raw.episode_details ?? raw.description ?? undefined) as
        | string
        | null
        | undefined,
      ...(typeof raw.created_at === 'string'
        ? { created_at: raw.created_at }
        : {}),
      ...(typeof raw.updated_at === 'string'
        ? { updated_at: raw.updated_at }
        : {}),
    };
  });

const lesionLocationSchema: z.ZodType<LesionLocation> = z
  .record(z.string(), z.unknown())
  .transform((raw, ctx) => {
    const idRaw = raw.location_id ?? raw.id;
    const episodeIdRaw = raw.episode_id;
    const bodyPartRaw = raw.body_location ?? raw.body_part;

    if (
      idRaw === undefined ||
      idRaw === null ||
      episodeIdRaw === undefined ||
      episodeIdRaw === null ||
      typeof bodyPartRaw !== 'string'
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Phản hồi vị trí tổn thương không hợp lệ.',
      });
      return z.NEVER;
    }

    const durationRaw =
      raw.medication_duration_before_onset ?? raw.medication_taken_ago;
    const medicationTakenAgo =
      durationRaw === undefined
        ? undefined
        : durationRaw === null
        ? null
        : zodOptionalStringNumber.parse(durationRaw);

    const unitRaw = raw.time_unit ?? raw.medication_unit;
    const medicationUnit = (() => {
      if (unitRaw === undefined) return undefined;
      if (unitRaw === null) return null;
      const lower = String(unitRaw).trim().toLowerCase();
      if (lower === 'hour' || lower === 'hours' || lower === 'gio')
        return 'hour' as const;
      if (lower === 'day' || lower === 'days' || lower === 'ngay')
        return 'day' as const;
      return null;
    })();

    const rawContext = raw.occurrence_context ?? raw.context_tags;

    return {
      id: String(idRaw),
      episode_id: String(episodeIdRaw),
      body_part: bodyPartRaw,
      ...(rawContext !== undefined
        ? { context_tags: parseContextTags(rawContext) }
        : {}),
      context_other: (raw.other_occurrence_context ??
        raw.context_other ??
        undefined) as string | null | undefined,
      medication_name: (raw.related_medicine_name ??
        raw.medication_name ??
        undefined) as string | null | undefined,
      medication_taken_ago: medicationTakenAgo,
      medication_unit: medicationUnit,
      description: (raw.description ?? undefined) as string | null | undefined,
      ...(typeof raw.created_at === 'string'
        ? { created_at: raw.created_at }
        : {}),
    };
  });

const lesionPhotoSchema: z.ZodType<LesionPhoto> = z
  .record(z.string(), z.unknown())
  .transform((raw, ctx) => {
    const idRaw = raw.photo_id ?? raw.id;
    const locationIdRaw = raw.location_id;
    const attachmentIdRaw = raw.attachment_id;
    const milestoneRaw = raw.progression_stage ?? raw.milestone;
    const takenAtRaw = raw.captured_at ?? raw.taken_at;
    const itchRaw = raw.diem_ngua_nrs ?? raw.itch_score;
    const painRaw = raw.diem_dau_nrs ?? raw.pain_score;
    const burnRaw = raw.diem_bong_rat_nrs ?? raw.burn_score;

    if (
      idRaw === undefined ||
      idRaw === null ||
      locationIdRaw === undefined ||
      locationIdRaw === null ||
      attachmentIdRaw === undefined ||
      attachmentIdRaw === null ||
      typeof takenAtRaw !== 'string'
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'Phản hồi ảnh tổn thương không hợp lệ.',
      });
      return z.NEVER;
    }

    const rawAttachment =
      typeof raw.attachment === 'object' && raw.attachment !== null
        ? (raw.attachment as {
            id?: string | number;
            attachment_id?: string | number;
            file_url?: string;
          })
        : undefined;

    const resolvedPhotoUrl =
      typeof raw.photo_url === 'string' && raw.photo_url.length > 0
        ? raw.photo_url
        : typeof rawAttachment?.file_url === 'string' &&
          rawAttachment.file_url.length > 0
        ? rawAttachment.file_url
        : undefined;

    const attachment = resolvedPhotoUrl
      ? {
          id: String(
            rawAttachment?.attachment_id ??
              rawAttachment?.id ??
              attachmentIdRaw,
          ),
          file_url: resolvedPhotoUrl,
        }
      : undefined;

    const hivesRaw = raw.wheal_count ?? raw.hives_count;
    const hivesCount =
      hivesRaw === undefined
        ? undefined
        : hivesRaw === null
        ? null
        : zodOptionalStringNumber.parse(hivesRaw);

    const localAuasRaw = raw.local_auas_index ?? raw.local_auas;
    const localAuas =
      localAuasRaw === undefined
        ? undefined
        : localAuasRaw === null
        ? null
        : zodOptionalStringNumber.parse(localAuasRaw);

    return {
      id: String(idRaw),
      location_id: String(locationIdRaw),
      attachment_id: String(attachmentIdRaw),
      ...(attachment ? { attachment } : {}),
      milestone: (() => {
        const parsed = lesionMilestoneSchema.safeParse(milestoneRaw);
        return parsed.success ? parsed.data : 'normal';
      })(),
      taken_at: takenAtRaw,
      itch_score: lesionSymptomScoreSchema.parse(itchRaw),
      pain_score: lesionSymptomScoreSchema.parse(painRaw),
      burn_score: lesionSymptomScoreSchema.parse(burnRaw),
      hives_count: hivesCount,
      local_auas: localAuas,
      annotated_url: (raw.annotated_url ?? undefined) as
        | string
        | null
        | undefined,
      ...(typeof raw.created_at === 'string'
        ? { created_at: raw.created_at }
        : {}),
    };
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

function extractErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return `${error.message} ${error.normalized?.message ?? ''}`.toLowerCase();
  }
  if (error instanceof Error) {
    return error.message.toLowerCase();
  }
  if (typeof error === 'object' && error !== null && 'message' in error) {
    return String((error as { message?: unknown }).message ?? '').toLowerCase();
  }
  return '';
}

const CHILD_CONFLICT_PATTERN =
  /(vị trí|ảnh con|hình ảnh đính kèm|đính kèm|đợt tổn thương.*còn|không thể xóa đợt|has existing|child|locations? or photos?)/i;

const COMPLETED_RECORD_PATTERN =
  /((hồ sơ|bệnh án).*(hoàn tất|đã đóng|đóng|khóa|chỉ đọc)|record.*(completed|closed|locked|read[- ]?only)|completed.*record|closed.*record)/i;

export function isNoActiveMedicalRecordError(error: unknown): boolean {
  return hasErrorCode(error, '1004');
}

export function isCompletedMedicalRecordError(error: unknown): boolean {
  if (!hasErrorCode(error, '1005') && !hasErrorCode(error, '1010')) {
    return false;
  }
  const message = extractErrorMessage(error);
  if (!message) {
    return false;
  }
  if (COMPLETED_RECORD_PATTERN.test(message)) {
    return true;
  }
  if (CHILD_CONFLICT_PATTERN.test(message)) {
    return false;
  }
  return false;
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

function toEpisodeWirePayload(
  payload: Partial<LesionEpisodeCreatePayload>,
): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (payload.medical_record_id !== undefined) {
    wire.chronic_record_id = payload.medical_record_id;
  }
  if (payload.name !== undefined) {
    wire.lesion_episode_name = payload.name;
  }
  if (payload.occurred_at !== undefined) {
    wire.onset_at = payload.occurred_at;
  }
  if (payload.context_tags !== undefined) {
    wire.occurrence_context = serializeContextTags(payload.context_tags);
  }
  if (payload.context_other !== undefined) {
    wire.other_occurrence_context = payload.context_other;
  }
  if (payload.medication_name !== undefined) {
    wire.medication_used_near_onset = payload.medication_name;
  }
  if (payload.medication_taken_ago !== undefined) {
    wire.medication_duration_before_onset =
      payload.medication_taken_ago === null
        ? null
        : String(payload.medication_taken_ago);
  }
  if (payload.medication_unit !== undefined) {
    wire.time_unit = payload.medication_unit;
  }
  if (payload.description !== undefined) {
    wire.episode_details = payload.description;
  }
  return wire;
}

function toLocationWirePayload(
  payload: Partial<LesionLocationCreatePayload>,
): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (payload.episode_id !== undefined) {
    wire.episode_id = payload.episode_id;
  }
  if (payload.body_part !== undefined) {
    wire.body_location = payload.body_part;
  }
  if (payload.context_tags !== undefined) {
    wire.occurrence_context = serializeContextTags(payload.context_tags);
  }
  if (payload.context_other !== undefined) {
    wire.other_occurrence_context = payload.context_other;
  }
  if (payload.medication_name !== undefined) {
    wire.related_medicine_name = payload.medication_name;
  }
  if (payload.medication_taken_ago !== undefined) {
    wire.medication_duration_before_onset =
      payload.medication_taken_ago === null
        ? null
        : String(payload.medication_taken_ago);
  }
  if (payload.medication_unit !== undefined) {
    wire.time_unit = payload.medication_unit;
  }
  if (payload.description !== undefined) {
    wire.description = payload.description;
  }
  return wire;
}

function toPhotoWirePayload(
  payload: Partial<LesionPhotoCreatePayload>,
): Record<string, unknown> {
  const wire: Record<string, unknown> = {};
  if (payload.episode_id !== undefined) {
    wire.episode_id = payload.episode_id;
  }
  if (payload.location_id !== undefined) {
    wire.location_id = payload.location_id;
  }
  if (payload.attachment_id !== undefined) {
    wire.attachment_id = payload.attachment_id;
  }
  if (payload.milestone !== undefined) {
    wire.progression_stage = payload.milestone;
  }
  if (payload.taken_at !== undefined) {
    wire.captured_at = payload.taken_at;
  }
  if (payload.itch_score !== undefined) {
    wire.diem_ngua_nrs = payload.itch_score;
  }
  if (payload.pain_score !== undefined) {
    wire.diem_dau_nrs = payload.pain_score;
  }
  if (payload.burn_score !== undefined) {
    wire.diem_bong_rat_nrs = payload.burn_score;
  }
  if (payload.hives_count !== undefined) {
    wire.wheal_count = payload.hives_count;
  }
  if (payload.local_auas !== undefined) {
    wire.local_auas_index = payload.local_auas;
  }
  const resolvedPhotoUrl = payload.photo_url ?? payload.annotated_url;
  if (resolvedPhotoUrl !== undefined) {
    wire.photo_url = resolvedPhotoUrl;
  }
  return wire;
}

export async function listLesionEpisodes(
  params: LesionEpisodeListParams = {},
  options: LesionRepositoryOptions = {},
): Promise<PaginatedResponse<LesionEpisode>> {
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockListLesionEpisodes(params);
  }

  const chronicRecordId = params.chronic_record_id ?? params.medical_record_id;
  const queryParams: Record<string, unknown> = {};
  if (chronicRecordId !== undefined) {
    queryParams.chronic_record_id = chronicRecordId;
  }
  if (params.page !== undefined) {
    queryParams.page = params.page;
  }
  if (params.limit !== undefined) {
    queryParams.limit = params.limit;
  }

  const response = await apiClient.get('/api/v1/lesion-episodes', {
    params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
  });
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

  const wirePayload = toEpisodeWirePayload(payload);
  const response = await apiClient.post('/api/v1/lesion-episodes', wirePayload);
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

  const response = await apiClient.get(
    `/api/v1/lesion-episodes/${encodeURIComponent(episodeId)}`,
  );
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

  const wirePayload = toEpisodeWirePayload(payload);
  const response = await apiClient.put(
    `/api/v1/lesion-episodes/${encodeURIComponent(episodeId)}`,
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

  await apiClient.delete(
    `/api/v1/lesion-episodes/${encodeURIComponent(episodeId)}`,
  );
}

export async function listLesionLocationsByEpisode(
  episodeId: string,
  options: LesionRepositoryOptions = {},
): Promise<LesionLocation[]> {
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockListLesionLocationsByEpisode(episodeId);
  }

  const response = await apiClient.get('/api/v1/lesion-locations', {
    params: { episode_id: episodeId },
  });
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

  const wirePayload = toLocationWirePayload(payload);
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

  const wirePayload = toLocationWirePayload(payload);
  const response = await apiClient.put(
    `/api/v1/lesion-locations/${encodeURIComponent(locationId)}`,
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

  await apiClient.delete(
    `/api/v1/lesion-locations/${encodeURIComponent(locationId)}`,
  );
}

/**
 * GET /api/v1/lesion-photos?location_id=&episode_id=
 */
export async function listLesionPhotosByLocation(
  locationId: string,
  options: LesionRepositoryOptions & { episodeId?: string } = {},
): Promise<LesionPhoto[]> {
  const useMock = options.useMock ?? isMockEnabled('lesion');
  if (useMock) {
    return mockListLesionPhotosByLocation(locationId);
  }

  const params: Record<string, string> = { location_id: locationId };
  if (options.episodeId) {
    params.episode_id = options.episodeId;
  }

  const response = await apiClient.get('/api/v1/lesion-photos', { params });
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

  const response = await apiClient.post(
    '/api/v1/lesion-photos',
    toPhotoWirePayload(payload),
  );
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
    `/api/v1/lesion-photos/${encodeURIComponent(photoId)}`,
    toPhotoWirePayload(payload),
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

  await apiClient.delete(
    `/api/v1/lesion-photos/${encodeURIComponent(photoId)}`,
  );
}
