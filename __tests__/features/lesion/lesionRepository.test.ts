import { onlineManager } from '@tanstack/react-query';
import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import {
  resetMockLesionState,
  setMockLesionForcedError,
  setMockMedicalRecordStatus,
} from '../../../src/features/lesion/api/lesionMock';
import {
  createLesionEpisode,
  createLesionLocation,
  createLesionPhoto,
  deleteLesionEpisode,
  deleteLesionLocation,
  deleteLesionPhoto,
  getLesionEpisode,
  isCompletedMedicalRecordError,
  isNoActiveMedicalRecordError,
  listLesionEpisodes,
  listLesionLocationsByEpisode,
  listLesionPhotosByLocation,
  updateLesionEpisode,
} from '../../../src/features/lesion/api/lesionRepository';

describe('lesionRepository', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    resetMockLesionState();
    jest.restoreAllMocks();
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    resetMockLesionState();
  });

  it('supports CRUD for episodes (lesion01/02/03/04/06), locations (loc01/03/05), and photos (lphoto01/02/04)', async () => {
    const list = await listLesionEpisodes({
      medical_record_id: 'mr-active-001',
    });
    expect(list.items.length).toBeGreaterThan(0);

    const createdEp = await createLesionEpisode({
      medical_record_id: 'mr-active-001',
      name: 'Đợt test',
      occurred_at: '2026-11-26T09:00:00Z',
      context_tags: ['Vận động'],
    });
    expect(createdEp.id).toBeTruthy();

    const fetchedEp = await getLesionEpisode(createdEp.id);
    expect(fetchedEp.name).toBe('Đợt test');

    const updatedEp = await updateLesionEpisode(createdEp.id, {
      name: 'Đợt test đã sửa',
    });
    expect(updatedEp.name).toBe('Đợt test đã sửa');

    const createdLoc = await createLesionLocation({
      episode_id: createdEp.id,
      body_part: 'chest',
    });
    const locs = await listLesionLocationsByEpisode(createdEp.id);
    expect(locs.some(l => l.id === createdLoc.id)).toBe(true);

    const createdPhoto = await createLesionPhoto({
      location_id: createdLoc.id,
      attachment_id: 'att-test-1',
      milestone: 'start',
      taken_at: '2026-11-26T09:05:00Z',
      itch_score: 6,
      pain_score: 1,
      burn_score: 2,
    });
    const photos = await listLesionPhotosByLocation(createdLoc.id);
    expect(photos.some(p => p.id === createdPhoto.id)).toBe(true);

    await deleteLesionPhoto(createdPhoto.id);
    await deleteLesionLocation(createdLoc.id);
    await deleteLesionEpisode(createdEp.id);
  });

  it('uses /api/v1/lesion-episodes and query params for locations/photos with OpenAPI DTO mapping', async () => {
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: 1000,
          data: [
            {
              episode_id: 42,
              chronic_record_id: 10,
              lesion_episode_name: 'Đợt bùng phát mới',
              onset_at: '2026-11-26T09:00:00Z',
              occurrence_context: '["Sau ăn hải sản"]',
              medication_used_near_onset: 'Cetirizine',
              medication_duration_before_onset: '4',
              time_unit: 'hour',
              episode_details: 'Chi tiết đợt',
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: 1000,
          data: [
            {
              location_id: 77,
              episode_id: 42,
              body_location: 'left_arm',
              related_medicine_name: 'Cetirizine',
            },
          ],
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: 1000,
          data: [
            {
              photo_id: 1,
              location_id: 99,
              attachment_id: 500,
              progression_stage: 'peak',
              captured_at: '2026-11-26T10:00:00Z',
              diem_ngua_nrs: '8',
              diem_dau_nrs: '3',
              diem_bong_rat_nrs: '5',
              wheal_count: 12,
              local_auas_index: 4.5,
              photo_url: 'https://minio.drmayday.vn/lesion-500.jpg',
              attachment: {
                attachment_id: 500,
                file_url: 'https://fallback.drmayday.vn/lesion-500.jpg',
              },
            },
          ],
        },
      });

    const episodes = await listLesionEpisodes(
      { chronic_record_id: '10' },
      { useMock: false },
    );
    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/v1/lesion-episodes', {
      params: { chronic_record_id: '10' },
    });
    expect(episodes.items[0]).toMatchObject({
      id: '42',
      medical_record_id: '10',
      name: 'Đợt bùng phát mới',
      context_tags: ['Sau ăn hải sản'],
      medication_name: 'Cetirizine',
      medication_taken_ago: 4,
      medication_unit: 'hour',
      description: 'Chi tiết đợt',
    });

    const locations = await listLesionLocationsByEpisode('42', {
      useMock: false,
    });
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v1/lesion-locations', {
      params: { episode_id: '42' },
    });
    expect(locations[0]).toMatchObject({
      id: '77',
      episode_id: '42',
      body_part: 'left_arm',
      medication_name: 'Cetirizine',
    });

    const photos = await listLesionPhotosByLocation('99', {
      useMock: false,
      episodeId: '42',
    });
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/v1/lesion-photos', {
      params: { location_id: '99', episode_id: '42' },
    });
    expect(photos[0]).toMatchObject({
      id: '1',
      location_id: '99',
      attachment_id: '500',
      milestone: 'peak',
      itch_score: 8,
      pain_score: 3,
      burn_score: 5,
      hives_count: 12,
      local_auas: 4.5,
      attachment: {
        id: '500',
        file_url: 'https://minio.drmayday.vn/lesion-500.jpg',
      },
    });
  });

  it('detects 1004 (no active record) and 1005 (completed record) errors', async () => {
    setMockMedicalRecordStatus('mr-none', 'none');
    let err1004: unknown;
    try {
      await listLesionEpisodes({ medical_record_id: 'mr-none' });
    } catch (err) {
      err1004 = err;
    }
    expect(isNoActiveMedicalRecordError(err1004)).toBe(true);

    setMockLesionForcedError('1005');
    let err1005: unknown;
    try {
      await createLesionEpisode({
        medical_record_id: 'mr-active-001',
        name: 'Blocked',
        occurred_at: '2026-11-26T10:00:00Z',
        context_tags: [],
      });
    } catch (err) {
      err1005 = err;
    }
    expect(isCompletedMedicalRecordError(err1005)).toBe(true);
  });

  it('narrows isCompletedMedicalRecordError to completed/closed records and excludes 409/1005 child conflicts', () => {
    const completedVn = new ApiError(
      'Hồ sơ bệnh án đã hoàn tất, không thể chỉnh sửa tổn thương.',
      { code: '1005', status: 409 },
    );
    const closedEn = new ApiError('Medical record is closed and locked.', {
      code: '1005',
      status: 409,
    });
    const childConflictVn = new ApiError(
      'Đợt tổn thương vẫn còn vị trí hoặc hình ảnh đính kèm.',
      { code: '1005', status: 409 },
    );
    const genericConflict = new ApiError(
      'Thao tác bị xung đột hoặc dữ liệu đã tồn tại.',
      { code: '1005', status: 409 },
    );

    expect(isCompletedMedicalRecordError(completedVn)).toBe(true);
    expect(isCompletedMedicalRecordError(closedEn)).toBe(true);
    expect(isCompletedMedicalRecordError(childConflictVn)).toBe(false);
    expect(isCompletedMedicalRecordError(genericConflict)).toBe(false);
  });

  it('blocks writes when offline per ADR-0004', async () => {
    onlineManager.setOnline(false);
    await expect(
      createLesionEpisode({
        medical_record_id: 'mr-active-001',
        name: 'Offline',
        occurred_at: '2026-11-26T10:00:00Z',
        context_tags: [],
      }),
    ).rejects.toThrow(/ngoại tuyến/i);
  });
});
