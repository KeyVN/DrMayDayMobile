import type { PaginatedResponse } from '../../../contracts/api.contract';
import type {
  MedicalRecordAnswer,
  MedicalRecordClosePayload,
  MedicalRecordDetail,
  MedicalRecordListParams,
  MedicalRecordSummary,
  MedicalRecordUpsertAnswersPayload,
} from '../../../contracts/medicalRecord.contract';
import { ApiError } from '../../../core/api/apiClient';
import {
  findDoctorPendingRecordMock,
  syncDoctorPendingRecordStatusMock,
} from './doctorPendingMock';

const SEED_CASE_DETAILS: MedicalRecordDetail[] = [
  {
    id: 'mr-active-001',
    patient_id: 'pat-001',
    patient_name: 'Nguyễn Văn An',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: 'doc-001',
    assigned_doctor_name: 'BS. Trần Minh Khoa',
    status: 'in_progress',
    instructions: '',
    created_at: '2026-11-24T08:30:00Z',
    updated_at: '2026-11-25T09:15:00Z',
    completed_at: null,
    answers: [
      {
        id: 'ans-001',
        question_id: 'q-onset-date',
        answer_text: '2026-11-20',
        answer_value: '2026-11-20',
        updated_at: '2026-11-24T08:30:00Z',
      },
      {
        id: 'ans-002',
        question_id: 'q-itch-days',
        answer_text: '5',
        answer_value: '5',
        updated_at: '2026-11-24T08:30:00Z',
      },
      {
        id: 'ans-003',
        question_id: 'q-has-rash',
        question_option_id: 'opt-rash-yes',
        answer_value: 'yes',
        answer_text: 'Có',
        updated_at: '2026-11-24T08:30:00Z',
      },
      {
        id: 'ans-004',
        question_id: 'q-rash-severity',
        question_option_id: 'opt-sev-moderate',
        answer_value: 'moderate',
        answer_text: 'Trung bình',
        updated_at: '2026-11-24T08:30:00Z',
      },
    ],
  },
  {
    id: 'mr-completed-001',
    patient_id: 'pat-001',
    patient_name: 'Nguyễn Văn An',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: 'doc-001',
    assigned_doctor_name: 'BS. Trần Minh Khoa',
    status: 'completed',
    instructions: 'Uống thuốc đúng giờ, kiêng hải sản trong 14 ngày.',
    created_at: '2026-10-10T09:00:00Z',
    updated_at: '2026-10-11T16:00:00Z',
    completed_at: '2026-10-11T16:00:00Z',
    answers: [
      {
        id: 'ans-c01',
        question_id: 'q-onset-date',
        answer_text: '2026-10-05',
        answer_value: '2026-10-05',
      },
      {
        id: 'ans-c02',
        question_id: 'q-itch-days',
        answer_text: '3',
        answer_value: '3',
      },
      {
        id: 'ans-c03',
        question_id: 'q-has-rash',
        question_option_id: 'opt-rash-no',
        answer_value: 'no',
        answer_text: 'Không',
      },
      {
        id: 'ans-c04',
        question_id: 'q-doctor-diagnosis',
        answer_text: 'Mề đay cấp tính đã ổn định',
        answer_value: 'Mề đay cấp tính đã ổn định',
      },
    ],
  },
  {
    id: 'mr-other-doc-001',
    patient_id: 'pat-002',
    patient_name: 'Trần Thị Bình',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: 'doc-999',
    assigned_doctor_name: 'BS. Lê Thu Hà',
    status: 'in_progress',
    instructions: null,
    created_at: '2026-11-22T10:00:00Z',
    updated_at: '2026-11-22T10:30:00Z',
    completed_at: null,
    answers: [
      {
        id: 'ans-o01',
        question_id: 'q-onset-date',
        answer_text: '2026-11-18',
        answer_value: '2026-11-18',
      },
      {
        id: 'ans-o02',
        question_id: 'q-itch-days',
        answer_text: '4',
        answer_value: '4',
      },
      {
        id: 'ans-o03',
        question_id: 'q-has-rash',
        question_option_id: 'opt-rash-no',
        answer_value: 'no',
        answer_text: 'Không',
      },
    ],
  },
];

let caseStore: MedicalRecordDetail[] = cloneCaseDetails(SEED_CASE_DETAILS);
let answerCounter = 500;

function cloneCaseDetails(
  items: readonly MedicalRecordDetail[],
): MedicalRecordDetail[] {
  return items.map(item => ({
    ...item,
    answers: item.answers.map(ans => ({ ...ans })),
  }));
}

export function resetDoctorCaseDetailMockStore(): void {
  caseStore = cloneCaseDetails(SEED_CASE_DETAILS);
  answerCounter = 500;
}

export function seedDoctorCaseDetailMockRecord(
  record: MedicalRecordDetail,
): void {
  const idx = caseStore.findIndex(item => item.id === record.id);
  const cloned: MedicalRecordDetail = {
    ...record,
    answers: record.answers.map(ans => ({ ...ans })),
  };
  if (idx >= 0) {
    caseStore[idx] = cloned;
  } else {
    caseStore.unshift(cloned);
  }
}

function createApiError(
  code: '1009' | '1010' | '9994',
  status: number,
  message: string,
): ApiError {
  return new ApiError(message, {
    code,
    status,
    normalized: {
      code,
      rawCode: code,
      httpStatus: status,
      message,
      isAuthExpired: false,
      retryable: false,
    },
  });
}

function toSummary(detail: MedicalRecordDetail): MedicalRecordSummary {
  return {
    id: detail.id,
    patient_id: detail.patient_id,
    patient_name: detail.patient_name ?? null,
    template_id: detail.template_id,
    template_name: detail.template_name ?? null,
    assigned_doctor_id: detail.assigned_doctor_id ?? null,
    assigned_doctor_name: detail.assigned_doctor_name ?? null,
    status: detail.status,
    instructions: detail.instructions ?? null,
    created_at: detail.created_at,
    updated_at: detail.updated_at ?? null,
    completed_at: detail.completed_at ?? null,
  };
}

function ensureCaseDetailIndex(medicalRecordId: string): number {
  const existingIndex = caseStore.findIndex(
    item => item.id === medicalRecordId,
  );
  const pending = findDoctorPendingRecordMock(medicalRecordId);

  if (existingIndex >= 0) {
    if (pending && caseStore[existingIndex].status === 'pending') {
      caseStore[existingIndex] = {
        ...caseStore[existingIndex],
        status: pending.status,
        assigned_doctor_id: pending.assigned_doctor_id ?? null,
        assigned_doctor_name: pending.assigned_doctor_name ?? null,
        updated_at: pending.updated_at ?? caseStore[existingIndex].updated_at,
      };
    }
    return existingIndex;
  }

  if (!pending) {
    return -1;
  }

  const normalizedTemplateId =
    pending.template_id === 'tmpl-benchmark-50'
      ? 'tmpl-benchmark-50'
      : 'tmpl-urticaria-v1';

  const materialized: MedicalRecordDetail = {
    id: pending.id,
    patient_id: pending.patient_id,
    patient_name: pending.patient_name ?? null,
    template_id: normalizedTemplateId,
    template_name: pending.template_name ?? 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: pending.assigned_doctor_id ?? null,
    assigned_doctor_name: pending.assigned_doctor_name ?? null,
    status: pending.status,
    instructions: pending.instructions ?? '',
    created_at: pending.created_at,
    updated_at: pending.updated_at ?? pending.created_at,
    completed_at: pending.completed_at ?? null,
    answers: [
      {
        id: `ans-${pending.id}-1`,
        question_id: 'q-onset-date',
        answer_text: '2026-11-25',
        answer_value: '2026-11-25',
        updated_at: pending.created_at,
      },
      {
        id: `ans-${pending.id}-2`,
        question_id: 'q-itch-days',
        answer_text: '4',
        answer_value: '4',
        updated_at: pending.created_at,
      },
      {
        id: `ans-${pending.id}-3`,
        question_id: 'q-has-rash',
        question_option_id: 'opt-rash-yes',
        answer_value: 'yes',
        answer_text: 'Có',
        updated_at: pending.created_at,
      },
      {
        id: `ans-${pending.id}-4`,
        question_id: 'q-rash-severity',
        question_option_id: 'opt-sev-moderate',
        answer_value: 'moderate',
        answer_text: 'Trung bình',
        updated_at: pending.created_at,
      },
    ],
  };

  caseStore.unshift(materialized);
  return 0;
}

export function getDoctorCaseDetailMock(
  medicalRecordId: string,
): MedicalRecordDetail {
  const index = ensureCaseDetailIndex(medicalRecordId);
  if (index < 0) {
    throw createApiError(
      '9994',
      404,
      `Không tìm thấy hồ sơ bệnh án "${medicalRecordId}".`,
    );
  }
  const found = caseStore[index];
  return {
    ...found,
    answers: found.answers.map(ans => ({ ...ans })),
  };
}

export function upsertDoctorCaseAnswersMock(
  medicalRecordId: string,
  payload: MedicalRecordUpsertAnswersPayload,
  currentDoctorId?: string | null,
): MedicalRecordDetail {
  const index = ensureCaseDetailIndex(medicalRecordId);
  if (index < 0) {
    throw createApiError(
      '9994',
      404,
      `Không tìm thấy hồ sơ bệnh án "${medicalRecordId}".`,
    );
  }

  const record = caseStore[index];
  if (
    record.assigned_doctor_id &&
    currentDoctorId &&
    record.assigned_doctor_id !== currentDoctorId
  ) {
    throw createApiError(
      '1009',
      403,
      'Chỉ bác sĩ phụ trách hồ sơ mới có quyền cập nhật phiếu khám.',
    );
  }

  if (record.status === 'completed' || record.status === 'cancelled') {
    throw createApiError(
      '1010',
      409,
      'Hồ sơ bệnh án đã chốt hoặc đã hủy, không thể chỉnh sửa.',
    );
  }

  const now = new Date().toISOString();
  const mergedMap = new Map<string, MedicalRecordAnswer>();
  for (const existing of record.answers) {
    mergedMap.set(existing.question_id, { ...existing });
  }

  for (const input of payload.answers) {
    const existing = mergedMap.get(input.question_id);
    answerCounter += 1;
    mergedMap.set(input.question_id, {
      id: existing?.id ?? `ans-mock-${answerCounter}`,
      question_id: input.question_id,
      question_option_id: input.question_option_id ?? null,
      answer_text: input.answer_text ?? null,
      answer_value: input.answer_value ?? null,
      attachments: existing?.attachments,
      updated_at: now,
    });
  }

  const updated: MedicalRecordDetail = {
    ...record,
    answers: Array.from(mergedMap.values()),
    updated_at: now,
  };
  caseStore[index] = updated;

  return {
    ...updated,
    answers: updated.answers.map(ans => ({ ...ans })),
  };
}

export function closeDoctorCaseMock(
  medicalRecordId: string,
  payload: MedicalRecordClosePayload,
  currentDoctorId?: string | null,
): MedicalRecordDetail {
  const index = ensureCaseDetailIndex(medicalRecordId);
  if (index < 0) {
    throw createApiError(
      '9994',
      404,
      `Không tìm thấy hồ sơ bệnh án "${medicalRecordId}".`,
    );
  }

  const record = caseStore[index];
  if (
    !record.assigned_doctor_id ||
    !currentDoctorId ||
    record.assigned_doctor_id !== currentDoctorId
  ) {
    throw createApiError(
      '1009',
      403,
      'Chỉ bác sĩ phụ trách hồ sơ mới có quyền chốt hoặc hủy bệnh án (mã lỗi 1009).',
    );
  }

  if (record.status === 'completed' || record.status === 'cancelled') {
    throw createApiError(
      '1010',
      409,
      'Hồ sơ bệnh án đã được chốt hoặc hủy trước đó.',
    );
  }

  const now = new Date().toISOString();
  const trimmedInstructions = payload.instructions?.trim();
  const updated: MedicalRecordDetail = {
    ...record,
    status: payload.status,
    instructions: trimmedInstructions ? trimmedInstructions : null,
    completed_at: now,
    updated_at: now,
  };
  caseStore[index] = updated;
  syncDoctorPendingRecordStatusMock(medicalRecordId, {
    status: updated.status,
    instructions: updated.instructions,
    completed_at: updated.completed_at,
  });

  return {
    ...updated,
    answers: updated.answers.map(ans => ({ ...ans })),
  };
}

export function listPatientMedicalRecordHistoryMock(
  params: MedicalRecordListParams = {},
): PaginatedResponse<MedicalRecordSummary> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.floor(params.limit ?? 10));

  let filtered = [...caseStore];
  if (params.patient_id) {
    filtered = filtered.filter(item => item.patient_id === params.patient_id);
  }
  if (params.status) {
    filtered = filtered.filter(item => item.status === params.status);
  }
  if (params.assigned_doctor_id) {
    filtered = filtered.filter(
      item => item.assigned_doctor_id === params.assigned_doctor_id,
    );
  }

  filtered.sort((a, b) => b.created_at.localeCompare(a.created_at));

  const total_records = filtered.length;
  const total_pages = Math.max(1, Math.ceil(total_records / limit));
  const offset = (page - 1) * limit;
  const items = filtered.slice(offset, offset + limit).map(toSummary);

  return {
    items,
    page,
    limit,
    total_records,
    total_pages,
  };
}
