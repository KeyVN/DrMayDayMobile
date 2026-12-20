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
import { ApiError } from '../../../core/api/apiClient';

export type MockMedicalRecordStatus = 'active' | 'completed' | 'none';

const INITIAL_EPISODES: LesionEpisode[] = [
  {
    id: 'ep-001',
    medical_record_id: 'mr-active-001',
    name: 'Đợt bùng phát tối thứ Hai',
    occurred_at: '2026-11-24T20:30:00Z',
    context_tags: ['Sau ăn hải sản', 'Thời tiết lạnh'],
    context_other: null,
    medication_name: 'Cetirizine 10mg',
    medication_taken_ago: 4,
    medication_unit: 'hour',
    description: 'Nổi sẩn đỏ nhiều ở cánh tay và đùi.',
    created_at: '2026-11-24T20:35:00Z',
  },
];

const INITIAL_LOCATIONS: LesionLocation[] = [
  {
    id: 'loc-001',
    episode_id: 'ep-001',
    body_part: 'left_arm',
    context_tags: ['Tiếp xúc gió lạnh'],
    description: 'Mặt trong cẳng tay trái',
    created_at: '2026-11-24T20:36:00Z',
  },
];

const INITIAL_PHOTOS: LesionPhoto[] = [
  {
    id: 'lphoto-001',
    location_id: 'loc-001',
    attachment_id: 'att-lesion-001',
    attachment: {
      id: 'att-lesion-001',
      file_url: 'https://mock.drmayday.local/media/att-lesion-001.jpg',
    },
    milestone: 'start',
    taken_at: '2026-11-24T20:40:00Z',
    itch_score: 7,
    pain_score: 2,
    burn_score: 4,
    hives_count: 14,
    local_auas: 3.5,
    annotated_url:
      'https://mock.drmayday.local/ai/att-lesion-001-annotated.jpg',
    created_at: '2026-11-24T20:41:00Z',
  },
  {
    id: 'lphoto-002',
    location_id: 'loc-001',
    attachment_id: 'att-lesion-002',
    attachment: {
      id: 'att-lesion-002',
      file_url: 'https://mock.drmayday.local/media/att-lesion-002.jpg',
    },
    milestone: 'peak',
    taken_at: '2026-11-25T08:00:00Z',
    itch_score: 9,
    pain_score: 3,
    burn_score: 6,
    hives_count: 22,
    local_auas: 5.0,
    annotated_url: null,
    created_at: '2026-11-25T08:05:00Z',
  },
];

let episodesStore: LesionEpisode[] = [...INITIAL_EPISODES];
let locationsStore: LesionLocation[] = [...INITIAL_LOCATIONS];
let photosStore: LesionPhoto[] = [...INITIAL_PHOTOS];
let nextIdCounter = 100;
let recordStatusMap: Record<string, MockMedicalRecordStatus> = {
  'mr-active-001': 'active',
  'mr-completed-001': 'completed',
};
let forcedErrorCode: '1004' | '1005' | null = null;

function createMockError(code: '1004' | '1005'): ApiError {
  if (code === '1004') {
    const message = 'Bạn chưa có hồ sơ bệnh án đang hoạt động.';
    return new ApiError(message, {
      code: '1004',
      status: 404,
      normalized: {
        code: '1004',
        rawCode: '1004',
        httpStatus: 404,
        message,
        isAuthExpired: false,
        retryable: false,
      },
    });
  }
  const message = 'Hồ sơ bệnh án đã hoàn tất, không thể chỉnh sửa tổn thương.';
  return new ApiError(message, {
    code: '1005',
    status: 409,
    normalized: {
      code: '1005',
      rawCode: '1005',
      httpStatus: 409,
      message,
      isAuthExpired: false,
      retryable: false,
    },
  });
}

function assertMockWritable(medicalRecordId?: string): void {
  if (forcedErrorCode) {
    throw createMockError(forcedErrorCode);
  }
  if (medicalRecordId) {
    const status = recordStatusMap[medicalRecordId];
    if (status === 'none') {
      throw createMockError('1004');
    }
    if (status === 'completed') {
      throw createMockError('1005');
    }
  }
}

export function resetMockLesionState(): void {
  episodesStore = INITIAL_EPISODES.map(item => ({
    ...item,
    context_tags: [...item.context_tags],
  }));
  locationsStore = INITIAL_LOCATIONS.map(item => ({
    ...item,
    context_tags: item.context_tags ? [...item.context_tags] : undefined,
  }));
  photosStore = INITIAL_PHOTOS.map(item => ({
    ...item,
    attachment: item.attachment ? { ...item.attachment } : undefined,
  }));
  nextIdCounter = 100;
  recordStatusMap = {
    'mr-active-001': 'active',
    'mr-completed-001': 'completed',
  };
  forcedErrorCode = null;
}

export function setMockLesionForcedError(code: '1004' | '1005' | null): void {
  forcedErrorCode = code;
}

export function setMockMedicalRecordStatus(
  medicalRecordId: string,
  status: MockMedicalRecordStatus,
): void {
  recordStatusMap[medicalRecordId] = status;
}

export function getMockMedicalRecordStatus(
  medicalRecordId: string,
): MockMedicalRecordStatus {
  return recordStatusMap[medicalRecordId] ?? 'active';
}

export async function mockListLesionEpisodes(
  params: LesionEpisodeListParams = {},
): Promise<PaginatedResponse<LesionEpisode>> {
  const targetRecordId = params.chronic_record_id ?? params.medical_record_id;
  if (forcedErrorCode === '1004') {
    throw createMockError('1004');
  }
  if (targetRecordId && recordStatusMap[targetRecordId] === 'none') {
    throw createMockError('1004');
  }

  const filtered = targetRecordId
    ? episodesStore.filter(ep => ep.medical_record_id === targetRecordId)
    : episodesStore;

  const page = params.page ?? 1;
  const limit = params.limit ?? 20;
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit);

  return {
    items,
    page,
    limit,
    total_records: filtered.length,
    total_pages: Math.max(1, Math.ceil(filtered.length / limit)),
  };
}

export async function mockCreateLesionEpisode(
  payload: LesionEpisodeCreatePayload,
): Promise<LesionEpisode> {
  assertMockWritable(payload.medical_record_id);
  nextIdCounter += 1;
  const now = new Date().toISOString();
  const created: LesionEpisode = {
    id: `ep-${nextIdCounter}`,
    ...payload,
    created_at: now,
    updated_at: now,
  };
  episodesStore = [created, ...episodesStore];
  return created;
}

export async function mockGetLesionEpisode(
  episodeId: string,
): Promise<LesionEpisode> {
  if (forcedErrorCode === '1004') {
    throw createMockError('1004');
  }
  const found = episodesStore.find(ep => ep.id === episodeId);
  if (!found) {
    throw createMockError('1004');
  }
  return found;
}

export async function mockUpdateLesionEpisode(
  episodeId: string,
  payload: Partial<LesionEpisodeCreatePayload>,
): Promise<LesionEpisode> {
  const existing = await mockGetLesionEpisode(episodeId);
  assertMockWritable(existing.medical_record_id);
  const updated: LesionEpisode = {
    ...existing,
    ...payload,
    updated_at: new Date().toISOString(),
  };
  episodesStore = episodesStore.map(ep => (ep.id === episodeId ? updated : ep));
  return updated;
}

export async function mockDeleteLesionEpisode(
  episodeId: string,
): Promise<void> {
  const existing = await mockGetLesionEpisode(episodeId);
  assertMockWritable(existing.medical_record_id);
  episodesStore = episodesStore.filter(ep => ep.id !== episodeId);
}

export async function mockListLesionLocationsByEpisode(
  episodeId: string,
): Promise<LesionLocation[]> {
  if (forcedErrorCode === '1004') {
    throw createMockError('1004');
  }
  return locationsStore.filter(loc => loc.episode_id === episodeId);
}

export async function mockCreateLesionLocation(
  payload: LesionLocationCreatePayload,
): Promise<LesionLocation> {
  const parentEpisode = episodesStore.find(ep => ep.id === payload.episode_id);
  assertMockWritable(parentEpisode?.medical_record_id);
  nextIdCounter += 1;
  const created: LesionLocation = {
    id: `loc-${nextIdCounter}`,
    ...payload,
    created_at: new Date().toISOString(),
  };
  locationsStore = [...locationsStore, created];
  return created;
}

export async function mockUpdateLesionLocation(
  locationId: string,
  payload: Partial<LesionLocationCreatePayload>,
): Promise<LesionLocation> {
  const existing = locationsStore.find(loc => loc.id === locationId);
  if (!existing) {
    throw createMockError('1004');
  }
  const parentEpisode = episodesStore.find(ep => ep.id === existing.episode_id);
  assertMockWritable(parentEpisode?.medical_record_id);

  const updated: LesionLocation = { ...existing, ...payload };
  locationsStore = locationsStore.map(loc =>
    loc.id === locationId ? updated : loc,
  );
  return updated;
}

export async function mockDeleteLesionLocation(
  locationId: string,
): Promise<void> {
  const existing = locationsStore.find(loc => loc.id === locationId);
  if (!existing) {
    throw createMockError('1004');
  }
  const parentEpisode = episodesStore.find(ep => ep.id === existing.episode_id);
  assertMockWritable(parentEpisode?.medical_record_id);
  locationsStore = locationsStore.filter(loc => loc.id !== locationId);
}

export async function mockListLesionPhotosByLocation(
  locationId: string,
): Promise<LesionPhoto[]> {
  if (forcedErrorCode === '1004') {
    throw createMockError('1004');
  }
  return photosStore.filter(photo => photo.location_id === locationId);
}

export async function mockCreateLesionPhoto(
  payload: LesionPhotoCreatePayload,
): Promise<LesionPhoto> {
  const location = locationsStore.find(loc => loc.id === payload.location_id);
  const parentEpisode = location
    ? episodesStore.find(ep => ep.id === location.episode_id)
    : undefined;
  assertMockWritable(parentEpisode?.medical_record_id);

  nextIdCounter += 1;
  const created: LesionPhoto = {
    id: `lphoto-${nextIdCounter}`,
    ...payload,
    attachment: {
      id: payload.attachment_id,
      file_url: `https://mock.drmayday.local/media/${payload.attachment_id}.jpg`,
    },
    created_at: new Date().toISOString(),
  };
  photosStore = [...photosStore, created];
  return created;
}

export async function mockUpdateLesionPhoto(
  photoId: string,
  payload: Partial<LesionPhotoCreatePayload>,
): Promise<LesionPhoto> {
  const existing = photosStore.find(p => p.id === photoId);
  if (!existing) {
    throw createMockError('1004');
  }
  const location = locationsStore.find(loc => loc.id === existing.location_id);
  const parentEpisode = location
    ? episodesStore.find(ep => ep.id === location.episode_id)
    : undefined;
  assertMockWritable(parentEpisode?.medical_record_id);

  const updated: LesionPhoto = { ...existing, ...payload };
  photosStore = photosStore.map(p => (p.id === photoId ? updated : p));
  return updated;
}

export async function mockDeleteLesionPhoto(photoId: string): Promise<void> {
  const existing = photosStore.find(p => p.id === photoId);
  if (!existing) {
    throw createMockError('1004');
  }
  const location = locationsStore.find(loc => loc.id === existing.location_id);
  const parentEpisode = location
    ? episodesStore.find(ep => ep.id === location.episode_id)
    : undefined;
  assertMockWritable(parentEpisode?.medical_record_id);
  photosStore = photosStore.filter(p => p.id !== photoId);
}
