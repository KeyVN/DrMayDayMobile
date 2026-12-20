import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ApiError } from '../../../src/core/api/apiClient';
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
import { DoctorFollowUpScreen } from '../../../src/features/doctor-clinical/screens/DoctorFollowUpScreen';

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

function renderFollowUpScreen(
  medicalRecordId = 'mr-active-001',
  patientId = 'pat-001',
  examId = '1001',
) {
  const queryClient = createTestQueryClient();
  const navigate = jest.fn();
  const navigation = {
    navigate,
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
  } as unknown as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorFollowUp'
  >['navigation'];

  const route = {
    key: `DoctorFollowUp-${medicalRecordId}`,
    name: 'DoctorFollowUp',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorFollowUp'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorFollowUpScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorFollowUpScreen', () => {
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

  it('validates YYYY-MM-DD follow_up_date, updates exam, records followUp draft, and renders exam history timeline', async () => {
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValue([
      {
        exam_id: '1001',
        record_id: 'mr-active-001',
        record_type: 'MAN',
        exam_date: '2026-09-29',
        visit_number: 2,
      },
    ]);
    jest.spyOn(examRepository, 'getPatientExamHistory').mockResolvedValue([
      {
        record_id: 'mr-active-001',
        record_type: 'MAN',
        exam_id: '1001',
        visit_number: 2,
        exam_date: '2026-09-29',
        exam_session_type: 'TAI_KHAM',
        follow_up_date: '2026-10-13',
      },
      {
        record_id: 'mr-active-001',
        record_type: 'MAN',
        exam_id: '900',
        visit_number: 1,
        exam_date: '2026-09-12',
        exam_session_type: 'TAI_KHAM',
        follow_up_date: '2026-09-29',
      },
    ]);
    const updateSpy = jest
      .spyOn(examRepository, 'updateExam')
      .mockResolvedValue({
        exam_id: '1001',
        record_id: 'mr-active-001',
        record_type: 'MAN',
        follow_up_date: '2026-10-13',
        visit_summary: 'CSU + CIndU, kiểm soát chưa đạt',
        next_visit_plan: 'Đánh giá lại sau test kích thích',
        instructions: 'Theo dõi triệu chứng hằng ngày',
      });

    const { element, navigate, queryClient } = renderFollowUpScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // Timeline renders both visits
    const timelineText = collectText(
      tree.root.findByProps({ testID: 'followup-history-section' }),
    );
    expect(timelineText).toContain('Tái khám #2');
    expect(timelineText).toContain('Khám lần đầu');
    expect(collectText(tree.root)).toContain(
      'Nội dung này có thể được hiển thị lại cho bệnh nhân.',
    );

    // Invalid date rejected without calling updateExam
    await act(async () => {
      findInputByTestId(tree, 'followup-date-input').props.onChangeText(
        '13/10/2026',
      );
    });
    await act(async () => {
      findPressableByTestId(tree, 'followup-next-button').props.onPress();
    });
    expect(updateSpy).not.toHaveBeenCalled();
    expect(
      collectText(
        tree.root.findByProps({ testID: 'followup-date-input-error' }),
      ),
    ).toContain('YYYY-MM-DD');

    // Valid YYYY-MM-DD saves and navigates
    await act(async () => {
      findInputByTestId(tree, 'followup-date-input').props.onChangeText(
        '2026-10-13',
      );
      findInputByTestId(tree, 'followup-summary-input').props.onChangeText(
        'CSU + CIndU, kiểm soát chưa đạt',
      );
      findInputByTestId(tree, 'followup-next-plan-input').props.onChangeText(
        'Đánh giá lại sau test kích thích',
      );
      findInputByTestId(tree, 'followup-instructions-input').props.onChangeText(
        'Theo dõi triệu chứng hằng ngày',
      );
    });

    await act(async () => {
      findPressableByTestId(tree, 'followup-next-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(updateSpy).toHaveBeenCalledWith('1001', {
      follow_up_date: '2026-10-13',
      visit_summary: 'CSU + CIndU, kiểm soát chưa đạt',
      next_visit_plan: 'Đánh giá lại sau test kích thích',
      instructions: 'Theo dõi triệu chứng hằng ngày',
    });

    const draft = clinicalDraftStore.getDraft('mr-active-001');
    expect(draft?.syncState).toBe('synced');
    expect(draft?.sections?.followUp).toEqual(
      expect.objectContaining({
        follow_up_date: '2026-10-13',
        visit_summary: 'CSU + CIndU, kiểm soát chưa đạt',
        next_visit_plan: 'Đánh giá lại sau test kích thích',
        instructions: 'Theo dõi triệu chứng hằng ngày',
      }),
    );

    expect(navigate).toHaveBeenCalledWith(
      'DoctorRecordReviewSign',
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
      }),
    );

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('blocks updateExam offline and keeps followUp local_draft in clinicalDraftStore', async () => {
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValue([
      {
        exam_id: '1001',
        record_id: 'mr-active-001',
        record_type: 'MAN',
        visit_number: 2,
      },
    ]);
    const updateSpy = jest.spyOn(examRepository, 'updateExam');

    const { element, queryClient } = renderFollowUpScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    await act(async () => {
      onlineManager.setOnline(false);
    });

    await act(async () => {
      findInputByTestId(tree, 'followup-date-input').props.onChangeText(
        '2026-10-20',
      );
      findInputByTestId(tree, 'followup-instructions-input').props.onChangeText(
        'Uống thuốc đúng giờ',
      );
    });

    await act(async () => {
      findPressableByTestId(tree, 'followup-save-button').props.onPress();
    });
    await flushPromises();

    expect(updateSpy).not.toHaveBeenCalled();
    const draft = clinicalDraftStore.getDraft('mr-active-001');
    expect(draft?.syncState).toBe('local_draft');
    expect(draft?.sections?.followUp).toEqual(
      expect.objectContaining({
        follow_up_date: '2026-10-20',
        instructions: 'Uống thuốc đúng giờ',
      }),
    );

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('surfaces 1009/1010 error without navigating when updateExam fails', async () => {
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValue([
      {
        exam_id: '1001',
        record_id: 'mr-active-001',
        record_type: 'MAN',
        visit_number: 2,
      },
    ]);
    jest.spyOn(examRepository, 'updateExam').mockRejectedValue(
      new ApiError('Forbidden', {
        code: '1003',
        status: 403,
      }),
    );

    const { element, navigate, queryClient } = renderFollowUpScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();

    await act(async () => {
      findInputByTestId(tree, 'followup-date-input').props.onChangeText(
        '2026-10-13',
      );
    });

    await act(async () => {
      findPressableByTestId(tree, 'followup-next-button').props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(navigate).not.toHaveBeenCalled();
    expect(
      collectText(tree.root.findByProps({ testID: 'followup-error-banner' })),
    ).toContain('1003');

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });
});
