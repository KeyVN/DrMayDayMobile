import React from 'react';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import {
  clearPendingLocalUploads,
  listPendingLocalUploads,
} from '../../../src/features/media/services/pendingLocalUploads';
import { patientRecordRepository } from '../../../src/features/medical-record/api/patientRecordRepository';
import {
  ClassifyStartScreen,
  type ClassifyStartScreenProps,
} from '../../../src/features/medical-record/screens/ClassifyStartScreen';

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

async function renderScreen() {
  const client = createTestQueryClient();
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
  } as unknown as ClassifyStartScreenProps['navigation'];
  const route: ClassifyStartScreenProps['route'] = {
    key: 'ClassifyStart-test',
    name: 'ClassifyStart',
    params: undefined,
  };

  await render(
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ThemeProvider>
          <ClassifyStartScreen navigation={navigation} route={route} />
        </ThemeProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );

  return { navigation, route, client };
}

describe('ClassifyStartScreen', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    clearPendingLocalUploads();
    jest.restoreAllMocks();
  });

  afterEach(async () => {
    await cleanup();
    clearPendingLocalUploads();
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  it('walks through Slide 5 steps 2.1 -> 2.2 -> 2.3, registers local photos, previews branch, and navigates on submit', async () => {
    jest
      .spyOn(patientRecordRepository, 'getClassifyQuestions')
      .mockResolvedValueOnce([
        {
          id: 'q-duration',
          question_text: 'Tình trạng của bạn đã kéo dài trên 6 tuần chưa?',
          options: [
            {
              id: 'opt-acute',
              option_value: 'lt_6w',
              option_label: 'Dưới 6 tuần',
              template_id: 'tmpl-acute',
            },
            {
              id: 'opt-chronic',
              option_value: 'gte_6w',
              option_label: 'Từ 6 tuần trở lên',
              template_id: 'tmpl-chronic',
            },
          ],
        },
      ]);
    const classifySpy = jest
      .spyOn(patientRecordRepository, 'classifyTemplate')
      .mockResolvedValueOnce({
        template_id: 'tmpl-chronic-1',
        template_name: 'Mày đay mạn tính',
      });
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/classify-lesion.jpg',
          fileName: 'classify-lesion.jpg',
          type: 'image/jpeg',
          fileSize: 20480,
        },
      ],
    });

    const { navigation } = await renderScreen();

    // Step 2.1: lesion type cards
    expect(screen.getByTestId('classify-lesion-guide-card')).toBeTruthy();
    expect(screen.getByTestId('classify-lesion-card-wheal')).toBeTruthy();
    expect(screen.getByTestId('classify-lesion-card-angioedema')).toBeTruthy();
    expect(screen.getByTestId('classify-lesion-card-both')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('classify-lesion-card-both'));
    await fireEvent.press(
      screen.getByTestId('patient-classify-start-screen-primary-btn'),
    );

    // Step 2.2: camera dropzone, library button, thumbnail strip
    expect(screen.getByTestId('classify-photo-camera-btn')).toBeTruthy();
    expect(screen.getByTestId('classify-photo-library-btn')).toBeTruthy();
    expect(screen.getByTestId('classify-photo-strip')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('classify-photo-library-btn'));
    await waitFor(() => {
      expect(listPendingLocalUploads()).toHaveLength(1);
      expect(screen.getByTestId('classify-photo-remove-0')).toBeTruthy();
    });

    await fireEvent.press(
      screen.getByTestId('patient-classify-start-screen-primary-btn'),
    );

    // Step 2.3: binary >= 6w / < 6w + wheal duration + branch banner
    expect(await screen.findByTestId('classify-option-opt-chronic')).toBeTruthy();
    expect(screen.getByTestId('classify-wheal-duration-1_24h')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('classify-option-opt-chronic'));
    expect(screen.getByTestId('classify-branch-preview')).toBeTruthy();
    expect(
      screen.getByText(
        'Hệ thống ghi nhận: nhánh MÀY ĐAY MẠN TÍNH → tiếp tục Bước 3.',
      ),
    ).toBeTruthy();

    await fireEvent.press(
      screen.getByTestId('patient-classify-start-screen-primary-btn'),
    );

    await waitFor(() => {
      expect(classifySpy).toHaveBeenCalledWith([
        {
          question_id: 'q-duration',
          option_id: 'opt-chronic',
          option_value: 'gte_6w',
        },
      ]);
      expect(navigation.navigate).toHaveBeenCalledWith(
        'PhotoComparisonScreening',
        {
          templateId: 'tmpl-chronic-1',
          branchType: 'chronic',
        },
      );
    });
  });

  it('shows validation error when continuing on step 2.3 without answering all questions', async () => {
    jest
      .spyOn(patientRecordRepository, 'getClassifyQuestions')
      .mockResolvedValueOnce([
        {
          id: 'q-duration',
          question_text: 'Triệu chứng kéo dài bao lâu?',
          options: [
            {
              id: 'opt-acute',
              option_value: 'lt_6w',
              option_label: 'Dưới 6 tuần',
            },
          ],
        },
      ]);

    await renderScreen();

    // Advance 2.1 -> 2.2 -> 2.3
    await fireEvent.press(
      screen.getByTestId('patient-classify-start-screen-primary-btn'),
    );
    await fireEvent.press(
      screen.getByTestId('patient-classify-start-screen-primary-btn'),
    );

    expect(await screen.findByTestId('classify-option-opt-acute')).toBeTruthy();
    await fireEvent.press(
      screen.getByTestId('patient-classify-start-screen-primary-btn'),
    );

    expect(screen.getByTestId('classify-error-banner')).toBeTruthy();
  });
});
