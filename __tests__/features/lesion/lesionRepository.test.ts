import { onlineManager } from '@tanstack/react-query';
import { apiClient } from '../../../src/core/api/apiClient';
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
    const list = await listLesionEpisodes({ medical_record_id: 'mr-active-001' });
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

  it('uses /api/v1/lesion-photos/location/:location_id for lphoto02 per ADR-0002', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: 1000,
        data: [
          {
            id: 'lp-1',
            location_id: 'loc-99',
            attachment_id: 'att-99',
            milestone: 'peak',
            taken_at: '2026-11-26T10:00:00Z',
            itch_score: '8',
            pain_score: '3',
            burn_score: '5',
          },
        ],
      },
    });

    const photos = await listLesionPhotosByLocation('loc-99', {
      useMock: false,
    });

    expect(getSpy).toHaveBeenCalledWith('/api/v1/lesion-photos/location/loc-99');
    expect(photos[0].itch_score).toBe(8);
    expect(photos[0].milestone).toBe('peak');
  });

  it('detects 9994 (no active record) and 1010 (completed record) errors', async () => {
    setMockMedicalRecordStatus('mr-none', 'none');
    let err9994: unknown;
    try {
      await listLesionEpisodes({ medical_record_id: 'mr-none' });
    } catch (err) {
      err9994 = err;
    }
    expect(isNoActiveMedicalRecordError(err9994)).toBe(true);

    setMockLesionForcedError('1010');
    let err1010: unknown;
    try {
      await createLesionEpisode({
        medical_record_id: 'mr-active-001',
        name: 'Blocked',
        occurred_at: '2026-11-26T10:00:00Z',
        context_tags: [],
      });
    } catch (err) {
      err1010 = err;
    }
    expect(isCompletedMedicalRecordError(err1010)).toBe(true);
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
