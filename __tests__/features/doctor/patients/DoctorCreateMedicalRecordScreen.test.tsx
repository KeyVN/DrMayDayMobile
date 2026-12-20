import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { launchImageLibrary } from 'react-native-image-picker';
import { useSessionStore } from '../../../../src/core/session/sessionStore';
import { clearMedicalCache } from '../../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../../src/core/theme/ThemeProvider';
import {
  closeDoctorCaseMock,
  getDoctorCaseDetailMock,
  resetDoctorCaseDetailMockStore,
} from '../../../../src/features/doctor/api/doctorCaseDetailMock';
import {
  findDoctorPendingRecordMock,
  resetDoctorPendingMockStore,
} from '../../../../src/features/doctor/api/doctorPendingMock';
import * as doctorPendingRepository from '../../../../src/features/doctor/api/doctorPendingRepository';
import { DOCTOR_CLINICAL_QUERY_KEYS } from '../../../../src/features/doctor-clinical/api/examRepository';
import {
  DoctorCreateMedicalRecordScreen,
  type DoctorCreateMedicalRecordScreenProps,
} from '../../../../src/features/doctor/patients/screens/DoctorCreateMedicalRecordScreen';
import {
  getMockAnswerImageStore,
  resetDynamicFormMocks,
} from '../../../../src/features/dynamic-form/api/templateMock';
import { templateRepository } from '../../../../src/features/dynamic-form/api/templateRepository';
import { clearMediaMockStore } from '../../../../src/features/media/api/mediaMock';
import { resetPatientRecordMockStore } from '../../../../src/features/medical-record/api/patientRecordMock';
import { patientRecordRepository } from '../../../../src/features/medical-record/api/patientRecordRepository';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        networkMode: 'offlineFirst',
      },
      mutations: {
        retry: false,
        networkMode: 'online',
      },
    },
  });
}

async function renderCreateMedicalRecordScreen(
  routeParams: DoctorCreateMedicalRecordScreenProps['route']['params'] = {
    patientId: 'pat-008',
    patientName: 'Bùi Thị Hường',
  },
  navigationMock: Partial<
    DoctorCreateMedicalRecordScreenProps['navigation']
  > = {},
) {
  const queryClient = createTestQueryClient();
  const navigation = {
    navigate: jest.fn(),
    popTo: jest.fn(),
    replace: jest.fn(),
    goBack: jest.fn(),
    canGoBack: jest.fn(() => true),
    ...navigationMock,
  } as unknown as DoctorCreateMedicalRecordScreenProps['navigation'];
  const route = {
    key: 'DoctorCreateMedicalRecord-1',
    name: 'DoctorCreateMedicalRecord',
    params: routeParams,
  } as DoctorCreateMedicalRecordScreenProps['route'];

  const rendered = await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <DoctorCreateMedicalRecordScreen
            navigation={navigation}
            route={route}
          />
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>,
  );

  return {
    navigation,
    queryClient,
    ...rendered,
  };
}

describe('DoctorCreateMedicalRecordScreen', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    onlineManager.setOnline(true);
    clearMedicalCache();
    resetDynamicFormMocks();
    clearMediaMockStore();
    resetPatientRecordMockStore();
    resetDoctorPendingMockStore();
    resetDoctorCaseDetailMockStore();
    useSessionStore.setState({
      token: 'doc-token-1',
      role: 'DOCTOR',
      user: { id: 'doc-001', role: 'DOCTOR', fullName: 'BS. Trần Minh' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    clearMedicalCache();
    onlineManager.setOnline(true);
  });

  it('classifies template (medrec01 -> medrec02), lets doctor edit patient sections, links draft images, and auto-claims to DoctorClinicalRecordHub', async () => {
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/doctor-upload-rash.jpg',
          fileName: 'doctor-upload-rash.jpg',
          type: 'image/jpeg',
          fileSize: 18500,
        },
      ],
    });

    const createSpy = jest.spyOn(
      patientRecordRepository,
      'createMedicalRecord',
    );
    const linkSpy = jest.spyOn(templateRepository, 'linkAnswerImage');
    const claimSpy = jest.spyOn(
      doctorPendingRepository,
      'claimDoctorMedicalRecord',
    );

    const view = await renderCreateMedicalRecordScreen();
    const invalidateSpy = jest.spyOn(view.queryClient, 'invalidateQueries');

    // Quick classify step (medrec01)
    expect(
      await view.findByTestId('doctor-classify-question-cq-1'),
    ).toBeTruthy();
    expect(
      view.getByTestId('doctor-create-record-patient-banner'),
    ).toHaveTextContent(/Bùi Thị Hường · Mã BN: PAT-008/);

    await fireEvent.press(view.getByTestId('doctor-classify-option-opt-cq-1'));
    await fireEvent.press(view.getByTestId('doctor-classify-option-opt-cq-3'));
    await fireEvent.press(
      view.getByTestId('doctor-create-classify-submit-btn'),
    );

    // DynamicFormWizard opens with patient section editable for Doctor
    expect(await view.findByTestId('dynamic-form-wizard')).toBeTruthy();
    expect(view.queryByTestId('dynamic-form-readonly-badge')).toBeNull();

    // Fill patient section
    await fireEvent.changeText(
      view.getByTestId('question-input-q-onset-date'),
      '2026-12-01',
    );
    await fireEvent.changeText(
      view.getByTestId('question-input-q-itch-days'),
      '4',
    );
    await fireEvent.press(view.getByTestId('question-q-has-rash-option-yes'));

    await fireEvent.press(view.getByTestId('media-picker-library-btn'));
    await waitFor(() => {
      expect(
        getMockAnswerImageStore().some(
          link => link.option_value === 'yes' && !link.medical_record_id,
        ),
      ).toBe(true);
    });

    await fireEvent.press(
      view.getByTestId('question-q-rash-severity-option-mild'),
    );

    // Step 2 (patdoc) -> Step 3 (doctor)
    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    expect(view.getByTestId('dynamic-form-step-indicator').props.children).toBe(
      'Bước 2 / 3',
    );

    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    expect(view.getByTestId('dynamic-form-step-indicator').props.children).toBe(
      'Bước 3 / 3',
    );

    await fireEvent.changeText(
      view.getByTestId('question-input-q-doctor-diagnosis'),
      'Mề đay cấp tính khởi phát mới',
    );

    await fireEvent.press(view.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(view.navigation.replace).toHaveBeenCalledTimes(1);
    });

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        template_id: 'tmpl-urticaria-v1',
        status: 'pending',
        patient_id: 'pat-008',
      }),
    );

    const createdRecord = await createSpy.mock.results[0].value;
    expect(linkSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        medical_record_id: createdRecord.id,
        question_id: 'q-has-rash',
        option_value: 'yes',
      }),
    );
    expect(claimSpy).toHaveBeenCalledWith(createdRecord.id);
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['doctor', 'schedule'],
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: DOCTOR_CLINICAL_QUERY_KEYS.all,
    });
    expect(view.navigation.replace).toHaveBeenCalledWith(
      'DoctorClinicalRecordHub',
      {
        medicalRecordId: createdRecord.id,
        patientId: 'pat-008',
        assignedDoctorId: 'doc-001',
      },
    );

    await view.unmount();
    view.queryClient.clear();
  });

  it('supports direct template selection via TemplatePickerView and changing template', async () => {
    const view = await renderCreateMedicalRecordScreen();

    await fireEvent.press(view.getByTestId('doctor-create-mode-picker'));
    expect(
      await view.findByTestId('template-option-tmpl-urticaria-v1'),
    ).toBeTruthy();

    await fireEvent.press(
      view.getByTestId('template-option-tmpl-urticaria-v1'),
    );
    expect(await view.findByTestId('dynamic-form-wizard')).toBeTruthy();

    await fireEvent.press(
      view.getByTestId('doctor-create-record-change-template-btn'),
    );
    expect(
      await view.findByTestId('doctor-create-template-picker'),
    ).toBeTruthy();

    await view.unmount();
    view.queryClient.clear();
  });

  it('falls back to DoctorPatientRecords with noticeMessage if auto-claim fails transiently', async () => {
    jest
      .spyOn(doctorPendingRepository, 'claimDoctorMedicalRecord')
      .mockRejectedValueOnce(new Error('Network timeout'));

    const view = await renderCreateMedicalRecordScreen({
      patientId: 'pat-008',
      patientName: 'Bùi Thị Hường',
      templateId: 'tmpl-urticaria-v1',
    });

    expect(await view.findByTestId('dynamic-form-wizard')).toBeTruthy();

    await fireEvent.changeText(
      view.getByTestId('question-input-q-onset-date'),
      '2026-12-01',
    );
    await fireEvent.changeText(
      view.getByTestId('question-input-q-itch-days'),
      '2',
    );
    await fireEvent.press(view.getByTestId('question-q-has-rash-option-no'));

    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    await fireEvent.changeText(
      view.getByTestId('question-input-q-doctor-diagnosis'),
      'Theo dõi mề đay',
    );

    await fireEvent.press(view.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(view.navigation.popTo).toHaveBeenCalledWith(
        'DoctorPatientRecords',
        expect.objectContaining({
          patientId: 'pat-008',
          patientName: 'Bùi Thị Hường',
          noticeMessage: expect.stringContaining('Tiếp nhận ca'),
        }),
        { merge: true },
      );
    });
    expect(view.navigation.navigate).not.toHaveBeenCalled();
    expect(view.navigation.replace).not.toHaveBeenCalled();

    await view.unmount();
    view.queryClient.clear();
  });

  it('shows ErrorBanner on 1005 error when creating for a patient with an active record without calling claim', async () => {
    const claimSpy = jest.spyOn(
      doctorPendingRepository,
      'claimDoctorMedicalRecord',
    );

    // pat-001 already has an active pending/in_progress record in doctorPendingMock
    const view = await renderCreateMedicalRecordScreen({
      patientId: 'pat-001',
      patientName: 'Nguyễn Văn An',
      templateId: 'tmpl-urticaria-v1',
    });

    expect(await view.findByTestId('dynamic-form-wizard')).toBeTruthy();

    await fireEvent.changeText(
      view.getByTestId('question-input-q-onset-date'),
      '2026-12-01',
    );
    await fireEvent.changeText(
      view.getByTestId('question-input-q-itch-days'),
      '2',
    );
    await fireEvent.press(view.getByTestId('question-q-has-rash-option-no'));

    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    await fireEvent.changeText(
      view.getByTestId('question-input-q-doctor-diagnosis'),
      'Mề đay',
    );

    await fireEvent.press(view.getByTestId('dynamic-form-submit-btn'));

    const banner = await view.findByTestId('doctor-create-record-error-banner');
    expect(banner).toHaveTextContent(/1005/);
    expect(claimSpy).not.toHaveBeenCalled();
    expect(view.navigation.replace).not.toHaveBeenCalled();

    await view.unmount();
    view.queryClient.clear();
  });

  it('preserves submitted answers in case detail mock without colliding with mr-201 and allows 2nd record after close', async () => {
    const view1 = await renderCreateMedicalRecordScreen({
      patientId: 'pat-008',
      patientName: 'Bùi Thị Hường',
      templateId: 'tmpl-urticaria-v1',
    });

    expect(await view1.findByTestId('dynamic-form-wizard')).toBeTruthy();

    await fireEvent.changeText(
      view1.getByTestId('question-input-q-onset-date'),
      '2026-12-05',
    );
    await fireEvent.changeText(
      view1.getByTestId('question-input-q-itch-days'),
      '6',
    );
    await fireEvent.press(view1.getByTestId('question-q-has-rash-option-no'));

    await fireEvent.press(view1.getByTestId('dynamic-form-next-btn'));
    await fireEvent.press(view1.getByTestId('dynamic-form-next-btn'));
    await fireEvent.changeText(
      view1.getByTestId('question-input-q-doctor-diagnosis'),
      'Mề đay cần theo dõi',
    );

    await fireEvent.press(view1.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(view1.navigation.replace).toHaveBeenCalledTimes(1);
    });

    const firstId = (view1.navigation.replace as jest.Mock).mock.calls[0][1]
      .medicalRecordId as string;
    expect(firstId).not.toBe('mr-201');
    // pat-001 seeded mr-201 must remain intact
    expect(findDoctorPendingRecordMock('mr-201')?.patient_id).toBe('pat-001');

    // Submitted answers must be preserved in case detail mock store
    const detail = getDoctorCaseDetailMock(firstId);
    expect(
      detail.answers.find(a => a.question_id === 'q-onset-date')?.answer_value,
    ).toBe('2026-12-05');
    expect(
      detail.answers.find(a => a.question_id === 'q-doctor-diagnosis')
        ?.answer_value,
    ).toBe('Mề đay cần theo dõi');

    // Close the first case -> creating a second record for pat-008 should succeed without 1010
    closeDoctorCaseMock(
      firstId,
      { status: 'completed', instructions: 'Đã ổn định' },
      'doc-001',
    );
    await view1.unmount();
    view1.queryClient.clear();

    const view2 = await renderCreateMedicalRecordScreen({
      patientId: 'pat-008',
      patientName: 'Bùi Thị Hường',
      templateId: 'tmpl-urticaria-v1',
    });

    expect(await view2.findByTestId('dynamic-form-wizard')).toBeTruthy();
    await fireEvent.changeText(
      view2.getByTestId('question-input-q-onset-date'),
      '2026-12-10',
    );
    await fireEvent.changeText(
      view2.getByTestId('question-input-q-itch-days'),
      '2',
    );
    await fireEvent.press(view2.getByTestId('question-q-has-rash-option-no'));
    await fireEvent.press(view2.getByTestId('dynamic-form-next-btn'));
    expect(
      view2.getByTestId('dynamic-form-step-indicator').props.children,
    ).toBe('Bước 2 / 3');
    await fireEvent.press(view2.getByTestId('dynamic-form-next-btn'));
    expect(
      await view2.findByTestId('question-input-q-doctor-diagnosis'),
    ).toBeTruthy();
    await fireEvent.changeText(
      view2.getByTestId('question-input-q-doctor-diagnosis'),
      'Tái khám',
    );
    await fireEvent.press(view2.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(view2.navigation.replace).toHaveBeenCalledTimes(1);
    });
    expect(view2.queryByTestId('doctor-create-record-error-banner')).toBeNull();

    await view2.unmount();
    view2.queryClient.clear();
  });

  it('includes failed image-link warning in fallback notice when linkAnswerImage and auto-claim fail', async () => {
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/doctor-upload-warn.jpg',
          fileName: 'doctor-upload-warn.jpg',
          type: 'image/jpeg',
          fileSize: 12500,
        },
      ],
    });

    const linkSpy = jest.spyOn(templateRepository, 'linkAnswerImage');
    jest
      .spyOn(doctorPendingRepository, 'claimDoctorMedicalRecord')
      .mockRejectedValueOnce(new Error('Network timeout'));

    const view = await renderCreateMedicalRecordScreen({
      patientId: 'pat-008',
      patientName: 'Bùi Thị Hường',
      templateId: 'tmpl-urticaria-v1',
    });

    expect(await view.findByTestId('dynamic-form-wizard')).toBeTruthy();

    await fireEvent.changeText(
      view.getByTestId('question-input-q-onset-date'),
      '2026-12-01',
    );
    await fireEvent.changeText(
      view.getByTestId('question-input-q-itch-days'),
      '3',
    );
    await fireEvent.press(view.getByTestId('question-q-has-rash-option-yes'));
    await fireEvent.press(view.getByTestId('media-picker-library-btn'));
    await waitFor(() => {
      expect(
        getMockAnswerImageStore().some(link => link.option_value === 'yes'),
      ).toBe(true);
    });
    await fireEvent.press(
      view.getByTestId('question-q-rash-severity-option-mild'),
    );

    // Reject only the post-create linkAnswerImage call
    linkSpy.mockRejectedValueOnce(new Error('Link failed'));

    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    await fireEvent.press(view.getByTestId('dynamic-form-next-btn'));
    await fireEvent.changeText(
      view.getByTestId('question-input-q-doctor-diagnosis'),
      'Mề đay',
    );
    await fireEvent.press(view.getByTestId('dynamic-form-submit-btn'));

    await waitFor(() => {
      expect(view.navigation.popTo).toHaveBeenCalledWith(
        'DoctorPatientRecords',
        expect.objectContaining({
          noticeMessage: expect.stringContaining('1 ảnh chưa kịp liên kết'),
        }),
        { merge: true },
      );
    });

    await view.unmount();
    view.queryClient.clear();
  });
});
