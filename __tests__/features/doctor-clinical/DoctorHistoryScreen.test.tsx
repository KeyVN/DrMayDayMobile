import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { DoctorWorkspaceStackParamList } from '../../../src/core/navigation/routeTypes';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearToken } from '../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetDoctorCaseDetailMockStore } from '../../../src/features/doctor/api/doctorCaseDetailMock';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorHistoryScreen } from '../../../src/features/doctor-clinical/screens/DoctorHistoryScreen';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0, networkMode: 'offlineFirst' },
      mutations: { retry: false, networkMode: 'online' },
    },
  });
}

async function flushPromises(): Promise<void> {
  await act(async () => {
    await new Promise<void>(resolve => {
      setTimeout(() => resolve(), 0);
    });
  });
}

function collectText(node: ReactTestRenderer.ReactTestInstance): string {
  return node
    .findAll(
      n =>
        typeof n.props?.children === 'string' ||
        typeof n.props?.children === 'number',
    )
    .map(n => String(n.props.children))
    .join(' ');
}

function findPressableByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  return tree.root.find(
    node =>
      node.props?.testID === testID &&
      typeof node.props?.onPress === 'function',
  );
}

function findInputByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  return tree.root.find(
    node =>
      node.props?.testID === testID &&
      typeof node.props?.onChangeText === 'function',
  );
}

function renderHistoryScreen(
  medicalRecordId = 'mr-001',
  patientId = 'pat-1',
  examId?: string,
) {
  const queryClient = createTestQueryClient();
  const navigate = jest.fn();
  const navigation = {
    navigate,
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
  } as unknown as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorHistory'
  >['navigation'];

  const route = {
    key: `DoctorHistory-${medicalRecordId}`,
    name: 'DoctorHistory',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorHistory'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorHistoryScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorHistoryScreen & DoctorDrugHistorySheet', () => {
  beforeEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    clearMedicalCache();
    await clearToken();
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv();
    await useSessionStore.getState().setSession({
      token: 'doc-token-001',
      role: 'DOCTOR',
      user: {
        id: 'doc-001',
        role: 'DOCTOR',
        fullName: 'BS. Trần Minh Khoa',
      },
    });
    resetDoctorPendingMockStore();
    resetDoctorCaseDetailMockStore();
    resetDoctorClinicalMockStore();
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('validates and saves Group 3.1 previous episodes via upsertPreviousEpisodes and syncs history draft', async () => {
    const upsertEpisodesSpy = jest.spyOn(
      examRepository,
      'upsertPreviousEpisodes',
    );
    const { element, queryClient } = renderHistoryScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      tree.root.findAllByProps({ testID: 'history-patient-strip' }).length,
    ).toBeGreaterThan(0);
    expect(
      findPressableByTestId(tree, 'clinical-step-DoctorHistory').props
        .accessibilityState?.selected,
    ).toBe(true);

    await act(async () => {
      findPressableByTestId(tree, 'history-similar-yes').props.onPress();
    });

    // Invalid negative age should block API call and show field error
    await act(async () => {
      findInputByTestId(tree, 'history-age-onset-input').props.onChangeText(
        '-5',
      );
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'history-save-episodes-button',
      ).props.onPress();
    });
    expect(upsertEpisodesSpy).not.toHaveBeenCalled();

    // Enter valid data
    await act(async () => {
      findInputByTestId(tree, 'history-age-onset-input').props.onChangeText(
        '33',
      );
      findInputByTestId(tree, 'history-episode-count-input').props.onChangeText(
        '3',
      );
      findPressableByTestId(tree, 'history-course-continuous').props.onPress();
      findPressableByTestId(tree, 'history-hosp-yes').props.onPress();
    });
    await act(async () => {
      findInputByTestId(tree, 'history-hosp-count-input').props.onChangeText(
        '2',
      );
      findInputByTestId(
        tree,
        'history-episode-details-input',
      ).props.onChangeText(
        'Các đợt kéo dài 1–2 tuần, đáp ứng một phần với kháng histamine.',
      );
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'history-save-episodes-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(upsertEpisodesSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        record_id: 'mr-001',
        had_similar_previous_episodes: true,
        age_at_onset: 33,
        previous_episode_count: 3,
        episode_course: 'Lien tuc',
        previous_hospitalization: 'Co',
        hospitalization_count: 2,
      }),
    );

    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.sections?.history).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('toggles treated_before_first_visit and performs CRUD on prior medications via DoctorDrugHistorySheet', async () => {
    const updateAdminSpy = jest.spyOn(
      examRepository,
      'updateMedicalRecordAdministrative',
    );
    const { element, queryClient } = renderHistoryScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // Toggle treated_before_first_visit -> No
    await act(async () => {
      await findPressableByTestId(tree, 'history-treated-no').props.onPress();
    });
    await flushPromises();

    expect(updateAdminSpy).toHaveBeenCalledWith('mr-001', {
      treated_before_first_visit: false,
    });

    // Open DoctorDrugHistorySheet
    await act(async () => {
      findPressableByTestId(tree, 'history-add-drug-button').props.onPress();
    });

    // Empty name validation
    await act(async () => {
      findPressableByTestId(tree, 'drug-sheet-save-button').props.onPress();
    });
    expect(clinicalDraftStore.getPriorMedications('mr-001')).toHaveLength(0);

    // Add medication
    await act(async () => {
      findInputByTestId(tree, 'drug-sheet-name-input').props.onChangeText(
        'Cetirizine 10 mg',
      );
      findInputByTestId(tree, 'drug-sheet-dosage-input').props.onChangeText(
        '1 lần/ngày · 10 ngày',
      );
      findInputByTestId(tree, 'drug-sheet-response-input').props.onChangeText(
        'Đáp ứng một phần · tuân thủ chưa đều',
      );
    });
    await act(async () => {
      findPressableByTestId(tree, 'drug-sheet-save-button').props.onPress();
    });

    const addedMeds = clinicalDraftStore.getPriorMedications('mr-001');
    expect(addedMeds).toHaveLength(1);
    expect(addedMeds[0].medication_name).toBe('Cetirizine 10 mg');
    expect(collectText(tree.root)).toContain('Cetirizine 10 mg');

    // Edit medication
    await act(async () => {
      findPressableByTestId(
        tree,
        `history-prior-med-${addedMeds[0].id}`,
      ).props.onPress();
    });
    await act(async () => {
      findInputByTestId(tree, 'drug-sheet-dosage-input').props.onChangeText(
        '10 mg x 2 lần/ngày · 14 ngày',
      );
    });
    await act(async () => {
      findPressableByTestId(tree, 'drug-sheet-save-button').props.onPress();
    });

    const updatedMeds = clinicalDraftStore.getPriorMedications('mr-001');
    expect(updatedMeds[0].dosage_duration).toBe('10 mg x 2 lần/ngày · 14 ngày');

    // Delete medication
    await act(async () => {
      findPressableByTestId(
        tree,
        `history-prior-med-${addedMeds[0].id}`,
      ).props.onPress();
    });
    await act(async () => {
      findPressableByTestId(tree, 'drug-sheet-delete-button').props.onPress();
    });

    expect(clinicalDraftStore.getPriorMedications('mr-001')).toHaveLength(0);

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('saves 3.3 selfHistory, allergyContext, infectionStatus and 3.4 family history, then navigates to DoctorPhysicalExam', async () => {
    const upsertSelfSpy = jest.spyOn(examRepository, 'upsertSelfHistory');
    const upsertAllergySpy = jest.spyOn(examRepository, 'upsertAllergyContext');
    const upsertInfectionSpy = jest.spyOn(
      examRepository,
      'upsertInfectionStatus',
    );
    const updateAdminSpy = jest.spyOn(
      examRepository,
      'updateMedicalRecordAdministrative',
    );

    const { element, navigate, queryClient } = renderHistoryScreen(
      'mr-001',
      'pat-1',
      '1001',
    );
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // 3.3 Multi-select FilterChips
    await act(async () => {
      findPressableByTestId(tree, 'history-chip-atopic').props.onPress();
      findPressableByTestId(tree, 'history-chip-allergy').props.onPress();
      findPressableByTestId(tree, 'history-chip-anaphylaxis').props.onPress();
    });
    await act(async () => {
      findPressableByTestId(tree, 'history-subchip-asthma').props.onPress();
      findInputByTestId(
        tree,
        'history-drug-allergy-details-input',
      ).props.onChangeText('NSAIDs: nổi mày đay tăng sau dùng');
      findInputByTestId(
        tree,
        'history-anaphylaxis-details-input',
      ).props.onChangeText('Khó thở sau uống Ibuprofen 2024');
    });

    // Expand allergyContext & infectionStatus accordion on MAN
    await act(async () => {
      findPressableByTestId(
        tree,
        'history-context-accordion-toggle',
      ).props.onPress();
    });
    await act(async () => {
      findInputByTestId(
        tree,
        'history-suspected-medication-input',
      ).props.onChangeText('Ibuprofen');
      findPressableByTestId(
        tree,
        'history-prev-med-reaction-yes',
      ).props.onPress();
      findPressableByTestId(tree, 'history-infection-cough').props.onPress();
    });

    await act(async () => {
      await findPressableByTestId(
        tree,
        'history-save-self-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(upsertSelfSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        record_id: 'mr-001',
        asthma: true,
        drug_allergy: true,
        drug_allergy_details: 'NSAIDs: nổi mày đay tăng sau dùng',
        anaphylaxis_history: true,
        anaphylaxis_history_details: 'Khó thở sau uống Ibuprofen 2024',
      }),
    );
    expect(upsertAllergySpy).toHaveBeenCalledWith(
      expect.objectContaining({
        record_id: 'mr-001',
        suspected_medication: 'Ibuprofen',
        previous_medication_reaction: true,
      }),
    );
    // mr-001 is a MAN record, so PUT /api/v1/infection-status (CAP-only on backend) is skipped
    expect(upsertInfectionSpy).not.toHaveBeenCalled();

    // Verify all 3 draft keys synced for PreExam Summary & Record Hub
    const draft = clinicalDraftStore.getDraft('mr-001');
    expect(draft?.sections?.history).toBeTruthy();
    expect(draft?.sections?.selfHistory).toEqual(
      expect.objectContaining({
        drug_allergy: true,
        anaphylaxis_history: true,
      }),
    );
    expect(draft?.sections?.allergyContext).toEqual(
      expect.objectContaining({
        suspected_medication: 'Ibuprofen',
        previous_medication_reaction: true,
      }),
    );

    // 3.4 Family history
    await act(async () => {
      findPressableByTestId(tree, 'history-family-yes').props.onPress();
      findInputByTestId(
        tree,
        'history-family-details-input',
      ).props.onChangeText('Mẹ – viêm mũi dị ứng – ổn định.');
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'history-save-family-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(updateAdminSpy).toHaveBeenCalledWith('mr-001', {
      family_history: 'Co',
      family_history_details: 'Mẹ – viêm mũi dị ứng – ổn định.',
    });

    // Primary CTA -> navigate to DoctorPhysicalExam
    await act(async () => {
      await findPressableByTestId(
        tree,
        'history-next-exam-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(navigate).toHaveBeenCalledWith(
      'DoctorPhysicalExam',
      expect.objectContaining({
        medicalRecordId: 'mr-001',
        patientId: 'pat-1',
        examId: '1001',
      }),
    );

    await act(async () => {
      tree.unmount();
    });
    queryClient.clear();
  });

  it('keeps local_draft and allows priorMedications CRUD offline while blocking repository writes, and locks 1009/1010 records', async () => {
    const upsertSelfSpy = jest.spyOn(examRepository, 'upsertSelfHistory');
    onlineManager.setOnline(false);

    const offlineRender = renderHistoryScreen('mr-001', 'pat-1', '1001');
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(offlineRender.element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findPressableByTestId(tree, 'history-chip-allergy').props.onPress();
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'history-save-self-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(upsertSelfSpy).not.toHaveBeenCalled();
    const offlineDraft = clinicalDraftStore.getDraft('mr-001');
    expect(offlineDraft?.syncState).toBe('local_draft');
    expect(offlineDraft?.sections?.selfHistory).toBeTruthy();

    await act(async () => {
      tree.unmount();
    });
    offlineRender.queryClient.clear();

    // Lock checks: 1009 (other doctor) and 1010 (completed)
    onlineManager.setOnline(true);
    const otherDocRender = renderHistoryScreen('mr-other-doc-001', 'pat-002');
    await act(async () => {
      tree = ReactTestRenderer.create(otherDocRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'history-guard-1009' })),
    ).toContain('1009');
    expect(
      findPressableByTestId(tree, 'history-save-episodes-button').props
        .disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    otherDocRender.queryClient.clear();

    const completedRender = renderHistoryScreen('mr-completed-001', 'pat-001');
    await act(async () => {
      tree = ReactTestRenderer.create(completedRender.element);
    });
    await flushPromises();
    await flushPromises();

    expect(
      collectText(tree.root.findByProps({ testID: 'history-guard-1010' })),
    ).toContain('1010');
    expect(
      findPressableByTestId(tree, 'history-add-drug-button').props.disabled,
    ).toBe(true);

    await act(async () => {
      tree.unmount();
    });
    completedRender.queryClient.clear();
  });
});
