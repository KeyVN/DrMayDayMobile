import {
  clearMedicalCache,
  getMedicalMmkv,
  getPreferencesMmkv,
} from '../../../src/core/storage/mmkvStorage';
import {
  PENDING_PATIENT_BIOMETRICS_USER_ID,
  clearPatientLocalBiometrics,
  getPatientLocalBiometricsKey,
  loadPatientLocalBiometrics,
  migratePendingPatientLocalBiometrics,
  savePatientLocalBiometrics,
  validatePatientBiometricsInput,
} from '../../../src/features/profile/storage/patientLocalBiometricsStore';

describe('patientLocalBiometricsStore', () => {
  beforeEach(() => {
    const mmkv = require('react-native-mmkv') as {
      __resetMockMmkv?: () => void;
    };
    mmkv.__resetMockMmkv?.();
    clearMedicalCache();
  });

  it('persists and loads visitType, hisCode, heightCm, and weightKg in encrypted medical MMKV', () => {
    const saved = savePatientLocalBiometrics('pat-101', {
      visitType: 'returning',
      hisCode: '  DL-2026-0123  ',
      heightCm: 158,
      weightKg: 52,
      updatedAt: '2026-12-27T10:00:00.000Z',
    });

    expect(saved).toEqual({
      visitType: 'returning',
      hisCode: 'DL-2026-0123',
      heightCm: 158,
      weightKg: 52,
      updatedAt: '2026-12-27T10:00:00.000Z',
    });

    expect(loadPatientLocalBiometrics('pat-101')).toEqual(saved);
    expect(
      getPreferencesMmkv().getString(getPatientLocalBiometricsKey('pat-101')),
    ).toBeTruthy();
  });

  it('rejects negative or non-finite height/weight values when saving', () => {
    expect(() =>
      savePatientLocalBiometrics('pat-101', { heightCm: -150 }),
    ).toThrow(/Chiều cao/);
    expect(() =>
      savePatientLocalBiometrics('pat-101', { weightKg: 0 }),
    ).toThrow(/Cân nặng/);
    expect(() =>
      savePatientLocalBiometrics('pat-101', { heightCm: Number.NaN }),
    ).toThrow(/Chiều cao/);
    expect(loadPatientLocalBiometrics('pat-101')).toBeNull();
  });

  it('validates raw text inputs with concise Vietnamese error messages', () => {
    expect(
      validatePatientBiometricsInput({ heightText: '158', weightText: '52.5' }),
    ).toEqual({
      valid: true,
      heightCm: 158,
      weightKg: 52.5,
    });

    expect(
      validatePatientBiometricsInput({ heightText: '', weightText: '' }),
    ).toEqual({
      valid: true,
      heightCm: null,
      weightKg: null,
    });

    const invalid = validatePatientBiometricsInput({
      heightText: '-10',
      weightText: 'abc',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.heightError).toContain('Chiều cao');
    expect(invalid.weightError).toContain('Cân nặng');
  });

  it('preserves per-user biometrics across clearMedicalCache() on logout while isolating users (P2-9)', () => {
    getPreferencesMmkv().set('ui-pref-keep', 'yes');
    savePatientLocalBiometrics('pat-101', {
      visitType: 'returning',
      hisCode: 'DL-2026-0999',
      heightCm: 165,
      weightKg: 60,
    });

    clearMedicalCache();

    expect(loadPatientLocalBiometrics('pat-101')).toMatchObject({
      visitType: 'returning',
      hisCode: 'DL-2026-0999',
      heightCm: 165,
      weightKg: 60,
    });
    expect(loadPatientLocalBiometrics('pat-202')).toBeNull();
    expect(getPreferencesMmkv().getString('ui-pref-keep')).toBe('yes');
  });

  it('removes corrupt payloads safely and clears individual keys', () => {
    const key = getPatientLocalBiometricsKey('pat-bad');
    getMedicalMmkv().set(key, '{not-valid-json');
    expect(loadPatientLocalBiometrics('pat-bad')).toBeNull();
    expect(getMedicalMmkv().getString(key)).toBeUndefined();

    savePatientLocalBiometrics('pat-clear', {
      visitType: 'first_time',
      heightCm: 170,
    });
    clearPatientLocalBiometrics('pat-clear');
    expect(loadPatientLocalBiometrics('pat-clear')).toBeNull();
  });

  it('P2-9: survives clearMedicalCache on logout for the same userId', () => {
    savePatientLocalBiometrics('pat-persist-91', {
      visitType: 'returning',
      hisCode: 'DL-2026-QA01',
      heightCm: 170,
      weightKg: 65,
      career: 'Công nhân',
    });
    clearMedicalCache();
    expect(loadPatientLocalBiometrics('pat-persist-91')).toMatchObject({
      hisCode: 'DL-2026-QA01',
      heightCm: 170,
      weightKg: 65,
      career: 'Công nhân',
    });
  });

  it('migrates pending signup biometrics to the authenticated userId', () => {
    savePatientLocalBiometrics(PENDING_PATIENT_BIOMETRICS_USER_ID, {
      visitType: 'returning',
      hisCode: 'DL-2026-0007',
      heightCm: 160,
      weightKg: 54,
      updatedAt: '2026-12-27T11:00:00.000Z',
    });

    const migrated = migratePendingPatientLocalBiometrics('pat-99');
    expect(migrated).toEqual({
      visitType: 'returning',
      hisCode: 'DL-2026-0007',
      heightCm: 160,
      weightKg: 54,
      updatedAt: '2026-12-27T11:00:00.000Z',
    });
    expect(loadPatientLocalBiometrics('pat-99')).toEqual(migrated);
    expect(
      loadPatientLocalBiometrics(PENDING_PATIENT_BIOMETRICS_USER_ID),
    ).toBeNull();
  });

  it('CR-3/CR-4: blocks cross-account pending migration when phone differs and preserves career when phone matches', () => {
    savePatientLocalBiometrics(PENDING_PATIENT_BIOMETRICS_USER_ID, {
      visitType: 'returning',
      hisCode: 'DL-2026-99999',
      heightCm: 162,
      weightKg: 54,
      career: 'Công nhân',
      pendingPhone: '0987654321',
    });

    expect(
      migratePendingPatientLocalBiometrics('pat-other', '0912345678'),
    ).toBeNull();
    expect(loadPatientLocalBiometrics('pat-other')).toBeNull();

    const migrated = migratePendingPatientLocalBiometrics(
      'pat-owner',
      '0987654321',
    );
    expect(migrated?.hisCode).toBe('DL-2026-99999');
    expect(migrated?.career).toBe('Công nhân');
    expect(
      loadPatientLocalBiometrics(PENDING_PATIENT_BIOMETRICS_USER_ID),
    ).toBeNull();
  });
});
