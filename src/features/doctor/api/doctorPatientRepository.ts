import { z } from 'zod';
import type {
  PaginatedResponse,
  SlideApiEnvelope,
} from '../../../contracts/api.contract';
import { ApiError, apiClient } from '../../../core/api/apiClient';
import {
  zodStringBoolean,
  zodStringNumber,
} from '../../../core/api/zodCoercion';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import {
  normalizeBirthYearFilter,
  toBirthYearQueryParams,
} from '../patients/utils/birthYearFilter';
import { listDoctorPendingRecords } from './doctorPendingRepository';
import {
  createDoctorPatientMock,
  getDoctorPatientDetailMock,
  searchDoctorPatientsMock,
  type CreateDoctorPatientPayload,
  type DoctorPatient,
  type DoctorPatientCurrentRecordDto,
  type DoctorPatientDetail,
  type DoctorPatientDetailDto,
  type DoctorPatientDto,
  type DoctorPatientSearchParams,
} from './doctorPatientMock';

export type {
  CreateDoctorPatientPayload,
  DoctorPatient,
  DoctorPatientCurrentRecordDto,
  DoctorPatientDetail,
  DoctorPatientDetailDto,
  DoctorPatientDto,
  DoctorPatientSearchParams,
};

const idSchema = z.union([z.string(), z.number()]).transform(String);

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

const optionalNullableYear = z
  .union([z.number(), z.string()])
  .nullable()
  .optional()
  .transform(value => {
    if (value === undefined || value === null || value === '') {
      return null;
    }
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
  });

const doctorPatientGenderSchema = z
  .string()
  .optional()
  .transform((value): 'male' | 'female' | 'other' => {
    const normalized = value?.trim().toLowerCase();
    if (normalized === 'female' || normalized === 'nu' || normalized === 'nữ') {
      return 'female';
    }
    if (normalized === 'male' || normalized === 'nam') {
      return 'male';
    }
    return 'other';
  });

const doctorPatientDtoSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      id: obj.id ?? obj.patient_id,
      phone: obj.phone ?? obj.phone_number ?? '',
      year_of_birth: obj.year_of_birth ?? obj.date_of_birth ?? 0,
      career: obj.career ?? obj.occupation,
      ethnic: obj.ethnic ?? obj.ethnicity,
      hamlet_address: obj.hamlet_address ?? obj.street_address,
      commune_address: obj.commune_address ?? obj.ward_commune,
      city_address: obj.city_address ?? obj.province_city,
      health_insurance_validate:
        obj.health_insurance_validate ?? obj.health_insurance_valid_until,
      next_of_kin_name:
        obj.next_of_kin_name ?? obj.emergency_contact_name_and_address,
      next_of_kin_phone:
        obj.next_of_kin_phone ?? obj.emergency_contact_phone_number,
    };
  },
  z.object({
    id: idSchema,
    full_name: z.string(),
    phone: z.string(),
    gender: doctorPatientGenderSchema,
    year_of_birth: z.union([z.number(), z.string()]).transform(val => {
      if (typeof val === 'number') {
        return val;
      }
      const match = String(val).match(/\d{4}/);
      const parsed = match ? Number(match[0]) : Number(val);
      return Number.isFinite(parsed) ? parsed : 0;
    }),
    career: optionalNullableString,
    ethnic: optionalNullableString,
    hamlet_address: optionalNullableString,
    commune_address: optionalNullableString,
    city_address: optionalNullableString,
    work_place: optionalNullableString,
    health_insurance_number: optionalNullableString,
    health_insurance_validate: optionalNullableString,
    next_of_kin_name: optionalNullableString,
    next_of_kin_phone: optionalNullableString,
    first_visit: z
      .union([zodStringBoolean, z.null()])
      .optional()
      .transform(value => value ?? true),
    created_at: optionalNullableString,
  }),
);

const doctorPatientDetailSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      patient_id: obj.patient_id ?? obj.id,
      phone: obj.phone ?? obj.phone_number ?? '',
      occupation: obj.occupation ?? obj.career,
      ethnicity: obj.ethnicity ?? obj.ethnic,
      street_address: obj.street_address ?? obj.hamlet_address,
      ward_commune: obj.ward_commune ?? obj.commune_address,
      province_city: obj.province_city ?? obj.city_address,
      health_insurance_valid_until:
        obj.health_insurance_valid_until ?? obj.health_insurance_validate,
      emergency_contact_name_and_address:
        obj.emergency_contact_name_and_address ?? obj.next_of_kin_name,
      emergency_contact_phone_number:
        obj.emergency_contact_phone_number ?? obj.next_of_kin_phone,
    };
  },
  z.object({
    patient_id: idSchema,
    full_name: z.string(),
    date_of_birth: optionalNullableString,
    year_of_birth: optionalNullableYear,
    gender: doctorPatientGenderSchema,
    phone: z.string(),
    his_code: optionalNullableString,
    avatar_url: optionalNullableString,
    province_city: optionalNullableString,
    ward_commune: optionalNullableString,
    street_address: optionalNullableString,
    occupation: optionalNullableString,
    ethnicity: optionalNullableString,
    health_insurance_number: optionalNullableString,
    health_insurance_valid_until: optionalNullableString,
    emergency_contact_name_and_address: optionalNullableString,
    emergency_contact_phone_number: optionalNullableString,
    current_record: z
      .object({
        record_id: z
          .union([z.string(), z.number()])
          .nullable()
          .optional()
          .transform(v => (v == null ? null : String(v))),
        record_type: optionalNullableString,
        status: optionalNullableString,
        created_at: optionalNullableString,
      })
      .nullable()
      .optional()
      .transform(v => v ?? null),
  }),
);

const paginatedDoctorPatientsSchema = z.preprocess(
  raw => {
    if (!raw || typeof raw !== 'object') {
      return raw;
    }
    const obj = raw as Record<string, unknown>;
    return {
      ...obj,
      limit: obj.limit ?? obj.page_size ?? 10,
      total_records: obj.total_records ?? obj.total_items ?? 0,
    };
  },
  z.object({
    items: z.array(doctorPatientDtoSchema),
    page: zodStringNumber,
    limit: zodStringNumber,
    total_records: zodStringNumber,
    total_pages: zodStringNumber.optional(),
  }),
);

function resolveTotalPages(
  totalPages: number | undefined,
  totalRecords: number,
  limit: number,
): number {
  return Math.max(1, totalPages ?? Math.ceil(totalRecords / limit));
}

function mapParsedDtoToDomain(
  dto: z.infer<typeof doctorPatientDtoSchema>,
): DoctorPatient {
  return {
    id: dto.id,
    fullName: dto.full_name,
    phone: dto.phone,
    gender: dto.gender,
    yearOfBirth: dto.year_of_birth,
    career: dto.career,
    ethnic: dto.ethnic,
    hamletAddress: dto.hamlet_address,
    communeAddress: dto.commune_address,
    cityAddress: dto.city_address,
    workPlace: dto.work_place,
    healthInsuranceNumber: dto.health_insurance_number,
    healthInsuranceValidate: dto.health_insurance_validate,
    nextOfKinName: dto.next_of_kin_name,
    nextOfKinPhone: dto.next_of_kin_phone,
    firstVisit: dto.first_visit,
    createdAt: dto.created_at,
  };
}

function mapParsedDetailToDomain(
  dto: z.infer<typeof doctorPatientDetailSchema>,
): DoctorPatientDetail {
  return {
    patientId: dto.patient_id,
    fullName: dto.full_name,
    dateOfBirth: dto.date_of_birth,
    yearOfBirth: dto.year_of_birth,
    gender: dto.gender,
    phone: dto.phone,
    hisCode: dto.his_code,
    avatarUrl: dto.avatar_url,
    provinceCity: dto.province_city,
    wardCommune: dto.ward_commune,
    streetAddress: dto.street_address,
    occupation: dto.occupation,
    ethnicity: dto.ethnicity,
    healthInsuranceNumber: dto.health_insurance_number,
    healthInsuranceValidUntil: dto.health_insurance_valid_until,
    emergencyContactNameAndAddress: dto.emergency_contact_name_and_address,
    emergencyContactPhoneNumber: dto.emergency_contact_phone_number,
    currentRecord: dto.current_record
      ? {
          recordId: dto.current_record.record_id,
          recordType: dto.current_record.record_type,
          status: dto.current_record.status,
          createdAt: dto.current_record.created_at,
        }
      : null,
  };
}

/**
 * Search doctor's patients via OpenAPI `GET /api/v1/doctor/patients/search`
 * using `q`, `page`, `page_size` and mapping `total_items` -> `total_records`.
 */
export async function searchDoctorPatients(
  params: DoctorPatientSearchParams = {},
): Promise<PaginatedResponse<DoctorPatient>> {
  const yearFilter = normalizeBirthYearFilter({
    minYear: params.minYear,
    maxYear: params.maxYear,
  });

  if (!yearFilter.isValid) {
    throw new ApiError(
      yearFilter.errorMessage ?? 'Khoảng năm sinh không hợp lệ.',
      {
        code: '1001',
        status: 400,
      },
    );
  }

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const pageSize = Math.max(1, Math.floor(params.limit ?? 10));

  if (isMockEnabled('doctor')) {
    const rawPage = searchDoctorPatientsMock({
      ...params,
      page,
      limit: pageSize,
    });
    const parsed = paginatedDoctorPatientsSchema.parse(rawPage);
    return {
      items: parsed.items.map(mapParsedDtoToDomain),
      page: parsed.page,
      limit: parsed.limit,
      total_records: parsed.total_records,
      total_pages: resolveTotalPages(
        parsed.total_pages,
        parsed.total_records,
        parsed.limit,
      ),
    };
  }

  const trimmedKeyword = params.keyword?.trim();
  if (!trimmedKeyword) {
    const recordsPage = await listDoctorPendingRecords({
      page: 1,
      limit: 50,
    });
    const seenIds = new Set<string>();
    const uniqueRecords = recordsPage.items.filter(rec => {
      if (!rec.patient_id || seenIds.has(rec.patient_id)) {
        return false;
      }
      seenIds.add(rec.patient_id);
      return true;
    });

    const enrichedPatients: DoctorPatient[] = await Promise.all(
      uniqueRecords.map(async (rec): Promise<DoctorPatient> => {
        try {
          const detail = await getDoctorPatientDetail(rec.patient_id);
          return {
            id: detail.patientId,
            fullName: detail.fullName,
            phone: detail.phone ?? '',
            gender: detail.gender,
            yearOfBirth: detail.yearOfBirth ?? 0,
            career: detail.occupation,
            ethnic: detail.ethnicity,
            hamletAddress: detail.streetAddress,
            communeAddress: detail.wardCommune,
            cityAddress: detail.provinceCity,
            workPlace: null,
            healthInsuranceNumber: detail.healthInsuranceNumber,
            healthInsuranceValidate: detail.healthInsuranceValidUntil,
            nextOfKinName: detail.emergencyContactNameAndAddress,
            nextOfKinPhone: detail.emergencyContactPhoneNumber,
            firstVisit: false,
            createdAt: rec.created_at || null,
          };
        } catch {
          return {
            id: rec.patient_id,
            fullName: rec.patient_name ?? `Bệnh nhân #${rec.patient_id}`,
            phone: '',
            gender: 'other',
            yearOfBirth: 0,
            career: null,
            ethnic: null,
            hamletAddress: null,
            communeAddress: null,
            cityAddress: null,
            workPlace: null,
            healthInsuranceNumber: null,
            healthInsuranceValidate: null,
            nextOfKinName: null,
            nextOfKinPhone: null,
            firstVisit: false,
            createdAt: rec.created_at || null,
          };
        }
      }),
    );

    const filtered = enrichedPatients.filter(pat => {
      if (
        params.gender &&
        params.gender !== 'all' &&
        pat.gender !== params.gender
      ) {
        return false;
      }
      if (
        yearFilter.minYear !== undefined &&
        (pat.yearOfBirth <= 0 || pat.yearOfBirth < yearFilter.minYear)
      ) {
        return false;
      }
      if (
        yearFilter.maxYear !== undefined &&
        (pat.yearOfBirth <= 0 || pat.yearOfBirth > yearFilter.maxYear)
      ) {
        return false;
      }
      return true;
    });

    const startIdx = (page - 1) * pageSize;
    const pagedItems = filtered.slice(startIdx, startIdx + pageSize);
    return {
      items: pagedItems,
      page,
      limit: pageSize,
      total_records: filtered.length,
      total_pages: resolveTotalPages(undefined, filtered.length, pageSize),
    };
  }

  const queryParams: Record<string, string | number> = {
    page,
    page_size: pageSize,
    q: trimmedKeyword,
    ...toBirthYearQueryParams(yearFilter),
  };

  if (params.gender && params.gender !== 'all') {
    queryParams.gender = params.gender;
  }

  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    '/api/v1/doctor/patients/search',
    {
      params: queryParams,
    },
  );

  const parsed = paginatedDoctorPatientsSchema.parse(response.data.data);
  return {
    items: parsed.items.map(mapParsedDtoToDomain),
    page: parsed.page,
    limit: parsed.limit,
    total_records: parsed.total_records,
    total_pages: resolveTotalPages(
      parsed.total_pages,
      parsed.total_records,
      parsed.limit,
    ),
  };
}

/**
 * Fetch detailed patient profile including BHYT via OpenAPI
 * `GET /api/v1/doctor/patients/{patient_id}`.
 */
export async function getDoctorPatientDetail(
  patientId: string,
): Promise<DoctorPatientDetail> {
  if (isMockEnabled('doctor')) {
    const rawDetail = getDoctorPatientDetailMock(patientId);
    const parsed = doctorPatientDetailSchema.parse(rawDetail);
    return mapParsedDetailToDomain(parsed);
  }

  const response = await apiClient.get<SlideApiEnvelope<unknown>>(
    `/api/v1/doctor/patients/${encodeURIComponent(patientId)}`,
  );

  const parsed = doctorPatientDetailSchema.parse(response.data.data);
  return mapParsedDetailToDomain(parsed);
}

export interface CreatedDoctorPatient extends DoctorPatient {
  temporaryPassword?: string;
  createdViaFallback?: boolean;
}

function isUnsupportedCreatePatientError(error: unknown): boolean {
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

function generateTemporaryPatientPassword(phone: string): string {
  const suffix = phone.replace(/\D/g, '').slice(-4).padStart(4, '0');
  return `DrMd@${suffix}!`;
}

/**
 * `docpat02`: Create a new patient profile with demographics & BHYT.
 * Blocked when offline per ADR-0004 (read-only offline mode).
 * Falls back to `POST /api/v1/auth/register` + `GET /api/v1/doctor/patients/search`
 * when `POST /api/v1/doctor/patients` is unsupported (404/405/500/1012),
 * without altering the current doctor's auth session.
 */
export async function createDoctorPatient(
  payload: CreateDoctorPatientPayload,
): Promise<CreatedDoctorPatient> {
  if (isOfflineReadOnlyMode()) {
    throw new ApiError(
      'Đang ngoại tuyến — không thể tạo mới bệnh nhân khi mất kết nối mạng.',
      {
        code: 'NETWORK_ERROR',
      },
    );
  }

  if (isMockEnabled('doctor')) {
    const rawCreated = createDoctorPatientMock(payload);
    const parsed = doctorPatientDtoSchema.parse(rawCreated);
    return mapParsedDtoToDomain(parsed);
  }

  try {
    const response = await apiClient.post<SlideApiEnvelope<DoctorPatientDto>>(
      '/api/v1/doctor/patients',
      payload,
    );

    const parsed = doctorPatientDtoSchema.parse(response.data.data);
    return mapParsedDtoToDomain(parsed);
  } catch (error) {
    if (!isUnsupportedCreatePatientError(error)) {
      throw error;
    }

    const normalizedPhone = payload.phone.trim();
    const temporaryPassword = generateTemporaryPatientPassword(normalizedPhone);
    const registerPayload: Record<string, unknown> = {
      full_name: payload.full_name.trim(),
      phone_number: normalizedPhone,
      username: normalizedPhone,
      password: temporaryPassword,
      confirm_password: temporaryPassword,
      date_of_birth: `${payload.year_of_birth}-01-01`,
      gender: payload.gender === 'female' ? 'Nu' : 'Nam',
      ...(payload.city_address ? { province_city: payload.city_address } : {}),
      ...(payload.commune_address
        ? { ward_commune: payload.commune_address }
        : {}),
      ...(payload.hamlet_address
        ? { street_address: payload.hamlet_address }
        : {}),
    };

    const registerResponse = await apiClient.post<SlideApiEnvelope<unknown>>(
      '/api/v1/auth/register',
      registerPayload,
    );

    // Resolve the real patient_id via doctor search without touching doctor session
    try {
      const searchResult = await searchDoctorPatients({
        keyword: normalizedPhone,
        page: 1,
        limit: 10,
      });
      const matched =
        searchResult.items.find(item => item.phone === normalizedPhone) ??
        searchResult.items[0];
      if (matched) {
        return {
          ...matched,
          temporaryPassword,
          createdViaFallback: true,
        };
      }
    } catch {
      // Fall through to register response data if search fails transiently
    }

    const rawReg = (registerResponse.data?.data ?? {}) as Record<
      string,
      unknown
    >;
    const fallbackId = String(
      rawReg.patient_id ?? rawReg.user_id ?? rawReg.id ?? normalizedPhone,
    );
    return {
      id: fallbackId,
      fullName: payload.full_name.trim(),
      phone: normalizedPhone,
      gender: payload.gender,
      yearOfBirth: payload.year_of_birth,
      career: payload.career ?? null,
      ethnic: payload.ethnic ?? null,
      hamletAddress: payload.hamlet_address ?? null,
      communeAddress: payload.commune_address ?? null,
      cityAddress: payload.city_address ?? null,
      workPlace: payload.work_place ?? null,
      healthInsuranceNumber: payload.health_insurance_number ?? null,
      healthInsuranceValidate: payload.health_insurance_validate ?? null,
      nextOfKinName: payload.next_of_kin_name ?? null,
      nextOfKinPhone: payload.next_of_kin_phone ?? null,
      firstVisit: true,
      createdAt: new Date().toISOString(),
      temporaryPassword,
      createdViaFallback: true,
    };
  }
}
