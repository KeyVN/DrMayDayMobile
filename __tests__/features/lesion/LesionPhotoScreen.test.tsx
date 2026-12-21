import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react-native';
import type { AxiosInstance } from 'axios';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { AiPredictPort } from '../../../src/contracts/lesion.contract';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  AiPredictError,
  createAiPredictClient,
} from '../../../src/features/ai-predict/api/aiPredictClient';
import { mediaRepository } from '../../../src/features/media/api/mediaRepository';
import { resetMockLesionState } from '../../../src/features/lesion/api/lesionMock';
import * as lesionRepository from '../../../src/features/lesion/api/lesionRepository';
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

function mockImageLibrarySelection(uri = 'file:///tmp/lesion-photo.jpg') {
  (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
    didCancel: false,
    assets: [
      {
        uri,
        fileName: 'lesion-photo.jpg',
        type: 'image/jpeg',
        fileSize: 120000,
      },
    ],
  });
}

describe('LesionPhotoScreen — AI Predict Wiring & Fallback (EPIC-09b)', () => {
  let queryClient: QueryClient;

  beforeEach(async () => {
    jest.useRealTimers();
    jest.clearAllMocks();
    onlineManager.setOnline(true);
    clearMedicalCache();
    resetMockLesionState();
    queryClient = createTestQueryClient();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
  });

  afterEach(async () => {
    jest.useRealTimers();
    queryClient.clear();
    clearMedicalCache();
    resetMockLesionState();
    await useSessionStore.getState().clearSessionAndSensitiveCache();
    jest.restoreAllMocks();
  });

  it('auto-fills hives_count, local_auas, and annotated_url on AI success and still allows manual edit before saving lphoto01', async () => {
    mockImageLibrarySelection('file:///tmp/lesion-success.jpg');

    const createPhotoSpy = jest.spyOn(lesionRepository, 'createLesionPhoto');
    const aiPort: AiPredictPort = {
      predict: jest.fn().mockResolvedValue({
        hives_count: 14,
        local_auas: 3,
        annotated_url: 'https://ai.example.com/annotated/14.jpg',
      }),
    };

    const Wrapper = createWrapper(queryClient);
    const screen = await render(
      <Wrapper>
        <LesionPhotoScreen locationId="loc-001" aiPredictPort={aiPort} />
      </Wrapper>,
    );

    await fireEvent.press(screen.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('lesion-photo-ai-predict-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('lesion-photo-ai-predict-btn'));

    await waitFor(() => {
      expect(
        screen.getByTestId('ai-predict-result-panel-hives-count'),
      ).toHaveTextContent('14');
      expect(
        screen.getByTestId('ai-predict-result-panel-local-auas'),
      ).toHaveTextContent('3');
      expect(
        screen.getByTestId('ai-predict-result-panel-annotated-image'),
      ).toBeTruthy();
    });

    expect(screen.getByTestId('lesion-photo-hives-input').props.value).toBe(
      '14',
    );
    expect(screen.getByTestId('lesion-photo-auas-input').props.value).toBe('3');

    // Patient manually overrides AI suggestions
    await fireEvent.changeText(
      screen.getByTestId('lesion-photo-hives-input'),
      '16',
    );
    await fireEvent.changeText(
      screen.getByTestId('lesion-photo-auas-input'),
      '4',
    );

    expect(
      screen.getByTestId('ai-predict-result-panel-manual-badge'),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId('lesion-photo-submit-btn'));

    await waitFor(() => {
      expect(createPhotoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          location_id: 'loc-001',
          hives_count: 16,
          local_auas: 4,
          annotated_url: 'https://ai.example.com/annotated/14.jpg',
        }),
      );
    });
  });

  it('shows gentle fallback notice when AI times out (> 5000ms) and does not block saving lphoto01', async () => {
    jest.useFakeTimers();
    mockImageLibrarySelection('file:///tmp/lesion-timeout.jpg');

    const createPhotoSpy = jest.spyOn(lesionRepository, 'createLesionPhoto');
    const slowAxios = {
      post: jest.fn(
        (_url: string, _data: unknown, config?: { signal?: AbortSignal }) =>
          new Promise((_, reject) => {
            config?.signal?.addEventListener('abort', () => {
              const err = new Error('Aborted');
              err.name = 'AbortError';
              reject(err);
            });
          }),
      ),
    } as unknown as AxiosInstance;

    const timeoutAiClient = createAiPredictClient({
      timeoutMs: 5000,
      useMock: () => false,
      axiosInstance: slowAxios,
    });

    const Wrapper = createWrapper(queryClient);
    const screen = await render(
      <Wrapper>
        <LesionPhotoScreen
          locationId="loc-001"
          aiPredictPort={timeoutAiClient}
        />
      </Wrapper>,
    );

    await fireEvent.press(screen.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('lesion-photo-ai-predict-btn')).toBeTruthy();
    });

    await act(async () => {
      fireEvent.press(screen.getByTestId('lesion-photo-ai-predict-btn'));
    });

    expect(
      screen.getByTestId('ai-predict-result-panel-spinner'),
    ).toBeTruthy();

    await act(async () => {
      jest.advanceTimersByTime(5001);
    });

    await waitFor(() => {
      expect(
        screen.getByText('AI phản hồi quá thời gian chờ'),
      ).toBeTruthy();
    });

    const submitBtn = screen.getByTestId('lesion-photo-submit-btn');
    expect(submitBtn.props.accessibilityState?.disabled).not.toBe(true);

    await fireEvent.changeText(
      screen.getByTestId('lesion-photo-hives-input'),
      '8',
    );
    await fireEvent.changeText(
      screen.getByTestId('lesion-photo-auas-input'),
      '2',
    );
    await fireEvent.press(submitBtn);

    await waitFor(() => {
      expect(createPhotoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          location_id: 'loc-001',
          hives_count: 8,
          local_auas: 2,
          annotated_url: null,
        }),
      );
    });
  });

  it('shows fallback notice on AI network/500 error, allows manual entry, and saves lphoto01 normally', async () => {
    mockImageLibrarySelection('file:///tmp/lesion-error.jpg');

    const createPhotoSpy = jest.spyOn(lesionRepository, 'createLesionPhoto');
    const errorAiPort: AiPredictPort = {
      predict: jest
        .fn()
        .mockRejectedValue(
          new AiPredictError('http', 'Dịch vụ AI trả về lỗi HTTP 500.', {
            status: 500,
          }),
        ),
    };

    const Wrapper = createWrapper(queryClient);
    const screen = await render(
      <Wrapper>
        <LesionPhotoScreen locationId="loc-001" aiPredictPort={errorAiPort} />
      </Wrapper>,
    );

    await fireEvent.press(screen.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('lesion-photo-ai-predict-btn')).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('lesion-photo-ai-predict-btn'));

    await waitFor(() => {
      expect(screen.getByText('AI tạm thời không khả dụng')).toBeTruthy();
      expect(
        screen.getByTestId('ai-predict-result-panel-retry'),
      ).toBeTruthy();
    });

    await fireEvent.changeText(
      screen.getByTestId('lesion-photo-hives-input'),
      '11',
    );
    await fireEvent.changeText(
      screen.getByTestId('lesion-photo-auas-input'),
      '2',
    );
    await fireEvent.press(screen.getByTestId('lesion-photo-submit-btn'));

    await waitFor(() => {
      expect(createPhotoSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          location_id: 'loc-001',
          hives_count: 11,
          local_auas: 2,
          annotated_url: null,
        }),
      );
    });
  });

  it('passes record_id into media upload params when uploading from LesionPhotoScreen', async () => {
    mockImageLibrarySelection('file:///tmp/lesion-record-id.jpg');
    const uploadSpy = jest.spyOn(mediaRepository, 'uploadMedia');

    const Wrapper = createWrapper(queryClient);
    const screen = await render(
      <Wrapper>
        <LesionPhotoScreen locationId="loc-001" episodeId="ep-001" />
      </Wrapper>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('media-picker-library-btn')).toBeTruthy();
    });
    await fireEvent.press(screen.getByTestId('media-picker-library-btn'));

    await waitFor(() => {
      expect(uploadSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          params: expect.objectContaining({
            record_id: 'mr-active-001',
            category: 'lesion',
            media_type: 'image',
            purpose_category: 'lesion_photo',
          }),
        }),
      );
    });
  });
});
