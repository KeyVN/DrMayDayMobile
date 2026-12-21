import { onlineManager } from '@tanstack/react-query';
import {
  formatMedicineTreatmentGroup,
  MEDICINE_TREATMENT_GROUP_LABELS,
} from '../../../src/contracts/clinical.contract';
import { ApiError, apiClient } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  resetClinicalMockStore,
  setMockRecordAssignedDoctor,
} from '../../../src/features/clinical/api/clinicalMock';
import {
  createLabRequest,
  createPrescription,
  getLabRequests,
  getLabResultsByExam,
  getMedicines,
  getPrescriptions,
  updateLabResult,
  updatePrescription,
  upsertLabResultsByExam,
} from '../../../src/features/clinical/api/clinicalRepository';

describe('clinicalRepository', () => {
  beforeEach(() => {
    resetClinicalMockStore();
    onlineManager.setOnline(true);
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'DOCTOR',
      user: { id: 'doc-1', role: 'DOCTOR', fullName: 'BS. Nguyễn Văn A' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  it('fetches and creates lab requests (lab02 / lab01) for assigned doctor', async () => {
    const initial = await getLabRequests('mr-001');
    expect(initial.length).toBeGreaterThanOrEqual(1);

    const created = await createLabRequest(
      {
        medical_record_id: 'mr-001',
        note: 'Kiểm tra bổ sung',
        items: [{ test_name: 'CRP định lượng', description: 'Máu tĩnh mạch' }],
      },
      { assignedDoctorId: 'doc-1' },
    );

    expect(created.medical_record_id).toBe('mr-001');
    expect(created.items).toHaveLength(1);
    expect(created.items[0].test_name).toBe('CRP định lượng');

    const updatedList = await getLabRequests('mr-001');
    expect(updatedList[0].id).toBe(created.id);
  });

  it('updates lab result and throws 1004 for unknown item', async () => {
    const updated = await updateLabResult(
      {
        lab_request_item_id: 'lab-item-2',
        result_value: 'Bình thường',
        result_note: 'Không tăng bạch cầu ái toan',
      },
      { assignedDoctorId: 'doc-1' },
    );

    expect(updated.result_value).toBe('Bình thường');
    expect(updated.result_note).toBe('Không tăng bạch cầu ái toan');

    await expect(
      updateLabResult(
        {
          lab_request_item_id: 'non-existent-item',
          result_value: '100',
        },
        { assignedDoctorId: 'doc-1' },
      ),
    ).rejects.toMatchObject({ code: '1004' });
  });

  it('fetches and creates prescriptions (rx01) for assigned doctor', async () => {
    const initial = await getPrescriptions('mr-001');
    expect(initial.length).toBeGreaterThanOrEqual(1);

    const created = await createPrescription(
      {
        medical_record_id: 'mr-001',
        note: 'Uống đều đặn',
        items: [
          {
            medicine_name: 'Fexofenadine 180mg',
            dosage: '1 viên',
            frequency: '1 lần/ngày',
            duration: '10 ngày',
            instruction: 'Uống buổi sáng',
          },
        ],
      },
      { assignedDoctorId: 'doc-1' },
    );

    expect(created.items).toHaveLength(1);
    expect(created.items[0].medicine_name).toBe('Fexofenadine 180mg');

    const after = await getPrescriptions('mr-001');
    expect(after[0].id).toBe(created.id);
  });

  it('blocks writes with 1003 when caller is not assigned_doctor_id', async () => {
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'DOCTOR',
      user: { id: 'doc-999', role: 'DOCTOR', fullName: 'BS. Khác' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    setMockRecordAssignedDoctor('mr-001', 'doc-1');

    await expect(
      createLabRequest(
        {
          medical_record_id: 'mr-001',
          items: [{ test_name: 'IgE' }],
        },
        { assignedDoctorId: 'doc-1' },
      ),
    ).rejects.toMatchObject({ code: '1003', status: 403 });

    await expect(
      createPrescription(
        {
          medical_record_id: 'mr-001',
          items: [
            {
              medicine_name: 'Cetirizine',
              dosage: '1 viên',
              frequency: '1 lần/ngày',
              duration: '7 ngày',
            },
          ],
        },
        { assignedDoctorId: 'doc-1' },
      ),
    ).rejects.toMatchObject({ code: '1003', status: 403 });
  });

  it('blocks writes when offline per ADR-0004', async () => {
    onlineManager.setOnline(false);

    await expect(
      createLabRequest(
        {
          medical_record_id: 'mr-001',
          items: [{ test_name: 'IgE' }],
        },
        { assignedDoctorId: 'doc-1' },
      ),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('fetches medicines in mock mode with and without treatment_group filter', async () => {
    const allMedicines = await getMedicines();
    expect(allMedicines).toHaveLength(8);
    expect(allMedicines[0]).toMatchObject({
      medicine_id: 'MED-FEXO180',
      medicine_name: 'Fexofenadine 180mg',
      active_ingredient: 'Fexofenadine HCl',
      treatment_group: 'Khang histamine H1 TH2',
    });

    const biologics = await getMedicines('Sinh hoc/dich');
    expect(biologics).toHaveLength(1);
    expect(biologics[0].medicine_id).toBe('MED-OMAL150');
  });

  it('fetches medicines in live mode via /api/v1/medicines', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        code: '1000',
        data: [
          {
            medicine_id: 42,
            medicine_name: 'Omalizumab 150mg',
            active_ingredient: 'Omalizumab',
            treatment_group: 'Sinh hoc/dich',
          },
        ],
      },
    } as never);

    const allResult = await getMedicines();
    expect(getSpy).toHaveBeenCalledWith('/api/v1/medicines', {
      params: undefined,
    });
    expect(allResult).toEqual([
      {
        medicine_id: '42',
        medicine_name: 'Omalizumab 150mg',
        active_ingredient: 'Omalizumab',
        treatment_group: 'Sinh hoc/dich',
      },
    ]);

    await getMedicines('Sinh hoc/dich');
    expect(getSpy).toHaveBeenLastCalledWith('/api/v1/medicines', {
      params: { treatment_group: 'Sinh hoc/dich' },
    });
  });

  it('formats all 5 backend treatment groups to accented Vietnamese and handles unknown/null values', () => {
    expect(Object.keys(MEDICINE_TREATMENT_GROUP_LABELS)).toHaveLength(5);
    expect(formatMedicineTreatmentGroup('Khang histamine H1 TH2')).toBe(
      'Kháng histamine H1 TH2',
    );
    expect(formatMedicineTreatmentGroup('Sinh hoc/dich')).toBe('Sinh học/đích');
    expect(formatMedicineTreatmentGroup('Uc che mien dich')).toBe(
      'Ức chế miễn dịch',
    );
    expect(formatMedicineTreatmentGroup('Corticosteroid toan than')).toBe(
      'Corticosteroid toàn thân',
    );
    expect(formatMedicineTreatmentGroup('Khac')).toBe('Khác');
    expect(formatMedicineTreatmentGroup('  Nhom tuy chinh  ')).toBe(
      'Nhom tuy chinh',
    );
    expect(formatMedicineTreatmentGroup(null)).toBeNull();
    expect(formatMedicineTreatmentGroup(undefined)).toBeNull();
    expect(formatMedicineTreatmentGroup('   ')).toBeNull();
  });

  it('calls OpenAPI /lab-results and /prescriptions endpoints in live mode', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          lab_result_id: 10,
          record_id: 501,
          exam_id: 1001,
          wbc: 6.5,
          total_ige: 180,
        },
      },
    } as never);
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          lab_result_id: 10,
          record_id: 501,
          exam_id: 1001,
          wbc: 7.0,
        },
      },
    } as never);

    const lab = await getLabResultsByExam('1001');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/lab-results', {
      params: { exam_id: '1001' },
    });
    expect(lab.lab_result_id).toBe('10');
    expect(lab.total_ige).toBe(180);

    await upsertLabResultsByExam({ record_id: 501, exam_id: 1001, wbc: 7.0 });
    expect(putSpy).toHaveBeenCalledWith('/api/v1/lab-results', {
      record_id: 501,
      exam_id: 1001,
      wbc: 7.0,
    });

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            prescription_id: 22,
            record_id: 501,
            treatment_notes: 'Ghi chú OpenAPI',
            prescribed_date: '2026-12-20',
            items: [],
          },
        ],
      },
    } as never);
    const rxs = await getPrescriptions('501');
    expect(getSpy).toHaveBeenLastCalledWith('/api/v1/prescriptions', {
      params: { record_id: '501' },
    });
    expect(rxs[0].id).toBe('22');
    expect(rxs[0].note).toBe('Ghi chú OpenAPI');

    putSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          prescription_id: 22,
          record_id: 501,
          treatment_notes: 'Đã cập nhật',
          items: [],
        },
      },
    } as never);
    const updatedRx = await updatePrescription('22', {
      treatment_notes: 'Đã cập nhật',
    });
    expect(putSpy).toHaveBeenLastCalledWith('/api/v1/prescriptions/22', {
      treatment_notes: 'Đã cập nhật',
    });
    expect(updatedRx.treatment_notes).toBe('Đã cập nhật');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            prescription_id: 19,
            record_id: 3,
            prescribed_date: '2026-12-22',
            items: [
              {
                prescription_item_id: '4',
                medicine_name: 'Bilastine 20mg',
                dosage: '1 viên',
                duration: '14 ngày',
              },
            ],
          },
        ],
      },
    } as never);
    const liveRxs = await getPrescriptions('3');
    expect(liveRxs[0].items[0].id).toBe('4');

    await expect(
      upsertLabResultsByExam({ record_id: 501, exam_id: '' }),
    ).rejects.toMatchObject({ code: '1001', status: 400 });
    await expect(
      updatePrescription('   ', { treatment_notes: 'Invalid ID' }),
    ).rejects.toMatchObject({ code: '1001', status: 400 });
  });
});
