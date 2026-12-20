import { onlineManager } from '@tanstack/react-query';
import { ApiError, apiClient } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import {
  createStimulationTestResults,
  deleteRecordAttachment,
  deleteStimulationTestResult,
  getLabResults,
  getLegacyPrescriptions,
  getRecordAttachments,
  getStimulationTestSession,
  getStopMedicationInstructions,
  getTestTypes,
  getWhealCharacteristics,
  updateStimulationTestResult,
  uploadRecordAttachment,
  upsertLabResults,
  upsertStimulationTestSession,
  upsertStopMedicationInstructions,
} from '../../../src/features/doctor-clinical/api/clinicalCatalogRepository';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';

describe('clinicalCatalogRepository', () => {
  beforeEach(() => {
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv();
    resetDoctorClinicalMockStore();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  it('reads wheal characteristics and all 7 CIndU test types', async () => {
    const wheals = await getWhealCharacteristics();
    expect(wheals.length).toBeGreaterThanOrEqual(3);
    expect(wheals[0].wheal_characteristic_id).toBeTruthy();

    const testTypes = await getTestTypes();
    expect(testTypes.length).toBeGreaterThanOrEqual(7);
    expect(testTypes[0].test_type_id).toBeTruthy();
  });

  it('upserts stimulation session, creates/updates/deletes test results', async () => {
    const session = await upsertStimulationTestSession('mr-001', '1001', {
      antihistamine_discontinued: true,
      antihistamine_discontinuation_days: 3,
      corticosteroid_discontinued: true,
      corticosteroid_discontinuation_days: 7,
    });
    expect(session.antihistamine_discontinuation_days).toBe(3);

    const createdResults = await createStimulationTestResults('mr-001', '1001', {
      items: [
        {
          test_type_id: '2',
          result: 'Duong tinh',
          numeric_threshold: 8,
          unit: 'C',
          itch_nrs_score: 6,
          pain_nrs_score: 1,
          burning_nrs_score: 2,
        },
      ],
    });
    expect(createdResults).toHaveLength(1);
    expect(createdResults[0].result).toBe('Duong tinh');

    const updated = await updateStimulationTestResult(
      createdResults[0].stimulation_test_result_id,
      { numeric_threshold: 10, itch_nrs_score: 5 },
    );
    expect(updated.numeric_threshold).toBe(10);
    expect(updated.itch_nrs_score).toBe(5);

    const detail = await getStimulationTestSession('mr-001', '1001');
    expect(
      detail.results.some(
        r =>
          r.stimulation_test_result_id ===
          createdResults[0].stimulation_test_result_id,
      ),
    ).toBe(true);

    await deleteStimulationTestResult(
      createdResults[0].stimulation_test_result_id,
    );
    const detailAfterDelete = await getStimulationTestSession('mr-001', '1001');
    expect(
      detailAfterDelete.results.some(
        r =>
          r.stimulation_test_result_id ===
          createdResults[0].stimulation_test_result_id,
      ),
    ).toBe(false);
  });

  it('upserts and reads lab results for both MAN and CAP and enforces ASST rule', async () => {
    const manLab = await upsertLabResults({
      record_id: 'mr-001',
      phien_kham_id: '1001',
      wbc: 7.2,
      crp: 2.1,
      eo: 0.31,
      tsh: 1.92,
      anti_tpo: 68,
      test_huyet_thanh_tu_than: 'Duong tinh',
      asst_duong_kinh_mm: 6,
      bat_ket_qua: 'Chua lam',
      ige_khang_il24_ket_qua: 'Chua lam',
    });
    expect(manLab.loai).toBe('MAN');
    expect(manLab.asst_duong_kinh_mm).toBe(6);

    const loadedManLab = await getLabResults('1001');
    expect(loadedManLab.anti_tpo).toBe(68);

    const capLab = await upsertLabResults({
      record_id: 'mr-002',
      phien_kham_id: '1002',
      wbc: 11.4,
      lym: 2.1,
      neu: 8.2,
      plt: 260,
      tryptase_cap: 14.5,
      tryptase_nen: 4.2,
    });
    expect(capLab.loai).toBe('CAP');
    expect(capLab.tryptase_cap).toBe(14.5);

    await expect(
      upsertLabResults({
        record_id: 'mr-001',
        phien_kham_id: '1001',
        test_huyet_thanh_tu_than: 'Am tinh',
        asst_duong_kinh_mm: 5,
      }),
    ).rejects.toMatchObject({ code: '1001' });
  });

  it('reads legacy prescriptions, upserts stop-instructions, and falls back to local draft on transient failure/offline', async () => {
    const prescriptions = await getLegacyPrescriptions({ recordId: 'mr-001' });
    expect(prescriptions.length).toBeGreaterThanOrEqual(1);
    const rxId = prescriptions[0].prescription_id;

    const plan = await upsertStopMedicationInstructions({
      don_thuoc_id: rxId,
      instructions: [
        {
          thuoc_can_ngung: 'Cetirizine',
          ngung_tu_ngay: '2026-10-10',
          thoi_gian_ngung_ngay: 3,
          muc_dich: 'Test kich thich',
        },
      ],
    });
    expect(plan.ngung_thuoc_lan_sau).toBe(true);
    expect(plan.is_local_draft).toBeFalsy();

    const loadedPlan = await getStopMedicationInstructions(rxId);
    expect(loadedPlan.instructions).toHaveLength(1);

    // Offline fallback -> saves local draft instead of losing data
    onlineManager.setOnline(false);
    const offlinePlan = await upsertStopMedicationInstructions(
      {
        don_thuoc_id: rxId,
        instructions: [
          {
            thuoc_can_ngung: 'Bilastine',
            thoi_gian_ngung_ngay: 5,
            muc_dich: 'Khac',
            muc_dich_khac_ghi_ro: 'Chuẩn bị test da',
          },
        ],
      },
      { medicalRecordId: 'mr-001' },
    );
    expect(offlinePlan.is_local_draft).toBe(true);
    expect(offlinePlan.instructions[0].thuoc_can_ngung).toBe('Bilastine');
    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.syncState).toBe('local_draft');
    expect(draft?.sections.stop_instructions).toBeTruthy();

    // Transient 5xx server failure on live API also falls back to local draft
    onlineManager.setOnline(true);
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest
      .spyOn(apiClient, 'put')
      .mockRejectedValueOnce(new ApiError('Server busy', { status: 503 }));

    const serverFallback = await upsertStopMedicationInstructions(
      {
        don_thuoc_id: rxId,
        instructions: [
          {
            thuoc_can_ngung: 'Fexofenadine',
            thoi_gian_ngung_ngay: 3,
            muc_dich: 'Test huyet thanh tu than',
          },
        ],
      },
      { medicalRecordId: 'mr-001' },
    );
    expect(serverFallback.is_local_draft).toBe(true);
    expect(serverFallback.instructions[0].thuoc_can_ngung).toBe('Fexofenadine');
  });

  it('validates LabResult live Axios response coercion and manages attachments', async () => {
    const uploaded = await uploadRecordAttachment({
      record_id: 'mr-001',
      uri: 'file:///tmp/wheal.jpg',
      file_name: 'wheal.jpg',
      mime_type: 'image/jpeg',
      purpose_category: 'LESION_PHOTO',
      file_description: 'Sẩn phù cẳng tay',
    });
    expect(uploaded.record_id).toBe('mr-001');

    const list = await getRecordAttachments('mr-001');
    expect(list.some(a => a.attachment_id === uploaded.attachment_id)).toBe(
      true,
    );

    await deleteRecordAttachment(uploaded.attachment_id);
    const listAfter = await getRecordAttachments('mr-001');
    expect(
      listAfter.some(a => a.attachment_id === uploaded.attachment_id),
    ).toBe(false);

    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          lab_result_id: 99,
          record_id: 501,
          phien_kham_id: 1001,
          loai: 'MAN',
          wbc: '7.2',
          crp: 2.1,
          asst_duong_kinh_mm: '6.5',
          test_huyet_thanh_tu_than: 'Duong tinh',
        },
      },
    });
    const liveLab = await getLabResults('1001');
    expect(liveLab.lab_result_id).toBe('99');
    expect(liveLab.wbc).toBe(7.2);
    expect(liveLab.asst_duong_kinh_mm).toBe(6.5);
  });

  it('calls /api/v1/stop-instructions and parses OpenAPI English lab result fields', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            lab_result_id: 101,
            record_id: 501,
            exam_id: 1001,
            loai: 'MAN',
            total_ige: 310,
            asst_wheal_diameter_mm: 7,
            autologous_serum_skin_test_result: 'Duong tinh',
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            prescription_id: 15,
            stop_medication_next_time: true,
            instructions: [],
          },
        },
      });
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          prescription_id: 15,
          stop_medication_next_time: true,
          instructions: [],
        },
      },
    });

    const lab = await getLabResults('1001');
    expect(lab.phien_kham_id).toBe('1001');
    expect(lab.ige_toan_phan).toBe(310);
    expect(lab.asst_duong_kinh_mm).toBe(7);

    const stopPlan = await getStopMedicationInstructions('15');
    expect(getSpy).toHaveBeenLastCalledWith('/api/v1/stop-instructions', {
      params: { prescription_id: 15 },
    });
    expect(stopPlan.don_thuoc_id).toBe('15');
    expect(stopPlan.ngung_thuoc_lan_sau).toBe(true);

    await upsertStopMedicationInstructions({
      don_thuoc_id: '15',
      instructions: [],
    });
    expect(putSpy).toHaveBeenCalledWith('/api/v1/stop-instructions', {
      prescription_id: 15,
      instructions: [],
    });
  });
});
