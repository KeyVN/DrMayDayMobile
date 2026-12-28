import React from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { LesionPhoto } from '../../../src/contracts/lesion.contract';
import type {
  MediaAttachment,
  MediaUploadParams,
} from '../../../src/contracts/media.contract';
import { createEmptyAllergyTriggersDraft } from '../../../src/contracts/patientScreening.contract';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  clearMedicalCache,
  getPreferencesMmkv,
} from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  listLesionEpisodes,
  listLesionLocationsByEpisode,
  listLesionPhotosByLocation,
} from '../../../src/features/lesion/api/lesionRepository';
import { resolveActiveRecordIdFromServer } from '../../../src/features/media/api/mediaRepository';
import {
  PhotoComparisonScreeningScreen,
  type PhotoComparisonScreeningScreenProps,
} from '../../../src/features/patient-screening/screens/PhotoComparisonScreeningScreen';
import {
  loadScreeningDraft,
  patchScreeningDraft,
} from '../../../src/features/patient-screening/storage/screeningDraftStore';

jest.mock('../../../src/features/lesion/api/lesionRepository', () => ({
  listLesionEpisodes: jest.fn(),
  listLesionLocationsByEpisode: jest.fn(),
  listLesionPhotosByLocation: jest.fn(),
}));

jest.mock('../../../src/features/media/api/mediaRepository', () => ({
  resolveActiveRecordIdFromServer: jest.fn(),
}));

const MOCK_UPLOADED_ATTACHMENT: MediaAttachment = {
  id: 'att-new-101',
  file_url: 'https://cdn.drmayday.test/lesion-new-101.jpg',
};

let lastCapturedUploadParams: MediaUploadParams | undefined;

jest.mock('../../../src/features/media/components/MediaPickerStrip', () => {
  const ReactLib = require('react');
  const { Pressable: RNPressable, Text: RNText } = require('react-native');
  return {
    MediaPickerStrip: ({
      onAttachmentsChange,
      uploadParams,
      testID = 'media-picker-strip',
    }: {
      onAttachmentsChange?: (attachments: MediaAttachment[]) => void;
      uploadParams?: MediaUploadParams;
      testID?: string;
    }) => {
      lastCapturedUploadParams = uploadParams;
      return ReactLib.createElement(
        RNPressable,
        {
          testID: `${testID}-mock-upload`,
          onPress: () => onAttachmentsChange?.([MOCK_UPLOADED_ATTACHMENT]),
        },
        ReactLib.createElement(RNText, null, 'Mock Upload Photo'),
      );
    },
  };
});

const mockedResolveActiveRecordId =
  resolveActiveRecordIdFromServer as jest.MockedFunction<
    typeof resolveActiveRecordIdFromServer
  >;

const mockedListEpisodes = listLesionEpisodes as jest.MockedFunction<
  typeof listLesionEpisodes
>;
const mockedListLocations = listLesionLocationsByEpisode as jest.MockedFunction<
  typeof listLesionLocationsByEpisode
>;
const mockedListPhotos = listLesionPhotosByLocation as jest.MockedFunction<
  typeof listLesionPhotosByLocation
>;

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const SAMPLE_PHOTOS: LesionPhoto[] = [
  {
    id: 'photo-old-1',
    location_id: 'loc-1',
    attachment_id: 'att-old-1',
    attachment: {
      id: 'att-old-1',
      file_url: 'https://cdn.drmayday.test/lesion-old-1.jpg',
    },
    milestone: 'start',
    taken_at: '2026-12-10T08:00:00.000Z',
    itch_score: 4,
    pain_score: 1,
    burn_score: 2,
  },
  {
    id: 'photo-old-2',
    location_id: 'loc-1',
    attachment_id: 'att-old-2',
    attachment: {
      id: 'att-old-2',
      file_url: 'https://cdn.drmayday.test/lesion-old-2.jpg',
    },
    milestone: 'peak',
    taken_at: '2026-12-15T09:30:00.000Z',
    itch_score: 7,
    pain_score: 3,
    burn_score: 4,
  },
];

function wrapWithProviders(ui: React.ReactElement): React.ReactElement {
  return (
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>
  );
}

function createNavigationMock() {
  return {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as PhotoComparisonScreeningScreenProps['navigation'];
}

function mockHistoryWithPhotos() {
  mockedListEpisodes.mockResolvedValue({
    items: [
      {
        id: 'ep-1',
        medical_record_id: 'rec-1',
        name: 'Đợt nổi mẩn',
        occurred_at: '2026-12-10T08:00:00.000Z',
        context_tags: [],
      },
    ],
    total_records: 1,
    page: 1,
    limit: 5,
  });
  mockedListLocations.mockResolvedValue([
    {
      id: 'loc-1',
      episode_id: 'ep-1',
      body_part: 'Cánh tay trái',
      created_at: '2026-12-10T08:05:00.000Z',
    },
  ]);
  mockedListPhotos.mockResolvedValue(SAMPLE_PHOTOS);
}

describe('PhotoComparisonScreeningScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    lastCapturedUploadParams = undefined;
    mockedResolveActiveRecordId.mockResolvedValue('rec-active-99');
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
    useSessionStore.setState({
      token: 'mock-jwt',
      role: 'PATIENT',
      user: { id: 'pat-photo-1', role: 'PATIENT', fullName: 'Nguyễn Minh' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  afterEach(async () => {
    await cleanup();
    clearMedicalCache();
    getPreferencesMmkv().clearAll();
  });

  it('loads latest previous photo, expands read-only gallery, saves PhotoComparisonDraft without clobbering allergyTriggers, and navigates to AllergyTriggerScreening', async () => {
    mockHistoryWithPhotos();
    const existingTriggers = createEmptyAllergyTriggersDraft();
    existingTriggers.food.suspectedAgent = 'Hải sản';

    patchScreeningDraft('pat-photo-1', {
      allergyTriggers: existingTriggers,
    });

    const navigation = createNavigationMock();
    const route: PhotoComparisonScreeningScreenProps['route'] = {
      key: 'PhotoComparisonScreening-1',
      name: 'PhotoComparisonScreening',
      params: { templateId: 'tmpl-chronic-1', branchType: 'chronic' },
    };

    await render(
      wrapWithProviders(
        <PhotoComparisonScreeningScreen
          navigation={navigation}
          route={route}
        />,
      ),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('photo-comparison-previous-image'),
      ).toBeTruthy();
    });

    const prevImage = screen.getByTestId('photo-comparison-previous-image');
    expect(prevImage.props.source).toEqual({
      uri: 'https://cdn.drmayday.test/lesion-old-2.jpg',
    });

    // Expand read-only history gallery
    await fireEvent.press(
      screen.getByTestId('photo-comparison-toggle-gallery'),
    );
    expect(screen.getByTestId('photo-comparison-history-gallery')).toBeTruthy();
    expect(screen.queryByTestId('lesion-add-milestone-start')).toBeNull();

    // Pressing continue without selecting outcome shows ErrorBanner
    await fireEvent.press(screen.getByTestId('photo-comparison-continue-btn'));
    expect(screen.getByTestId('photo-comparison-form-error')).toBeTruthy();
    expect(navigation.navigate).not.toHaveBeenCalled();

    // Open photo picker modal by tapping the right "Hôm nay" photo frame
    await fireEvent.press(screen.getByTestId('photo-comparison-new-frame-btn'));
    await waitFor(() => {
      expect(
        screen.getByTestId('photo-comparison-media-picker-mock-upload'),
      ).toBeTruthy();
    });
    expect(screen.getByTestId('photo-comparison-picker-card')).toHaveStyle({
      paddingBottom: 54,
    });
    expect(lastCapturedUploadParams?.record_id).toBe('rec-active-99');
    await fireEvent.press(
      screen.getByTestId('photo-comparison-media-picker-mock-upload'),
    );
    expect(
      screen.getByTestId('photo-comparison-new-image').props.source,
    ).toEqual({
      uri: MOCK_UPLOADED_ATTACHMENT.file_url,
    });

    // Select worsening_rapidly and enter note (reveal note input via link first)
    await fireEvent.press(
      screen.getByTestId('photo-outcome-worsening_rapidly'),
    );
    expect(screen.getByTestId('photo-comparison-worsening-alert')).toBeTruthy();
    expect(screen.getByText('ĐỐI CHIẾU ẢNH')).toBeTruthy();
    expect(screen.getByText('MỚI')).toBeTruthy();
    expect(screen.getByTestId('photo-outcome-worsening_rapidly')).toHaveStyle({
      backgroundColor: '#FDF2F0',
      borderColor: '#C8402F',
    });

    await fireEvent.press(screen.getByTestId('photo-comparison-add-note-btn'));
    await fireEvent.changeText(
      screen.getByTestId('photo-comparison-note-input'),
      'Sưng lan nhanh lên cẳng tay',
    );

    await fireEvent.press(screen.getByTestId('photo-comparison-continue-btn'));

    const saved = loadScreeningDraft('pat-photo-1');
    expect(saved?.branchType).toBe('chronic');
    expect(saved?.templateId).toBe('tmpl-chronic-1');
    expect(saved?.allergyTriggers?.food.suspectedAgent).toBe('Hải sản');
    expect(saved?.photoComparison).toMatchObject({
      previousPhotoUri: 'https://cdn.drmayday.test/lesion-old-2.jpg',
      previousAttachmentId: 'att-old-2',
      previousCapturedAt: '2026-12-15T09:30:00.000Z',
      newPhotoUri: 'https://cdn.drmayday.test/lesion-new-101.jpg',
      newAttachmentId: 'att-new-101',
      outcome: 'worsening_rapidly',
      note: 'Sưng lan nhanh lên cẳng tay',
    });
    expect(saved?.photoComparison?.comparedAt).toBeTruthy();

    expect(navigation.navigate).toHaveBeenCalledWith(
      'AllergyTriggerScreening',
      {
        templateId: 'tmpl-chronic-1',
        branchType: 'chronic',
      },
    );
  });

  it('shows polite empty state on first visit and allows continuing without new photo (defaults outcome to unchanged)', async () => {
    mockedListEpisodes.mockResolvedValue({
      items: [],
      total_records: 0,
      page: 1,
      limit: 5,
    });

    const navigation = createNavigationMock();
    const route: PhotoComparisonScreeningScreenProps['route'] = {
      key: 'PhotoComparisonScreening-2',
      name: 'PhotoComparisonScreening',
      params: { templateId: 'tmpl-acute-1', branchType: 'acute' },
    };

    await render(
      wrapWithProviders(
        <PhotoComparisonScreeningScreen
          navigation={navigation}
          route={route}
        />,
      ),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('photo-comparison-previous-empty'),
      ).toBeTruthy();
    });

    expect(screen.queryByTestId('photo-comparison-toggle-gallery')).toBeNull();

    await fireEvent.press(screen.getByTestId('photo-comparison-continue-btn'));

    const saved = loadScreeningDraft('pat-photo-1');
    expect(saved?.photoComparison).toMatchObject({
      previousPhotoUri: null,
      previousAttachmentId: null,
      previousCapturedAt: null,
      newPhotoUri: null,
      newAttachmentId: null,
      outcome: 'unchanged',
    });

    expect(navigation.navigate).toHaveBeenCalledWith(
      'AllergyTriggerScreening',
      {
        templateId: 'tmpl-acute-1',
        branchType: 'acute',
      },
    );
  });

  it('shows non-blocking notice when lesionRepository fails and still lets user continue', async () => {
    mockedListEpisodes.mockRejectedValue(new Error('Network timeout'));

    const navigation = createNavigationMock();
    const route: PhotoComparisonScreeningScreenProps['route'] = {
      key: 'PhotoComparisonScreening-3',
      name: 'PhotoComparisonScreening',
      params: undefined,
    };

    await render(
      wrapWithProviders(
        <PhotoComparisonScreeningScreen
          navigation={navigation}
          route={route}
        />,
      ),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('photo-comparison-history-notice'),
      ).toBeTruthy();
    });

    await fireEvent.press(screen.getByTestId('photo-outcome-better'));
    await fireEvent.press(screen.getByTestId('photo-comparison-continue-btn'));

    const saved = loadScreeningDraft('pat-photo-1');
    expect(saved?.photoComparison?.outcome).toBe('better');
    expect(navigation.navigate).toHaveBeenCalledWith(
      'AllergyTriggerScreening',
      {
        templateId: undefined,
        branchType: undefined,
      },
    );
  });

  it('keeps localUri for comparison when patient has no active record_id without triggering 400/1001 upload', async () => {
    mockedResolveActiveRecordId.mockResolvedValue(undefined);
    mockedListEpisodes.mockResolvedValue({
      items: [],
      total_records: 0,
      page: 1,
      limit: 5,
    });
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/local-lesion-new.jpg',
          fileName: 'local-lesion-new.jpg',
          type: 'image/jpeg',
          fileSize: 95000,
        },
      ],
    });

    const navigation = createNavigationMock();
    const route: PhotoComparisonScreeningScreenProps['route'] = {
      key: 'PhotoComparisonScreening-local',
      name: 'PhotoComparisonScreening',
      params: { templateId: 'tmpl-acute-2', branchType: 'acute' },
    };

    await render(
      wrapWithProviders(
        <PhotoComparisonScreeningScreen
          navigation={navigation}
          route={route}
        />,
      ),
    );

    await fireEvent.press(screen.getByTestId('photo-comparison-new-frame-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('photo-comparison-local-picker')).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByTestId('photo-comparison-local-library-btn'),
    );

    await waitFor(() => {
      expect(
        screen.getByTestId('photo-comparison-new-image').props.source,
      ).toEqual({
        uri: 'file:///tmp/local-lesion-new.jpg',
      });
    });

    await fireEvent.press(screen.getByTestId('photo-comparison-continue-btn'));

    const saved = loadScreeningDraft('pat-photo-1');
    expect(saved?.photoComparison).toMatchObject({
      newPhotoUri: 'file:///tmp/local-lesion-new.jpg',
      newAttachmentId: null,
      outcome: 'unchanged',
    });
    expect(navigation.navigate).toHaveBeenCalledWith(
      'AllergyTriggerScreening',
      {
        templateId: 'tmpl-acute-2',
        branchType: 'acute',
      },
    );
  });
});
