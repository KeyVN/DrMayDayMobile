import type {
  ClinicalDraftRecord,
  ClinicalDraftSyncState,
  ClinicalPendingSyncOp,
  DoctorScheduleItem,
  ExamRecord,
  PriorMedicationEntry,
} from '../../../contracts/doctorClinicalV3.contract';
import type { MedicalRecordSummary } from '../../../contracts/medicalRecord.contract';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';

const DRAFT_KEY_PREFIX = 'doctor_clinical_v3:draft:';

type DraftStoreListener = (medicalRecordId: string) => void;
const draftListeners = new Set<DraftStoreListener>();

function notifyDraftListeners(medicalRecordId: string): void {
  for (const listener of draftListeners) {
    try {
      listener(medicalRecordId);
    } catch {
      // Keep storage mutations resilient if a UI listener throws.
    }
  }
}

function getDraftStorageKey(medicalRecordId: string): string {
  return `${DRAFT_KEY_PREFIX}${medicalRecordId}`;
}

function readDraftRecord(medicalRecordId: string): ClinicalDraftRecord | null {
  const raw = getMedicalMmkv().getString(getDraftStorageKey(medicalRecordId));
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as ClinicalDraftRecord;
  } catch {
    getMedicalMmkv().remove(getDraftStorageKey(medicalRecordId));
    return null;
  }
}

function writeDraftRecord(record: ClinicalDraftRecord): ClinicalDraftRecord {
  getMedicalMmkv().set(
    getDraftStorageKey(record.medicalRecordId),
    JSON.stringify(record),
  );
  notifyDraftListeners(record.medicalRecordId);
  return record;
}

function createEmptyDraft(medicalRecordId: string): ClinicalDraftRecord {
  return {
    medicalRecordId,
    lastSavedAt: new Date().toISOString(),
    syncState: 'local_draft',
    lastErrorMessage: null,
    sections: {},
    priorMedications: [],
    pendingOps: [],
  };
}

export const clinicalDraftStore = {
  subscribe(listener: (medicalRecordId: string) => void): () => void {
    draftListeners.add(listener);
    return () => {
      draftListeners.delete(listener);
    };
  },

  getDraft(medicalRecordId: string): ClinicalDraftRecord | null {
    return readDraftRecord(medicalRecordId);
  },

  getPendingOps(medicalRecordId: string): ClinicalPendingSyncOp[] {
    return readDraftRecord(medicalRecordId)?.pendingOps ?? [];
  },

  enqueuePendingOp(
    medicalRecordId: string,
    op: Omit<ClinicalPendingSyncOp, 'queuedAt'> & { queuedAt?: string },
    options?: {
      syncState?: ClinicalDraftSyncState;
      errorMessage?: string | null;
    },
  ): ClinicalDraftRecord {
    const existing =
      readDraftRecord(medicalRecordId) ?? createEmptyDraft(medicalRecordId);
    const now = new Date().toISOString();
    const nextOp: ClinicalPendingSyncOp = {
      opKey: op.opKey,
      type: op.type,
      payload: op.payload,
      examId: op.examId ?? null,
      queuedAt: op.queuedAt ?? now,
    };
    const currentOps = existing.pendingOps ?? [];
    const existingIndex = currentOps.findIndex(
      item => item.opKey === nextOp.opKey,
    );
    const nextOps =
      existingIndex >= 0
        ? currentOps.map((item, index) =>
            index === existingIndex ? nextOp : item,
          )
        : [...currentOps, nextOp];

    return writeDraftRecord({
      ...existing,
      lastSavedAt: now,
      syncState: options?.syncState ?? 'local_draft',
      lastErrorMessage:
        options?.errorMessage !== undefined ? options.errorMessage : null,
      pendingOps: nextOps,
    });
  },

  removePendingOp(
    medicalRecordId: string,
    opKey: string,
  ): ClinicalDraftRecord | null {
    const existing = readDraftRecord(medicalRecordId);
    if (!existing) {
      return null;
    }
    const prevOps = existing.pendingOps ?? [];
    const nextOps = prevOps.filter(item => item.opKey !== opKey);
    const removed = nextOps.length !== prevOps.length;
    const shouldMarkSynced =
      removed && nextOps.length === 0 && existing.syncState !== 'synced';
    return writeDraftRecord({
      ...existing,
      lastSavedAt: new Date().toISOString(),
      pendingOps: nextOps,
      ...(shouldMarkSynced
        ? {
            syncState: 'synced' as const,
            lastErrorMessage: null,
          }
        : {}),
    });
  },

  saveDraftSection(
    medicalRecordId: string,
    sectionKey: string,
    data: unknown,
    options?: {
      syncState?: ClinicalDraftSyncState;
      errorMessage?: string | null;
    },
  ): ClinicalDraftRecord {
    const existing =
      readDraftRecord(medicalRecordId) ?? createEmptyDraft(medicalRecordId);
    const updated: ClinicalDraftRecord = {
      ...existing,
      lastSavedAt: new Date().toISOString(),
      syncState: options?.syncState ?? 'local_draft',
      lastErrorMessage:
        options?.errorMessage !== undefined ? options.errorMessage : null,
      sections: {
        ...existing.sections,
        [sectionKey]: data,
      },
    };
    return writeDraftRecord(updated);
  },

  markDraftSynced(medicalRecordId: string): ClinicalDraftRecord | null {
    const existing = readDraftRecord(medicalRecordId);
    if (!existing) {
      return null;
    }
    return writeDraftRecord({
      ...existing,
      lastSavedAt: new Date().toISOString(),
      syncState: 'synced',
      lastErrorMessage: null,
      pendingOps: [],
    });
  },

  markDraftSyncError(
    medicalRecordId: string,
    errorMessage: string,
  ): ClinicalDraftRecord | null {
    const existing =
      readDraftRecord(medicalRecordId) ?? createEmptyDraft(medicalRecordId);
    return writeDraftRecord({
      ...existing,
      lastSavedAt: new Date().toISOString(),
      syncState: 'sync_error',
      lastErrorMessage: errorMessage,
    });
  },

  clearDraft(medicalRecordId: string): void {
    getMedicalMmkv().remove(getDraftStorageKey(medicalRecordId));
    notifyDraftListeners(medicalRecordId);
  },

  getPriorMedications(medicalRecordId: string): PriorMedicationEntry[] {
    return readDraftRecord(medicalRecordId)?.priorMedications ?? [];
  },

  addPriorMedication(
    medicalRecordId: string,
    input: {
      medication_name: string;
      dosage_duration?: string | null;
      response_note?: string | null;
    },
  ): PriorMedicationEntry {
    const name = input.medication_name.trim();
    if (!name) {
      throw new Error('Tên thuốc đã dùng trước khám không được để trống.');
    }
    const existing =
      readDraftRecord(medicalRecordId) ?? createEmptyDraft(medicalRecordId);
    const now = new Date().toISOString();
    const entry: PriorMedicationEntry = {
      id: `prior-med-${Date.now()}-${existing.priorMedications.length + 1}`,
      medication_name: name,
      dosage_duration: input.dosage_duration?.trim() || null,
      response_note: input.response_note?.trim() || null,
      updated_at: now,
    };
    writeDraftRecord({
      ...existing,
      lastSavedAt: now,
      priorMedications: [...existing.priorMedications, entry],
    });
    return entry;
  },

  updatePriorMedication(
    medicalRecordId: string,
    medicationId: string,
    patch: {
      medication_name?: string;
      dosage_duration?: string | null;
      response_note?: string | null;
    },
  ): PriorMedicationEntry | null {
    const existing = readDraftRecord(medicalRecordId);
    if (!existing) {
      return null;
    }
    const idx = existing.priorMedications.findIndex(
      item => item.id === medicationId,
    );
    if (idx < 0) {
      return null;
    }
    const current = existing.priorMedications[idx];
    const now = new Date().toISOString();
    const updatedEntry: PriorMedicationEntry = {
      ...current,
      medication_name:
        patch.medication_name !== undefined
          ? patch.medication_name.trim()
          : current.medication_name,
      dosage_duration:
        patch.dosage_duration !== undefined
          ? patch.dosage_duration?.trim() || null
          : current.dosage_duration,
      response_note:
        patch.response_note !== undefined
          ? patch.response_note?.trim() || null
          : current.response_note,
      updated_at: now,
    };
    const nextMeds = [...existing.priorMedications];
    nextMeds[idx] = updatedEntry;
    writeDraftRecord({
      ...existing,
      lastSavedAt: now,
      priorMedications: nextMeds,
    });
    return updatedEntry;
  },

  removePriorMedication(medicalRecordId: string, medicationId: string): void {
    const existing = readDraftRecord(medicalRecordId);
    if (!existing) {
      return;
    }
    writeDraftRecord({
      ...existing,
      lastSavedAt: new Date().toISOString(),
      priorMedications: existing.priorMedications.filter(
        item => item.id !== medicationId,
      ),
    });
  },
};

function toDateOnly(isoOrDate: string): string {
  return isoOrDate.slice(0, 10);
}

function addDays(dateStr: string, days: number): string {
  const base = new Date(`${dateStr}T00:00:00Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export const doctorScheduleAdapter = {
  buildDoctorSchedule(input: {
    records: MedicalRecordSummary[];
    examsByRecordId?: Record<string, ExamRecord[]>;
    filter?: 'today' | 'week' | 'follow_up' | 'all';
    referenceDate?: string;
  }): DoctorScheduleItem[] {
    const refDate = toDateOnly(input.referenceDate ?? new Date().toISOString());
    const weekEnd = addDays(refDate, 7);
    const filter = input.filter ?? 'all';
    const items: DoctorScheduleItem[] = [];

    for (const record of input.records) {
      if (record.status === 'cancelled') {
        continue;
      }
      const exams = input.examsByRecordId?.[record.id] ?? [];
      const latestExam =
        exams.length > 0
          ? [...exams].sort(
              (a, b) => (b.visit_number ?? 0) - (a.visit_number ?? 0),
            )[0]
          : undefined;

      const followUpDate = latestExam?.follow_up_date
        ? toDateOnly(latestExam.follow_up_date)
        : null;
      const scheduledDate =
        followUpDate ??
        (latestExam?.exam_date
          ? toDateOnly(latestExam.exam_date)
          : toDateOnly(record.created_at));
      const visitType: 'first_visit' | 'follow_up' =
        followUpDate !== null || (latestExam?.visit_number ?? 1) > 1
          ? 'follow_up'
          : 'first_visit';

      items.push({
        id: `schedule-${record.id}-${latestExam?.exam_id ?? 'initial'}`,
        medicalRecordId: record.id,
        examId: latestExam?.exam_id ?? null,
        patientId: record.patient_id,
        patientName: record.patient_name ?? `Bệnh nhân #${record.patient_id}`,
        visitType,
        visitNumber: latestExam?.visit_number ?? 1,
        scheduledDate,
        scheduledTime: null,
        status: record.status,
        diagnosisSummary:
          latestExam?.visit_summary ?? record.template_name ?? null,
        source: 'local_adapter',
      });
    }

    const filtered = items.filter(item => {
      if (filter === 'today') {
        return item.scheduledDate === refDate;
      }
      if (filter === 'week') {
        return item.scheduledDate >= refDate && item.scheduledDate <= weekEnd;
      }
      if (filter === 'follow_up') {
        return item.visitType === 'follow_up';
      }
      return true;
    });

    return filtered.sort((a, b) =>
      a.scheduledDate.localeCompare(b.scheduledDate),
    );
  },
};
