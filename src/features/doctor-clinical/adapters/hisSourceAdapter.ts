import type {
  ClinicalDataProvenance,
  HisSourceSummary,
  HisSyncStatus,
} from '../../../contracts/doctorClinicalV3.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';

const HIS_KEY_PREFIX = 'doctor-clinical:v3:his:';

export type ProvenanceGroupKey =
  | 'administrative'
  | 'patient_reported'
  | 'system_generated'
  | 'doctor_entered';

export const CLINICAL_PROVENANCE_MAP: Record<
  ProvenanceGroupKey,
  ClinicalDataProvenance
> = {
  administrative: {
    source: 'HIS',
    label: 'HIS',
    readOnly: true,
    description: 'Họ tên, ngày sinh, giới, số điện thoại, BHYT, địa chỉ',
  },
  patient_reported: {
    source: 'BN_NHAP',
    label: 'BN nhập',
    readOnly: false,
    description:
      'Khởi phát, sẩn phù, phù mạch, ảnh, thuốc đã dùng, UAS7/AAS7',
  },
  system_generated: {
    source: 'HE_THONG',
    label: 'Hệ thống',
    readOnly: true,
    description: 'Mã hồ sơ & trạng thái tự sinh, không nhập tay',
  },
  doctor_entered: {
    source: 'BAC_SI',
    label: 'BS nhập',
    readOnly: false,
    description:
      'ASST, BAT, IgE kháng TPO/IL-24, chẩn đoán xác định và điều trị',
  },
};

function buildHisKey(medicalRecordId: string): string {
  return `${HIS_KEY_PREFIX}${medicalRecordId}`;
}

/**
 * Local adapter normalizing data provenance labels (HIS / BN nhập / Hệ thống / BS nhập)
 * and HIS sync states (`linked` / `unlinked` / `sync_error`) for `#source` & `#error`.
 */
export const hisSourceAdapter = {
  PROVENANCE_MAP: CLINICAL_PROVENANCE_MAP,

  getFieldProvenance(group: ProvenanceGroupKey): ClinicalDataProvenance {
    return CLINICAL_PROVENANCE_MAP[group];
  },

  buildSourceSummary(input: {
    medicalRecordId: string;
    patientId?: string | null;
    hisCode?: string | null;
    syncError?: string | null;
    lastSyncedAt?: string | null;
  }): HisSourceSummary {
    const trimmedHisCode = input.hisCode?.trim() || null;
    const trimmedError = input.syncError?.trim() || null;

    let status: HisSyncStatus = 'unlinked';
    if (trimmedError) {
      status = 'sync_error';
    } else if (trimmedHisCode) {
      status = 'linked';
    }

    return {
      medicalRecordId: input.medicalRecordId,
      patientId: input.patientId ?? null,
      hisCode: trimmedHisCode,
      status,
      lastSyncedAt:
        input.lastSyncedAt ??
        (status === 'linked' ? new Date().toISOString() : null),
      errorMessage: trimmedError,
      source: 'local_adapter',
      fieldProvenance: { ...CLINICAL_PROVENANCE_MAP },
    };
  },

  getStoredSyncState(medicalRecordId: string): HisSourceSummary | null {
    const raw = getMedicalMmkv().getString(buildHisKey(medicalRecordId));
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as HisSourceSummary;
    } catch {
      getMedicalMmkv().remove(buildHisKey(medicalRecordId));
      return null;
    }
  },

  saveSyncState(summary: HisSourceSummary): HisSourceSummary {
    getMedicalMmkv().set(
      buildHisKey(summary.medicalRecordId),
      JSON.stringify(summary),
    );
    return summary;
  },

  markSyncError(
    medicalRecordId: string,
    errorMessage: string,
    hisCode?: string | null,
    patientId?: string | null,
  ): HisSourceSummary {
    const existing = this.getStoredSyncState(medicalRecordId);
    const summary = this.buildSourceSummary({
      medicalRecordId,
      patientId: patientId ?? existing?.patientId,
      hisCode: hisCode ?? existing?.hisCode,
      syncError: errorMessage,
      lastSyncedAt: existing?.lastSyncedAt ?? null,
    });
    return this.saveSyncState(summary);
  },

  markLinked(
    medicalRecordId: string,
    hisCode: string,
    patientId?: string | null,
  ): HisSourceSummary {
    const summary = this.buildSourceSummary({
      medicalRecordId,
      patientId,
      hisCode,
      lastSyncedAt: new Date().toISOString(),
    });
    return this.saveSyncState(summary);
  },

  clearSyncState(medicalRecordId: string): void {
    getMedicalMmkv().remove(buildHisKey(medicalRecordId));
  },
};
