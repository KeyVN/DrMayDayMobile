import {
  PROMS_SCORE_BOUNDS,
  type PromsLocalScores,
  type PromsResultRecord,
  type PromsScaleKey,
} from '../../../contracts/doctorClinicalV3.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';
import { clinicalDraftStore } from './clinicalDraftStore';

const PROMS_KEY_PREFIX = 'doctor-clinical:v3:proms:';

function buildPromsKey(
  medicalRecordId: string,
  examId?: string | null,
): string {
  return `${PROMS_KEY_PREFIX}${medicalRecordId}:${examId ?? 'record'}`;
}

function validateOptionalScore(
  scale: PromsScaleKey,
  value: number | null | undefined,
): number | null | undefined {
  if (value === undefined || value === null) {
    return value;
  }
  const { min, max } = PROMS_SCORE_BOUNDS[scale];
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new Error(
      `Điểm ${scale} phải nằm trong khoảng ${min}–${max} (nhận được ${String(
        value,
      )}).`,
    );
  }
  return value;
}

function hasAnyPromsResultScore(result: PromsResultRecord): boolean {
  return (
    result.uct_score != null ||
    result.aect_score != null ||
    result.act_legacy_score != null ||
    result.dlqi_score != null ||
    result.cu_q2ol_score != null
  );
}

function hasAnyLocalScore(scores: PromsLocalScores): boolean {
  return (
    scores.uct != null ||
    scores.aect != null ||
    scores.actLegacy != null ||
    scores.dlqi != null ||
    scores.cuQ2ol != null
  );
}

/**
 * Local MMKV cache & adapter for UCT / AECT / DLQI / CU-Q2oL scores.
 * Supports backend-authoritative caching (`source: 'backend'`) and offline
 * draft writes (`source: 'local_adapter'`).
 */
export const promsLocalAdapter = {
  validateScore(scale: PromsScaleKey, value: number): number {
    const validated = validateOptionalScore(scale, value);
    return validated as number;
  },

  getScores(
    medicalRecordId: string,
    examId?: string | null,
  ): PromsLocalScores | null {
    const raw = getMedicalMmkv().getString(
      buildPromsKey(medicalRecordId, examId),
    );
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as PromsLocalScores;
    } catch {
      getMedicalMmkv().remove(buildPromsKey(medicalRecordId, examId));
      return null;
    }
  },

  saveScores(input: {
    medicalRecordId: string;
    examId?: string | null;
    uct?: number | null;
    aect?: number | null;
    actLegacy?: number | null;
    dlqi?: number | null;
    cuQ2ol?: number | null;
    source?: 'backend' | 'local_adapter';
    updatedAt?: string | null;
  }): PromsLocalScores {
    const uct = validateOptionalScore('UCT', input.uct);
    const aect = validateOptionalScore('AECT', input.aect);
    const dlqi = validateOptionalScore('DLQI', input.dlqi);
    const cuQ2ol = validateOptionalScore('CU-Q2oL', input.cuQ2ol);

    const existing = this.getScores(input.medicalRecordId, input.examId);
    const record: PromsLocalScores = {
      medicalRecordId: input.medicalRecordId,
      examId: input.examId ?? null,
      uct: uct !== undefined ? uct : existing?.uct ?? null,
      aect: aect !== undefined ? aect : existing?.aect ?? null,
      actLegacy:
        input.actLegacy !== undefined
          ? input.actLegacy
          : existing?.actLegacy ?? null,
      dlqi: dlqi !== undefined ? dlqi : existing?.dlqi ?? null,
      cuQ2ol: cuQ2ol !== undefined ? cuQ2ol : existing?.cuQ2ol ?? null,
      source: input.source ?? 'local_adapter',
      updatedAt: input.updatedAt ?? new Date().toISOString(),
    };

    getMedicalMmkv().set(
      buildPromsKey(input.medicalRecordId, input.examId),
      JSON.stringify(record),
    );
    return record;
  },

  fromBackendResult(
    medicalRecordId: string,
    result: PromsResultRecord,
    options?: { force?: boolean },
  ): PromsLocalScores {
    const existing = this.getScores(medicalRecordId, result.exam_id);
    if (!options?.force && existing) {
      const hasPendingPromsOp = clinicalDraftStore
        .getPendingOps(medicalRecordId)
        .some(
          op =>
            op.type === 'upsert_proms' &&
            (!op.examId || op.examId === result.exam_id),
        );
      if (hasPendingPromsOp) {
        return existing;
      }
      if (
        !hasAnyPromsResultScore(result) &&
        existing.source === 'local_adapter' &&
        hasAnyLocalScore(existing)
      ) {
        return existing;
      }
    }

    return this.saveScores({
      medicalRecordId,
      examId: result.exam_id,
      uct: result.uct_score ?? null,
      aect: result.aect_score ?? null,
      actLegacy: result.act_legacy_score ?? null,
      dlqi: result.dlqi_score ?? null,
      cuQ2ol: result.cu_q2ol_score ?? null,
      source: 'backend',
      updatedAt: result.updated_at ?? new Date().toISOString(),
    });
  },

  syncFromBackend(
    medicalRecordId: string,
    result: PromsResultRecord,
  ): PromsLocalScores {
    return this.fromBackendResult(medicalRecordId, result);
  },

  clearScores(medicalRecordId: string, examId?: string | null): void {
    getMedicalMmkv().remove(buildPromsKey(medicalRecordId, examId));
  },
};
