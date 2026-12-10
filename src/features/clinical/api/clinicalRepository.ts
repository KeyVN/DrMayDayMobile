import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  LabRequestCreatePayload,
  LabRequestItemResult,
  LabRequestRecord,
  LabResultUpdatePayload,
  MedicineCatalogItem,
  PrescriptionCreatePayload,
  PrescriptionRecord,
} from '../../../contracts/clinical.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  assertAssignedDoctor,
  labRequestCreateSchema,
  labResultUpdateSchema,
  prescriptionCreateSchema,
} from '../utils/clinicalValidators';
import {
  createLabRequestMock,
  createPrescriptionMock,
  getLabRequestsMock,
  getMedicinesMock,
  getPrescriptionsMock,
  updateLabResultMock,
} from './clinicalMock';

export const clinicalQueryKeys = {
  labRequests: (medicalRecordId: string) =>
    ['clinical', 'lab-requests', medicalRecordId] as const,
  prescriptions: (medicalRecordId: string) =>
    ['clinical', 'prescriptions', medicalRecordId] as const,
  medicines: (treatmentGroup?: string) =>
    ['clinical', 'medicines', treatmentGroup ?? 'all'] as const,
};

const idSchema = z.union([z.string(), z.number()]).transform(String);

const optionalNullableString = z
  .string()
  .nullable()
  .optional()
  .transform(value => (value === undefined ? null : value));

const labRequestItemResultSchema = z.object({
  id: idSchema,
  test_name: z.string(),
  description: optionalNullableString,
  result_id: z.union([idSchema, z.null()]).optional().transform(v => v ?? null),
  result_value: optionalNullableString,
  result_note: optionalNullableString,
  updated_at: z.string().optional(),
});

const labRequestRecordSchema = z.object({
  id: idSchema,
  medical_record_id: idSchema,
  note: optionalNullableString,
  created_at: z.string(),
  items: z.array(labRequestItemResultSchema),
});

const prescriptionItemSchema = z.object({
  id: idSchema,
  medicine_name: z.string(),
  dosage: z.string(),
  frequency: z.string(),
  duration: z.string(),
  instruction: optionalNullableString,
});

const prescriptionRecordSchema = z.object({
  id: idSchema,
  medical_record_id: idSchema,
  note: optionalNullableString,
  created_at: z.string(),
  items: z.array(prescriptionItemSchema),
});

const medicineCatalogItemSchema = z.object({
  medicine_id: idSchema,
  medicine_name: z.string(),
  active_ingredient: optionalNullableString,
  treatment_group: optionalNullableString,
});

export interface ClinicalMutationOptions {
  assignedDoctorId?: string;
}

function assertOnlineForClinicalWrite(): void {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể gửi chỉ định hoặc kê đơn khi mất kết nối mạng.',
      {
        code: 'NETWORK_ERROR',
      },
    );
  }
}

function assertDoctorPermissionIfProvided(
  options?: ClinicalMutationOptions,
): string | null {
  const session = getSessionState();
  const currentDoctorId = session.user?.id ?? null;

  if (options?.assignedDoctorId !== undefined) {
    assertAssignedDoctor({
      assignedDoctorId: options.assignedDoctorId,
      currentDoctorId,
      currentRole: session.role,
    });
  }

  return currentDoctorId;
}

/**
 * `lab02`: Fetch Lab Requests and nested results for a Medical Record.
 */
export async function getLabRequests(
  medicalRecordId: string,
): Promise<LabRequestRecord[]> {
  if (isMockEnabled('clinical')) {
    return z.array(labRequestRecordSchema).parse(getLabRequestsMock(medicalRecordId));
  }

  const response = await apiClient.get<SlideApiEnvelope<LabRequestRecord[]>>(
    `/api/v1/lab-requests/medical-record/${medicalRecordId}`,
  );
  return z.array(labRequestRecordSchema).parse(response.data.data);
}

/**
 * `lab01`: Create a Lab Request with one or more `items[]`.
 */
export async function createLabRequest(
  payload: LabRequestCreatePayload,
  options?: ClinicalMutationOptions,
): Promise<LabRequestRecord> {
  assertOnlineForClinicalWrite();
  const actorDoctorId = assertDoctorPermissionIfProvided(options);

  const parsedPayload = labRequestCreateSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError(
      parsedPayload.error.issues[0]?.message ??
        'Dữ liệu chỉ định xét nghiệm không hợp lệ.',
      {
        code: '1002',
        status: 400,
      },
    );
  }

  if (isMockEnabled('clinical')) {
    return labRequestRecordSchema.parse(
      createLabRequestMock(parsedPayload.data, actorDoctorId),
    );
  }

  const response = await apiClient.post<SlideApiEnvelope<LabRequestRecord>>(
    '/api/v1/lab-requests',
    parsedPayload.data,
  );
  return labRequestRecordSchema.parse(response.data.data);
}

/**
 * Internal contract (ADR-0002): Enter or update lab result for a Lab Request item.
 */
export async function updateLabResult(
  payload: LabResultUpdatePayload,
  options?: ClinicalMutationOptions,
): Promise<LabRequestItemResult> {
  assertOnlineForClinicalWrite();
  const actorDoctorId = assertDoctorPermissionIfProvided(options);

  const parsedPayload = labResultUpdateSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError(
      parsedPayload.error.issues[0]?.message ??
        'Dữ liệu kết quả xét nghiệm không hợp lệ.',
      {
        code: '1002',
        status: 400,
      },
    );
  }

  if (isMockEnabled('clinical')) {
    return labRequestItemResultSchema.parse(
      updateLabResultMock(parsedPayload.data, actorDoctorId),
    );
  }

  const response = await apiClient.put<SlideApiEnvelope<LabRequestItemResult>>(
    `/api/v1/lab-requests/items/${parsedPayload.data.lab_request_item_id}/result`,
    {
      result_value: parsedPayload.data.result_value,
      result_note: parsedPayload.data.result_note ?? null,
    },
  );
  return labRequestItemResultSchema.parse(response.data.data);
}

/**
 * Internal contract (ADR-0002): Fetch Prescriptions for a Medical Record.
 */
export async function getPrescriptions(
  medicalRecordId: string,
): Promise<PrescriptionRecord[]> {
  if (isMockEnabled('clinical')) {
    return z
      .array(prescriptionRecordSchema)
      .parse(getPrescriptionsMock(medicalRecordId));
  }

  const response = await apiClient.get<SlideApiEnvelope<PrescriptionRecord[]>>(
    `/api/v1/prescriptions/medical-record/${medicalRecordId}`,
  );
  return z.array(prescriptionRecordSchema).parse(response.data.data);
}

/**
 * `rx01`: Create a Prescription with one or more `items[]`.
 */
export async function createPrescription(
  payload: PrescriptionCreatePayload,
  options?: ClinicalMutationOptions,
): Promise<PrescriptionRecord> {
  assertOnlineForClinicalWrite();
  const actorDoctorId = assertDoctorPermissionIfProvided(options);

  const parsedPayload = prescriptionCreateSchema.safeParse(payload);
  if (!parsedPayload.success) {
    throw new ApiError(
      parsedPayload.error.issues[0]?.message ??
        'Dữ liệu đơn thuốc không hợp lệ.',
      {
        code: '1002',
        status: 400,
      },
    );
  }

  if (isMockEnabled('clinical')) {
    return prescriptionRecordSchema.parse(
      createPrescriptionMock(parsedPayload.data, actorDoctorId),
    );
  }

  const response = await apiClient.post<SlideApiEnvelope<PrescriptionRecord>>(
    '/api/v1/prescriptions',
    parsedPayload.data,
  );
  return prescriptionRecordSchema.parse(response.data.data);
}

/**
 * Fetch medicine catalog suggestions for prescription entry.
 */
export async function getMedicines(
  treatmentGroup?: string,
): Promise<MedicineCatalogItem[]> {
  if (isMockEnabled('clinical')) {
    return z
      .array(medicineCatalogItemSchema)
      .parse(getMedicinesMock(treatmentGroup));
  }

  const normalizedGroup = treatmentGroup?.trim();
  const response = await apiClient.get<SlideApiEnvelope<MedicineCatalogItem[]>>(
    '/api/v1/medicines',
    {
      params: normalizedGroup
        ? { treatment_group: normalizedGroup }
        : undefined,
    },
  );
  return z.array(medicineCatalogItemSchema).parse(response.data.data);
}
