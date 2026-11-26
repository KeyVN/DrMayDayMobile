import axios from 'axios';
import { AI_PREDICT_TIMEOUT_MS } from '../../../src/core/config/mockConfig';
import {
  AiPredictError,
  aiPredictClient,
  createAiPredictClient,
  parseAiPredictResult,
} from '../../../src/features/ai-predict/api/aiPredictClient';
import {
  configureAiPredictMock,
  getAiPredictMockConfig,
  resetAiPredictMock,
} from '../../../src/features/ai-predict/api/aiPredictMock';

describe('aiPredictClient & aiPredictMock', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetAiPredictMock();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
    resetAiPredictMock();
  });

  it('returns Zod-validated AiPredictResult in mock success mode', async () => {
    configureAiPredictMock({
      scenario: 'success',
      delayMs: 10,
      result: {
        hives_count: 12,
        local_auas: 3,
        annotated_url: 'https://mock.drmayday.local/ai/annotated/test.jpg',
      },
    });

    expect(getAiPredictMockConfig().scenario).toBe('success');

    const result = await aiPredictClient.predict('file:///tmp/lesion-1.jpg');

    expect(result).toEqual({
      hives_count: 12,
      local_auas: 3,
      annotated_url: 'https://mock.drmayday.local/ai/annotated/test.jpg',
    });
  });

  it('aborts request at 5000ms and throws timeout AiPredictError when mock exceeds 5s', async () => {
    jest.useFakeTimers();
    configureAiPredictMock({
      scenario: 'timeout',
      delayMs: AI_PREDICT_TIMEOUT_MS + 1500,
    });

    const pendingPromise = aiPredictClient.predict('file:///tmp/slow.jpg');
    const capturedErrorPromise = pendingPromise.catch(err => err);

    await jest.advanceTimersByTimeAsync(AI_PREDICT_TIMEOUT_MS);

    const err = await capturedErrorPromise;
    expect(err).toBeInstanceOf(AiPredictError);
    expect((err as AiPredictError).kind).toBe('timeout');
  });

  it('throws http AiPredictError on mock HTTP 500', async () => {
    configureAiPredictMock({
      scenario: 'http_500',
      delayMs: 5,
    });

    await expect(
      aiPredictClient.predict('file:///tmp/error500.jpg'),
    ).rejects.toMatchObject({
      name: 'AiPredictError',
      kind: 'http',
      status: 500,
    });
  });

  it('throws network AiPredictError on mock network error', async () => {
    configureAiPredictMock({
      scenario: 'network_error',
      delayMs: 5,
    });

    await expect(
      aiPredictClient.predict('file:///tmp/network.jpg'),
    ).rejects.toMatchObject({
      name: 'AiPredictError',
      kind: 'network',
    });
  });

  it('throws invalid_payload AiPredictError when mock returns malformed data', async () => {
    configureAiPredictMock({
      scenario: 'invalid_payload',
      delayMs: 5,
    });

    await expect(
      aiPredictClient.predict('file:///tmp/malformed.jpg'),
    ).rejects.toMatchObject({
      name: 'AiPredictError',
      kind: 'invalid_payload',
    });
  });

  it('rejects empty imageUri with invalid_payload without making a request', async () => {
    const postSpy = jest.fn();
    const client = createAiPredictClient({
      useMock: () => false,
      axiosInstance: { post: postSpy } as unknown as ReturnType<
        typeof axios.create
      >,
    });

    await expect(client.predict('   ')).rejects.toMatchObject({
      name: 'AiPredictError',
      kind: 'invalid_payload',
    });
    expect(postSpy).not.toHaveBeenCalled();
  });

  it('creates an isolated axios client without internal JWT and posts multipart FormData', async () => {
    const createSpy = jest.spyOn(axios, 'create');
    const mockPost = jest.fn().mockResolvedValue({
      data: {
        hives_count: 8,
        local_auas: 2,
        annotated_url: 'https://ai.example.com/annotated/1.png',
      },
    });
    createSpy.mockReturnValue({
      post: mockPost,
    } as unknown as ReturnType<typeof axios.create>);

    const client = createAiPredictClient({
      useMock: () => false,
      baseURL: 'https://ai.example.com',
    });

    const result = await client.predict('file:///tmp/lesion.png');

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        baseURL: 'https://ai.example.com',
        timeout: AI_PREDICT_TIMEOUT_MS,
        headers: {
          Accept: 'application/json',
        },
      }),
    );
    const createdHeaders = createSpy.mock.calls[0]?.[0]?.headers as Record<
      string,
      string
    >;
    expect(createdHeaders.Authorization).toBeUndefined();

    expect(mockPost).toHaveBeenCalledWith(
      '/predict',
      expect.any(FormData),
      expect.objectContaining({
        timeout: AI_PREDICT_TIMEOUT_MS,
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    );
    expect(result).toEqual({
      hives_count: 8,
      local_auas: 2,
      annotated_url: 'https://ai.example.com/annotated/1.png',
    });
  });

  it('includes X-API-Key only when apiKey is explicitly configured', () => {
    const createSpy = jest.spyOn(axios, 'create');
    createSpy.mockReturnValue({
      post: jest.fn(),
    } as unknown as ReturnType<typeof axios.create>);

    createAiPredictClient({
      useMock: () => false,
      apiKey: 'secret-ai-key',
    });

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        headers: {
          Accept: 'application/json',
          'X-API-Key': 'secret-ai-key',
        },
      }),
    );
  });

  it('classifies HTTP 500, ECONNABORTED timeout, and network errors from axiosInstance', async () => {
    const mockPost = jest.fn();
    const client = createAiPredictClient({
      useMock: () => false,
      axiosInstance: { post: mockPost } as unknown as ReturnType<
        typeof axios.create
      >,
    });

    mockPost.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 500 },
    });
    await expect(client.predict('file:///a.jpg')).rejects.toMatchObject({
      kind: 'http',
      status: 500,
    });

    mockPost.mockRejectedValueOnce({
      isAxiosError: true,
      code: 'ECONNABORTED',
    });
    await expect(client.predict('file:///a.jpg')).rejects.toMatchObject({
      kind: 'timeout',
    });

    mockPost.mockRejectedValueOnce(new Error('Connection refused'));
    await expect(client.predict('file:///a.jpg')).rejects.toMatchObject({
      kind: 'network',
    });
  });

  it('parses both direct payload and { data } envelope and defaults annotated_url to null', () => {
    expect(
      parseAiPredictResult({
        data: { hives_count: 5, local_auas: 1 },
      }),
    ).toEqual({
      hives_count: 5,
      local_auas: 1,
      annotated_url: null,
    });

    expect(() => parseAiPredictResult({ hives_count: -1, local_auas: 2 })).toThrow(
      AiPredictError,
    );
  });
});
