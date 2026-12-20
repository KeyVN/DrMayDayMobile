import {
  createEmptyAllergyTriggersDraft,
  type PatientScreeningSession,
} from '../../../src/contracts/patientScreening.contract';
import {
  clearMedicalCache,
  getMedicalMmkv,
  getPreferencesMmkv,
} from '../../../src/core/storage/mmkvStorage';
import {
  SCREENING_DRAFT_KEY_PREFIX,
  clearScreeningDraft,
  getScreeningDraftKey,
  loadScreeningDraft,
  patchScreeningDraft,
  saveScreeningDraft,
} from '../../../src/features/patient-screening/storage/screeningDraftStore';

describe('screeningDraftStore', () => {
  beforeEach(() => {
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
  });

  afterEach(() => {
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
  });

  it('saves and loads a complete PatientScreeningSession in encrypted medical MMKV', () => {
    const updatedAt = '2026-12-20T10:15:00.000Z';
    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.food = {
      suspectedAgent: 'Tôm sú',
      exposureDuration: '30 phút',
      previousSimilarReaction: 'yes',
    };
    allergyTriggers.hasAnaphylaxisHistory = 'yes';
    allergyTriggers.anaphylaxisTriggerDetail = 'Khó thở sau ăn hải sản';
    allergyTriggers.comorbidities = ['asthma', 'allergic_rhinitis'];

    const session: Omit<PatientScreeningSession, 'updatedAt'> & {
      updatedAt: string;
    } = {
      userId: 'patient-1',
      branchType: 'acute',
      templateId: 'tmpl-urticaria-acute',
      photoComparison: {
        previousPhotoUri: 'file:///old.jpg',
        newPhotoUri: 'file:///new.jpg',
        outcome: 'worsening_rapidly',
        note: 'Lan rộng hơn',
        comparedAt: '2026-12-20T10:10:00.000Z',
      },
      allergyTriggers,
      riskAssessment: {
        level: 'high',
        recommendHospital: true,
        reasons: [
          {
            code: 'RAPID_WORSENING',
            title: 'Tổn thương tiến triển nhanh',
            detail: 'Ảnh mới nặng hơn rõ rệt so với ảnh cũ.',
            source: 'photo_comparison',
          },
        ],
        evaluatedAt: '2026-12-20T10:12:00.000Z',
      },
      updatedAt,
    };

    const saved = saveScreeningDraft(session);
    const key = getScreeningDraftKey('patient-1');

    expect(key).toBe(`${SCREENING_DRAFT_KEY_PREFIX}patient-1`);
    expect(saved).toEqual(session);
    expect(loadScreeningDraft('patient-1')).toEqual(session);
    expect(getMedicalMmkv().getString(key)).toBeDefined();
    expect(getPreferencesMmkv().getAllKeys()).toHaveLength(0);
  });

  it('never writes sensitive screening drafts into drmayday-preferences and clears on clearMedicalCache()', () => {
    getPreferencesMmkv().set('theme-mode', 'warm-paper');

    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.medication = {
      suspectedAgent: 'Penicillin',
      exposureDuration: '1 giờ',
      previousSimilarReaction: 'yes',
    };

    saveScreeningDraft({
      userId: 'patient-logout',
      allergyTriggers,
    });

    const key = getScreeningDraftKey('patient-logout');
    expect(getPreferencesMmkv().getString(key)).toBeUndefined();
    expect(getPreferencesMmkv().getAllKeys()).toEqual(['theme-mode']);
    expect(loadScreeningDraft('patient-logout')).not.toBeNull();

    clearMedicalCache();

    expect(loadScreeningDraft('patient-logout')).toBeNull();
    expect(getMedicalMmkv().getString(key)).toBeUndefined();
    expect(getPreferencesMmkv().getString('theme-mode')).toBe('warm-paper');
  });

  it('patches partial steps without overwriting other screening slices', () => {
    patchScreeningDraft('patient-merge', {
      branchType: 'chronic',
      templateId: 'tmpl-chronic',
      photoComparison: {
        newPhotoUri: 'file:///new.jpg',
        outcome: 'unchanged',
        comparedAt: '2026-12-20T09:00:00.000Z',
      },
      updatedAt: '2026-12-20T09:00:00.000Z',
    });

    const allergyTriggers = createEmptyAllergyTriggersDraft();
    allergyTriggers.comorbidities = ['mast_cell_disorder'];

    patchScreeningDraft('patient-merge', {
      allergyTriggers,
      updatedAt: '2026-12-20T09:05:00.000Z',
    });

    patchScreeningDraft('patient-merge', {
      riskAssessment: {
        level: 'high',
        recommendHospital: true,
        reasons: [],
        evaluatedAt: '2026-12-20T09:06:00.000Z',
      },
      updatedAt: '2026-12-20T09:06:00.000Z',
    });

    const loaded = loadScreeningDraft('patient-merge');
    expect(loaded?.branchType).toBe('chronic');
    expect(loaded?.templateId).toBe('tmpl-chronic');
    expect(loaded?.photoComparison?.outcome).toBe('unchanged');
    expect(loaded?.allergyTriggers?.comorbidities).toEqual([
      'mast_cell_disorder',
    ]);
    expect(loaded?.riskAssessment?.level).toBe('high');
    expect(loaded?.updatedAt).toBe('2026-12-20T09:06:00.000Z');
  });

  it('isolates drafts strictly by userId and clears single draft safely', () => {
    const draftA = createEmptyAllergyTriggersDraft();
    draftA.food.suspectedAgent = 'Cua biển';
    const draftB = createEmptyAllergyTriggersDraft();
    draftB.insect.suspectedAgent = 'Ong vò vẽ';

    saveScreeningDraft({ userId: 'patient-a', allergyTriggers: draftA });
    saveScreeningDraft({ userId: 'patient-b', allergyTriggers: draftB });

    expect(
      loadScreeningDraft('patient-a')?.allergyTriggers?.food.suspectedAgent,
    ).toBe('Cua biển');
    expect(
      loadScreeningDraft('patient-b')?.allergyTriggers?.insect.suspectedAgent,
    ).toBe('Ong vò vẽ');

    clearScreeningDraft('patient-a');
    expect(loadScreeningDraft('patient-a')).toBeNull();
    expect(loadScreeningDraft('patient-b')).not.toBeNull();
  });

  it('deletes corrupt JSON, wrong schema version, or mismatched userId and returns null', () => {
    const corruptKey = getScreeningDraftKey('patient-corrupt');
    getMedicalMmkv().set(corruptKey, '{broken-json');
    expect(loadScreeningDraft('patient-corrupt')).toBeNull();
    expect(getMedicalMmkv().getString(corruptKey)).toBeUndefined();

    const oldVersionKey = getScreeningDraftKey('patient-old-ver');
    getMedicalMmkv().set(
      oldVersionKey,
      JSON.stringify({
        version: 99,
        userId: 'patient-old-ver',
        updatedAt: '2026-12-20T09:00:00.000Z',
      }),
    );
    expect(loadScreeningDraft('patient-old-ver')).toBeNull();
    expect(getMedicalMmkv().getString(oldVersionKey)).toBeUndefined();

    const mismatchKey = getScreeningDraftKey('patient-expected');
    getMedicalMmkv().set(
      mismatchKey,
      JSON.stringify({
        version: 1,
        userId: 'patient-other',
        updatedAt: '2026-12-20T09:00:00.000Z',
      }),
    );
    expect(loadScreeningDraft('patient-expected')).toBeNull();
    expect(getMedicalMmkv().getString(mismatchKey)).toBeUndefined();
  });

  it('handles blank userId defensively', () => {
    expect(loadScreeningDraft('   ')).toBeNull();
    expect(() => clearScreeningDraft('   ')).not.toThrow();
    expect(() => saveScreeningDraft({ userId: '   ' })).toThrow();
    expect(() => patchScreeningDraft('   ', {})).toThrow();
  });
});
