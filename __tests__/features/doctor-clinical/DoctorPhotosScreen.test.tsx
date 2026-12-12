import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as imagePicker from 'react-native-image-picker';
import type { DoctorWorkspaceStackParamList } from '../../../src/core/navigation/routeTypes';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearToken } from '../../../src/core/storage/keychainTokenStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetDoctorCaseDetailMockStore } from '../../../src/features/doctor/api/doctorCaseDetailMock';
import * as doctorCaseDetailRepository from '../../../src/features/doctor/api/doctorCaseDetailRepository';
import { resetDoctorPendingMockStore } from '../../../src/features/doctor/api/doctorPendingMock';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import * as clinicalCatalogRepository from '../../../src/features/doctor-clinical/api/clinicalCatalogRepository';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import { DoctorPhotosScreen } from '../../../src/features/doctor-clinical/screens/DoctorPhotosScreen';
import { resetMockLesionState } from '../../../src/features/lesion/api/lesionMock';
import * as imageCompressor from '../../../src/features/media/services/imageCompressor';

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

function renderPhotosScreen(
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
    'DoctorPhotos'
  >['navigation'];

  const route = {
    key: `DoctorPhotos-${medicalRecordId}`,
    name: 'DoctorPhotos',
    params: { medicalRecordId, patientId, examId },
  } as NativeStackScreenProps<
    DoctorWorkspaceStackParamList,
    'DoctorPhotos'
  >['route'];

  return {
    navigate,
    queryClient,
    element: (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <DoctorPhotosScreen navigation={navigation} route={route} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    ),
  };
}

describe('DoctorPhotosScreen & DoctorPhotoCaptureSheet', () => {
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
    resetMockLesionState();
  });

  afterEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    clearMedicalCache();
    await clearToken();
  });

  it('groups photos into today vs previous visits, shows count in PatientStrip, and navigates to DoctorFollowUp', async () => {
    const todayIso = new Date().toISOString();
    jest.spyOn(examRepository, 'getExamsByRecord').mockResolvedValue([
      {
        exam_id: '1001',
        record_id: 'mr-active-001',
        record_type: 'MAN',
        exam_date: todayIso.slice(0, 10),
        visit_number: 2,
      },
    ]);
    jest
      .spyOn(clinicalCatalogRepository, 'getRecordAttachments')
      .mockResolvedValue([
        {
          attachment_id: 'att-today-1',
          record_id: 'mr-active-001',
          ten_tep_goc: 'san-phu-hom-nay.jpg',
          duong_dan_url: 'https://cdn.example.com/today.jpg',
          phan_loai_muc_dich: 'Sẩn phù',
          mo_ta_tep: 'Cẳng tay phải',
          thoi_diem_tao: todayIso,
        },
        {
          attachment_id: 'att-prev-1',
          record_id: 'mr-active-001',
          ten_tep_goc: 'da-ve-noi-truoc.jpg',
          duong_dan_url: 'https://cdn.example.com/prev.jpg',
          phan_loai_muc_dich: 'Da vẽ nổi',
          mo_ta_tep: 'Lưng trên',
          thoi_diem_tao: '2026-09-12T10:00:00Z',
        },
      ]);

    const { element, navigate, queryClient } = renderPhotosScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // 2 doctor attachments + 2 patient lesion photos from mock = 4 ảnh
    const stripStatus = collectText(
      tree.root.findByProps({ testID: 'patient-strip-autosave' }),
    );
    expect(stripStatus).toContain('4 ảnh');

    const fullText = collectText(tree.root);
    expect(fullText).toContain('Hôm nay');
    expect(fullText).toContain('Lần khám trước');
    expect(fullText).toContain('Sẩn phù');
    expect(fullText).toContain('Da vẽ nổi');

    await act(async () => {
      findPressableByTestId(tree, 'photos-next-button').props.onPress();
    });

    const draft = clinicalDraftStore.getDraft('mr-active-001');
    expect(draft?.sections?.photos).toBeTruthy();
    expect(navigate).toHaveBeenCalledWith(
      'DoctorFollowUp',
      expect.objectContaining({
        medicalRecordId: 'mr-active-001',
      }),
    );

    await flushPromises();
    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('opens capture sheet, compresses and uploads a valid photo, and updates draft', async () => {
    const compressSpy = jest
      .spyOn(imageCompressor, 'compressImage')
      .mockResolvedValue('file:///compressed/arm.jpg');
    const uploadSpy = jest.spyOn(
      clinicalCatalogRepository,
      'uploadRecordAttachment',
    );
    jest.spyOn(imagePicker, 'launchImageLibrary').mockResolvedValue({
      assets: [
        {
          uri: 'file:///raw/arm.jpg',
          fileName: 'arm.jpg',
          type: 'image/jpeg',
          fileSize: 512000,
        },
      ],
    });

    const { element, queryClient } = renderPhotosScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findPressableByTestId(tree, 'photos-add-button').props.onPress();
    });

    await act(async () => {
      findPressableByTestId(
        tree,
        'photo-sheet-purpose-phu-mach',
      ).props.onPress();
      findInputByTestId(
        tree,
        'photo-sheet-description-input',
      ).props.onChangeText('Sưng môi trên buổi sáng');
    });

    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-library-button',
      ).props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(compressSpy).toHaveBeenCalledWith('file:///raw/arm.jpg');
    expect(uploadSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        record_id: 'mr-active-001',
        uri: 'file:///compressed/arm.jpg',
        file_name: 'arm.jpg',
        mime_type: 'image/jpeg',
        purpose_category: 'Phù mạch',
        file_description: 'Sưng môi trên buổi sáng',
      }),
    );

    const draft = clinicalDraftStore.getDraft('mr-active-001');
    expect(draft?.sections?.photos).toBeTruthy();

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('rejects invalid file format (1003) and oversized file (1006) without calling uploadRecordAttachment', async () => {
    const uploadSpy = jest.spyOn(
      clinicalCatalogRepository,
      'uploadRecordAttachment',
    );

    const { element, queryClient } = renderPhotosScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findPressableByTestId(tree, 'photos-add-button').props.onPress();
    });

    jest.spyOn(imagePicker, 'launchImageLibrary').mockResolvedValueOnce({
      assets: [
        {
          uri: 'file:///raw/report.pdf',
          fileName: 'report.pdf',
          type: 'application/pdf',
          fileSize: 2048,
        },
      ],
    });

    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-library-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(uploadSpy).not.toHaveBeenCalled();
    expect(
      collectText(
        tree.root.findByProps({ testID: 'photo-sheet-error-banner' }),
      ),
    ).toContain('không hợp lệ');

    jest.spyOn(imagePicker, 'launchCamera').mockResolvedValueOnce({
      assets: [
        {
          uri: 'file:///raw/huge.jpg',
          fileName: 'huge.jpg',
          type: 'image/jpeg',
          fileSize: 12 * 1024 * 1024,
        },
      ],
    });

    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-camera-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(uploadSpy).not.toHaveBeenCalled();
    expect(
      collectText(
        tree.root.findByProps({ testID: 'photo-sheet-error-banner' }),
      ),
    ).toContain('10MB');

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('deletes a doctor-uploaded attachment and blocks upload/delete when offline', async () => {
    const todayIso = new Date().toISOString();
    const deleteSpy = jest
      .spyOn(clinicalCatalogRepository, 'deleteRecordAttachment')
      .mockResolvedValue();
    jest
      .spyOn(clinicalCatalogRepository, 'getRecordAttachments')
      .mockResolvedValue([
        {
          attachment_id: 'att-del-1',
          record_id: 'mr-active-001',
          ten_tep_goc: 'delete-me.jpg',
          duong_dan_url: 'https://cdn.example.com/del.jpg',
          phan_loai_muc_dich: 'Sẩn phù',
          thoi_diem_tao: todayIso,
        },
      ]);
    jest
      .spyOn(doctorCaseDetailRepository, 'getCaseLesionPhotos')
      .mockResolvedValue([]);

    const { element, queryClient } = renderPhotosScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-delete-att-del-1',
      ).props.onPress();
    });
    await flushPromises();

    expect(deleteSpy).toHaveBeenCalledWith('att-del-1');

    // Offline guard
    await act(async () => {
      onlineManager.setOnline(false);
    });

    const addBtn = tree.root.findByProps({ testID: 'photos-add-button' });
    expect(addBtn.props.disabled).toBe(true);

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('falls back safely when native image picker throws an unavailability error', async () => {
    const uploadSpy = jest.spyOn(
      clinicalCatalogRepository,
      'uploadRecordAttachment',
    );
    jest
      .spyOn(imagePicker, 'launchCamera')
      .mockRejectedValueOnce(new Error('Native module not available'));

    const { element, queryClient } = renderPhotosScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    await act(async () => {
      findPressableByTestId(tree, 'photos-add-button').props.onPress();
    });

    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-camera-button',
      ).props.onPress();
    });
    await flushPromises();

    const fallbackInput = findInputByTestId(
      tree,
      'photo-sheet-fallback-uri-input',
    );
    await act(async () => {
      fallbackInput.props.onChangeText('https://example.com/report.pdf');
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-fallback-submit-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(uploadSpy).not.toHaveBeenCalled();
    expect(
      collectText(
        tree.root.findByProps({ testID: 'photo-sheet-error-banner' }),
      ),
    ).toContain('Định dạng ảnh không hợp lệ');

    await act(async () => {
      fallbackInput.props.onChangeText('file:///fallback/lesion.jpg');
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-fallback-submit-button',
      ).props.onPress();
    });
    await flushPromises();

    expect(uploadSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        record_id: 'mr-active-001',
        uri: 'file:///fallback/lesion.jpg',
      }),
    );

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });

  it('handles iPhone image/jpg + missing fileSize, syncs PNG->JPG metadata after compression, and falls back if compressor throws', async () => {
    const compressSpy = jest
      .spyOn(imageCompressor, 'compressImage')
      .mockResolvedValueOnce('file:///compressed/screenshot-out.jpg')
      .mockRejectedValueOnce(new Error('Native compressor error'));
    const uploadSpy = jest.spyOn(
      clinicalCatalogRepository,
      'uploadRecordAttachment',
    );
    jest
      .spyOn(imagePicker, 'launchImageLibrary')
      .mockResolvedValueOnce({
        assets: [
          {
            uri: 'file:///raw/ios-screenshot.png',
            fileName: 'ios-screenshot.png',
            type: 'image/png',
          },
        ],
      })
      .mockResolvedValueOnce({
        assets: [
          {
            uri: 'file:///raw/ios-camera.jpg',
            fileName: 'ios-camera.jpg',
            type: 'image/jpg',
          },
        ],
      });

    const { element, queryClient } = renderPhotosScreen();
    let tree!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      tree = ReactTestRenderer.create(element);
    });
    await flushPromises();
    await flushPromises();

    // 1st upload: iOS PNG screenshot transcoded to .jpg by compressor
    await act(async () => {
      findPressableByTestId(tree, 'photos-add-button').props.onPress();
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-library-button',
      ).props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(uploadSpy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        uri: 'file:///compressed/screenshot-out.jpg',
        file_name: 'ios-screenshot.jpg',
        mime_type: 'image/jpeg',
      }),
    );

    // 2nd upload: iOS image/jpg photo with missing fileSize when compressor throws
    await act(async () => {
      findPressableByTestId(tree, 'photos-add-button').props.onPress();
    });
    await act(async () => {
      await findPressableByTestId(
        tree,
        'photo-sheet-library-button',
      ).props.onPress();
    });
    await flushPromises();
    await flushPromises();

    expect(compressSpy).toHaveBeenCalledTimes(2);
    expect(uploadSpy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        uri: 'file:///raw/ios-camera.jpg',
        file_name: 'ios-camera.jpg',
        mime_type: 'image/jpeg',
      }),
    );

    await act(async () => {
      tree.unmount();
      queryClient.clear();
    });
  });
});
