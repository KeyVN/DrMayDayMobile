import { useContext } from 'react';
import { QueryClientContext, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import type {
  LabRequestRecord,
  PrescriptionRecord,
} from '../../../contracts/clinical.contract';
import type {
  MedicalRecordDetail,
  MedicalRecordStatus,
  MedicalRecordSummary,
} from '../../../contracts/medicalRecord.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';
import {
  queryClient as defaultQueryClient,
  useNetworkStatus,
} from '../../../core/storage/QueryPersistProvider';
import {
  medicalRecordDetailSchema,
  medicalRecordSummarySchema,
  patientLabRequestRecordSchema,
  patientPrescriptionRecordSchema,
  patientRecordRepository,
} from '../api/patientRecordRepository';

const MY_RECORDS_CACHE_KEY = 'medical-record:my-records';
const RECORD_DETAIL_PREFIX = 'medical-record:detail:';
const LAB_REQUESTS_PREFIX = 'medical-record:lab-requests:';
const PRESCRIPTIONS_PREFIX = 'medical-record:prescriptions:';

export const PATIENT_RECORD_QUERY_KEYS = {
  all: ['patient-record'] as const,
  classifyQuestions: () => ['patient-record', 'classify-questions'] as const,
  myRecords: (status?: MedicalRecordStatus) =>
    ['patient-record', 'my-records', status ?? 'all'] as const,
  detail: (medicalRecordId: string) =>
    ['patient-record', 'detail', medicalRecordId] as const,
  labRequests: (medicalRecordId: string) =>
    ['patient-record', 'lab-requests', medicalRecordId] as const,
  prescriptions: (medicalRecordId: string) =>
    ['patient-record', 'prescriptions', medicalRecordId] as const,
};

function getDetailCacheKey(medicalRecordId: string): string {
  return `${RECORD_DETAIL_PREFIX}${medicalRecordId}`;
}

function getLabRequestsCacheKey(medicalRecordId: string): string {
  return `${LAB_REQUESTS_PREFIX}${medicalRecordId}`;
}

function getPrescriptionsCacheKey(medicalRecordId: string): string {
  return `${PRESCRIPTIONS_PREFIX}${medicalRecordId}`;
}

export function saveMyRecordsToMmkvCache(records: MedicalRecordSummary[]): void {
  getMedicalMmkv().set(MY_RECORDS_CACHE_KEY, JSON.stringify(records));
}

export function readMyRecordsFromMmkvCache(
  status?: MedicalRecordStatus,
): MedicalRecordSummary[] | undefined {
  const raw = getMedicalMmkv().getString(MY_RECORDS_CACHE_KEY);
  if (!raw) {
    return undefined;
  }
  try {
    const parsed = z.array(medicalRecordSummarySchema).parse(JSON.parse(raw));
    return status ? parsed.filter(item => item.status === status) : parsed;
  } catch {
    getMedicalMmkv().remove(MY_RECORDS_CACHE_KEY);
    return undefined;
  }
}

export function saveRecordDetailToMmkvCache(detail: MedicalRecordDetail): void {
  getMedicalMmkv().set(getDetailCacheKey(detail.id), JSON.stringify(detail));
}

export function readRecordDetailFromMmkvCache(
  medicalRecordId: string,
): MedicalRecordDetail | undefined {
  const raw = getMedicalMmkv().getString(getDetailCacheKey(medicalRecordId));
  if (!raw) {
    return undefined;
  }
  try {
    return medicalRecordDetailSchema.parse(JSON.parse(raw));
  } catch {
    getMedicalMmkv().remove(getDetailCacheKey(medicalRecordId));
    return undefined;
  }
}

export function saveLabRequestsToMmkvCache(
  medicalRecordId: string,
  records: LabRequestRecord[],
): void {
  getMedicalMmkv().set(
    getLabRequestsCacheKey(medicalRecordId),
    JSON.stringify(records),
  );
}

export function readLabRequestsFromMmkvCache(
  medicalRecordId: string,
): LabRequestRecord[] | undefined {
  const raw = getMedicalMmkv().getString(
    getLabRequestsCacheKey(medicalRecordId),
  );
  if (!raw) {
    return undefined;
  }
  try {
    return z.array(patientLabRequestRecordSchema).parse(JSON.parse(raw));
  } catch {
    getMedicalMmkv().remove(getLabRequestsCacheKey(medicalRecordId));
    return undefined;
  }
}

export function savePrescriptionsToMmkvCache(
  medicalRecordId: string,
  records: PrescriptionRecord[],
): void {
  getMedicalMmkv().set(
    getPrescriptionsCacheKey(medicalRecordId),
    JSON.stringify(records),
  );
}

export function readPrescriptionsFromMmkvCache(
  medicalRecordId: string,
): PrescriptionRecord[] | undefined {
  const raw = getMedicalMmkv().getString(
    getPrescriptionsCacheKey(medicalRecordId),
  );
  if (!raw) {
    return undefined;
  }
  try {
    return z.array(patientPrescriptionRecordSchema).parse(JSON.parse(raw));
  } catch {
    getMedicalMmkv().remove(getPrescriptionsCacheKey(medicalRecordId));
    return undefined;
  }
}

export function clearPatientRecordMmkvCache(): void {
  const mmkv = getMedicalMmkv();
  mmkv.remove(MY_RECORDS_CACHE_KEY);
  for (const key of mmkv.getAllKeys()) {
    if (
      key.startsWith(RECORD_DETAIL_PREFIX) ||
      key.startsWith(LAB_REQUESTS_PREFIX) ||
      key.startsWith(PRESCRIPTIONS_PREFIX)
    ) {
      mmkv.remove(key);
    }
  }
}

export function useMedicalRecordHistoryCache(status?: MedicalRecordStatus) {
  const { isOffline } = useNetworkStatus();
  const contextClient = useContext(QueryClientContext);
  const cached = readMyRecordsFromMmkvCache(status);

  const query = useQuery<MedicalRecordSummary[], Error>(
    {
      queryKey: PATIENT_RECORD_QUERY_KEYS.myRecords(status),
      enabled: !isOffline || !cached,
      initialData: cached,
      queryFn: async () => {
        if (isOffline) {
          const offlineCached = readMyRecordsFromMmkvCache(status);
          if (offlineCached) {
            return offlineCached;
          }
          throw new Error(
            'Đang ngoại tuyến và chưa có dữ liệu lịch sử bệnh án được lưu.',
          );
        }

        const response = await patientRecordRepository.getMyMedicalRecords(
          status ? { status } : undefined,
        );
        if (!status) {
          saveMyRecordsToMmkvCache(response.items);
        }
        return response.items;
      },
    },
    contextClient ?? defaultQueryClient,
  );

  const records = query.data ?? cached ?? [];
  const isFromCache = Boolean(
    isOffline && cached && !query.isFetchedAfterMount,
  );

  return {
    records,
    isLoading: query.isLoading && !cached,
    isError: query.isError && !cached,
    error: query.error,
    isOffline,
    isFromCache,
    refetch: query.refetch,
  };
}

export function useMedicalRecordDetailCache(medicalRecordId: string) {
  const { isOffline } = useNetworkStatus();
  const cached = medicalRecordId
    ? readRecordDetailFromMmkvCache(medicalRecordId)
    : undefined;

  const query = useQuery<MedicalRecordDetail, Error>({
    queryKey: PATIENT_RECORD_QUERY_KEYS.detail(medicalRecordId),
    enabled: Boolean(medicalRecordId) && (!isOffline || !cached),
    initialData: cached,
    queryFn: async () => {
      if (isOffline) {
        const offlineCached = readRecordDetailFromMmkvCache(medicalRecordId);
        if (offlineCached) {
          return offlineCached;
        }
        throw new Error(
          'Đang ngoại tuyến và chưa có bản lưu chi tiết bệnh án này.',
        );
      }

      const detail =
        await patientRecordRepository.getMedicalRecordDetail(medicalRecordId);
      saveRecordDetailToMmkvCache(detail);
      return detail;
    },
  });

  const detail = query.data ?? cached;
  const isFromCache = Boolean(
    isOffline && detail && !query.isFetchedAfterMount,
  );

  return {
    detail,
    isLoading: query.isLoading && !detail,
    isError: query.isError && !detail,
    error: query.error,
    isOffline,
    isFromCache,
    refetch: query.refetch,
  };
}

export function usePatientLabRequestsCache(medicalRecordId: string) {
  const { isOffline } = useNetworkStatus();
  const cached = medicalRecordId
    ? readLabRequestsFromMmkvCache(medicalRecordId)
    : undefined;

  const query = useQuery<LabRequestRecord[], Error>({
    queryKey: PATIENT_RECORD_QUERY_KEYS.labRequests(medicalRecordId),
    enabled: Boolean(medicalRecordId) && (!isOffline || !cached),
    initialData: cached,
    queryFn: async () => {
      if (isOffline) {
        const offlineCached = readLabRequestsFromMmkvCache(medicalRecordId);
        if (offlineCached) {
          return offlineCached;
        }
        throw new Error(
          'Đang ngoại tuyến và chưa có bản lưu kết quả xét nghiệm.',
        );
      }

      const records =
        await patientRecordRepository.getLabRequestsByMedicalRecord(
          medicalRecordId,
        );
      saveLabRequestsToMmkvCache(medicalRecordId, records);
      return records;
    },
  });

  const labRequests = query.data ?? cached ?? [];
  return {
    labRequests,
    isLoading: query.isLoading && !cached,
    isError: query.isError && !cached,
    error: query.error,
    isOffline,
    refetch: query.refetch,
  };
}

export function usePatientPrescriptionsCache(medicalRecordId: string) {
  const { isOffline } = useNetworkStatus();
  const cached = medicalRecordId
    ? readPrescriptionsFromMmkvCache(medicalRecordId)
    : undefined;

  const query = useQuery<PrescriptionRecord[], Error>({
    queryKey: PATIENT_RECORD_QUERY_KEYS.prescriptions(medicalRecordId),
    enabled: Boolean(medicalRecordId) && (!isOffline || !cached),
    initialData: cached,
    queryFn: async () => {
      if (isOffline) {
        const offlineCached = readPrescriptionsFromMmkvCache(medicalRecordId);
        if (offlineCached) {
          return offlineCached;
        }
        throw new Error('Đang ngoại tuyến và chưa có bản lưu đơn thuốc.');
      }

      const records =
        await patientRecordRepository.getPrescriptionsByMedicalRecord(
          medicalRecordId,
        );
      savePrescriptionsToMmkvCache(medicalRecordId, records);
      return records;
    },
  });

  const prescriptions = query.data ?? cached ?? [];
  return {
    prescriptions,
    isLoading: query.isLoading && !cached,
    isError: query.isError && !cached,
    error: query.error,
    isOffline,
    refetch: query.refetch,
  };
}
