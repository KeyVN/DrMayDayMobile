import type {
  LabRequestRecord,
  PrescriptionRecord,
} from '../../../contracts/clinical.contract';
import type {
  ClassifyQuestion,
  MedicalRecordAnswer,
  MedicalRecordCreatePayload,
  MedicalRecordDetail,
  MedicalRecordListParams,
  MedicalRecordSummary,
  MedicalRecordUpsertAnswersPayload,
} from '../../../contracts/medicalRecord.contract';
import { ApiError } from '../../../core/api/apiClient';
import { seedDoctorCaseDetailMockRecord } from '../../doctor/api/doctorCaseDetailMock';
import {
  findDoctorPendingRecordMock,
  hasActiveDoctorPendingRecordMock,
  upsertDoctorPendingRecordMock,
} from '../../doctor/api/doctorPendingMock';

export interface ClassifyTemplateResult {
  template_id: string;
  template_name?: string | null;
  reason?: string | null;
}

const INITIAL_CLASSIFY_QUESTIONS: ClassifyQuestion[] = [
  {
    id: 'cq-1',
    question_text: 'Triệu chứng chính bạn đang gặp phải là gì?',
    order: 1,
    template_id: 'tmpl-urticaria-v1',
    options: [
      {
        id: 'opt-cq-1',
        option_value: 'urticaria_rash',
        option_label: 'Nổi mẩn đỏ, sẩn phù, ngứa da (Mề đay)',
        template_id: 'tmpl-urticaria-v1',
      },
      {
        id: 'opt-cq-2',
        option_value: 'urticaria_followup',
        option_label: 'Tái khám theo dõi diễn tiến mề đay',
        template_id: 'tmpl-urticaria-v1',
      },
    ],
  },
  {
    id: 'cq-2',
    question_text: 'Thời gian xuất hiện triệu chứng lần này?',
    order: 2,
    template_id: 'tmpl-urticaria-v1',
    options: [
      {
        id: 'opt-cq-3',
        option_value: 'acute_lt_6w',
        option_label: 'Dưới 6 tuần (Cấp tính)',
        template_id: 'tmpl-urticaria-v1',
      },
      {
        id: 'opt-cq-4',
        option_value: 'chronic_gte_6w',
        option_label: 'Từ 6 tuần trở lên (Mãn tính)',
        template_id: 'tmpl-urticaria-v1',
      },
    ],
  },
];

const INITIAL_RECORDS: MedicalRecordDetail[] = [
  {
    id: 'mr-001',
    patient_id: 'pat-1',
    patient_name: 'Nguyễn Thị Minh',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: 'doc-1',
    assigned_doctor_name: 'BS. Nguyễn Văn A',
    status: 'in_progress',
    instructions: 'Theo dõi thêm nốt sẩn phù buổi tối và làm xét nghiệm máu.',
    exam_id: 'exam-101',
    visit_number: 2,
    follow_up_date: '2026-12-28',
    next_visit_plan: 'Tái khám đánh giá UAS7 sau 14 ngày',
    visit_summary: 'Đáp ứng một phần với kháng histamin liều chuẩn.',
    record_type: 'chronic',
    exam_date: '2026-11-20',
    exam_session_type: 'follow_up',
    clinic_name: 'Phòng khám Da liễu 1',
    created_at: '2026-11-20T08:00:00.000Z',
    updated_at: '2026-11-20T09:15:00.000Z',
    completed_at: null,
    answers: [
      {
        id: 'ans-1',
        question_id: 'q-onset-date',
        answer_text: '2026-11-10',
        answer_value: '2026-11-10',
      },
      {
        id: 'ans-2',
        question_id: 'q-itch-days',
        answer_text: '10',
        answer_value: '10',
      },
      {
        id: 'ans-3',
        question_id: 'q-has-rash',
        question_option_id: 'opt-rash-no',
        answer_text: 'no',
        answer_value: 'no',
      },
    ],
  },
  {
    id: 'mr-002',
    patient_id: 'pat-1',
    patient_name: 'Nguyễn Thị Minh',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: 'doc-1',
    assigned_doctor_name: 'BS. Nguyễn Văn A',
    status: 'completed',
    instructions:
      'Hạn chế hải sản, uống thuốc đúng liều và tái khám sau 14 ngày.',
    exam_id: 'exam-102',
    visit_number: 1,
    follow_up_date: '2026-11-26',
    next_visit_plan: 'Kiểm tra lại kết quả CRP và đáp ứng thuốc.',
    visit_summary: 'Khởi phát đợt mề đay cấp, chưa ghi nhận phù mạch.',
    record_type: 'chronic',
    exam_date: '2026-11-12',
    exam_session_type: 'initial',
    clinic_name: 'Phòng khám Da liễu 1',
    created_at: '2026-11-12T08:30:00.000Z',
    updated_at: '2026-11-12T11:00:00.000Z',
    completed_at: '2026-11-12T11:00:00.000Z',
    answers: [
      {
        id: 'ans-10',
        question_id: 'q-onset-date',
        answer_text: '2026-11-01',
        answer_value: '2026-11-01',
      },
      {
        id: 'ans-11',
        question_id: 'q-itch-days',
        answer_text: '7',
        answer_value: '7',
      },
      {
        id: 'ans-12',
        question_id: 'q-has-rash',
        question_option_id: 'opt-rash-no',
        answer_text: 'no',
        answer_value: 'no',
      },
    ],
  },
  {
    id: 'mr-003',
    patient_id: 'pat-1',
    patient_name: 'Nguyễn Thị Minh',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'pending',
    instructions: null,
    created_at: '2026-11-22T07:45:00.000Z',
    updated_at: '2026-11-22T07:45:00.000Z',
    completed_at: null,
    answers: [
      {
        id: 'ans-20',
        question_id: 'q-onset-date',
        answer_text: '2026-11-21',
        answer_value: '2026-11-21',
      },
      {
        id: 'ans-21',
        question_id: 'q-itch-days',
        answer_text: '2',
        answer_value: '2',
      },
      {
        id: 'ans-22',
        question_id: 'q-has-rash',
        question_option_id: 'opt-rash-no',
        answer_text: 'no',
        answer_value: 'no',
      },
    ],
  },
  {
    id: 'mr-004',
    patient_id: 'pat-1',
    patient_name: 'Nguyễn Thị Minh',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'draft',
    instructions: null,
    created_at: '2026-11-23T09:00:00.000Z',
    updated_at: '2026-11-23T09:00:00.000Z',
    completed_at: null,
    answers: [
      {
        id: 'ans-30',
        question_id: 'q-onset-date',
        answer_text: '2026-11-23',
        answer_value: '2026-11-23',
      },
    ],
  },
  {
    id: 'mr-005',
    patient_id: 'pat-1',
    patient_name: 'Nguyễn Thị Minh',
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: 'cancelled',
    instructions: 'Bệnh nhân chủ động hủy hồ sơ.',
    created_at: '2026-11-05T10:00:00.000Z',
    updated_at: '2026-11-05T10:30:00.000Z',
    completed_at: null,
    answers: [],
  },
];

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
        result_id: '',
        result_value: null,
        result_note: null,
      },
    ],
  },
  {
    id: 'lab-req-2',
    medical_record_id: 'mr-002',
    note: 'Xét nghiệm kiểm tra định kỳ.',
    created_at: '2026-11-12T09:00:00.000Z',
    items: [
      {
        id: 'lab-item-3',
        test_name: 'CRP định lượng',
        description: 'Đánh giá phản ứng viêm',
        result_id: 'lab-res-2',
        result_value: '2.1 mg/L',
        result_note: 'Trong giới hạn bình thường',
        updated_at: '2026-11-12T10:30:00.000Z',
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
      {
        id: 'rx-item-2',
        medicine_name: 'Fexofenadine 180mg',
        dosage: '1 viên',
        frequency: '1 lần/ngày',
        duration: '7 ngày',
        instruction: 'Uống buổi sáng, tránh uống cùng nước ép trái cây',
      },
    ],
  },
  {
    id: 'rx-2',
    medical_record_id: 'mr-002',
    note: 'Dùng hết liệu trình và theo dõi thêm.',
    created_at: '2026-11-12T10:45:00.000Z',
    items: [
      {
        id: 'rx-item-3',
        medicine_name: 'Desloratadine 5mg',
        dosage: '1 viên',
        frequency: '1 lần/ngày',
        duration: '10 ngày',
        instruction: 'Uống sau ăn tối',
      },
    ],
  },
];

let recordStore: MedicalRecordDetail[] = cloneRecords(INITIAL_RECORDS);
let labRequestStore: LabRequestRecord[] =
  cloneLabRequests(INITIAL_LAB_REQUESTS);
let prescriptionStore: PrescriptionRecord[] = clonePrescriptions(
  INITIAL_PRESCRIPTIONS,
);
let sequenceCounter = 1000;

function nextId(prefix: string): string {
  sequenceCounter += 1;
  return `${prefix}-${sequenceCounter}`;
}

function cloneAnswers(answers: MedicalRecordAnswer[]): MedicalRecordAnswer[] {
  return answers.map(answer => ({
    ...answer,
    attachments: answer.attachments
      ? answer.attachments.map(att => ({ ...att }))
      : undefined,
  }));
}

function cloneRecords(records: MedicalRecordDetail[]): MedicalRecordDetail[] {
  return records.map(record => ({
    ...record,
    answers: cloneAnswers(record.answers),
  }));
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

function toSummary(record: MedicalRecordDetail): MedicalRecordSummary {
  return {
    id: record.id,
    patient_id: record.patient_id,
    patient_name: record.patient_name ?? null,
    template_id: record.template_id,
    template_name: record.template_name ?? null,
    assigned_doctor_id: record.assigned_doctor_id ?? null,
    assigned_doctor_name: record.assigned_doctor_name ?? null,
    status: record.status,
    instructions: record.instructions ?? null,
    created_at: record.created_at,
    updated_at: record.updated_at ?? null,
    completed_at: record.completed_at ?? null,
    exam_id: record.exam_id ?? null,
    follow_up_date: record.follow_up_date ?? null,
    visit_number: record.visit_number ?? null,
    next_visit_plan: record.next_visit_plan ?? null,
    record_type: record.record_type ?? null,
    exam_date: record.exam_date ?? null,
    exam_session_type: record.exam_session_type ?? null,
    clinic_name: record.clinic_name ?? null,
  };
}

export function resetPatientRecordMockStore(): void {
  recordStore = cloneRecords(INITIAL_RECORDS);
  labRequestStore = cloneLabRequests(INITIAL_LAB_REQUESTS);
  prescriptionStore = clonePrescriptions(INITIAL_PRESCRIPTIONS);
  sequenceCounter = 1000;
}

export function getClassifyQuestionsMock(): ClassifyQuestion[] {
  return INITIAL_CLASSIFY_QUESTIONS.map(question => ({
    ...question,
    options: question.options?.map(option => ({ ...option })),
  }));
}

export function classifyTemplateMock(
  answers: Array<{
    question_id: string;
    option_id?: string;
    option_value?: string;
  }>,
): ClassifyTemplateResult {
  for (const ans of answers) {
    const question = INITIAL_CLASSIFY_QUESTIONS.find(
      item => item.id === ans.question_id,
    );
    const matchedOption = question?.options?.find(
      opt =>
        (ans.option_id && opt.id === ans.option_id) ||
        (ans.option_value && opt.option_value === ans.option_value),
    );
    if (matchedOption?.template_id) {
      return {
        template_id: matchedOption.template_id,
        template_name: 'Phiếu khám Mề đay mãn tính',
        reason: 'Phù hợp với triệu chứng mề đay bạn đã chọn.',
      };
    }
  }

  return {
    template_id: 'tmpl-urticaria-v1',
    template_name: 'Phiếu khám Mề đay mãn tính',
    reason: 'Mẫu phiếu khám tiêu chuẩn cho triệu chứng da liễu/mề đay.',
  };
}

export async function createMedicalRecordMock(
  payload: MedicalRecordCreatePayload,
  patientInfo?: { id?: string; fullName?: string },
): Promise<MedicalRecordDetail> {
  const explicitPatientId = payload.patient_id?.trim() || undefined;
  const targetPatientId = explicitPatientId ?? patientInfo?.id ?? 'pat-1';

  if (explicitPatientId) {
    const hasActiveInPatientStore = recordStore.some(item => {
      if (String(item.patient_id) !== String(explicitPatientId)) {
        return false;
      }
      const syncedDoctorRecord = findDoctorPendingRecordMock(item.id);
      const effectiveStatus = syncedDoctorRecord?.status ?? item.status;
      return (
        effectiveStatus === 'draft' ||
        effectiveStatus === 'pending' ||
        effectiveStatus === 'in_progress'
      );
    });
    if (
      hasActiveInPatientStore ||
      hasActiveDoctorPendingRecordMock(explicitPatientId)
    ) {
      throw new ApiError(
        'Bệnh nhân đang có hồ sơ bệnh án chưa hoàn tất, không thể tạo hồ sơ mới.',
        {
          code: '1005',
          status: 409,
        },
      );
    }
  }

  const now = new Date().toISOString();

  const created: MedicalRecordDetail = {
    id: nextId('mr'),
    patient_id: targetPatientId,
    patient_name: explicitPatientId
      ? null
      : patientInfo?.fullName ?? 'Nguyễn Thị Minh',
    template_id: payload.template_id,
    template_name: 'Phiếu khám Mề đay mãn tính',
    assigned_doctor_id: null,
    assigned_doctor_name: null,
    status: payload.status ?? 'pending',
    instructions: null,
    created_at: now,
    updated_at: now,
    completed_at: null,
    answers: payload.answers.map(ans => ({
      id: nextId('ans'),
      question_id: ans.question_id,
      question_option_id: ans.question_option_id ?? null,
      answer_text: ans.answer_text ?? null,
      answer_value: ans.answer_value ?? null,
      updated_at: now,
    })),
  };

  recordStore = [created, ...recordStore];
  if (explicitPatientId) {
    upsertDoctorPendingRecordMock(toSummary(created));
    seedDoctorCaseDetailMockRecord(created);
  }
  return cloneRecords([created])[0];
}

export function getMyMedicalRecordsMock(params?: MedicalRecordListParams): {
  items: MedicalRecordSummary[];
  page: number;
  limit: number;
  total_records: number;
  total_pages: number;
} {
  let filtered = recordStore;
  if (params?.status) {
    filtered = filtered.filter(item => item.status === params.status);
  }
  if (params?.patient_id) {
    filtered = filtered.filter(item => item.patient_id === params.patient_id);
  }

  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;
  const total_records = filtered.length;
  const total_pages = Math.max(1, Math.ceil(total_records / limit));
  const start = (page - 1) * limit;
  const items = filtered.slice(start, start + limit).map(toSummary);

  return {
    items,
    page,
    limit,
    total_records,
    total_pages,
  };
}

export function getMedicalRecordSummaryMock(
  medicalRecordId: string,
): MedicalRecordSummary {
  const found = recordStore.find(item => item.id === medicalRecordId);
  if (!found) {
    throw new ApiError('Không tìm thấy hồ sơ bệnh án.', {
      code: '1004',
      status: 404,
    });
  }
  return toSummary(found);
}

export async function getMedicalRecordDetailMock(
  medicalRecordId: string,
): Promise<MedicalRecordDetail> {
  const found = recordStore.find(item => item.id === medicalRecordId);
  if (!found) {
    throw new ApiError('Không tìm thấy hồ sơ bệnh án.', {
      code: '1004',
      status: 404,
    });
  }

  return cloneRecords([found])[0];
}

export async function upsertMedicalRecordAnswersMock(
  medicalRecordId: string,
  payload: MedicalRecordUpsertAnswersPayload,
): Promise<MedicalRecordDetail> {
  const index = recordStore.findIndex(item => item.id === medicalRecordId);
  if (index === -1) {
    throw new ApiError('Không tìm thấy hồ sơ bệnh án.', {
      code: '1004',
      status: 404,
    });
  }

  const existing = recordStore[index];
  if (existing.status === 'completed' || existing.status === 'cancelled') {
    throw new ApiError(
      'Hồ sơ đã hoàn tất hoặc đã hủy, không thể chỉnh sửa câu trả lời.',
      {
        code: '1005',
        status: 409,
      },
    );
  }

  const now = new Date().toISOString();
  const nextAnswersMap = new Map<string, MedicalRecordAnswer>();
  for (const ans of existing.answers) {
    nextAnswersMap.set(ans.question_id, { ...ans });
  }
  for (const incoming of payload.answers) {
    const prev = nextAnswersMap.get(incoming.question_id);
    nextAnswersMap.set(incoming.question_id, {
      ...prev,
      id: prev?.id ?? nextId('ans'),
      question_id: incoming.question_id,
      question_option_id: incoming.question_option_id ?? null,
      answer_text: incoming.answer_text ?? null,
      answer_value: incoming.answer_value ?? null,
      updated_at: now,
    });
  }

  const updated: MedicalRecordDetail = {
    ...existing,
    updated_at: now,
    answers: Array.from(nextAnswersMap.values()),
  };
  recordStore[index] = updated;

  return cloneRecords([updated])[0];
}

export function getLabRequestsByMedicalRecordMock(
  medicalRecordId: string,
): LabRequestRecord[] {
  return cloneLabRequests(
    labRequestStore.filter(item => item.medical_record_id === medicalRecordId),
  );
}

export function getPrescriptionsByMedicalRecordMock(
  medicalRecordId: string,
): PrescriptionRecord[] {
  return clonePrescriptions(
    prescriptionStore.filter(
      item => item.medical_record_id === medicalRecordId,
    ),
  );
}
