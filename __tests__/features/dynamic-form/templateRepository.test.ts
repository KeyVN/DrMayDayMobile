import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import * as mockConfig from '../../../src/core/config/mockConfig';
import { resetDynamicFormMocks } from '../../../src/features/dynamic-form/api/templateMock';
import {
  mediaAttachmentSchema,
  parseTemplate,
  templateRepository,
} from '../../../src/features/dynamic-form/api/templateRepository';
import {
  ACUTE_A_QUESTION_IDS,
  ACUTE_A_RESPIRATORY_RED_ALERT_VALUES,
  ACUTE_A_TEMPLATE_FALLBACK,
} from '../../../src/features/dynamic-form/templates/acuteATemplateFallback';
import { CHRONIC_B_TEMPLATE_FALLBACK } from '../../../src/features/dynamic-form/templates/chronicBTemplateFallback';
import {
  clearMediaMockStore,
  uploadMediaMock,
} from '../../../src/features/media/api/mediaMock';
import { mediaRepository } from '../../../src/features/media/api/mediaRepository';

describe('templateRepository & ansimg01/ansimg03/ansimg04', () => {
  beforeEach(() => {
    resetDynamicFormMocks();
    clearMediaMockStore();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls GET /api/v1/templates/all, POST /api/v1/medical_records, and GET/PUT /api/v1/medical_records/{id}/answers', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get');
    const postSpy = jest.spyOn(apiClient, 'post');
    const putSpy = jest.spyOn(apiClient, 'put');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          items: [
            {
              id: 'tmpl-1',
              name: 'Phiếu khám mới',
              is_active: true,
              sections: [],
            },
          ],
          page: 1,
          limit: 20,
        },
      },
    });
    const templates = await templateRepository.getTemplates({
      is_active: true,
      page: 1,
      limit: 20,
    });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/templates/all', {
      params: { is_active: true, page: 1, limit: 20 },
    });
    expect(templates).toHaveLength(1);
    expect(templates[0].id).toBe('tmpl-1');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          id: 'tmpl-1',
          name: 'Phiếu khám mới',
          is_active: true,
          sections: [],
        },
      },
    });
    const tree = await templateRepository.getTemplateTree('tmpl-1');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/templates/tmpl-1');
    expect(tree.id).toBe('tmpl-1');

    postSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          medical_record_id: 99,
          patient_id: 12,
          record_type: 'chronic',
          template_id: 'tmpl-1',
          status: 'draft',
        },
      },
    });
    const created = await templateRepository.createFormRecord({
      template_id: 'tmpl-1',
      loai_benh_an: 'chronic',
      patient_id: 12,
      answers: [],
    });
    expect(postSpy).toHaveBeenCalledWith('/api/v1/medical_records', {
      template_id: 'tmpl-1',
      loai_benh_an: 'chronic',
      patient_id: 12,
      answers: [],
    });
    expect(created.medical_record_id).toBe('99');
    expect(created.patient_id).toBe('12');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            id: 1,
            medical_record_id: 99,
            question_id: 'q-1',
            answer_text: 'yes',
            answer_value: { selected: true },
          },
        ],
      },
    });
    const answers = await templateRepository.getFormRecordAnswers('99');
    expect(getSpy).toHaveBeenCalledWith('/api/v1/medical_records/99/answers');
    expect(answers[0].answer_value).toBe('{"selected":true}');

    putSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            id: 1,
            medical_record_id: 99,
            question_id: 'q-1',
            answer_text: 'updated',
            answer_value: 'updated',
          },
        ],
      },
    });
    const upserted = await templateRepository.upsertAnswers('99', {
      answers: [
        {
          question_id: 'q-1',
          answer_text: 'updated',
          answer_value: 'updated',
        },
      ],
    });
    expect(putSpy).toHaveBeenCalledWith('/api/v1/medical_records/99/answers', {
      answers: [
        {
          question_id: 'q-1',
          answer_text: 'updated',
          answer_value: 'updated',
        },
      ],
    });
    expect(upserted[0].answer_text).toBe('updated');

    getSpy.mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [],
      },
    });
    await templateRepository.getAnswerImages({ answer_id: '1' });
    expect(getSpy).toHaveBeenCalledWith('/api/v1/answer-images/1');
  });

  it('creates form records in mock mode and rejects duplicate active record with code 1005', async () => {
    const rec = await templateRepository.createFormRecord({
      template_id: 'tmpl-urticaria-v1',
      loai_benh_an: 'chronic',
      patient_id: 'pat-1',
      answers: [
        {
          question_id: 'q-itch-days',
          answer_text: '5',
          answer_value: '5',
        },
      ],
    });
    expect(rec.medical_record_id).toBeTruthy();

    await expect(
      templateRepository.createFormRecord({
        template_id: 'tmpl-urticaria-v1',
        loai_benh_an: 'chronic',
        patient_id: 'pat-1',
      }),
    ).rejects.toMatchObject({ code: '1005' });

    const updated = await templateRepository.upsertAnswers(
      rec.medical_record_id,
      {
        answers: [
          {
            question_id: 'q-itch-days',
            answer_text: '8',
            answer_value: '8',
          },
        ],
      },
    );
    expect(updated[0].answer_value).toBe('8');

    const fetched = await templateRepository.getFormRecordAnswers(
      rec.medical_record_id,
    );
    expect(fetched[0].answer_value).toBe('8');
  });

  it('coerces string-encoded "0"/"1" flags and numbers via Zod on tmpl02 and tmpl03', async () => {
    const list = await templateRepository.getTemplates();
    expect(list.length).toBeGreaterThanOrEqual(2);
    expect(typeof list[0].is_active).toBe('boolean');

    const full = await templateRepository.getTemplateById('tmpl-urticaria-v1');
    expect(full.is_active).toBe(true);
    expect(typeof full.sections[0].order).toBe('number');
    expect(typeof full.sections[0].is_required).toBe('boolean');

    const qHasRash = full.sections[0].questions.find(
      q => q.id === 'q-has-rash',
    );
    expect(qHasRash?.allow_image).toBe(true);
    expect(qHasRash?.is_required).toBe(true);
    expect(qHasRash?.max_images).toBe(2);
    expect(qHasRash?.options?.[0].trigger_image_upload).toBe(true);
    expect(qHasRash?.options?.[1].trigger_image_upload).toBe(false);
  });

  it('links answer image (ansimg01), enforces 1008 limit, and unlinks (ansimg04) without deleting physical attachment (AC2)', async () => {
    const att1 = await uploadMediaMock({
      uri: 'file:///tmp/1.jpg',
      fileName: '1.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1000,
    });
    const att2 = await uploadMediaMock({
      uri: 'file:///tmp/2.jpg',
      fileName: '2.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1000,
    });

    const link1 = await templateRepository.linkAnswerImage({
      medical_record_id: 'mr-1',
      question_id: 'q-has-rash',
      option_value: 'yes',
      attachment: att1,
      max_images: 1,
    });
    expect(link1.option_value).toBe('yes');
    expect(link1.attachment_id).toBe(att1.id);

    // Exceeding max_images throws ApiError with code '1008'
    await expect(
      templateRepository.linkAnswerImage({
        medical_record_id: 'mr-1',
        question_id: 'q-has-rash',
        option_value: 'yes',
        attachment: att2,
        max_images: 1,
      }),
    ).rejects.toMatchObject<Partial<ApiError>>({
      code: '1008',
    });

    const fetched = await templateRepository.getAnswerImages({
      question_id: 'q-has-rash',
      medical_record_id: 'mr-1',
    });
    expect(fetched).toHaveLength(1);

    // ansimg04 unlinks without deleting physical MediaAttachment
    await templateRepository.unlinkAnswerImage(link1.id);
    const afterUnlink = await templateRepository.getAnswerImages({
      question_id: 'q-has-rash',
    });
    expect(afterUnlink).toHaveLength(0);

    const physicalAttachment = await mediaRepository.getMediaAttachment(
      att1.id,
    );
    expect(physicalAttachment.id).toBe(att1.id);
  });

  it('handles nullable template.version, section.order, and optional mediaAttachmentSchema fields', () => {
    const parsedTemplate = parseTemplate({
      id: 42,
      name: 'Mẫu khám nullable',
      description: null,
      version: null,
      is_active: '1',
      sections: [
        {
          id: 100,
          template_id: 42,
          title: 'Phần 1',
          description: null,
          filled_by: 'patient',
          order: null,
          is_required: '0',
          questions: [],
        },
      ],
    });

    expect(parsedTemplate.id).toBe('42');
    expect(parsedTemplate.version).toBeUndefined();
    expect(parsedTemplate.sections[0].order).toBe(0);

    const parsedMedia = mediaAttachmentSchema.parse({
      id: 77,
      file_url: 'https://cdn.example.com/a.jpg',
      media_type: null,
      category: null,
      description: null,
      size_bytes: null,
      mime_type: null,
      created_at: null,
    });

    expect(parsedMedia).toEqual({
      id: '77',
      file_url: 'https://cdn.example.com/a.jpg',
      media_type: undefined,
      category: undefined,
      description: null,
      size_bytes: undefined,
      mime_type: undefined,
      created_at: undefined,
    });
  });

  it('parses section-level condition_rules (array, object, null, omitted) and CHRONIC_B_TEMPLATE_FALLBACK', () => {
    const parsedWithRules = parseTemplate({
      id: 'tmpl-sec-rules',
      name: 'Mẫu có điều kiện section',
      sections: [
        {
          id: 's-omitted',
          title: 'Không có condition_rules',
          filled_by: 'patient',
          order: 1,
          is_required: '1',
          questions: [],
        },
        {
          id: 's-null',
          title: 'condition_rules null',
          filled_by: 'patient',
          order: 2,
          is_required: '0',
          condition_rules: null,
          questions: [],
        },
        {
          id: 's-array',
          title: 'condition_rules array',
          filled_by: 'patient',
          order: 3,
          is_required: '1',
          condition_rules: [
            { question_id: 10, operator: 'in', value: ['wheal_only', 'both'] },
          ],
          questions: [],
        },
        {
          id: 's-object',
          title: 'condition_rules object',
          filled_by: 'patient',
          order: 4,
          is_required: '0',
          condition_rules: {
            question_id: 'q-src',
            operator: 'eq',
            value: 'yes',
          },
          questions: [],
        },
      ],
    });

    expect(parsedWithRules.sections[0].condition_rules).toBeUndefined();
    expect(parsedWithRules.sections[1].condition_rules).toBeNull();
    expect(parsedWithRules.sections[2].condition_rules).toEqual([
      { question_id: '10', operator: 'in', value: ['wheal_only', 'both'] },
    ]);
    expect(parsedWithRules.sections[3].condition_rules).toEqual({
      question_id: 'q-src',
      operator: 'eq',
      value: 'yes',
    });

    const parsedFallback = parseTemplate(CHRONIC_B_TEMPLATE_FALLBACK);
    expect(parsedFallback.sections).toHaveLength(10);
    const questionCount = parsedFallback.sections.reduce(
      (sum, section) => sum + section.questions.length,
      0,
    );
    expect(questionCount).toBe(56);
  });

  it('accepts medication_list, repeatable_list, and matrix_cards alongside legacy question types', () => {
    const parsed = parseTemplate({
      id: 'tmpl-v2-types',
      name: 'Mẫu v2 có kiểu câu hỏi mới',
      sections: [
        {
          id: 's-all',
          title: 'Tất cả kiểu câu hỏi',
          filled_by: 'patient',
          order: 1,
          is_required: '1',
          questions: [
            {
              id: 'q-text',
              question_text: 'Text',
              question_type: 'text',
              allow_image: '0',
              is_required: '0',
              order: 1,
            },
            {
              id: 'q-number',
              question_text: 'Number',
              question_type: 'number',
              allow_image: '0',
              is_required: '0',
              order: 2,
            },
            {
              id: 'q-date',
              question_text: 'Date',
              question_type: 'date',
              allow_image: '0',
              is_required: '0',
              order: 3,
            },
            {
              id: 'q-radio',
              question_text: 'Radio',
              question_type: 'radio',
              allow_image: '0',
              is_required: '0',
              order: 4,
            },
            {
              id: 'q-checkbox',
              question_text: 'Checkbox',
              question_type: 'checkbox',
              allow_image: '0',
              is_required: '0',
              order: 5,
            },
            {
              id: 'q-image',
              question_text: 'Image',
              question_type: 'image_upload',
              allow_image: '1',
              is_required: '0',
              order: 6,
            },
            {
              id: 'q-med',
              question_text: 'Danh sách thuốc đã dùng',
              question_type: 'medication_list',
              allow_image: '1',
              is_required: '1',
              order: 7,
              max_images: '5',
            },
            {
              id: 'q-rep',
              question_text: 'Danh sách lặp',
              question_type: 'repeatable_list',
              allow_image: '1',
              is_required: '0',
              order: 8,
            },
            {
              id: 'q-matrix',
              question_text: 'Đặc điểm nốt sẩn',
              question_type: 'matrix_cards',
              allow_image: '0',
              is_required: '1',
              order: 9,
            },
          ],
        },
      ],
    });

    expect(parsed.sections[0].questions.map(q => q.question_type)).toEqual([
      'text',
      'number',
      'date',
      'radio',
      'checkbox',
      'image_upload',
      'medication_list',
      'repeatable_list',
      'matrix_cards',
    ]);
  });

  it('parses optional organ_3tier metadata for legacy, null, and ACUTE_A_TEMPLATE_FALLBACK payloads', () => {
    const parsedLegacyAndNew = parseTemplate({
      id: 'tmpl-organ-meta',
      name: 'Mẫu thử metadata 3 tầng',
      sections: [
        {
          id: 's-legacy',
          title: 'Section cũ không metadata',
          filled_by: 'patient',
          order: 1,
          is_required: '1',
          questions: [
            {
              id: 'q-legacy',
              question_text: 'Câu cũ',
              question_type: 'text',
              allow_image: '0',
              is_required: '0',
              order: 1,
            },
          ],
        },
        {
          id: 's-null',
          title: 'Section metadata null',
          filled_by: 'patient',
          order: 2,
          is_required: '0',
          layout_variant: null,
          organ_system: null,
          questions: [
            {
              id: 'q-null',
              question_text: 'Câu null',
              question_type: 'radio',
              allow_image: '0',
              is_required: '0',
              order: 1,
              organ_tier: null,
              red_alert_values: null,
            },
          ],
        },
        {
          id: 's-organ',
          title: 'Section 3 tầng',
          filled_by: 'patient',
          order: 3,
          is_required: '1',
          layout_variant: 'organ_3tier',
          organ_system: 'respiratory',
          questions: [
            {
              id: 'q-resp',
              question_text: 'Triệu chứng hô hấp',
              question_type: 'checkbox',
              allow_image: '0',
              is_required: '1',
              order: 1,
              organ_tier: 'current_symptoms',
              red_alert_values: ['wheezing', 'dyspnea'],
            },
          ],
        },
      ],
    });

    expect(parsedLegacyAndNew.sections[0].layout_variant).toBeUndefined();
    expect(parsedLegacyAndNew.sections[0].organ_system).toBeUndefined();
    expect(
      parsedLegacyAndNew.sections[0].questions[0].organ_tier,
    ).toBeUndefined();
    expect(
      parsedLegacyAndNew.sections[0].questions[0].red_alert_values,
    ).toBeUndefined();

    expect(parsedLegacyAndNew.sections[1].layout_variant).toBeUndefined();
    expect(parsedLegacyAndNew.sections[1].organ_system).toBeUndefined();
    expect(
      parsedLegacyAndNew.sections[1].questions[0].organ_tier,
    ).toBeUndefined();
    expect(
      parsedLegacyAndNew.sections[1].questions[0].red_alert_values,
    ).toBeUndefined();

    expect(parsedLegacyAndNew.sections[2].layout_variant).toBe('organ_3tier');
    expect(parsedLegacyAndNew.sections[2].organ_system).toBe('respiratory');
    expect(parsedLegacyAndNew.sections[2].questions[0].organ_tier).toBe(
      'current_symptoms',
    );
    expect(
      parsedLegacyAndNew.sections[2].questions[0].red_alert_values,
    ).toEqual(['wheezing', 'dyspnea']);

    const parsedAcute = parseTemplate(ACUTE_A_TEMPLATE_FALLBACK);
    expect(parsedAcute.sections).toHaveLength(9);
    expect(
      parsedAcute.sections
        .filter(sec => sec.layout_variant === 'organ_3tier')
        .map(sec => sec.id),
    ).toEqual(['aa-sec-a2', 'aa-sec-a3', 'aa-sec-a4', 'aa-sec-a5']);

    const a2 = parsedAcute.sections.find(sec => sec.id === 'aa-sec-a2')!;
    expect(a2.questions.some(q => q.organ_tier === 'related_history')).toBe(
      false,
    );

    const a3 = parsedAcute.sections.find(sec => sec.id === 'aa-sec-a3')!;
    const a3RespQuestion = a3.questions.find(
      q => q.id === ACUTE_A_QUESTION_IDS.a3RespiratorySymptoms,
    )!;
    expect(a3RespQuestion.red_alert_values).toEqual([
      ...ACUTE_A_RESPIRATORY_RED_ALERT_VALUES,
    ]);

    const a6 = parsedAcute.sections.find(sec => sec.id === 'aa-sec-a6')!;
    const a6FirstRadio = a6.questions.find(
      q => q.id === ACUTE_A_QUESTION_IDS.a6RespiratoryInfection,
    )!;
    expect(a6FirstRadio.options?.map(opt => opt.option_value)).toEqual([
      'before',
      'concurrent',
      'after',
      'none',
    ]);

    const a7 = parsedAcute.sections.find(sec => sec.id === 'aa-sec-a7')!;
    expect(
      a7.questions.find(q => q.id === ACUTE_A_QUESTION_IDS.a7Medications)
        ?.question_type,
    ).toBe('medication_list');
  });

  it('loads saved images via /api/v1/attachments?record_id= instead of unsupported /api/v1/answer-images (Bug 3)', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: [
          {
            attachment_id: 58,
            record_id: 82,
            original_file_name: 'lesion.jpg',
            file_url: 'http://160.191.46.107:9000/drmayday/lesion.jpg',
            file_format: 'jpg',
            media_type: 'IMAGE',
            file_size_bytes: 169376,
            purpose_category: 'dynamic_form',
            created_at: '2026-12-28T14:58:36Z',
          },
          {
            attachment_id: 59,
            record_id: 82,
            original_file_name: 'other.jpg',
            file_url: 'http://160.191.46.107:9000/drmayday/other.jpg',
            file_format: 'jpg',
            media_type: 'IMAGE',
            file_size_bytes: 12000,
            purpose_category: 'dynamic_form',
            file_description: 'question:OTHER_Q',
            created_at: '2026-12-28T14:59:00Z',
          },
        ],
      },
    });

    const links = await templateRepository.getAnswerImages({
      question_id: 'CAP_A2_ANH',
      medical_record_id: '82',
    });

    expect(getSpy).toHaveBeenCalledWith('/api/v1/attachments', {
      params: { record_id: '82' },
    });
    expect(links).toHaveLength(1);
    expect(links[0].attachment_id).toBe('58');
    expect(links[0].attachment.file_url).toContain('lesion.jpg');
  });

  it('normalizes show_if_answer { in: [...] } from live MAN_TU_KHAI templates', () => {
    const parsed = parseTemplate({
      id: 'MAN_TU_KHAI',
      name: 'Mạn tự khai',
      sections: [
        {
          id: 19,
          title: 'B.3 Đặc điểm sẩn phù',
          filled_by: 'patient',
          order: 3,
          is_required: false,
          questions: [
            {
              question_id: 'MAN_B3_HIEN_TAI',
              question_text: 'Hiện tại có nổi sẩn không?',
              type_question: 'radio',
              order: 1,
              parent_question_id: 'MAN_B2_BIEU_HIEN',
              show_if_answer: { in: ['san_phu', 'ca_hai'] },
            },
          ],
        },
      ],
    });
    expect(parsed.sections[0].questions[0].show_if_answer).toEqual([
      'san_phu',
      'ca_hai',
    ]);
  });
});
