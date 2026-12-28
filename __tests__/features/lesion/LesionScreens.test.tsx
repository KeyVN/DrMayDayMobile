import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type {
  AiPredictPort,
  LesionPhoto,
} from '../../../src/contracts/lesion.contract';
import { ApiError } from '../../../src/core/api/apiClient';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  resetMockLesionState,
  setMockMedicalRecordStatus,
} from '../../../src/features/lesion/api/lesionMock';
import * as lesionRepository from '../../../src/features/lesion/api/lesionRepository';
import { LesionProgressGallery } from '../../../src/features/lesion/components/LesionProgressGallery';
import { LesionEpisodeListScreen } from '../../../src/features/lesion/screens/LesionEpisodeListScreen';
import { LesionPhotoScreen } from '../../../src/features/lesion/screens/LesionPhotoScreen';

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

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: React.ReactNode }) {
    return (
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <QueryClientProvider client={client}>
          <ThemeProvider>{children}</ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    );
  };
}

describe('Lesion Screens & Gallery', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.useRealTimers();
    onlineManager.setOnline(true);
    resetMockLesionState();
    queryClient = createTestQueryClient();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
  });

  afterEach(async () => {
    queryClient.clear();
    resetMockLesionState();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    jest.restoreAllMocks();
  });

  it('handles 9994 (no active medical record) on LesionEpisodeListScreen', async () => {
    setMockMedicalRecordStatus('mr-missing', 'none');
    const Wrapper = createWrapper(queryClient);

    const screen = await render(
      <Wrapper>
        <LesionEpisodeListScreen medicalRecordId="mr-missing" />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('lesion-no-active-record-banner')).toBeTruthy();
    });
    expect(screen.queryByTestId('lesion-create-episode-btn')).toBeNull();
  });

  it('locks creation/editing on LesionEpisodeListScreen when medical record is completed (1010)', async () => {
    const Wrapper = createWrapper(queryClient);

    const screen = await render(
      <Wrapper>
        <LesionEpisodeListScreen medicalRecordId="mr-completed-001" />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('lesion-completed-lock-banner')).toBeTruthy();
    });
    const createBtn = screen.getByTestId('lesion-create-episode-btn');
    expect(createBtn.props.accessibilityState?.disabled).toBe(true);
  });

  it('renders LesionProgressGallery across 3 milestones and hides mutating controls in readOnly mode', async () => {
    const photos: LesionPhoto[] = [
      {
        id: 'p-1',
        location_id: 'loc-1',
        attachment_id: 'att-1',
        attachment: { id: 'att-1', file_url: 'https://example.com/orig.jpg' },
        milestone: 'start',
        taken_at: '2026-11-24T10:00:00Z',
        itch_score: 7,
        pain_score: 2,
        burn_score: 3,
        hives_count: 10,
        local_auas: 3,
        annotated_url: 'https://example.com/ai.jpg',
      },
    ];

    const onDelete = jest.fn();
    const screen = await render(
      <ThemeProvider>
        <LesionProgressGallery
          photos={photos}
          readOnly
          onAddPhotoForMilestone={jest.fn()}
          onDeletePhoto={onDelete}
        />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('lesion-milestone-section-start')).toBeTruthy();
    expect(screen.getByTestId('lesion-milestone-section-peak')).toBeTruthy();
    expect(screen.getByTestId('lesion-milestone-section-normal')).toBeTruthy();
    expect(screen.getByText('Khởi phát')).toBeTruthy();
    expect(screen.getByText('Đỉnh điểm')).toBeTruthy();
    expect(screen.getByText('Hồi phục')).toBeTruthy();
    expect(screen.queryByText(/\(start\)|\(peak\)|\(normal\)/i)).toBeNull();
    expect(screen.getByText('Chụp lúc: 24/11/2026 17:00')).toBeTruthy();
    expect(screen.queryByTestId('lesion-add-milestone-start')).toBeNull();
    expect(screen.queryByTestId('lesion-delete-photo-p-1')).toBeNull();

    // Toggle between AI annotated image and original attachment.file_url
    expect(screen.getByTestId('lesion-photo-image-p-1').props.source.uri).toBe(
      'https://example.com/ai.jpg',
    );
    await fireEvent.press(screen.getByTestId('lesion-toggle-annotated-p-1'));
    await waitFor(() => {
      expect(
        screen.getByTestId('lesion-photo-image-p-1').props.source.uri,
      ).toBe('https://example.com/orig.jpg');
    });
  });

  it('does not lock Lesion tab when deleting an episode fails with 409/1005 child conflict', async () => {
    const childError = new ApiError(
      'Đợt tổn thương vẫn còn vị trí hoặc hình ảnh đính kèm.',
      { code: '1005', status: 409 },
    );
    jest
      .spyOn(lesionRepository, 'deleteLesionEpisode')
      .mockRejectedValueOnce(childError);

    const Wrapper = createWrapper(queryClient);
    const screen = await render(
      <Wrapper>
        <LesionEpisodeListScreen medicalRecordId="mr-active-001" />
      </Wrapper>,
    );

    const deleteBtn = await screen.findByTestId('lesion-episode-delete-ep-001');
    await fireEvent.press(deleteBtn);

    await waitFor(() => {
      expect(
        screen.getByTestId('lesion-list-mutation-error'),
      ).toHaveTextContent(
        /Đợt tổn thương vẫn còn vị trí hoặc hình ảnh đính kèm\./,
      );
    });
    expect(screen.queryByTestId('lesion-completed-lock-banner')).toBeNull();
    expect(
      screen.getByTestId('lesion-create-episode-btn').props.accessibilityState
        ?.disabled,
    ).toBe(false);
  });

  it('uploads photo and allows AI Predict fallback without blocking lphoto01 save on LesionPhotoScreen', async () => {
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/lesion.jpg',
          fileName: 'lesion.jpg',
          type: 'image/jpeg',
          fileSize: 120000,
        },
      ],
    });

    const failingAiPort: AiPredictPort = {
      predict: jest.fn().mockRejectedValue(new Error('AI timeout')),
    };

    const Wrapper = createWrapper(queryClient);
    const screen = await render(
      <Wrapper>
        <LesionPhotoScreen locationId="loc-001" aiPredictPort={failingAiPort} />
      </Wrapper>,
    );

    await fireEvent.press(screen.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('lesion-photo-ai-predict-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('lesion-photo-ai-predict-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('lesion-photo-ai-status')).toHaveTextContent(
        /AI tạm thời không phản hồi/i,
      );
    });

    // Patient can still enter manual hives_count and submit lphoto01
    await fireEvent.changeText(
      screen.getByTestId('lesion-photo-hives-input'),
      '12',
    );
    await fireEvent.press(screen.getByTestId('lesion-photo-submit-btn'));

    await waitFor(() => {
      expect(screen.getByText(/Sẩn phù: 12/)).toBeTruthy();
    });
  });

  it('P1-4: falls back to patientRecordRepository active CAP record when UAS7 eligibility has no active_record_id', async () => {
    const mockConfig = require('../../../src/core/config/mockConfig');
    const uas7Repo = require('../../../src/features/uas7/api/uas7Repository');
    const recordRepo = require('../../../src/features/medical-record/api/patientRecordRepository');
    const lesionRepo = require('../../../src/features/lesion/api/lesionRepository');

    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest
      .spyOn(uas7Repo, 'checkUas7Eligibility')
      .mockResolvedValue({ eligible: false, active_record_id: null });
    jest
      .spyOn(recordRepo.patientRecordRepository, 'getMyMedicalRecords')
      .mockResolvedValue({
        items: [
          {
            id: '85',
            patient_id: '91',
            template_id: 'CAP_TU_KHAI',
            status: 'pending',
          },
        ],
        page: 1,
        limit: 20,
        total_records: 1,
        total_pages: 1,
      });
    const listSpy = jest
      .spyOn(lesionRepo, 'listLesionEpisodes')
      .mockResolvedValue([]);

    const Wrapper = createWrapper(queryClient);
    const view = await render(
      <Wrapper>
        <LesionEpisodeListScreen />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith({ medical_record_id: '85' });
    });
    expect(view.queryByTestId('lesion-no-active-record-banner')).toBeNull();
    expect(view.getByTestId('lesion-create-episode-btn')).toBeTruthy();
    jest.restoreAllMocks();
  });
});
