import {
  PROMS_SCORE_BOUNDS,
  type PromsLocalScores,
  type PromsScaleKey,
} from '../../../contracts/doctorClinicalV3.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';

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
      `Điểm ${scale} phải nằm trong khoảng ${min}–${max} (nhận được ${String(value)}).`,
    );
  }
  return value;
}

/**
 * Local MMKV adapter for UCT / AECT / DLQI / CU-Q2oL scores
 * until Backend PromsResult endpoints are available.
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
    dlqi?: number | null;
    cuQ2ol?: number | null;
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
      dlqi: dlqi !== undefined ? dlqi : existing?.dlqi ?? null,
      cuQ2ol: cuQ2ol !== undefined ? cuQ2ol : existing?.cuQ2ol ?? null,
      source: 'local_adapter',
      updatedAt: new Date().toISOString(),
    };

    getMedicalMmkv().set(
      buildPromsKey(input.medicalRecordId, input.examId),
      JSON.stringify(record),
    );
    return record;
  },

  clearScores(medicalRecordId: string, examId?: string | null): void {
    getMedicalMmkv().remove(buildPromsKey(medicalRecordId, examId));
  },
};
