import {
  clearMedicalCache,
  getMedicalMmkv,
} from '../../../src/core/storage/mmkvStorage';
import {
  FORM_DRAFT_KEY_PREFIX,
  clearAllFormDrafts,
  clearFormDraft,
  getFormDraftKey,
  loadFormDraft,
  saveFormDraft,
} from '../../../src/features/dynamic-form/storage/formDraftStore';

describe('formDraftStore', () => {
  beforeEach(() => {
    clearMedicalCache();
  });

  afterEach(() => {
    clearMedicalCache();
  });

  it('saves and loads a draft with answers, currentStep, and updatedAt', () => {
    const updatedAt = '2026-12-20T09:30:00.000Z';
    const saved = saveFormDraft({
      userId: 'patient-1',
      templateId: 'tmpl-urticaria-v1',
      answers: {
        'q-onset-date': {
          question_id: 'q-onset-date',
          answer_text: '2026-12-18',
          answer_value: '2026-12-18',
        },
      },
      currentStep: 1,
      updatedAt,
    });

    expect(saved.updatedAt).toBe(updatedAt);
    expect(
      getFormDraftKey('patient-1', 'tmpl-urticaria-v1'),
    ).toBe(`${FORM_DRAFT_KEY_PREFIX}patient-1:tmpl-urticaria-v1`);

    const loaded = loadFormDraft('patient-1', 'tmpl-urticaria-v1');
    expect(loaded).toEqual({
      userId: 'patient-1',
      templateId: 'tmpl-urticaria-v1',
      answers: {
        'q-onset-date': {
          question_id: 'q-onset-date',
          answer_text: '2026-12-18',
          answer_value: '2026-12-18',
        },
      },
      currentStep: 1,
      updatedAt,
    });
  });

  it('isolates drafts strictly by userId and templateId', () => {
    saveFormDraft({
      userId: 'patient-a',
      templateId: 'tmpl-1',
      answers: {
        q1: { question_id: 'q1', answer_value: 'A-1' },
      },
    });
    saveFormDraft({
      userId: 'patient-b',
      templateId: 'tmpl-1',
      answers: {
        q1: { question_id: 'q1', answer_value: 'B-1' },
      },
    });
    saveFormDraft({
      userId: 'patient-a',
      templateId: 'tmpl-2',
      answers: {
        q1: { question_id: 'q1', answer_value: 'A-2' },
      },
    });

    expect(loadFormDraft('patient-a', 'tmpl-1')?.answers.q1.answer_value).toBe(
      'A-1',
    );
    expect(loadFormDraft('patient-b', 'tmpl-1')?.answers.q1.answer_value).toBe(
      'B-1',
    );
    expect(loadFormDraft('patient-a', 'tmpl-2')?.answers.q1.answer_value).toBe(
      'A-2',
    );
    expect(loadFormDraft('patient-b', 'tmpl-2')).toBeNull();
  });

  it('returns null and removes key when stored JSON is corrupt', () => {
    const key = getFormDraftKey('patient-1', 'tmpl-corrupt');
    getMedicalMmkv().set(key, '{not-valid-json');

    expect(loadFormDraft('patient-1', 'tmpl-corrupt')).toBeNull();
    expect(getMedicalMmkv().getString(key)).toBeUndefined();
  });

  it('returns null and removes key when schema version does not match', () => {
    const key = getFormDraftKey('patient-1', 'tmpl-old-version');
    getMedicalMmkv().set(
      key,
      JSON.stringify({
        version: 99,
        userId: 'patient-1',
        templateId: 'tmpl-old-version',
        answers: {},
        currentStep: 0,
        updatedAt: '2026-12-20T10:00:00.000Z',
      }),
    );

    expect(loadFormDraft('patient-1', 'tmpl-old-version')).toBeNull();
    expect(getMedicalMmkv().getString(key)).toBeUndefined();
  });

  it('clears a single draft, all drafts for one user, or all drafts without touching unrelated keys', () => {
    getMedicalMmkv().set('unrelated-key', 'keep-me');
    saveFormDraft({ userId: 'patient-a', templateId: 'tmpl-1', answers: {} });
    saveFormDraft({ userId: 'patient-a', templateId: 'tmpl-2', answers: {} });
    saveFormDraft({ userId: 'patient-b', templateId: 'tmpl-1', answers: {} });

    clearFormDraft('patient-a', 'tmpl-1');
    expect(loadFormDraft('patient-a', 'tmpl-1')).toBeNull();
    expect(loadFormDraft('patient-a', 'tmpl-2')).not.toBeNull();
    expect(loadFormDraft('patient-b', 'tmpl-1')).not.toBeNull();

    clearAllFormDrafts('patient-a');
    expect(loadFormDraft('patient-a', 'tmpl-2')).toBeNull();
    expect(loadFormDraft('patient-b', 'tmpl-1')).not.toBeNull();
    expect(getMedicalMmkv().getString('unrelated-key')).toBe('keep-me');

    clearAllFormDrafts();
    expect(loadFormDraft('patient-b', 'tmpl-1')).toBeNull();
    expect(getMedicalMmkv().getString('unrelated-key')).toBe('keep-me');
  });

  it('is wiped automatically when clearMedicalCache runs on logout', () => {
    saveFormDraft({ userId: 'patient-a', templateId: 'tmpl-1', answers: {} });
    expect(loadFormDraft('patient-a', 'tmpl-1')).not.toBeNull();

    clearMedicalCache();
    expect(loadFormDraft('patient-a', 'tmpl-1')).toBeNull();
  });

  it('returns null safely when userId or templateId is blank', () => {
    expect(loadFormDraft('', 'tmpl-1')).toBeNull();
    expect(loadFormDraft('patient-a', '   ')).toBeNull();
    expect(() =>
      saveFormDraft({ userId: '', templateId: 'tmpl-1', answers: {} }),
    ).toThrow();
  });
});
