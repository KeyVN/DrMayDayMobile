import { ApiError } from '../../../src/core/api/apiClient';
import { resetDynamicFormMocks } from '../../../src/features/dynamic-form/api/templateMock';
import {
  mediaAttachmentSchema,
  parseTemplate,
  templateRepository,
} from '../../../src/features/dynamic-form/api/templateRepository';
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
});
