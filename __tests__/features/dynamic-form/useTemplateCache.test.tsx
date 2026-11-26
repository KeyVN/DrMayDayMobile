import React from 'react';
import { Text } from 'react-native';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { resetDynamicFormMocks } from '../../../src/features/dynamic-form/api/templateMock';
import { templateRepository } from '../../../src/features/dynamic-form/api/templateRepository';
import { TemplatePickerView } from '../../../src/features/dynamic-form/components/TemplatePickerView';
import {
  clearTemplateMmkvCache,
  readTemplateFromMmkvCache,
  saveTemplatesListToMmkvCache,
  useTemplateCache,
} from '../../../src/features/dynamic-form/hooks/useTemplateCache';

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

function CacheProbe({ templateId }: { templateId: string }) {
  const { template, isLoading, isError, isFromCache, isOffline } =
    useTemplateCache(templateId);

  return (
    <Text testID="cache-probe">
      {JSON.stringify({
        name: template?.name ?? null,
        isLoading,
        isError,
        isFromCache,
        isOffline,
      })}
    </Text>
  );
}

describe('useTemplateCache & TemplatePickerView (ADR-0004)', () => {
  beforeEach(() => {
    onlineManager.setOnline(true);
    clearMedicalCache();
    clearTemplateMmkvCache();
    resetDynamicFormMocks();
    jest.restoreAllMocks();
  });

  afterEach(() => {
    clearMedicalCache();
    onlineManager.setOnline(true);
  });

  it('fetches online, persists to encrypted MMKV, and reads back when offline (AC4)', async () => {
    const client1 = createTestQueryClient();
    const screen1 = await render(
      <QueryClientProvider client={client1}>
        <ThemeProvider>
          <CacheProbe templateId="tmpl-urticaria-v1" />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      const text = screen1.getByTestId('cache-probe').props.children;
      const parsed = JSON.parse(text);
      expect(parsed.name).toBe('Phiếu khám Mề đay mãn tính');
      expect(parsed.isOffline).toBe(false);
    });

    expect(readTemplateFromMmkvCache('tmpl-urticaria-v1')?.id).toBe(
      'tmpl-urticaria-v1',
    );
    await screen1.unmount();

    // Now go offline with a fresh QueryClient (no in-memory query cache)
    onlineManager.setOnline(false);
    const getSpy = jest.spyOn(templateRepository, 'getTemplateById');

    const client2 = createTestQueryClient();
    const screen2 = await render(
      <QueryClientProvider client={client2}>
        <ThemeProvider>
          <CacheProbe templateId="tmpl-urticaria-v1" />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      const text = screen2.getByTestId('cache-probe').props.children;
      const parsed = JSON.parse(text);
      expect(parsed.name).toBe('Phiếu khám Mề đay mãn tính');
      expect(parsed.isOffline).toBe(true);
      expect(parsed.isFromCache).toBe(true);
      expect(parsed.isError).toBe(false);
    });
    expect(getSpy).not.toHaveBeenCalled();
    await screen2.unmount();
  });

  it('renders TemplatePickerView and allows selecting an active template', async () => {
    const onSelect = jest.fn();
    const client = createTestQueryClient();

    const tpl = await templateRepository.getTemplateById('tmpl-urticaria-v1');
    saveTemplatesListToMmkvCache([tpl]);

    const screen = await render(
      <QueryClientProvider client={client}>
        <ThemeProvider>
          <TemplatePickerView
            selectedTemplateId="tmpl-urticaria-v1"
            onSelectTemplate={onSelect}
          />
        </ThemeProvider>
      </QueryClientProvider>,
    );

    const option = await screen.findByTestId(
      'template-option-tmpl-urticaria-v1',
    );
    await fireEvent.press(option);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'tmpl-urticaria-v1' }),
    );
    await screen.unmount();
  });
});
