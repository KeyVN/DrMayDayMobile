import { onlineManager } from '@tanstack/react-query';
import { ApiError, apiClient } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import {
  addLesionDetailsBulk,
  addVitalSigns,
  createExam,
  deleteLesionDetail,
  getActivityAssessment,
  getDoctorClinicalErrorMessage,
  getExamDetail,
  getExamsByRecord,
  getLesionDetails,
  getPatientExamHistory,
  getProms,
  getVitalSigns,
  updateExam,
  updateLesionDetail,
  updateMedicalRecordAdministrative,
  upsertAcuteDiagnosis,
  upsertAcuteExamFindings,
  upsertActivityAssessment,
  upsertAllergyContext,
  upsertChronicDiagnosis,
  upsertChronicExamFindings,
  upsertInfectionStatus,
  upsertPreviousEpisodes,
  upsertProms,
  upsertSelfHistory,
} from '../../../src/features/doctor-clinical/api/examRepository';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';

describe('examRepository', () => {
  beforeEach(() => {
    resetDoctorClinicalMockStore();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  it('creates, lists, gets detail, and updates exams in mock mode', async () => {
    const examsBefore = await getExamsByRecord('mr-001');
    expect(examsBefore.length).toBeGreaterThanOrEqual(1);

    const created = await createExam({
      record_id: 'mr-001',
      exam_date: '2026-10-10',
      visit_number: 3,
      exam_session_type: 'TAI_KHAM',
      serum_sample_collected: true,
      has_fever: false,
      follow_up_date: '2026-10-24',
      visit_summary: 'Tái khám kiểm soát tốt hơn',
    });

    expect(created.record_id).toBe('mr-001');
    expect(created.record_type).toBe('MAN');
    expect(created.visit_number).toBe(3);

    const detail = await getExamDetail(created.exam_id);
    expect(detail.exam_id).toBe(created.exam_id);

    const updated = await updateExam(created.exam_id, {
      has_fever: true,
      fever_temperature_c: 38.2,
      instructions: 'Uống đủ nước và theo dõi nhiệt độ',
    });
    expect(updated.has_fever).toBe(true);
    expect(updated.fever_temperature_c).toBe(38.2);
  });

  it('supports both CAP and MAN findings, diagnosis, vital signs, lesion details, and context endpoints', async () => {
    const chronicFindings = await upsertChronicExamFindings({
      exam_id: '1001',
      currently_has_wheals: true,
      spontaneous_urticaria_predominant: true,
      currently_has_angioedema: true,
      eyelid_swelling: true,
      lip_swelling: true,
      aas7_score: 14,
      follow_up_diagnosis: 'CSU + CIndU kiểm soát chưa đạt',
    });
    expect(chronicFindings.record_type).toBe('MAN');
    expect(chronicFindings.aas7_score).toBe(14);
    expect(chronicFindings.eyelid_swelling).toBe(true);

    const acuteFindings = await upsertAcuteExamFindings({
      exam_id: '1002',
      has_wheals: true,
      has_wheal_photos: false,
      skin_symptoms: 'Mảng đỏ rải rác thân mình',
      vomiting_count: 1,
    });
    expect(acuteFindings.record_type).toBe('CAP');
    expect(acuteFindings.vomiting_count).toBe(1);

    const vital = await addVitalSigns({
      exam_id: '1001',
      measured_at: '2026-09-29T09:30:00Z',
      heart_rate: 78,
      systolic_blood_pressure: 118,
      diastolic_blood_pressure: 76,
      respiratory_rate: 18,
      oxygen_saturation: 99,
      temperature: 36.8,
      consciousness_level: 'Tinh',
    });
    expect(vital.heart_rate).toBe(78);

    const vitals = await getVitalSigns('1001');
    expect(vitals.some(v => v.vital_sign_id === vital.vital_sign_id)).toBe(true);

    const addedLesions = await addLesionDetailsBulk({
      exam_id: '1001',
      items: [
        {
          wheal_characteristic_id: '1',
          location: 'Cánh tay phải',
          size: 12,
          duration: 6,
          quantity: 5,
        },
      ],
    });
    expect(addedLesions).toHaveLength(1);
    expect(addedLesions[0].record_type).toBe('MAN');

    const updatedLesion = await updateLesionDetail(
      addedLesions[0].lesion_detail_id,
      { size: 15, location: 'Cẳng tay phải' },
      'MAN',
    );
    expect(updatedLesion.size).toBe(15);

    const lesionsAfterUpdate = await getLesionDetails('1001');
    expect(
      lesionsAfterUpdate.some(
        item => item.lesion_detail_id === addedLesions[0].lesion_detail_id,
      ),
    ).toBe(true);

    await deleteLesionDetail(addedLesions[0].lesion_detail_id, 'MAN');
    const lesionsAfterDelete = await getLesionDetails('1001');
    expect(
      lesionsAfterDelete.some(
        item => item.lesion_detail_id === addedLesions[0].lesion_detail_id,
      ),
    ).toBe(false);

    const chronicDiag = await upsertChronicDiagnosis({
      record_id: 'mr-001',
      primary_diagnosis: 'CSU + CIndU',
      csu_subtype: 'Chong lap Type I + Type IIb',
      dermographism: true,
      cold_urticaria: true,
      disease_course_manifestation: 'San phu + phu mach',
    });
    expect(chronicDiag.primary_diagnosis).toBe('CSU + CIndU');
    expect(chronicDiag.dermographism).toBe(true);

    const acuteDiag = await upsertAcuteDiagnosis({
      record_id: 'mr-002',
      hospitalized: false,
      diagnosed_common_acute_urticaria: true,
      suspected_trigger_group: 'Thuốc',
      suspected_trigger_name: 'NSAIDs',
    });
    expect(acuteDiag.record_type).toBe('CAP');
    expect(acuteDiag.suspected_trigger_name).toBe('NSAIDs');

    const selfHistory = await upsertSelfHistory({
      record_id: 'mr-001',
      atopic_history: 'Co',
      allergic_rhinitis: true,
      drug_allergy: true,
      drug_allergy_details: 'NSAIDs',
    });
    expect(selfHistory.drug_allergy).toBe(true);

    const allergy = await upsertAllergyContext({
      record_id: 'mr-002',
      suspected_medication: 'Ibuprofen',
      medication_exposure_duration: 2,
      previous_medication_reaction: true,
    });
    expect(allergy.suspected_medication).toBe('Ibuprofen');

    const prevEpisodes = await upsertPreviousEpisodes({
      record_id: 'mr-001',
      had_similar_previous_episodes: true,
      age_at_onset: 32,
      previous_episode_count: 3,
      wheal_manifestation: true,
      angioedema_manifestation: true,
    });
    expect(prevEpisodes.previous_episode_count).toBe(3);

    const infection = await upsertInfectionStatus({
      record_id: 'mr-002',
      cough: true,
      sore_throat: true,
      respiratory_symptom_duration: 4,
    });
    expect(infection.cough).toBe(true);

    const adminRecord = await updateMedicalRecordAdministrative('mr-001', {
      onset_duration_weeks: 8,
      family_history: 'Khong',
      treated_before_first_visit: true,
    });
    expect(adminRecord.onset_duration_weeks).toBe(8);
    expect(adminRecord.treated_before_first_visit).toBe(true);

    const history = await getPatientExamHistory('pat-1');
    expect(history.length).toBeGreaterThanOrEqual(1);
  });

  it('coerces Long IDs and BigDecimal string/number fields from live Axios responses', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          exam_id: 1001,
          record_id: 501,
          doctor_id: 77,
          clinic_id: 3,
          record_type: 'MAN',
          exam_date: '2026-09-29',
          visit_number: '2',
          serum_sample_collected: true,
          has_fever: false,
          fever_temperature_c: '36.7',
          follow_up_date: '2026-10-13',
          doctor: { doctor_id: 77, doctor_name: 'BS. Minh An' },
          clinic: { clinic_id: 3, clinic_name: 'Phòng khám Mày đay' },
          clinical_findings: {
            exam_id: 1001,
            record_type: 'MAN',
            currently_has_wheals: true,
            aas7_score: '18',
            spontaneous_urticaria_duration_weeks: '10.5',
          },
        },
      },
    });

    const detail = await getExamDetail('1001');
    expect(detail.exam_id).toBe('1001');
    expect(detail.record_id).toBe('501');
    expect(detail.visit_number).toBe(2);
    expect(detail.fever_temperature_c).toBe(36.7);
    expect(detail.doctor?.doctor_id).toBe('77');
    expect(detail.clinical_findings).toMatchObject({
      exam_id: '1001',
      aas7_score: 18,
      spontaneous_urticaria_duration_weeks: 10.5,
    });
  });

  it('blocks all clinical writes when offline per ADR-0004 and maps Vietnamese error codes', async () => {
    onlineManager.setOnline(false);

    await expect(
      createExam({ record_id: 'mr-001' }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    await expect(
      upsertChronicDiagnosis({
        record_id: 'mr-001',
        primary_diagnosis: 'CSU',
      }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    await expect(
      addVitalSigns({ exam_id: '1001', heart_rate: 80 }),
    ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

    expect(
      getDoctorClinicalErrorMessage(
        new ApiError('Forbidden', { code: '1003', status: 403 }),
      ),
    ).toContain('1003');
    expect(
      getDoctorClinicalErrorMessage(
        new ApiError('Closed', { code: '1005', status: 409 }),
      ),
    ).toContain('1005');
    expect(
      getDoctorClinicalErrorMessage(
        new ApiError('No access', { code: 'UNKNOWN', status: 403 }),
      ),
    ).toContain('403');
    expect(
      getDoctorClinicalErrorMessage(
        new ApiError('Offline', { code: 'NETWORK_ERROR' }),
      ),
    ).toContain('mạng');
  });

  it('calls OpenAPI /api/v1/proms and /api/v1/activity-assessments in live mode', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            proms_id: 5,
            exam_id: 1001,
            uct_score: 12,
            aect_score: 10,
            act_legacy_score: 9,
            dlqi_score: 4,
            cu_q2ol_score: 22.5,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            assessment_id: 8,
            exam_id: 1001,
            has_seven_days_data: true,
            uas7_total_without_medication: 14,
            notes: 'Ổn định',
          },
        },
      });
    const putSpy = jest
      .spyOn(apiClient, 'put')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: { proms_id: 5, exam_id: 1001, uct_score: 14 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            assessment_id: 8,
            exam_id: 1001,
            has_seven_days_data: true,
            uas7_total_without_medication: 12,
          },
        },
      });

    const proms = await getProms('1001');
    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/v1/proms', {
      params: { exam_id: 1001 },
    });
    expect(proms.uct_score).toBe(12);
    expect(proms.act_legacy_score).toBe(9);
    expect(proms.proms_result_id).toBe('5');

    await upsertProms({ exam_id: '1001', uct_score: 14 });
    expect(putSpy).toHaveBeenNthCalledWith(1, '/api/v1/proms', {
      exam_id: 1001,
      uct_score: 14,
    });

    const assessment = await getActivityAssessment('1001');
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v1/activity-assessments', {
      params: { exam_id: 1001 },
    });
    expect(assessment.has_seven_days_data).toBe(true);
    expect(assessment.uas7_total_without_medication).toBe(14);

    await upsertActivityAssessment({
      exam_id: '1001',
      has_seven_days_data: true,
      uas7_total_without_medication: 12,
    });
    expect(putSpy).toHaveBeenNthCalledWith(2, '/api/v1/activity-assessments', {
      exam_id: 1001,
      has_seven_days_data: true,
      uas7_total_without_medication: 12,
    });
  });
});
