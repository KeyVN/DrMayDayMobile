import type {
  LabRequestCreatePayload,
  LabRequestItemResult,
  LabRequestRecord,
  LabResultResponse,
  LabResultUpdatePayload,
  MedicineCatalogItem,
  PrescriptionCreatePayload,
  PrescriptionRecord,
  PrescriptionResponse,
  UpdatePrescriptionRequest,
  UpsertLabResultsRequest,
} from '../../../contracts/clinical.contract';
import { ApiError } from '../../../core/api/apiClient';
import { UNAUTHORIZED_CLINICAL_MESSAGE } from '../utils/clinicalValidators';

const INITIAL_LAB_REQUESTS: LabRequestRecord[] = [
  {
    id: 'lab-req-1',
    medical_record_id: 'mr-001',
    note: 'Kiểm tra chỉ số viêm và dị ứng cơ bản.',
    created_at: '2026-11-20T08:30:00.000Z',
    items: [
      {
        id: 'lab-item-1',
        test_name: 'Định lượng IgE toàn phần',
        description: 'Đánh giá mức độ dị ứng huyết thanh',
        result_id: 'lab-res-1',
        result_value: '245 IU/mL',
        result_note: 'Tăng nhẹ so với ngưỡng tham chiếu',
        updated_at: '2026-11-20T10:15:00.000Z',
      },
      {
        id: 'lab-item-2',
        test_name: 'Tổng phân tích tế bào máu',
        description: 'Theo dõi bạch cầu ái toan',
        result_id: null,
        result_value: null,
        result_note: null,
      },
    ],
  },
];

const INITIAL_PRESCRIPTIONS: PrescriptionRecord[] = [
  {
    id: 'rx-1',
    medical_record_id: 'mr-001',
    note: 'Tái khám sau 14 ngày hoặc khi triệu chứng nặng hơn.',
    created_at: '2026-11-20T09:00:00.000Z',
    items: [
      {
        id: 'rx-item-1',
        medicine_name: 'Cetirizine 10mg',
        dosage: '1 viên',
        frequency: '1 lần/ngày',
        duration: '14 ngày',
        instruction: 'Uống vào buổi tối sau ăn',
      },
    ],
  },
];

const INITIAL_ASSIGNED_DOCTORS: Record<string, string> = {
  'mr-001': 'doc-1',
  'mr-002': 'doc-2',
};

export const INITIAL_MEDICINES: MedicineCatalogItem[] = [
  {
    medicine_id: 'MED-FEXO180',
    medicine_name: 'Fexofenadine 180mg',
    active_ingredient: 'Fexofenadine HCl',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: 'MED-CETI10',
    medicine_name: 'Cetirizine 10mg',
    active_ingredient: 'Cetirizine dihydrochloride',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: 'MED-DESL5',
    medicine_name: 'Desloratadine 5mg',
    active_ingredient: 'Desloratadine',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: 'MED-BILA20',
    medicine_name: 'Bilastine 20mg',
    active_ingredient: 'Bilastine',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: 'MED-LORA10',
    medicine_name: 'Loratadine 10mg',
    active_ingredient: 'Loratadine',
    treatment_group: 'Khang histamine H1 TH2',
  },
  {
    medicine_id: 'MED-OMAL150',
    medicine_name: 'Omalizumab 150mg',
    active_ingredient: 'Omalizumab',
    treatment_group: 'Sinh hoc/dich',
  },
  {
    medicine_id: 'MED-CYCL100',
    medicine_name: 'Cyclosporine 100mg',
    active_ingredient: 'Cyclosporine',
    treatment_group: 'Uc che mien dich',
  },
  {
    medicine_id: 'MED-PRED5',
    medicine_name: 'Prednisolone 5mg',
    active_ingredient: 'Prednisolone',
    treatment_group: 'Corticosteroid toan than',
  },
];

let labRequestStore: LabRequestRecord[] = cloneLabRequests(INITIAL_LAB_REQUESTS);
let prescriptionStore: PrescriptionRecord[] = clonePrescriptions(
  INITIAL_PRESCRIPTIONS,
);
let assignedDoctorMap: Record<string, string> = {
  ...INITIAL_ASSIGNED_DOCTORS,
};
let sequenceCounter = 100;

function nextId(prefix: string): string {
  sequenceCounter += 1;
  return `${prefix}-${sequenceCounter}`;
}

function cloneLabRequests(records: LabRequestRecord[]): LabRequestRecord[] {
  return records.map(record => ({
    ...record,
    items: record.items.map(item => ({ ...item })),
  }));
}

function clonePrescriptions(
  records: PrescriptionRecord[],
): PrescriptionRecord[] {
  return records.map(record => ({
    ...record,
    items: record.items.map(item => ({ ...item })),
  }));
}

function assertMockAssignedDoctor(
  medicalRecordId: string,
  actorDoctorId?: string | null,
): void {
  const expectedDoctorId = assignedDoctorMap[medicalRecordId];
  if (
    expectedDoctorId &&
    actorDoctorId !== undefined &&
    actorDoctorId !== null &&
    expectedDoctorId !== actorDoctorId
  ) {
    throw new ApiError(UNAUTHORIZED_CLINICAL_MESSAGE, {
      code: '1003',
      status: 403,
    });
  }
}

export function resetClinicalMockStore(): void {
  labRequestStore = cloneLabRequests(INITIAL_LAB_REQUESTS);
  prescriptionStore = clonePrescriptions(INITIAL_PRESCRIPTIONS);
  assignedDoctorMap = { ...INITIAL_ASSIGNED_DOCTORS };
  sequenceCounter = 100;
}

export function setMockRecordAssignedDoctor(
  medicalRecordId: string,
  doctorId: string,
): void {
  assignedDoctorMap[medicalRecordId] = doctorId;
}

export function getLabRequestsMock(
  medicalRecordId: string,
): LabRequestRecord[] {
  return cloneLabRequests(
    labRequestStore.filter(
      record => record.medical_record_id === medicalRecordId,
    ),
  );
}

export function createLabRequestMock(
  payload: LabRequestCreatePayload,
  actorDoctorId?: string | null,
): LabRequestRecord {
  assertMockAssignedDoctor(payload.medical_record_id, actorDoctorId);

  const created: LabRequestRecord = {
    id: nextId('lab-req'),
    medical_record_id: payload.medical_record_id,
    note: payload.note ?? null,
    created_at: new Date().toISOString(),
    items: payload.items.map(item => ({
      id: nextId('lab-item'),
      test_name: item.test_name.trim(),
      description: item.description ?? null,
      result_id: null,
      result_value: null,
      result_note: null,
    })),
  };

  labRequestStore = [created, ...labRequestStore];
  return cloneLabRequests([created])[0];
}

export function updateLabResultMock(
  payload: LabResultUpdatePayload,
  actorDoctorId?: string | null,
): LabRequestItemResult {
  for (const request of labRequestStore) {
    const targetItem = request.items.find(
      item => item.id === payload.lab_request_item_id,
    );
    if (targetItem) {
      assertMockAssignedDoctor(request.medical_record_id, actorDoctorId);
      targetItem.result_id = targetItem.result_id ?? nextId('lab-res');
      targetItem.result_value = payload.result_value.trim();
      targetItem.result_note = payload.result_note ?? null;
      targetItem.updated_at = new Date().toISOString();
      return { ...targetItem };
    }
  }

  throw new ApiError('Không tìm thấy hạng mục xét nghiệm.', {
    code: '1004',
    status: 404,
  });
}

export function getPrescriptionsMock(
  medicalRecordId: string,
): PrescriptionRecord[] {
  return clonePrescriptions(
    prescriptionStore.filter(
      record => record.medical_record_id === medicalRecordId,
    ),
  );
}

export function createPrescriptionMock(
  payload: PrescriptionCreatePayload,
  actorDoctorId?: string | null,
): PrescriptionRecord {
  assertMockAssignedDoctor(payload.medical_record_id, actorDoctorId);

  const created: PrescriptionRecord = {
    id: nextId('rx'),
    medical_record_id: payload.medical_record_id,
    note: payload.note ?? null,
    created_at: new Date().toISOString(),
    items: payload.items.map(item => ({
      id: nextId('rx-item'),
      medicine_name: item.medicine_name.trim(),
      dosage: item.dosage.trim(),
      frequency: item.frequency.trim(),
      duration: item.duration.trim(),
      instruction: item.instruction ?? null,
    })),
  };

  prescriptionStore = [created, ...prescriptionStore];
  return clonePrescriptions([created])[0];
}

export function getMedicinesMock(
  treatmentGroup?: string,
): MedicineCatalogItem[] {
  const normalizedGroup = treatmentGroup?.trim();
  const matched = normalizedGroup
    ? INITIAL_MEDICINES.filter(
        item => item.treatment_group === normalizedGroup,
      )
    : INITIAL_MEDICINES;

  return matched.map(item => ({ ...item }));
}

const labResultsByExamStore = new Map<string, LabResultResponse>();

export function getLabResultsByExamMock(examId: string): LabResultResponse {
  const existing = labResultsByExamStore.get(examId);
  if (!existing) {
    throw new ApiError(`Không tìm thấy kết quả xét nghiệm cho phiên khám ${examId}.`, {
      code: '1004',
      status: 404,
    });
  }
  return { ...existing };
}

export function upsertLabResultsByExamMock(
  payload: UpsertLabResultsRequest,
): LabResultResponse {
  const examId = String(payload.exam_id);
  const existing = labResultsByExamStore.get(examId);
  const saved: LabResultResponse = {
    ...payload,
    lab_result_id: existing?.lab_result_id ?? nextId('lab-res'),
    record_id: String(payload.record_id),
    exam_id: examId,
    updated_at: new Date().toISOString(),
  };
  labResultsByExamStore.set(examId, saved);
  return { ...saved };
}

export function updatePrescriptionMock(
  prescriptionId: string,
  payload: UpdatePrescriptionRequest,
): PrescriptionResponse {
  const existing = prescriptionStore.find(rx => rx.id === prescriptionId);
  if (!existing) {
    throw new ApiError(`Không tìm thấy đơn thuốc ${prescriptionId}.`, {
      code: '1004',
      status: 404,
    });
  }
  if (payload.treatment_notes !== undefined) {
    existing.note = payload.treatment_notes;
  }
  if (Array.isArray(payload.items)) {
    existing.items = payload.items.map(item => ({
      id: nextId('rx-item'),
      medicine_name: (item.medicine_name ?? '').trim(),
      dosage: (item.dosage ?? '').trim(),
      frequency: (item.frequency ?? '').trim(),
      duration: (item.duration ?? '').trim(),
      instruction: item.instruction ?? null,
    }));
  }
  return {
    prescription_id: existing.id,
    record_id: existing.medical_record_id,
    prescribed_date: payload.prescribed_date ?? existing.created_at,
    prescription_status: payload.prescription_status ?? 'DANG_DIEU_TRI',
    treatment_notes: existing.note ?? null,
    stop_medication_next_time: payload.stop_medication_next_time ?? false,
    medications_to_stop_before_follow_up:
      payload.medications_to_stop_before_follow_up ?? null,
    created_at: existing.created_at,
    updated_at: new Date().toISOString(),
    items: existing.items.map(item => ({ ...item })),
  };
}
