import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { QueryClientContext, type QueryClient } from '@tanstack/react-query';
import type {
  AddVitalSignsPayload,
  ClinicalDraftRecord,
  ClinicalPendingSyncOp,
  CreateStimulationTestResultsPayload,
  MedicalRecordAdministrativeUpdatePayload,
  UpdateExamPayload,
  UpsertAcuteDiagnosisPayload,
  UpsertAcuteExamFindingsPayload,
  UpsertAllergyContextPayload,
  UpsertChronicDiagnosisPayload,
  UpsertChronicExamFindingsPayload,
  UpsertInfectionStatusPayload,
  UpsertLabResultsPayload,
  UpsertPreviousEpisodesPayload,
  UpsertPromsPayload,
  UpsertSelfHistoryPayload,
  UpsertStimulationTestSessionPayload,
} from '../../../contracts/doctorClinicalV3.contract';
import { ApiError } from '../../../core/api/apiClient';
import { isNotFoundApiError } from '../../../core/api/errorCodes';
import {
  isOfflineReadOnlyMode,
  useNetworkStatus,
} from '../../../core/storage/QueryPersistProvider';
import { DOCTOR_CASE_QUERY_KEYS } from '../../doctor/api/doctorCaseDetailRepository';
import {
  createStimulationTestResults,
  getStimulationTestSession,
  upsertLabResults,
  upsertStimulationTestSession,
} from '../api/clinicalCatalogRepository';
import {
  addVitalSigns,
  createExam,
  DOCTOR_CLINICAL_QUERY_KEYS,
  getDoctorClinicalErrorMessage,
  getExamsByRecord,
  updateExam,
  updateMedicalRecordAdministrative,
  upsertAcuteDiagnosis,
  upsertAcuteExamFindings,
  upsertAllergyContext,
  upsertChronicDiagnosis,
  upsertChronicExamFindings,
  upsertExamProms,
  upsertInfectionStatus,
  upsertPreviousEpisodes,
  upsertSelfHistory,
} from '../api/examRepository';
import { clinicalDraftStore } from './clinicalDraftStore';
import { promsLocalAdapter } from './promsLocalAdapter';

export type ClinicalDraftSyncStatus =
  | 'synced'
  | 'partial'
  | 'error'
  | 'skipped';

export interface ClinicalDraftSyncResult {
  status: ClinicalDraftSyncStatus;
  syncedCount: number;
  remainingCount: number;
  errorMessage?: string | null;
}

export interface SyncClinicalDraftOptions {
  examId?: string | null;
  queryClient?: QueryClient;
}

export interface UseClinicalDraftSyncOptions {
  medicalRecordId?: string;
  examId?: string | null;
  disabled?: boolean;
  onSyncSuccess?: (result: ClinicalDraftSyncResult) => void;
}

export interface UseClinicalDraftSyncReturn {
  draft: ClinicalDraftRecord | null;
  isSyncing: boolean;
  pendingCount: number;
  syncFeedback: string | null;
  triggerSync: () => Promise<ClinicalDraftSyncResult>;
}

const inFlightSyncs = new Map<string, Promise<ClinicalDraftSyncResult>>();

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function synthesizeLegacyOps(
  draft: ClinicalDraftRecord,
): ClinicalPendingSyncOp[] {
  const sections = draft.sections ?? {};
  const ops: ClinicalPendingSyncOp[] = [];
  const queuedAt = draft.lastSavedAt || new Date().toISOString();

  const group1 = sections.group1_storage;
  if (isPlainRecord(group1) && group1.serum_sample_collected !== undefined) {
    ops.push({
      opKey: 'legacy:group1_storage',
      type: 'update_exam',
      payload: {
        serum_sample_collected: group1.serum_sample_collected,
      },
      examId: null,
      queuedAt,
    });
  }

  const group2 = sections.group2_orientation;
  if (isPlainRecord(group2)) {
    if (group2.onset_duration_weeks !== undefined) {
      ops.push({
        opKey: 'legacy:group2_orientation:admin',
        type: 'update_record_admin',
        payload: {
          onset_duration_weeks: group2.onset_duration_weeks,
        },
        examId: null,
        queuedAt,
      });
    }
    if (group2.disease_course_manifestation !== undefined) {
      ops.push({
        opKey: 'legacy:group2_orientation:chronic_diagnosis',
        type: 'upsert_chronic_diagnosis',
        payload: {
          disease_course_manifestation: group2.disease_course_manifestation,
        },
        examId: null,
        queuedAt,
      });
    }
  }

  const followUp = sections.followUp;
  if (isPlainRecord(followUp)) {
    const examId =
      typeof followUp.examId === 'string' && followUp.examId.trim().length > 0
        ? followUp.examId
        : null;
    const payload: Record<string, unknown> = {};
    for (const key of [
      'follow_up_date',
      'visit_summary',
      'next_visit_plan',
      'instructions',
    ]) {
      if (Object.prototype.hasOwnProperty.call(followUp, key)) {
        payload[key] = followUp[key];
      }
    }
    if (Object.keys(payload).length > 0) {
      ops.push({
        opKey: 'legacy:followUp',
        type: 'update_exam',
        payload,
        examId,
        queuedAt,
      });
    }
  }

  const diagnosis = sections.diagnosis;
  if (isPlainRecord(diagnosis)) {
    const recordType = diagnosis.record_type;
    const rest: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(diagnosis)) {
      if (key !== 'record_type' && key !== 'record_id') {
        rest[key] = value;
      }
    }
    if (Object.keys(rest).length > 0) {
      const isAcute =
        recordType === 'CAP' ||
        rest.diagnosed_anaphylactic_shock !== undefined ||
        rest.diagnosed_anaphylaxis !== undefined ||
        rest.diagnosed_severe_acute_urticaria !== undefined ||
        rest.diagnosed_common_acute_urticaria !== undefined ||
        rest.hospitalized !== undefined ||
        rest.suspected_trigger_group !== undefined;
      const isChronic =
        recordType === 'MAN' ||
        rest.primary_diagnosis !== undefined ||
        rest.csu_subtype !== undefined ||
        rest.disease_course_manifestation !== undefined ||
        rest.dermographism !== undefined;

      if (isAcute) {
        ops.push({
          opKey: 'legacy:diagnosis:acute',
          type: 'upsert_acute_diagnosis',
          payload: rest,
          examId: null,
          queuedAt,
        });
      } else if (isChronic) {
        ops.push({
          opKey: 'legacy:diagnosis:chronic',
          type: 'upsert_chronic_diagnosis',
          payload: rest,
          examId: null,
          queuedAt,
        });
      }
    }
  }

  return ops;
}

async function runSyncClinicalDraft(
  medicalRecordId: string,
  options?: SyncClinicalDraftOptions,
): Promise<ClinicalDraftSyncResult> {
  const draft = clinicalDraftStore.getDraft(medicalRecordId);
  if (!draft) {
    return {
      status: 'skipped',
      syncedCount: 0,
      remainingCount: 0,
    };
  }

  const queuedOps = [...(draft.pendingOps ?? [])];
  if (isOfflineReadOnlyMode()) {
    return {
      status: 'skipped',
      syncedCount: 0,
      remainingCount: queuedOps.length,
    };
  }

  let ops = queuedOps;
  let usingLegacyFallback = false;

  if (ops.length === 0) {
    if (draft.syncState === 'synced') {
      return {
        status: 'skipped',
        syncedCount: 0,
        remainingCount: 0,
      };
    }
    const synthesized = synthesizeLegacyOps(draft);
    if (synthesized.length === 0) {
      return {
        status: 'skipped',
        syncedCount: 0,
        remainingCount: 0,
        errorMessage: 'Mở từng mục đã sửa để lưu lại lên máy chủ.',
      };
    }
    ops = synthesized;
    usingLegacyFallback = true;
  }

  let cachedExamId: string | null =
    options?.examId && options.examId.trim().length > 0 ? options.examId : null;

  const resolveExamId = async (opExamId?: string | null): Promise<string> => {
    if (opExamId && opExamId.trim().length > 0) {
      cachedExamId = opExamId;
      return opExamId;
    }
    if (cachedExamId) {
      return cachedExamId;
    }
    const exams = await getExamsByRecord(medicalRecordId);
    if (exams.length > 0) {
      const latest = [...exams].sort(
        (a, b) => (b.visit_number ?? 0) - (a.visit_number ?? 0),
      )[0];
      cachedExamId = latest.exam_id;
      return latest.exam_id;
    }
    const created = await createExam({ record_id: medicalRecordId });
    cachedExamId = created.exam_id;
    return created.exam_id;
  };

  let syncedCount = 0;
  let lastErrorMessage: string | null = null;

  for (const op of ops) {
    if (isOfflineReadOnlyMode()) {
      const offlineMsg =
        'Mất kết nối mạng hoặc quá thời gian chờ. Thay đổi cục bộ được giữ trong bản nháp.';
      lastErrorMessage = offlineMsg;
      clinicalDraftStore.markDraftSyncError(medicalRecordId, offlineMsg);
      break;
    }

    try {
      switch (op.type) {
        case 'update_exam': {
          const examId = await resolveExamId(op.examId);
          await updateExam(examId, op.payload as UpdateExamPayload);
          break;
        }
        case 'update_record_admin': {
          await updateMedicalRecordAdministrative(
            medicalRecordId,
            op.payload as MedicalRecordAdministrativeUpdatePayload,
          );
          break;
        }
        case 'upsert_chronic_diagnosis': {
          await upsertChronicDiagnosis({
            ...(op.payload as Omit<UpsertChronicDiagnosisPayload, 'record_id'>),
            record_id: medicalRecordId,
          });
          break;
        }
        case 'upsert_acute_diagnosis': {
          await upsertAcuteDiagnosis({
            ...(op.payload as Omit<UpsertAcuteDiagnosisPayload, 'record_id'>),
            record_id: medicalRecordId,
          });
          break;
        }
        case 'upsert_chronic_findings': {
          const examId = await resolveExamId(op.examId);
          await upsertChronicExamFindings({
            ...(op.payload as Omit<
              UpsertChronicExamFindingsPayload,
              'exam_id'
            >),
            exam_id: examId,
          });
          break;
        }
        case 'upsert_acute_findings': {
          const examId = await resolveExamId(op.examId);
          await upsertAcuteExamFindings({
            ...(op.payload as Omit<UpsertAcuteExamFindingsPayload, 'exam_id'>),
            exam_id: examId,
          });
          break;
        }
        case 'add_vital_signs': {
          const examId = await resolveExamId(op.examId);
          await addVitalSigns({
            ...(op.payload as Omit<AddVitalSignsPayload, 'exam_id'>),
            exam_id: examId,
          });
          break;
        }
        case 'upsert_self_history': {
          await upsertSelfHistory({
            ...(op.payload as Omit<UpsertSelfHistoryPayload, 'record_id'>),
            record_id: medicalRecordId,
          });
          break;
        }
        case 'upsert_allergy_context': {
          await upsertAllergyContext({
            ...(op.payload as Omit<UpsertAllergyContextPayload, 'record_id'>),
            record_id: medicalRecordId,
          });
          break;
        }
        case 'upsert_previous_episodes': {
          await upsertPreviousEpisodes({
            ...(op.payload as Omit<UpsertPreviousEpisodesPayload, 'record_id'>),
            record_id: medicalRecordId,
          });
          break;
        }
        case 'upsert_infection_status': {
          const draftRecordType =
            (
              draft.sections?.diagnosis as
                | { record_type?: 'CAP' | 'MAN' }
                | undefined
            )?.record_type ??
            (draft.sections?.hub as { recordType?: 'CAP' | 'MAN' } | undefined)
              ?.recordType;
          if (draftRecordType === 'MAN') {
            break;
          }
          await upsertInfectionStatus(
            {
              ...(op.payload as Omit<
                UpsertInfectionStatusPayload,
                'record_id'
              >),
              record_id: medicalRecordId,
            },
            { recordType: draftRecordType },
          );
          break;
        }
        case 'upsert_lab_results': {
          const examId = await resolveExamId(op.examId);
          await upsertLabResults({
            ...(op.payload as Omit<
              UpsertLabResultsPayload,
              'record_id' | 'phien_kham_id'
            >),
            record_id: medicalRecordId,
            phien_kham_id: examId,
          });
          break;
        }
        case 'upsert_stimulation_session': {
          const examId = await resolveExamId(op.examId);
          await upsertStimulationTestSession(
            medicalRecordId,
            examId,
            op.payload as UpsertStimulationTestSessionPayload,
          );
          break;
        }
        case 'create_stimulation_results': {
          const examId = await resolveExamId(op.examId);
          try {
            await getStimulationTestSession(medicalRecordId, examId);
          } catch (sessionErr) {
            if (isNotFoundApiError(sessionErr)) {
              await upsertStimulationTestSession(medicalRecordId, examId, {});
            } else {
              throw sessionErr;
            }
          }
          await createStimulationTestResults(
            medicalRecordId,
            examId,
            op.payload as unknown as CreateStimulationTestResultsPayload,
          );
          break;
        }
        case 'upsert_proms': {
          const examId = await resolveExamId(op.examId);
          const savedProms = await upsertExamProms(
            examId,
            op.payload as UpsertPromsPayload,
          );
          promsLocalAdapter.fromBackendResult(medicalRecordId, savedProms, {
            force: true,
          });
          break;
        }
      }

      syncedCount += 1;
      if (!usingLegacyFallback) {
        clinicalDraftStore.removePendingOp(medicalRecordId, op.opKey);
      }
    } catch (error) {
      const errorMessage = getDoctorClinicalErrorMessage(error);
      lastErrorMessage = errorMessage;
      clinicalDraftStore.markDraftSyncError(medicalRecordId, errorMessage);
      if (
        error instanceof ApiError &&
        (error.code === '1003' ||
          error.code === '1005' ||
          error.status === 403 ||
          error.status === 409)
      ) {
        break;
      }
    }
  }

  const remainingCount = usingLegacyFallback
    ? ops.length - syncedCount
    : clinicalDraftStore.getPendingOps(medicalRecordId).length;

  if (syncedCount > 0 && options?.queryClient) {
    const invalidations: Array<Promise<void>> = [
      options.queryClient.invalidateQueries({
        queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord(medicalRecordId),
      }),
      options.queryClient.invalidateQueries({
        queryKey: DOCTOR_CASE_QUERY_KEYS.detail(medicalRecordId),
      }),
    ];
    if (cachedExamId) {
      invalidations.push(
        options.queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examDetail(cachedExamId),
        }),
        options.queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.examProms(cachedExamId),
        }),
        options.queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.vitalSigns(cachedExamId),
        }),
        options.queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.labResults(cachedExamId),
        }),
        options.queryClient.invalidateQueries({
          queryKey: DOCTOR_CLINICAL_QUERY_KEYS.stimulationSession(
            medicalRecordId,
            cachedExamId,
          ),
        }),
      );
    }
    await Promise.allSettled(invalidations);
  }

  if (remainingCount === 0 && syncedCount > 0 && !lastErrorMessage) {
    clinicalDraftStore.markDraftSynced(medicalRecordId);
    return {
      status: 'synced',
      syncedCount,
      remainingCount: 0,
    };
  }

  if (lastErrorMessage) {
    clinicalDraftStore.markDraftSyncError(medicalRecordId, lastErrorMessage);
    return {
      status: syncedCount > 0 ? 'partial' : 'error',
      syncedCount,
      remainingCount,
      errorMessage: lastErrorMessage,
    };
  }

  return {
    status: 'skipped',
    syncedCount,
    remainingCount,
  };
}

export function syncClinicalDraft(
  medicalRecordId: string,
  options?: SyncClinicalDraftOptions,
): Promise<ClinicalDraftSyncResult> {
  const existing = inFlightSyncs.get(medicalRecordId);
  if (existing) {
    return existing;
  }
  const promise = runSyncClinicalDraft(medicalRecordId, options).finally(() => {
    inFlightSyncs.delete(medicalRecordId);
  });
  inFlightSyncs.set(medicalRecordId, promise);
  return promise;
}

export function useClinicalDraftSync({
  medicalRecordId,
  examId,
  disabled = false,
  onSyncSuccess,
}: UseClinicalDraftSyncOptions): UseClinicalDraftSyncReturn {
  const { isOffline } = useNetworkStatus();
  const queryClient = useContext(QueryClientContext);

  const [draft, setDraft] = useState<ClinicalDraftRecord | null>(() =>
    medicalRecordId ? clinicalDraftStore.getDraft(medicalRecordId) : null,
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const isMountedRef = useRef(true);
  const wasOfflineRef = useRef(isOffline);
  const onSyncSuccessRef = useRef(onSyncSuccess);
  onSyncSuccessRef.current = onSyncSuccess;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!medicalRecordId) {
      setDraft(null);
      return undefined;
    }
    setDraft(clinicalDraftStore.getDraft(medicalRecordId));
    return clinicalDraftStore.subscribe(changedId => {
      if (changedId === medicalRecordId && isMountedRef.current) {
        setDraft(clinicalDraftStore.getDraft(medicalRecordId));
      }
    });
  }, [medicalRecordId]);

  const triggerSync =
    useCallback(async (): Promise<ClinicalDraftSyncResult> => {
      if (!medicalRecordId || disabled) {
        return {
          status: 'skipped',
          syncedCount: 0,
          remainingCount: 0,
        };
      }

      if (isMountedRef.current) {
        setIsSyncing(true);
        setSyncFeedback(null);
      }

      try {
        const result = await syncClinicalDraft(medicalRecordId, {
          examId,
          queryClient,
        });

        if (isMountedRef.current) {
          setDraft(clinicalDraftStore.getDraft(medicalRecordId));
          if (result.status === 'synced') {
            setSyncFeedback(
              `Đã đồng bộ ${result.syncedCount} thay đổi lên máy chủ.`,
            );
          } else if (result.status === 'partial') {
            setSyncFeedback(
              `Đã đồng bộ ${result.syncedCount} mục, còn ${result.remainingCount} mục lỗi.`,
            );
          } else if (result.errorMessage) {
            setSyncFeedback(result.errorMessage);
          }
        }

        if (result.syncedCount > 0) {
          onSyncSuccessRef.current?.(result);
        }

        return result;
      } finally {
        if (isMountedRef.current) {
          setIsSyncing(false);
        }
      }
    }, [medicalRecordId, examId, disabled, queryClient]);

  useEffect(() => {
    const wasOffline = wasOfflineRef.current;
    wasOfflineRef.current = isOffline;

    if (!wasOffline || isOffline || disabled || !medicalRecordId) {
      return;
    }

    const pendingOps = clinicalDraftStore.getPendingOps(medicalRecordId);
    if (pendingOps.length > 0) {
      triggerSync().catch(() => {});
    }
  }, [isOffline, disabled, medicalRecordId, triggerSync]);

  const pendingCount = draft?.pendingOps?.length ?? 0;

  return {
    draft,
    isSyncing,
    pendingCount,
    syncFeedback,
    triggerSync,
  };
}
