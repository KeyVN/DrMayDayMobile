import type { PaginatedResponse } from '../../../contracts/api.contract';
import type {
  MedicalRecordListParams,
  MedicalRecordStatus,
  MedicalRecordSummary,
} from '../../../contracts/medicalRecord.contract';
import { ApiError } from '../../../core/api/apiClient';
import { getSessionState } from '../../../core/session/sessionStore';

export interface DoctorPendingRecordDto {
  id: string;
  patient_id: string;
  patient_name?: string | null;
  template_id: string;
  template_name?: string | null;
  assigned_doctor_id?: string | null;
  assigned_doctor_name?: string | null;
  status: MedicalRecordStatus;
  instructions?: string | null;
  created_at: string;
  updated_at?: string | null;
  completed_at?: string | null;
}

/**
 * Record ID that simulates a race-condition conflict (error code `1010`)
 * when a Doctor attempts to claim it in mock mode.
 */
export const MOCK_CONFLICT_MEDICAL_RECORD_ID = 'mr-conflict-1010';

const SEED_MEDICAL_RECORDS: DoctorPendingRecordDto[] = [
  {
    id: 'mr-101',
    patient_id: 'pat-001',
    patient_name: 'Nguyễn Văn An',
    template_id: 'tpl-urticaria-01',
    template_name: 'Phiếu khám Mề đay cấp tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-03-01T08:00:00Z',
    updated_at: '2026-03-01T08:00:00Z',
    completed_at: null,
  },
  {
    id: 'mr-102',
    patient_id: 'pat-002',
    patient_name: 'Trần Thị Bình',
    template_id: 'tpl-urticaria-02',
    template_name: 'Phiếu theo dõi Mề đay mạn tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-03-01T08:30:00Z',
    updated_at: '2026-03-01T08:30:00Z',
    completed_at: null,
  },
  {
    id: 'mr-103',
    patient_id: 'pat-003',
    patient_name: 'Lê Minh Cường',
    template_id: 'tpl-urticaria-01',
    template_name: 'Phiếu khám Mề đay cấp tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-03-01T09:00:00Z',
    updated_at: '2026-03-01T09:00:00Z',
    completed_at: null,
  },
  {
    id: 'mr-104',
    patient_id: 'pat-004',
    patient_name: 'Phạm Thị Dung',
    template_id: 'tpl-urticaria-02',
    template_name: 'Phiếu theo dõi Mề đay mạn tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-03-01T09:30:00Z',
    updated_at: '2026-03-01T09:30:00Z',
    completed_at: null,
  },
  {
    id: 'mr-105',
    patient_id: 'pat-005',
    patient_name: 'Hoàng Quốc Em',
    template_id: 'tpl-urticaria-01',
    template_name: 'Phiếu khám Mề đay cấp tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-03-01T10:00:00Z',
    updated_at: '2026-03-01T10:00:00Z',
    completed_at: null,
  },
  {
    id: 'mr-106',
    patient_id: 'pat-006',
    patient_name: 'Vũ Thị Giang',
    template_id: 'tpl-urticaria-01',
    template_name: 'Phiếu khám Mề đay cấp tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-03-01T10:30:00Z',
    updated_at: '2026-03-01T10:30:00Z',
    completed_at: null,
  },
  {
    id: MOCK_CONFLICT_MEDICAL_RECORD_ID,
    patient_id: 'pat-007',
    patient_name: 'Đặng Bảo Hân',
    template_id: 'tpl-urticaria-02',
    template_name: 'Phiếu theo dõi Mề đay mạn tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-03-01T11:00:00Z',
    updated_at: '2026-03-01T11:00:00Z',
    completed_at: null,
  },
  {
    id: 'mr-201',
    patient_id: 'pat-001',
    patient_name: 'Nguyễn Văn An',
    template_id: 'tpl-urticaria-02',
    template_name: 'Phiếu theo dõi Mề đay mạn tính',
    assigned_doctor_id: 'doc-001',
    assigned_doctor_name: 'BS. Trần Minh',
    status: 'in_progress',
    instructions: 'Theo dõi chỉ số UAS7 hằng ngày.',
    created_at: '2026-02-28T14:00:00Z',
    updated_at: '2026-02-28T14:30:00Z',
    completed_at: null,
  },
  {
    id: 'mr-301',
    patient_id: 'pat-002',
    patient_name: 'Trần Thị Bình',
    template_id: 'tpl-urticaria-01',
    template_name: 'Phiếu khám Mề đay cấp tính',
    assigned_doctor_id: 'doc-001',
    assigned_doctor_name: 'BS. Trần Minh',
    status: 'completed',
    instructions: 'Uống thuốc kháng histamin theo đơn trong 7 ngày.',
    created_at: '2026-02-25T09:00:00Z',
    updated_at: '2026-02-25T10:15:00Z',
    completed_at: '2026-02-25T10:15:00Z',
  },
];

let mockRecords: DoctorPendingRecordDto[] = SEED_MEDICAL_RECORDS.map(item => ({
  ...item,
}));

export function resetDoctorPendingMockStore(): void {
  mockRecords = SEED_MEDICAL_RECORDS.map(item => ({ ...item }));
}

export function findDoctorPendingRecordMock(
  medicalRecordId: string,
): DoctorPendingRecordDto | undefined {
  const found = mockRecords.find(item => item.id === medicalRecordId);
  return found ? { ...found } : undefined;
}

export function upsertDoctorPendingRecordMock(
  summary: DoctorPendingRecordDto,
): void {
  const index = mockRecords.findIndex(item => item.id === summary.id);
  if (index >= 0) {
    mockRecords[index] = { ...mockRecords[index], ...summary };
    return;
  }
  mockRecords = [{ ...summary }, ...mockRecords];
}

export function hasActiveDoctorPendingRecordMock(patientId: string): boolean {
  return mockRecords.some(
    record =>
      String(record.patient_id) === String(patientId) &&
      (record.status === 'draft' ||
        record.status === 'pending' ||
        record.status === 'in_progress'),
  );
}

export function syncDoctorPendingRecordStatusMock(
  medicalRecordId: string,
  patch: {
    status: MedicalRecordStatus;
    instructions?: string | null;
    completed_at?: string | null;
  },
): void {
  const index = mockRecords.findIndex(item => item.id === medicalRecordId);
  if (index === -1) {
    return;
  }
  mockRecords[index] = {
    ...mockRecords[index],
    status: patch.status,
    ...(patch.instructions !== undefined
      ? { instructions: patch.instructions }
      : {}),
    ...(patch.completed_at !== undefined
      ? { completed_at: patch.completed_at }
      : {}),
    updated_at: new Date().toISOString(),
  };
}

export function listDoctorPendingRecordsMock(
  params: MedicalRecordListParams = {},
): PaginatedResponse<MedicalRecordSummary> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.floor(params.limit ?? 10));
  const patientFilter = params.patient_id?.trim().toLowerCase();

  const filtered = mockRecords.filter(record => {
    if (params.status && record.status !== params.status) {
      return false;
    }
    if (
      params.assigned_doctor_id &&
      record.assigned_doctor_id !== params.assigned_doctor_id
    ) {
      return false;
    }
    if (patientFilter) {
      const matchesId = record.patient_id.toLowerCase().includes(patientFilter);
      const matchesName = (record.patient_name ?? '')
        .toLowerCase()
        .includes(patientFilter);
      if (!matchesId && !matchesName) {
        return false;
      }
    }
    return true;
  });

  const totalRecords = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit).map(item => ({ ...item }));

  return {
    items,
    page,
    limit,
    total_records: totalRecords,
    total_pages: totalPages,
  };
}

export function getDoctorMedicalRecordSummaryMock(
  medicalRecordId: string,
): MedicalRecordSummary {
  const found = mockRecords.find(item => item.id === medicalRecordId);
  if (!found) {
    throw new ApiError('Không tìm thấy hồ sơ bệnh án.', {
      code: '9994',
      status: 404,
    });
  }
  return { ...found };
}

export function claimDoctorMedicalRecordMock(
  medicalRecordId: string,
): MedicalRecordSummary {
  const index = mockRecords.findIndex(item => item.id === medicalRecordId);
  if (index === -1) {
    throw new ApiError('Không tìm thấy hồ sơ bệnh án.', {
      code: '9994',
      status: 404,
    });
  }

  const current = mockRecords[index];

  if (
    current.id === MOCK_CONFLICT_MEDICAL_RECORD_ID ||
    current.status !== 'pending'
  ) {
    if (current.id === MOCK_CONFLICT_MEDICAL_RECORD_ID) {
      mockRecords[index] = {
        ...current,
        status: 'in_progress',
        assigned_doctor_id: 'doc-other',
        assigned_doctor_name: 'BS. Lê Hoàng',
        updated_at: new Date().toISOString(),
      };
    }

    throw new ApiError(
      'Hồ sơ bệnh án này đã được bác sĩ khác tiếp nhận hoặc không còn ở trạng thái chờ.',
      {
        code: '1010',
        status: 409,
      },
    );
  }

  const sessionUser = getSessionState().user;
  const updated: DoctorPendingRecordDto = {
    ...current,
    status: 'in_progress',
    assigned_doctor_id: sessionUser?.id ?? 'doc-001',
    assigned_doctor_name: sessionUser?.fullName ?? 'Bác sĩ trực',
    updated_at: new Date().toISOString(),
  };

  mockRecords[index] = updated;
  return { ...updated };
}
