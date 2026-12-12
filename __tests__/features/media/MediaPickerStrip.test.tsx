import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import type { MediaAttachment } from '../../../src/contracts/media.contract';
import * as QueryPersistProvider from '../../../src/core/storage/QueryPersistProvider';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import type { UploadMediaInput } from '../../../src/features/media/api/mediaRepository';
import { MediaPickerStrip } from '../../../src/features/media/components/MediaPickerStrip';
import { useMediaUploadQueue } from '../../../src/features/media/hooks/useMediaUploadQueue';

async function renderWithTheme(element: React.ReactElement) {
  let tree: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(<ThemeProvider>{element}</ThemeProvider>);
  });
  return tree!;
}

function getButtonNode(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  const matches = tree.root.findAllByProps({
    testID,
    accessibilityRole: 'button',
  });
  expect(matches.length).toBeGreaterThan(0);
  return matches[0];
}

describe('useMediaUploadQueue & MediaPickerStrip', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .spyOn(QueryPersistProvider, 'useNetworkStatus')
      .mockReturnValue({ isOnline: true, isOffline: false });
    jest
      .spyOn(QueryPersistProvider, 'isOfflineReadOnlyMode')
      .mockReturnValue(false);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('picks images from library, uploads them, notifies onAttachmentsChange, and allows removing', async () => {
    const onAttachmentsChange = jest.fn();
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/picked-1.jpg',
          fileName: 'picked-1.jpg',
          type: 'image/jpeg',
          fileSize: 256000,
        },
      ],
    });

    const tree = await renderWithTheme(
      <MediaPickerStrip
        label="Ảnh tổn thương"
        onAttachmentsChange={onAttachmentsChange}
      />,
    );

    const libraryBtn = getButtonNode(tree, 'media-picker-library-btn');
    await act(async () => {
      await libraryBtn.props.onPress();
    });

    // Wait for mock upload microtasks
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    const allTexts = tree.root
      .findAllByType(Text)
      .map(n => String(n.props.children));
    expect(allTexts.some(t => t.includes('1/10'))).toBe(true);
    expect(allTexts.some(t => t.includes('Đã tải lên'))).toBe(true);

    expect(onAttachmentsChange).toHaveBeenCalled();
    const lastCallArgs = onAttachmentsChange.mock.calls[
      onAttachmentsChange.mock.calls.length - 1
    ][0] as MediaAttachment[];
    expect(lastCallArgs).toHaveLength(1);
    expect(lastCallArgs[0].id).toBeTruthy();

    // Remove the uploaded item
    const removeButtons = tree.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('media-item-remove-'),
    );
    expect(removeButtons.length).toBeGreaterThan(0);

    await act(async () => {
      removeButtons[0].props.onPress();
    });

    const textsAfterRemove = tree.root
      .findAllByType(Text)
      .map(n => String(n.props.children));
    expect(textsAfterRemove.some(t => t.includes('0/10'))).toBe(true);

    await act(async () => {
      tree.unmount();
    });
  });

  it('blocks picking and shows OfflineBanner when offline (ADR-0004)', async () => {
    jest
      .spyOn(QueryPersistProvider, 'useNetworkStatus')
      .mockReturnValue({ isOnline: false, isOffline: true });
    jest
      .spyOn(QueryPersistProvider, 'isOfflineReadOnlyMode')
      .mockReturnValue(true);

    const tree = await renderWithTheme(<MediaPickerStrip />);

    expect(
      tree.root.findAllByProps({ testID: 'media-picker-offline-banner' })
        .length,
    ).toBeGreaterThan(0);

    const libraryBtn = getButtonNode(tree, 'media-picker-library-btn');
    const cameraBtn = getButtonNode(tree, 'media-picker-camera-btn');

    expect(libraryBtn.props.disabled).toBe(true);
    expect(cameraBtn.props.disabled).toBe(true);
    expect(launchImageLibrary).not.toHaveBeenCalled();
    expect(launchCamera).not.toHaveBeenCalled();

    await act(async () => {
      tree.unmount();
    });
  });

  it('shows ErrorBanner when picker returns an invalid file format (1003)', async () => {
    (launchCamera as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/bad.gif',
          fileName: 'bad.gif',
          type: 'image/gif',
          fileSize: 1024,
        },
      ],
    });

    const tree = await renderWithTheme(<MediaPickerStrip />);
    const cameraBtn = getButtonNode(tree, 'media-picker-camera-btn');

    await act(async () => {
      await cameraBtn.props.onPress();
    });

    const errorBanner = tree.root.findAllByProps({
      testID: 'media-picker-error-banner',
    });
    expect(errorBanner.length).toBeGreaterThan(0);

    await act(async () => {
      tree.unmount();
    });
  });

  it('allows retrying only a failed image via the item Retry button', async () => {
    let failFirst = true;
    const uploadCounts: Record<string, number> = {};

    const customUploader = jest.fn(
      async (input: UploadMediaInput): Promise<MediaAttachment> => {
        uploadCounts[input.fileName] = (uploadCounts[input.fileName] ?? 0) + 1;
        if (input.fileName === 'fail-once.jpg' && failFirst) {
          throw new Error('Lỗi mạng tạm thời');
        }
        return {
          id: `att-${input.fileName}`,
          file_url: `https://cdn.example.com/${input.fileName}`,
        };
      },
    );

    function Harness() {
      const queue = useMediaUploadQueue({
        uploader: customUploader,
        compressor: async uri => uri,
      });
      return <MediaPickerStrip queue={queue} />;
    }

    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///tmp/ok.jpg',
          fileName: 'ok.jpg',
          type: 'image/jpeg',
          fileSize: 1000,
        },
        {
          uri: 'file:///tmp/fail-once.jpg',
          fileName: 'fail-once.jpg',
          type: 'image/jpeg',
          fileSize: 1000,
        },
      ],
    });

    const tree = await renderWithTheme(<Harness />);
    const libraryBtn = getButtonNode(tree, 'media-picker-library-btn');

    await act(async () => {
      await libraryBtn.props.onPress();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    const retryButtons = tree.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('media-item-retry-'),
    );
    const uniqueRetryTestIds = new Set(retryButtons.map(n => n.props.testID));
    // Only the failed image should render a Retry button
    expect(uniqueRetryTestIds.size).toBe(1);

    failFirst = false;
    await act(async () => {
      retryButtons[0].props.onPress();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(uploadCounts['ok.jpg']).toBe(1);
    expect(uploadCounts['fail-once.jpg']).toBe(2);

    await act(async () => {
      tree.unmount();
    });
  });

  it('accepts iOS image/jpg asset without fileSize and passes iOS-compatible picker options', async () => {
    const onAttachmentsChange = jest.fn();
    (launchImageLibrary as jest.Mock).mockResolvedValueOnce({
      didCancel: false,
      assets: [
        {
          uri: 'file:///private/var/mobile/tmp/E1A2B3.jpg',
          fileName: 'E1A2B3.jpg',
          type: 'image/jpg',
        },
      ],
    });

    const tree = await renderWithTheme(
      <MediaPickerStrip onAttachmentsChange={onAttachmentsChange} />,
    );

    const libraryBtn = getButtonNode(tree, 'media-picker-library-btn');
    await act(async () => {
      await libraryBtn.props.onPress();
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(launchImageLibrary).toHaveBeenCalledWith(
      expect.objectContaining({
        mediaType: 'photo',
        assetRepresentationMode: 'compatible',
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 0.8,
      }),
    );
    expect(onAttachmentsChange).toHaveBeenCalled();
    const lastCallArgs = onAttachmentsChange.mock.calls[
      onAttachmentsChange.mock.calls.length - 1
    ][0] as MediaAttachment[];
    expect(lastCallArgs).toHaveLength(1);

    await act(async () => {
      tree.unmount();
    });
  });
});
