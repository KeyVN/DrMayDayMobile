import { onlineManager } from '@tanstack/react-query';
import { ApiError } from '../../../src/core/api/apiClient';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  resetClinicalMockStore,
  setMockRecordAssignedDoctor,
} from '../../../src/features/clinical/api/clinicalMock';
import {
  createLabRequest,
  createPrescription,
  getLabRequests,
  getPrescriptions,
  updateLabResult,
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

  it('updates lab result and throws 9994 for unknown item', async () => {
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
    ).rejects.toMatchObject({ code: '9994' });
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

  it('blocks writes with 1009 when caller is not assigned_doctor_id', async () => {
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
    ).rejects.toMatchObject({ code: '1009', status: 403 });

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
    ).rejects.toMatchObject({ code: '1009', status: 403 });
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
});
