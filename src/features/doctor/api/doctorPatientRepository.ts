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
import {
  createDoctorPatientMock,
  searchDoctorPatientsMock,
  type CreateDoctorPatientPayload,
  type DoctorPatient,
  type DoctorPatientDto,
  type DoctorPatientSearchParams,
} from './doctorPatientMock';

export type {
  CreateDoctorPatientPayload,
  DoctorPatient,
  DoctorPatientDto,
  DoctorPatientSearchParams,
};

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

const doctorPatientDtoSchema = z.object({
  id: z.union([z.string(), z.number()]).transform(String),
  full_name: z.string(),
  phone: z.string(),
  gender: z.enum(['male', 'female', 'other']),
  year_of_birth: zodStringNumber,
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
});

const paginatedDoctorPatientsSchema = z.object({
  items: z.array(doctorPatientDtoSchema),
  page: zodStringNumber,
  limit: zodStringNumber,
  total_records: zodStringNumber,
  total_pages: zodStringNumber.optional(),
});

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

/**
 * `docpat01`: Search doctor's patients with keyword, gender, birth year range/exact, and pagination.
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
        code: '1002',
        status: 400,
      },
    );
  }

  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.floor(params.limit ?? 10));

  if (isMockEnabled('doctor')) {
    const rawPage = searchDoctorPatientsMock({
      ...params,
      page,
      limit,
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

  const queryParams: Record<string, string | number> = {
    page,
    limit,
    ...toBirthYearQueryParams(yearFilter),
  };

  const trimmedKeyword = params.keyword?.trim();
  if (trimmedKeyword) {
    queryParams.keyword = trimmedKeyword;
  }
  if (params.gender && params.gender !== 'all') {
    queryParams.gender = params.gender;
  }

  const response = await apiClient.get<
    SlideApiEnvelope<PaginatedResponse<DoctorPatientDto>>
  >('/api/v1/doctor/patients', {
    params: queryParams,
  });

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
 * `docpat02`: Create a new patient profile with demographics & BHYT.
 * Blocked when offline per ADR-0004 (read-only offline mode).
 */
export async function createDoctorPatient(
  payload: CreateDoctorPatientPayload,
): Promise<DoctorPatient> {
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

  const response = await apiClient.post<SlideApiEnvelope<DoctorPatientDto>>(
    '/api/v1/doctor/patients',
    payload,
  );

  const parsed = doctorPatientDtoSchema.parse(response.data.data);
  return mapParsedDtoToDomain(parsed);
}
