import { z } from 'zod';
import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  DoctorScheduleFilter,
  DoctorScheduleItem,
  DoctorScheduleResponse,
  ExamRecord,
} from '../../../contracts/doctorClinicalV3.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import {
  zodOptionalStringNumber,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { doctorScheduleAdapter } from '../../doctor-clinical/adapters/clinicalDraftStore';
import { getExamsByRecordMock } from '../../doctor-clinical/api/doctorClinicalMock';
import { getExamsByRecord } from '../../doctor-clinical/api/examRepository';
import { listDoctorPendingRecordsMock } from './doctorPendingMock';
import { listDoctorPendingRecords } from './doctorPendingRepository';

export const DOCTOR_SCHEDULE_QUERY_KEYS = {
  all: ['doctor', 'schedule'] as const,
  list: (filter: string, date: string) =>
    ['doctor', 'schedule', filter, date] as const,
};

const idSchema = z.union([z.string(), z.number()]).transform(String);

const optionalIdSchema = z
  .union([z.string(), z.number()])
  .nullable()
  .optional()
  .transform(value => (value == null ? null : String(value)));

const optionalNullableString = z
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

const optionalNullableNumber = zodOptionalStringNumber
  .optional()
  .transform(value => (value === undefined ? null : value));

const scheduleFilterSchema = z.enum(['today', 'week', 'follow_up', 'all']);

const rawScheduleItemSchema = z
  .object({
    id: idSchema.optional(),
    medical_record_id: idSchema,
    exam_id: optionalIdSchema,
    patient_id: idSchema,
    patient_name: optionalNullableString,
    visit_type: z
      .string()
      .transform(value => value.trim().toLowerCase())
      .pipe(z.enum(['first_visit', 'follow_up'])),
    visit_number: optionalNullableNumber,
    scheduled_date: z.string(),
    scheduled_time: optionalNullableString,
    status: z.string(),
    diagnosis_summary: optionalNullableString,
  })
  .transform(
    (raw): DoctorScheduleItem => ({
      id:
        raw.id ??
        `schedule-${raw.medical_record_id}-${raw.exam_id ?? 'initial'}`,
      medicalRecordId: raw.medical_record_id,
      examId: raw.exam_id ?? null,
      patientId: raw.patient_id,
      patientName: raw.patient_name ?? `Bệnh nhân #${raw.patient_id}`,
      visitType: raw.visit_type,
      visitNumber: raw.visit_number ?? 1,
      scheduledDate: raw.scheduled_date.slice(0, 10),
      scheduledTime: raw.scheduled_time ?? null,
      status: raw.status,
      diagnosisSummary: raw.diagnosis_summary ?? null,
      source: 'backend',
    }),
  );

const doctorScheduleResponseSchema: z.ZodType<DoctorScheduleResponse> = z
  .object({
    reference_date: z.string(),
    filter: scheduleFilterSchema,
    total: zodStringNumber.optional(),
    items: z.array(rawScheduleItemSchema).default([]),
  })
  .transform(raw => ({
    reference_date: raw.reference_date.slice(0, 10),
    filter: raw.filter,
    total: raw.total ?? raw.items.length,
    items: raw.items,
  }));

export interface GetDoctorScheduleParams {
  filter?: DoctorScheduleFilter;
  date?: string;
}

function isUnsupportedScheduleEndpointError(error: unknown): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  if (error.code === 'NETWORK_ERROR' || error.code === '1002') {
    return false;
  }
  return (
    error.status === 404 ||
    error.status === 405 ||
    error.status === 500 ||
    error.code === '1004' ||
    error.code === '1012'
  );
}

async function buildDerivedDoctorSchedule(
  filter: DoctorScheduleFilter,
  referenceDate: string,
): Promise<DoctorScheduleResponse> {
  const page = await listDoctorPendingRecords({ page: 1, limit: 50 });
  const examsByRecordId: Record<string, ExamRecord[]> = {};

  await Promise.all(
    page.items
      .filter(record => record.status !== 'cancelled')
      .map(async record => {
        try {
          examsByRecordId[record.id] = await getExamsByRecord(record.id);
        } catch {
          examsByRecordId[record.id] = [];
        }
      }),
  );

  const items: DoctorScheduleItem[] = doctorScheduleAdapter
    .buildDoctorSchedule({
      records: page.items,
      examsByRecordId,
      filter,
      referenceDate,
    })
    .map(item => ({
      ...item,
      source: 'local_adapter',
    }));

  return {
    reference_date: referenceDate,
    filter,
    total: items.length,
    items,
  };
}

export async function getDoctorSchedule(
  params?: GetDoctorScheduleParams,
): Promise<DoctorScheduleResponse> {
  const filter: DoctorScheduleFilter = params?.filter ?? 'today';
  const referenceDate = (params?.date ?? new Date().toISOString()).slice(0, 10);

  if (isMockEnabled('doctor')) {
    const page = listDoctorPendingRecordsMock({ page: 1, limit: 50 });
    const examsByRecordId: Record<string, ExamRecord[]> = {};
    for (const record of page.items) {
      if (record.status === 'cancelled') {
        continue;
      }
      examsByRecordId[record.id] = getExamsByRecordMock(record.id);
    }

    const items: DoctorScheduleItem[] = doctorScheduleAdapter
      .buildDoctorSchedule({
        records: page.items,
        examsByRecordId,
        filter,
        referenceDate,
      })
      .map(item => ({
        ...item,
        source: 'backend',
      }));

    return {
      reference_date: referenceDate,
      filter,
      total: items.length,
      items,
    };
  }

  try {
    const response = await apiClient.get<SlideApiEnvelope<unknown>>(
      '/api/v1/doctor/schedule',
      {
        params: {
          filter,
          date: referenceDate,
        },
      },
    );
    return doctorScheduleResponseSchema.parse(response.data.data);
  } catch (error) {
    if (isUnsupportedScheduleEndpointError(error)) {
      return buildDerivedDoctorSchedule(filter, referenceDate);
    }
    throw error;
  }
}
