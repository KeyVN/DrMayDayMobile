import { z } from 'zod';
import { ApiError } from '../../../core/api/apiClient';
import {
  mapBackendErrorCode,
  normalizeApiError,
} from '../../../core/api/errorCodes';
import type { UserRole } from '../../../core/session/sessionStore';
import type {
  LabRequestCreatePayload,
  LabResultUpdatePayload,
  PrescriptionCreatePayload,
} from '../../../contracts/clinical.contract';

const trimmedRequiredString = (message: string) =>
  z.string().trim().min(1, message);

const optionalNullableText = z
  .string()
  .nullable()
  .optional()
  .transform(value => {
    if (value === undefined || value === null) {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  });

export const labRequestItemSchema = z.object({
  test_name: trimmedRequiredString('Vui lòng nhập tên xét nghiệm.'),
  description: optionalNullableText,
});

export const labRequestCreateSchema = z.object({
  medical_record_id: trimmedRequiredString('Thiếu mã bệnh án.'),
  note: optionalNullableText,
  items: z
    .array(labRequestItemSchema)
    .min(1, 'Vui lòng thêm ít nhất một hạng mục xét nghiệm.'),
});

export const labResultUpdateSchema = z.object({
  lab_request_item_id: trimmedRequiredString('Thiếu mã hạng mục xét nghiệm.'),
  result_value: trimmedRequiredString('Vui lòng nhập giá trị kết quả.'),
  result_note: optionalNullableText,
});

export const prescriptionItemSchema = z.object({
  medicine_name: trimmedRequiredString('Vui lòng nhập tên thuốc.'),
  dosage: trimmedRequiredString('Vui lòng nhập liều dùng.'),
  frequency: trimmedRequiredString('Vui lòng nhập tần suất dùng.'),
  duration: trimmedRequiredString('Vui lòng nhập thời gian điều trị.'),
  instruction: optionalNullableText,
});

export const prescriptionCreateSchema = z.object({
  medical_record_id: trimmedRequiredString('Thiếu mã bệnh án.'),
  note: optionalNullableText,
  items: z
    .array(prescriptionItemSchema)
    .min(1, 'Vui lòng thêm ít nhất một dòng thuốc.'),
});

export interface LabRequestItemFieldErrors {
  test_name?: string;
}

export interface PrescriptionItemFieldErrors {
  medicine_name?: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
}

export type ValidationResult<TData, TItemErrors> =
  | {
      success: true;
      data: TData;
    }
  | {
      success: false;
      formError?: string;
      itemErrors: Record<number, TItemErrors>;
    };

export function validateLabRequestPayload(
  payload: LabRequestCreatePayload,
): ValidationResult<LabRequestCreatePayload, LabRequestItemFieldErrors> {
  const parsed = labRequestCreateSchema.safeParse(payload);
  if (parsed.success) {
    return {
      success: true,
      data: parsed.data,
    };
  }

  let formError: string | undefined;
  const itemErrors: Record<number, LabRequestItemFieldErrors> = {};

  for (const issue of parsed.error.issues) {
    if (issue.path[0] === 'items' && typeof issue.path[1] === 'number') {
      const index = issue.path[1];
      const field = issue.path[2];
      if (field === 'test_name') {
        itemErrors[index] = {
          ...itemErrors[index],
          test_name: issue.message,
        };
      }
    } else if (!formError) {
      formError = issue.message;
    }
  }

  return {
    success: false,
    formError,
    itemErrors,
  };
}

export type LabResultValidationResult =
  | {
      success: true;
      data: LabResultUpdatePayload;
    }
  | {
      success: false;
      error: string;
    };

export function validateLabResultPayload(
  payload: LabResultUpdatePayload,
): LabResultValidationResult {
  const parsed = labResultUpdateSchema.safeParse(payload);
  if (parsed.success) {
    return {
      success: true,
      data: parsed.data,
    };
  }

  return {
    success: false,
    error: parsed.error.issues[0]?.message ?? 'Giá trị kết quả không hợp lệ.',
  };
}

export function validatePrescriptionPayload(
  payload: PrescriptionCreatePayload,
): ValidationResult<PrescriptionCreatePayload, PrescriptionItemFieldErrors> {
  const parsed = prescriptionCreateSchema.safeParse(payload);
  if (parsed.success) {
    return {
      success: true,
      data: parsed.data,
    };
  }

  let formError: string | undefined;
  const itemErrors: Record<number, PrescriptionItemFieldErrors> = {};

  for (const issue of parsed.error.issues) {
    if (issue.path[0] === 'items' && typeof issue.path[1] === 'number') {
      const index = issue.path[1];
      const field = issue.path[2];
      if (
        field === 'medicine_name' ||
        field === 'dosage' ||
        field === 'frequency' ||
        field === 'duration'
      ) {
        itemErrors[index] = {
          ...itemErrors[index],
          [field]: issue.message,
        };
      }
    } else if (!formError) {
      formError = issue.message;
    }
  }

  return {
    success: false,
    formError,
    itemErrors,
  };
}

export interface AssignedDoctorCheckInput {
  assignedDoctorId?: string | null;
  currentDoctorId?: string | null;
  currentRole?: UserRole | null;
}

export const UNAUTHORIZED_CLINICAL_MESSAGE =
  'Chỉ bác sĩ phụ trách hồ sơ (assigned_doctor_id) mới có quyền thực hiện thao tác này.';

/**
 * Checks whether the current Doctor session owns the medical record (`assigned_doctor_id`).
 */
export function isAssignedDoctor({
  assignedDoctorId,
  currentDoctorId,
  currentRole,
}: AssignedDoctorCheckInput): boolean {
  if (
    currentRole !== undefined &&
    currentRole !== null &&
    currentRole !== 'DOCTOR'
  ) {
    return false;
  }
  const assigned = assignedDoctorId?.trim();
  const current = currentDoctorId?.trim();
  if (!assigned || !current) {
    return false;
  }
  return assigned === current;
}

/**
 * Client-side guard throwing canonical code `1003` (Forbidden) when caller is not assigned doctor.
 */
export function assertAssignedDoctor(input: AssignedDoctorCheckInput): void {
  if (!isAssignedDoctor(input)) {
    throw new ApiError(UNAUTHORIZED_CLINICAL_MESSAGE, {
      code: '1003',
      status: 403,
    });
  }
}

/**
 * Detects canonical `1003` (including mapped backend `3102/3103/3106` and HTTP 403).
 */
export function isUnauthorizedClinicalError(error: unknown): boolean {
  if (error instanceof ApiError) {
    if (mapBackendErrorCode(error.code) === '1003' || error.status === 403) {
      return true;
    }
    if (error.normalized?.code === '1003') {
      return true;
    }
  }
  const normalized = normalizeApiError(error);
  return normalized.code === '1003' || normalized.httpStatus === 403;
}

/**
 * Maps clinical API/validation errors to clear Vietnamese messages, highlighting `1003`.
 */
export function getClinicalErrorMessage(error: unknown): string {
  if (isUnauthorizedClinicalError(error)) {
    return UNAUTHORIZED_CLINICAL_MESSAGE;
  }
  if (error instanceof ApiError) {
    return error.message;
  }
  return normalizeApiError(error).message;
}
