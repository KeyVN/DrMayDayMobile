import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import * as lesionRepository from '../../../src/features/lesion/api/lesionRepository';
import * as mediaPickerStripModule from '../../../src/features/media/components/MediaPickerStrip';
import { PreVisitPhotoTimelineCard } from '../../../src/features/medical-record/components/PreVisitPhotoTimelineCard';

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
    },
  });
}

function wrapWithProviders(
  ui: React.ReactElement,
  queryClient: QueryClient,
): React.ReactElement {
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('PreVisitPhotoTimelineCard (B.10)', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = createTestQueryClient();
  });

  afterEach(async () => {
    await cleanup();
    queryClient.clear();
    jest.restoreAllMocks();
  });

  it('groups lesion photos by episode and switches lesion type chips', async () => {
    jest.spyOn(lesionRepository, 'listLesionEpisodes').mockResolvedValueOnce({
      items: [
        {
          id: 'ep-1',
          medical_record_id: 'mr-001',
          name: 'Đợt bùng phát tháng 11',
          occurred_at: '2026-11-24T20:30:00Z',
          context_tags: [],
        },
        {
          id: 'ep-2',
          medical_record_id: 'mr-001',
          name: 'Đợt tái phát tháng 12',
          occurred_at: '2026-12-10T08:00:00Z',
          context_tags: [],
        },
      ],
      page: 1,
      limit: 3,
      total_records: 2,
    });
    jest
      .spyOn(lesionRepository, 'listLesionLocationsByEpisode')
      .mockImplementation(async episodeId =>
        episodeId === 'ep-1'
          ? [{ id: 'loc-1', episode_id: 'ep-1', body_part: 'left_arm' }]
          : [{ id: 'loc-2', episode_id: 'ep-2', body_part: 'face' }],
      );
    jest
      .spyOn(lesionRepository, 'listLesionPhotosByLocation')
      .mockImplementation(async locationId => [
        {
          id: `photo-${locationId}`,
          location_id: locationId,
          attachment_id: `att-${locationId}`,
          attachment: {
            id: `att-${locationId}`,
            file_url: `https://example.com/${locationId}.jpg`,
          },
          milestone: 'start',
          taken_at: '2026-12-10T08:15:00Z',
          itch_score: 5,
          pain_score: 1,
          burn_score: 2,
        },
      ]);

    const onLesionTypeChange = jest.fn();
    const stripSpy = jest.spyOn(mediaPickerStripModule, 'MediaPickerStrip');

    await render(
      wrapWithProviders(
        <PreVisitPhotoTimelineCard
          medicalRecordId="mr-001"
          onLesionTypeChange={onLesionTypeChange}
        />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-photo-timeline-groups')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-group-ep-1')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-group-ep-2')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-item-photo-loc-1')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-item-photo-loc-2')).toBeTruthy();
      expect(screen.getByText('2 ảnh')).toBeTruthy();
      expect(screen.getByText('Lần khám 3 · hôm nay')).toBeTruthy();
    });

    // Lesion type chips: Sẩn phù, Phù mạch, Khác
    expect(screen.getByTestId('previsit-lesion-type-wheal')).toBeTruthy();
    expect(screen.getByTestId('previsit-lesion-type-angioedema')).toBeTruthy();
    expect(screen.getByTestId('previsit-lesion-type-other')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('previsit-lesion-type-angioedema'));
    expect(onLesionTypeChange).toHaveBeenCalledWith('angioedema');

    // Toggle MediaPickerStrip on "+ Thêm ảnh cho lần khám này"
    await fireEvent.press(screen.getByTestId('previsit-add-photo-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('previsit-media-picker-strip')).toBeTruthy();
    });
    expect(stripSpy).toHaveBeenCalled();
    const lastCallProps =
      stripSpy.mock.calls[stripSpy.mock.calls.length - 1][0];
    expect(lastCallProps.uploadParams).toEqual(
      expect.objectContaining({
        record_id: 'mr-001',
        medical_record_id: 'mr-001',
        category: 'lesion',
        media_type: 'image',
        purpose_category: 'lesion_photo',
      }),
    );
  });

  it('renders empty state gracefully when there are no lesion photos', async () => {
    jest.spyOn(lesionRepository, 'listLesionEpisodes').mockResolvedValueOnce({
      items: [],
      page: 1,
      limit: 3,
      total_records: 0,
    });

    await render(
      wrapWithProviders(
        <PreVisitPhotoTimelineCard medicalRecordId="mr-empty" />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-photo-timeline-empty')).toBeTruthy();
      expect(screen.getByText('0 ảnh')).toBeTruthy();
    });
  });

  it('renders non-blocking error notice when photo API fails', async () => {
    jest
      .spyOn(lesionRepository, 'listLesionEpisodes')
      .mockRejectedValueOnce(new Error('Network timeout'));

    await render(
      wrapWithProviders(
        <PreVisitPhotoTimelineCard medicalRecordId="mr-err" />,
        queryClient,
      ),
    );

    await waitFor(() => {
      expect(screen.getByTestId('previsit-photo-timeline-error')).toBeTruthy();
      expect(screen.getByTestId('previsit-photo-retry-btn')).toBeTruthy();
    });
  });

  it('renders offline notice and disables add-photo button when offline', async () => {
    await render(
      wrapWithProviders(
        <PreVisitPhotoTimelineCard medicalRecordId="mr-off" isOffline />,
        queryClient,
      ),
    );

    expect(screen.getByTestId('previsit-photo-offline-notice')).toBeTruthy();
    expect(
      screen.getByTestId('previsit-add-photo-btn').props.accessibilityState
        ?.disabled,
    ).toBe(true);
  });
});
