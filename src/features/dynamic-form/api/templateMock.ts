import type { MediaAttachment } from '../../../contracts/media.contract';
import type {
  AnswerResponse,
  CreateFormRecordRequest,
  FormRecordResponse,
  TemplateListParams,
  UpsertAnswersRequest,
} from '../../../contracts/template.contract';
import { ApiError } from '../../../core/api/apiClient';

export interface RawTemplateOption {
  id: string | number;
  option_value: string;
  option_label: string;
  trigger_image_upload: string | boolean | number;
  order?: string | number;
}

export interface RawTemplateQuestion {
  id: string | number;
  section_id?: string | number;
  question_text: string;
  question_type: string;
  allow_image: string | boolean | number;
  is_required: string | boolean | number;
  order?: string | number;
  placeholder?: string | null;
  help_text?: string | null;
  parent_question_id?: string | number | null;
  show_if_answer?: string | string[] | null;
  condition_rules?: unknown;
  max_images?: string | number | null;
  options?: RawTemplateOption[];
}

export interface RawTemplateSection {
  id: string | number;
  template_id?: string | number;
  title: string;
  description?: string | null;
  filled_by: string;
  order: string | number;
  is_required: string | boolean | number;
  questions: RawTemplateQuestion[];
}

export interface RawTemplate {
  id: string | number;
  name: string;
  description?: string | null;
  version?: string | number;
  is_active?: string | boolean | number;
  sections: RawTemplateSection[];
}

export interface AnswerImageLink {
  id: string;
  medical_record_id?: string;
  question_id: string;
  option_value?: string | null;
  attachment_id: string;
  attachment: MediaAttachment;
  created_at: string;
}

const STANDARD_TEMPLATE_RAW: RawTemplate = {
  id: 'tmpl-urticaria-v1',
  name: 'Phiếu khám Mề đay mãn tính',
  description: 'Mẫu khai báo triệu chứng và đánh giá lâm sàng 4 tầng',
  version: '1',
  is_active: '1',
  sections: [
    {
      id: 'sec-patient-1',
      template_id: 'tmpl-urticaria-v1',
      title: 'Thông tin triệu chứng (Bệnh nhân)',
      description: 'Bệnh nhân tự khai báo các dấu hiệu khởi phát',
      filled_by: 'patient',
      order: '1',
      is_required: '1',
      questions: [
        {
          id: 'q-onset-date',
          section_id: 'sec-patient-1',
          question_text: 'Ngày khởi phát đợt nổi mề đay',
          question_type: 'date',
          allow_image: '0',
          is_required: '1',
          order: '1',
        },
        {
          id: 'q-itch-days',
          section_id: 'sec-patient-1',
          question_text: 'Số ngày ngứa liên tục gần đây',
          question_type: 'number',
          allow_image: '0',
          is_required: '1',
          order: '2',
          help_text: 'Nhập số nguyên dương',
        },
        {
          id: 'q-has-rash',
          section_id: 'sec-patient-1',
          question_text: 'Bạn có đang nổi mẩn đỏ / sẩn phù trên da không?',
          question_type: 'radio',
          allow_image: '1',
          is_required: '1',
          order: '3',
          max_images: '2',
          options: [
            {
              id: 'opt-rash-yes',
              option_value: 'yes',
              option_label: 'Có nổi mẩn',
              trigger_image_upload: '1',
              order: '1',
            },
            {
              id: 'opt-rash-no',
              option_value: 'no',
              option_label: 'Không nổi mẩn',
              trigger_image_upload: '0',
              order: '2',
            },
          ],
        },
        {
          id: 'q-rash-severity',
          section_id: 'sec-patient-1',
          question_text: 'Mức độ lan rộng của vùng sẩn phù',
          question_type: 'radio',
          allow_image: '0',
          is_required: '1',
          order: '4',
          parent_question_id: 'q-has-rash',
          show_if_answer: 'yes',
          options: [
            {
              id: 'opt-sev-mild',
              option_value: 'mild',
              option_label: 'Nhẹ (1 vùng)',
              trigger_image_upload: '0',
              order: '1',
            },
            {
              id: 'opt-sev-severe',
              option_value: 'severe',
              option_label: 'Nặng (nhiều vùng)',
              trigger_image_upload: '0',
              order: '2',
            },
          ],
        },
        {
          id: 'q-rash-note',
          section_id: 'sec-patient-1',
          question_text: 'Mô tả chi tiết các vùng sẩn phù nặng',
          question_type: 'text',
          allow_image: '0',
          is_required: '1',
          order: '5',
          parent_question_id: 'q-rash-severity',
          show_if_answer: 'severe',
        },
        {
          id: 'q-triggers',
          section_id: 'sec-patient-1',
          question_text: 'Yếu tố nghi ngờ khởi phát',
          question_type: 'checkbox',
          allow_image: '0',
          is_required: '0',
          order: '6',
          options: [
            {
              id: 'opt-trig-food',
              option_value: 'food',
              option_label: 'Thực phẩm',
              trigger_image_upload: '0',
              order: '1',
            },
            {
              id: 'opt-trig-weather',
              option_value: 'weather',
              option_label: 'Thời tiết lạnh/nóng',
              trigger_image_upload: '0',
              order: '2',
            },
            {
              id: 'opt-trig-drug',
              option_value: 'drug',
              option_label: 'Thuốc điều trị',
              trigger_image_upload: '1',
              order: '3',
            },
          ],
        },
      ],
    },
    {
      id: 'sec-patdoc-2',
      template_id: 'tmpl-urticaria-v1',
      title: 'Tư liệu tổn thương (Chung)',
      description: 'Bệnh nhân hoặc bác sĩ đính kèm ảnh bổ sung',
      filled_by: 'patdoc',
      order: '2',
      is_required: '0',
      questions: [
        {
          id: 'q-extra-photo',
          section_id: 'sec-patdoc-2',
          question_text: 'Ảnh vùng da cần theo dõi thêm',
          question_type: 'image_upload',
          allow_image: '1',
          is_required: '0',
          order: '1',
          max_images: '3',
          help_text: 'Tối đa 3 ảnh',
        },
      ],
    },
    {
      id: 'sec-doctor-3',
      template_id: 'tmpl-urticaria-v1',
      title: 'Đánh giá chuyên môn (Bác sĩ)',
      description: 'Chỉ bác sĩ điền sau khi thăm khám',
      filled_by: 'doctor',
      order: '3',
      is_required: '1',
      questions: [
        {
          id: 'q-doctor-diagnosis',
          section_id: 'sec-doctor-3',
          question_text: 'Kết luận phân loại lâm sàng',
          question_type: 'text',
          allow_image: '0',
          is_required: '1',
          order: '1',
          placeholder: 'Nhập chẩn đoán sơ bộ',
        },
      ],
    },
  ],
};

function buildBenchmarkTemplateRaw(questionCount = 50): RawTemplate {
  const sectionsCount = 5;
  const perSection = Math.ceil(questionCount / sectionsCount);
  const sections: RawTemplateSection[] = [];
  let created = 0;

  for (let s = 1; s <= sectionsCount; s += 1) {
    const questions: RawTemplateQuestion[] = [];
    for (let q = 1; q <= perSection && created < questionCount; q += 1) {
      created += 1;
      const qId = `bench-q-${created}`;
      const isBranchParent = q === 1;
      const isBranchChild = q === 2;
      const isBranchGrandChild = q === 3;

      questions.push({
        id: qId,
        section_id: `bench-sec-${s}`,
        question_text: `Câu hỏi đánh giá #${created}`,
        question_type: isBranchParent
          ? 'radio'
          : q % 4 === 0
          ? 'number'
          : 'text',
        allow_image: '0',
        is_required: q <= 2 ? '1' : '0',
        order: String(q),
        placeholder: `Nhập câu trả lời #${created}`,
        ...(isBranchChild
          ? {
              parent_question_id: `bench-q-${created - 1}`,
              show_if_answer: 'yes',
            }
          : {}),
        ...(isBranchGrandChild
          ? {
              parent_question_id: `bench-q-${created - 1}`,
              show_if_answer: 'detail',
            }
          : {}),
        ...(isBranchParent
          ? {
              options: [
                {
                  id: `${qId}-opt-yes`,
                  option_value: 'yes',
                  option_label: 'Có',
                  trigger_image_upload: '0',
                  order: '1',
                },
                {
                  id: `${qId}-opt-no`,
                  option_value: 'no',
                  option_label: 'Không',
                  trigger_image_upload: '0',
                  order: '2',
                },
              ],
            }
          : {}),
      });
    }

    sections.push({
      id: `bench-sec-${s}`,
      template_id: 'tmpl-benchmark-50',
      title: `Phần đánh giá ${s}`,
      filled_by: s === sectionsCount ? 'doctor' : 'patient',
      order: String(s),
      is_required: '0',
      questions,
    });
  }

  return {
    id: 'tmpl-benchmark-50',
    name: 'Phiếu khám chuyên sâu 50 câu hỏi',
    description: 'Fixture benchmark hiệu năng < 500ms',
    version: '2',
    is_active: '1',
    sections,
  };
}

const INACTIVE_TEMPLATE_RAW: RawTemplate = {
  id: 'tmpl-legacy-inactive',
  name: 'Mẫu cũ đã ngừng sử dụng',
  description: 'Template không còn hiệu lực',
  version: '0',
  is_active: '0',
  sections: [],
};

const BENCHMARK_TEMPLATE_RAW = buildBenchmarkTemplateRaw(50);

const MOCK_TEMPLATES_RAW: RawTemplate[] = [
  STANDARD_TEMPLATE_RAW,
  BENCHMARK_TEMPLATE_RAW,
  INACTIVE_TEMPLATE_RAW,
];

let answerImageStore: AnswerImageLink[] = [];
let answerImageCounter = 0;
let formRecordStore: Map<string, FormRecordResponse> = new Map();
let formAnswerStore: Map<string, AnswerResponse[]> = new Map();
let formRecordCounter = 0;
let formAnswerCounter = 0;

export function resetDynamicFormMocks(): void {
  answerImageStore = [];
  answerImageCounter = 0;
  formRecordStore = new Map();
  formAnswerStore = new Map();
  formRecordCounter = 0;
  formAnswerCounter = 0;
}

export function getMockAnswerImageStore(): AnswerImageLink[] {
  return [...answerImageStore];
}

export async function getTemplatesMock(
  params?: TemplateListParams,
): Promise<RawTemplate[]> {
  if (params?.is_active === undefined) {
    return MOCK_TEMPLATES_RAW;
  }
  return MOCK_TEMPLATES_RAW.filter(item => {
    const active =
      item.is_active === true || item.is_active === '1' || item.is_active === 1;
    return active === params.is_active;
  });
}

export async function createFormRecordMock(
  payload: CreateFormRecordRequest,
): Promise<FormRecordResponse> {
  const existing = Array.from(formRecordStore.values()).find(
    rec =>
      payload.patient_id !== undefined &&
      String(rec.patient_id) === String(payload.patient_id) &&
      rec.status !== 'completed' &&
      rec.status !== 'cancelled',
  );
  if (existing) {
    throw new ApiError('Bệnh nhân đang có hồ sơ bệnh án chưa hoàn tất.', {
      code: '1005',
      status: 409,
    });
  }

  formRecordCounter += 1;
  const recordId = `form-rec-${formRecordCounter}`;
  const now = new Date().toISOString();
  const created: FormRecordResponse = {
    medical_record_id: recordId,
    patient_id:
      payload.patient_id !== undefined ? String(payload.patient_id) : null,
    record_type: payload.loai_benh_an,
    template_id: payload.template_id,
    assigned_doctor_id: null,
    created_by:
      payload.patient_id !== undefined ? String(payload.patient_id) : null,
    status: 'draft',
    instructions: null,
    created_at: now,
  };
  formRecordStore.set(recordId, created);

  if (payload.answers && payload.answers.length > 0) {
    const saved = payload.answers.map(ans => {
      formAnswerCounter += 1;
      return {
        id: `form-ans-${formAnswerCounter}`,
        medical_record_id: recordId,
        question_id: ans.question_id,
        question_option_id: ans.question_option_id ?? null,
        answer_text: ans.answer_text ?? null,
        answer_value: ans.answer_value ?? null,
        answered_by: created.patient_id ?? null,
        created_at: now,
        updated_at: now,
      };
    });
    formAnswerStore.set(recordId, saved);
  } else {
    formAnswerStore.set(recordId, []);
  }

  return created;
}

export async function getFormRecordAnswersMock(
  medicalRecordId: string,
): Promise<AnswerResponse[]> {
  return [...(formAnswerStore.get(medicalRecordId) ?? [])];
}

export async function upsertFormRecordAnswersMock(
  medicalRecordId: string,
  payload: UpsertAnswersRequest,
): Promise<AnswerResponse[]> {
  const rec = formRecordStore.get(medicalRecordId);
  if (rec && (rec.status === 'completed' || rec.status === 'cancelled')) {
    throw new ApiError('Hồ sơ đã hoàn tất, không thể chỉnh sửa câu trả lời.', {
      code: '1005',
      status: 409,
    });
  }

  const now = new Date().toISOString();
  const current = formAnswerStore.get(medicalRecordId) ?? [];
  const byQuestion = new Map<string, AnswerResponse>(
    current.map(item => [item.question_id, item]),
  );

  for (const incoming of payload.answers) {
    const prev = byQuestion.get(incoming.question_id);
    formAnswerCounter += 1;
    byQuestion.set(incoming.question_id, {
      id: prev?.id ?? `form-ans-${formAnswerCounter}`,
      medical_record_id: medicalRecordId,
      question_id: incoming.question_id,
      question_option_id: incoming.question_option_id ?? null,
      answer_text: incoming.answer_text ?? null,
      answer_value: incoming.answer_value ?? null,
      answered_by: prev?.answered_by ?? rec?.patient_id ?? null,
      created_at: prev?.created_at ?? now,
      updated_at: now,
    });
  }

  const next = Array.from(byQuestion.values());
  formAnswerStore.set(medicalRecordId, next);
  return next;
}

export async function getTemplateByIdMock(
  templateId: string,
): Promise<RawTemplate> {
  const found = MOCK_TEMPLATES_RAW.find(
    item => String(item.id) === String(templateId),
  );
  if (!found) {
    throw new ApiError('Không tìm thấy mẫu phiếu khám.', {
      code: '1004',
      status: 404,
    });
  }
  return found;
}

export async function getSectionsByTemplateMock(
  templateId: string,
): Promise<RawTemplateSection[]> {
  const tpl = await getTemplateByIdMock(templateId);
  return tpl.sections;
}

export async function getQuestionsBySectionMock(
  sectionId: string,
): Promise<RawTemplateQuestion[]> {
  for (const tpl of MOCK_TEMPLATES_RAW) {
    const sec = tpl.sections.find(s => String(s.id) === String(sectionId));
    if (sec) {
      return sec.questions;
    }
  }
  return [];
}

export interface LinkAnswerImageInput {
  medical_record_id?: string;
  question_id: string;
  option_value?: string | null;
  attachment: MediaAttachment;
  max_images?: number | null;
}

export async function linkAnswerImageMock(
  input: LinkAnswerImageInput,
): Promise<AnswerImageLink> {
  const existingForQuestion = answerImageStore.filter(
    item =>
      item.question_id === input.question_id &&
      (input.medical_record_id === undefined ||
        item.medical_record_id === input.medical_record_id),
  );

  if (
    input.max_images !== undefined &&
    input.max_images !== null &&
    existingForQuestion.length >= input.max_images
  ) {
    throw new ApiError(
      `Vượt quá số lượng ảnh tối đa (${input.max_images}) cho câu hỏi này.`,
      {
        code: '1008',
      },
    );
  }

  answerImageCounter += 1;
  const created: AnswerImageLink = {
    id: `ansimg-${answerImageCounter}`,
    ...(input.medical_record_id
      ? { medical_record_id: input.medical_record_id }
      : {}),
    question_id: input.question_id,
    option_value: input.option_value ?? null,
    attachment_id: input.attachment.id,
    attachment: input.attachment,
    created_at: new Date().toISOString(),
  };

  answerImageStore = [...answerImageStore, created];
  return created;
}

export async function getAnswerImagesMock(params: {
  question_id?: string;
  medical_record_id?: string;
}): Promise<AnswerImageLink[]> {
  return answerImageStore.filter(item => {
    if (params.question_id && item.question_id !== params.question_id) {
      return false;
    }
    if (
      params.medical_record_id &&
      item.medical_record_id !== params.medical_record_id
    ) {
      return false;
    }
    return true;
  });
}

/**
 * `ansimg04`: Unlinks the answer-image association ONLY.
 * Does NOT delete the underlying physical `MediaAttachment` (`img05`).
 */
export async function unlinkAnswerImageMock(
  answerImageId: string,
): Promise<void> {
  answerImageStore = answerImageStore.filter(item => item.id !== answerImageId);
}
