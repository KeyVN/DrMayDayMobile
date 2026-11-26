import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import type { Template } from '../../../contracts/template.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { templateRepository, templateSchema } from '../api/templateRepository';

const TEMPLATE_CACHE_PREFIX = 'dynamic-form:template:';
const TEMPLATE_LIST_CACHE_KEY = 'dynamic-form:templates';

export const DYNAMIC_FORM_QUERY_KEYS = {
  all: ['dynamic-form'] as const,
  templates: () => ['dynamic-form', 'templates'] as const,
  template: (templateId: string) =>
    ['dynamic-form', 'template', templateId] as const,
};

function getTemplateCacheKey(templateId: string): string {
  return `${TEMPLATE_CACHE_PREFIX}${templateId}`;
}

export function saveTemplateToMmkvCache(template: Template): void {
  getMedicalMmkv().set(
    getTemplateCacheKey(template.id),
    JSON.stringify(template),
  );
}

export function readTemplateFromMmkvCache(
  templateId: string,
): Template | undefined {
  const raw = getMedicalMmkv().getString(getTemplateCacheKey(templateId));
  if (!raw) {
    return undefined;
  }
  try {
    return templateSchema.parse(JSON.parse(raw));
  } catch {
    getMedicalMmkv().remove(getTemplateCacheKey(templateId));
    return undefined;
  }
}

export function saveTemplatesListToMmkvCache(templates: Template[]): void {
  getMedicalMmkv().set(TEMPLATE_LIST_CACHE_KEY, JSON.stringify(templates));
  for (const template of templates) {
    saveTemplateToMmkvCache(template);
  }
}

export function readTemplatesListFromMmkvCache(): Template[] | undefined {
  const raw = getMedicalMmkv().getString(TEMPLATE_LIST_CACHE_KEY);
  if (!raw) {
    return undefined;
  }
  try {
    return z.array(templateSchema).parse(JSON.parse(raw));
  } catch {
    getMedicalMmkv().remove(TEMPLATE_LIST_CACHE_KEY);
    return undefined;
  }
}

export function clearTemplateMmkvCache(templateId?: string): void {
  const mmkv = getMedicalMmkv();
  if (templateId) {
    mmkv.remove(getTemplateCacheKey(templateId));
    return;
  }
  mmkv.remove(TEMPLATE_LIST_CACHE_KEY);
  for (const key of mmkv.getAllKeys()) {
    if (key.startsWith(TEMPLATE_CACHE_PREFIX)) {
      mmkv.remove(key);
    }
  }
}

export interface UseTemplateCacheResult {
  template: Template | undefined;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isOffline: boolean;
  isFromCache: boolean;
  refetch: () => Promise<unknown>;
}

/**
 * Fetches a 4-tier `Template` and persists it into encrypted MMKV (ADR-0004).
 * When offline, reads directly from MMKV cache so forms open immediately (< 500ms).
 */
export function useTemplateCache(templateId: string): UseTemplateCacheResult {
  const { isOffline } = useNetworkStatus();
  const cachedTemplate = templateId
    ? readTemplateFromMmkvCache(templateId)
    : undefined;

  const query = useQuery<Template, Error>({
    queryKey: DYNAMIC_FORM_QUERY_KEYS.template(templateId),
    enabled: Boolean(templateId) && (!isOffline || !cachedTemplate),
    initialData: cachedTemplate,
    queryFn: async () => {
      if (isOffline) {
        const offlineCached = readTemplateFromMmkvCache(templateId);
        if (offlineCached) {
          return offlineCached;
        }
        throw new Error(
          'Đang ngoại tuyến và chưa có bản lưu mẫu phiếu khám này.',
        );
      }
      const fetched = await templateRepository.getTemplateById(templateId);
      saveTemplateToMmkvCache(fetched);
      return fetched;
    },
  });

  const resolvedTemplate = query.data ?? cachedTemplate;
  const isFromCache = Boolean(
    isOffline && resolvedTemplate && !query.isFetchedAfterMount,
  );

  return {
    template: resolvedTemplate,
    isLoading: !resolvedTemplate && query.isLoading,
    isError: !resolvedTemplate && query.isError,
    error: query.error ?? null,
    isOffline,
    isFromCache,
    refetch: query.refetch,
  };
}

export interface UseTemplateListCacheResult {
  templates: Template[];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  isOffline: boolean;
  isFromCache: boolean;
  refetch: () => Promise<unknown>;
}

/**
 * Fetches active templates list and caches both the list and individual templates in MMKV.
 */
export function useTemplateListCache(): UseTemplateListCacheResult {
  const { isOffline } = useNetworkStatus();
  const cachedList = readTemplatesListFromMmkvCache();

  const query = useQuery<Template[], Error>({
    queryKey: DYNAMIC_FORM_QUERY_KEYS.templates(),
    enabled: !isOffline || !cachedList,
    initialData: cachedList,
    queryFn: async () => {
      if (isOffline) {
        const offlineList = readTemplatesListFromMmkvCache();
        if (offlineList) {
          return offlineList;
        }
        throw new Error(
          'Đang ngoại tuyến và chưa có danh sách mẫu phiếu khám đã lưu.',
        );
      }
      const fetched = await templateRepository.getTemplates();
      const activeOnly = fetched.filter(item => item.is_active !== false);
      saveTemplatesListToMmkvCache(activeOnly);
      return activeOnly;
    },
  });

  const resolvedList = query.data ?? cachedList ?? [];
  const isFromCache = Boolean(
    isOffline && cachedList && !query.isFetchedAfterMount,
  );

  return {
    templates: resolvedList,
    isLoading: !cachedList && query.isLoading,
    isError: !cachedList && query.isError,
    error: query.error ?? null,
    isOffline,
    isFromCache,
    refetch: query.refetch,
  };
}
