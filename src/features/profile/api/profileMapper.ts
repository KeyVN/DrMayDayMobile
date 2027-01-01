import {
  DOB_INVALID_ERROR,
  isValidCalendarYmd,
  parseBirthDateInputToYmd,
} from '../../auth/utils/authValidation';
import type {
  AvatarResponse,
  BackendProfileDto,
  BranchSummary,
  EmployeeProfile,
  PatientProfile,
  SlideGender,
  SlideProfileDto,
  UpdateProfilePayload,
} from '../../../contracts/profile.contract';
import {
  zodOptionalStringNumber,
  zodStringBoolean,
} from '../../../core/api/zodCoercion';

export const MIN_BIRTH_YEAR = 1900;

export type RawProfileDto = Partial<
  Omit<SlideProfileDto, 'id' | 'gender' | 'year_of_birth'> &
    Omit<BackendProfileDto, 'id' | 'gender' | 'year_of_birth'>
> & {
  id?: string | number;
  person_id?: string | number;
  user_id?: string | number;
  gender?: string | null;
  year_of_birth?: number | string | null;
  date_of_birth?: string | number | null;
  avatar_url?: string | null;
  phone?: string | null;
  phone_number?: string | null;
  province_city?: string | null;
  ward_commune?: string | null;
  address_line?: string | null;
  street_address?: string | null;
  ethnicity?: string | null;
  health_insurance_valid_until?: string | null;
  emergency_contact_name_address?: string | null;
  emergency_contact_name_and_address?: string | null;
  emergency_contact_phone?: string | null;
  emergency_contact_phone_number?: string | null;
  branch_id?: number | string | null;
  branch_name?: string | null;
};

export interface RawEmployeeProfileDto {
  person_id?: number | string | null;
  id?: number | string | null;
  branch_id?: number | string | null;
  branch_name?: string | null;
}

export interface BackendEmployeeUpdateDto {
  person_id: number;
  branch_id: number;
}

export interface RawBranchDto {
  branch_id?: number | string;
  id?: number | string;
  branch_name?: string | null;
  name?: string | null;
  address?: string | null;
  phone_number?: string | null;
  is_active?: boolean | string | null;
}

export interface RawBranchListEnvelope {
  items?: RawBranchDto[];
}

export type BackendOccupation =
  | 'Cong nhan'
  | 'Nong dan'
  | 'Hoc sinh - Sinh vien'
  | 'Can bo cong chuc'
  | 'Khac'
  | (string & {});

export interface BackendPersonUpdateDto {
  full_name?: string;
  date_of_birth?: string;
  gender?: 'Nam' | 'Nu';
  phone_number?: string;
  province_city?: string;
  ward_commune?: string;
  street_address?: string;
}

export interface BackendPatientUpdateDto {
  person_id: number;
  occupation?: BackendOccupation;
  ethnicity?: string;
  work_place?: string;
  health_insurance_number?: string;
  health_insurance_valid_until?: string;
  emergency_contact_name_and_address?: string;
  emergency_contact_phone_number?: string;
}

function normalizeNullableString(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function mapGenderToDomain(
  gender: string | null | undefined,
): SlideGender {
  if (!gender) {
    return 'other';
  }
  const normalized = gender.trim().toLowerCase();
  if (normalized === 'male' || normalized === 'nam') {
    return 'male';
  }
  if (normalized === 'female' || normalized === 'nữ' || normalized === 'nu') {
    return 'female';
  }
  return 'other';
}

export function mapGenderToBackend(gender: SlideGender): 'Nam' | 'Nữ' | 'Khác' {
  switch (gender) {
    case 'male':
      return 'Nam';
    case 'female':
      return 'Nữ';
    default:
      return 'Khác';
  }
}

export function splitAddressToThreeLevels(address: string | null | undefined): {
  hamletAddress: string | null;
  communeAddress: string | null;
  cityAddress: string | null;
} {
  const cleaned = normalizeNullableString(address);
  if (!cleaned) {
    return {
      hamletAddress: null,
      communeAddress: null,
      cityAddress: null,
    };
  }

  const parts = cleaned
    .split(',')
    .map(part => part.trim())
    .filter(part => part.length > 0);

  if (parts.length === 0) {
    return {
      hamletAddress: null,
      communeAddress: null,
      cityAddress: null,
    };
  }
  if (parts.length === 1) {
    return {
      hamletAddress: parts[0],
      communeAddress: null,
      cityAddress: null,
    };
  }
  if (parts.length === 2) {
    return {
      hamletAddress: null,
      communeAddress: parts[0],
      cityAddress: parts[1],
    };
  }

  const cityAddress = parts[parts.length - 1];
  const communeAddress = parts[parts.length - 2];
  const hamletAddress = parts.slice(0, parts.length - 2).join(', ');

  return {
    hamletAddress: hamletAddress || null,
    communeAddress: communeAddress || null,
    cityAddress: cityAddress || null,
  };
}

export function joinThreeLevelAddress(parts: {
  hamletAddress?: string | null;
  communeAddress?: string | null;
  cityAddress?: string | null;
}): string | null {
  const segments = [
    normalizeNullableString(parts.hamletAddress),
    normalizeNullableString(parts.communeAddress),
    normalizeNullableString(parts.cityAddress),
  ].filter((segment): segment is string => segment !== null);

  return segments.length > 0 ? segments.join(', ') : null;
}

export function validateYearOfBirth(
  year: number | null | undefined,
  currentYear: number = new Date().getFullYear(),
): { valid: boolean; error?: string } {
  if (year === null || year === undefined) {
    return { valid: true };
  }
  if (!Number.isInteger(year) || year < MIN_BIRTH_YEAR || year > currentYear) {
    return {
      valid: false,
      error: `Năm sinh phải nằm trong khoảng ${MIN_BIRTH_YEAR}–${currentYear}.`,
    };
  }
  return { valid: true };
}

function parseFirstVisit(value: unknown, fallback: boolean): boolean {
  if (value === undefined || value === null) {
    return fallback;
  }
  const parsed = zodStringBoolean.safeParse(value);
  return parsed.success ? parsed.data : fallback;
}

export const zodPersonDateOfBirth = z.union([
  z.string(),
  z.number(),
  z.null(),
  z.undefined(),
]);

export const avatarResponseSchema: z.ZodType<AvatarResponse> = z.object({
  avatar_url: z.string(),
});

export function mapAvatarResponse(raw: unknown): AvatarResponse {
  const payload =
    typeof raw === 'object' &&
    raw !== null &&
    'data' in raw &&
    typeof (raw as { data?: unknown }).data === 'object' &&
    (raw as { data?: unknown }).data !== null
      ? (raw as { data: unknown }).data
      : raw;
  return avatarResponseSchema.parse(payload);
}

function parseYearOfBirth(
  value: unknown,
  dateOfBirth: string | number | null | undefined,
  fallback: number | null,
): number | null {
  if (value !== undefined && value !== null) {
    const parsed = zodOptionalStringNumber.safeParse(value);
    if (parsed.success && parsed.data !== undefined) {
      return Math.trunc(parsed.data);
    }
  }
  const coercedDob = zodPersonDateOfBirth.safeParse(dateOfBirth);
  if (coercedDob.success) {
    const dob = coercedDob.data;
    if (typeof dob === 'number' && Number.isFinite(dob)) {
      const intVal = Math.trunc(dob);
      if (intVal >= MIN_BIRTH_YEAR && intVal <= 2100) {
        return intVal;
      }
      if (intVal > 0) {
        const ms = intVal > 1e11 ? intVal : intVal * 1000;
        const year = new Date(ms).getUTCFullYear();
        if (year >= MIN_BIRTH_YEAR && year <= 2100) {
          return year;
        }
      }
    } else if (typeof dob === 'string') {
      const trimmed = dob.trim();
      const match = /^(\d{4})/.exec(trimmed);
      if (match) {
        return Number(match[1]);
      }
    }
  }
  return fallback;
}

function parseOptionalPositiveInt(value: unknown): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const parsed = zodOptionalStringNumber.safeParse(value);
  if (parsed.success && parsed.data !== undefined) {
    const intVal = Math.trunc(parsed.data);
    return Number.isInteger(intVal) && intVal > 0 ? intVal : null;
  }
  return null;
}

export function mapDtoToEmployeeProfile(
  dto: RawEmployeeProfileDto,
): EmployeeProfile {
  return {
    personId: String(dto.person_id ?? dto.id ?? ''),
    branchId: parseOptionalPositiveInt(dto.branch_id),
    branchName: normalizeNullableString(dto.branch_name),
  };
}

export function mapBranchListResponse(
  raw: RawBranchListEnvelope | RawBranchDto[] | null | undefined,
): BranchSummary[] {
  const items = Array.isArray(raw)
    ? raw
    : Array.isArray(raw?.items)
    ? raw.items
    : [];

  return items
    .map((item): BranchSummary | null => {
      const branchId = parseOptionalPositiveInt(item.branch_id ?? item.id);
      const branchName = normalizeNullableString(item.branch_name ?? item.name);
      if (branchId === null || !branchName) {
        return null;
      }
      let isActive = true;
      if (item.is_active !== undefined && item.is_active !== null) {
        const parsedActive = zodStringBoolean.safeParse(item.is_active);
        if (parsedActive.success) {
          isActive = parsedActive.data;
        }
      }
      return {
        branchId,
        branchName,
        address: normalizeNullableString(item.address),
        phoneNumber: normalizeNullableString(item.phone_number),
        isActive,
      };
    })
    .filter((branch): branch is BranchSummary => branch !== null);
}

export function mapDtoToPatientProfile(
  dto: RawProfileDto,
  fallback?: Partial<PatientProfile>,
): PatientProfile {
  const rawId = dto.id ?? dto.person_id ?? dto.user_id ?? fallback?.id ?? '';
  const hasThreeLevelAddress =
    dto.hamlet_address !== undefined ||
    dto.commune_address !== undefined ||
    dto.city_address !== undefined;
  const hasPersonAddressFields =
    dto.address_line !== undefined ||
    dto.street_address !== undefined ||
    dto.ward_commune !== undefined ||
    dto.province_city !== undefined;

  let hamletAddress: string | null;
  let communeAddress: string | null;
  let cityAddress: string | null;
  let fullAddress: string | null;

  if (hasThreeLevelAddress) {
    hamletAddress = normalizeNullableString(dto.hamlet_address);
    communeAddress = normalizeNullableString(dto.commune_address);
    cityAddress = normalizeNullableString(dto.city_address);
    fullAddress =
      joinThreeLevelAddress({ hamletAddress, communeAddress, cityAddress }) ??
      normalizeNullableString(dto.address);
  } else if (hasPersonAddressFields) {
    const rawLine = normalizeNullableString(
      dto.address_line ?? dto.street_address,
    );
    const rawWard = normalizeNullableString(dto.ward_commune);
    const rawCity = normalizeNullableString(dto.province_city);
    if (!rawWard && !rawCity && rawLine && rawLine.includes(',')) {
      const split = splitAddressToThreeLevels(rawLine);
      hamletAddress = split.hamletAddress;
      communeAddress = split.communeAddress;
      cityAddress = split.cityAddress;
      fullAddress = rawLine;
    } else {
      hamletAddress = rawLine;
      communeAddress = rawWard;
      cityAddress = rawCity;
      fullAddress = joinThreeLevelAddress({
        hamletAddress,
        communeAddress,
        cityAddress,
      });
    }
  } else if (dto.address !== undefined) {
    const split = splitAddressToThreeLevels(dto.address);
    hamletAddress = split.hamletAddress;
    communeAddress = split.communeAddress;
    cityAddress = split.cityAddress;
    fullAddress = normalizeNullableString(dto.address);
  } else {
    hamletAddress = fallback?.hamletAddress ?? null;
    communeAddress = fallback?.communeAddress ?? null;
    cityAddress = fallback?.cityAddress ?? null;
    fullAddress =
      fallback?.fullAddress ??
      joinThreeLevelAddress({ hamletAddress, communeAddress, cityAddress });
  }

  return {
    id: String(rawId),
    fullName:
      normalizeNullableString(dto.full_name) ?? fallback?.fullName ?? '',
    gender:
      dto.gender !== undefined && dto.gender !== null
        ? mapGenderToDomain(dto.gender)
        : fallback?.gender ?? 'other',
    yearOfBirth: parseYearOfBirth(
      dto.year_of_birth,
      dto.date_of_birth,
      fallback?.yearOfBirth ?? null,
    ),
    dateOfBirth:
      typeof dto.date_of_birth === 'string' &&
      /^\d{4}-\d{2}-\d{2}/.test(dto.date_of_birth.trim())
        ? dto.date_of_birth.trim().slice(0, 10)
        : fallback?.dateOfBirth ?? null,
    career:
      dto.career !== undefined || dto.occupation !== undefined
        ? normalizeNullableString(dto.career ?? dto.occupation)
        : fallback?.career ?? null,
    ethnic:
      dto.ethnic !== undefined || dto.ethnicity !== undefined
        ? normalizeNullableString(dto.ethnic ?? dto.ethnicity)
        : fallback?.ethnic ?? null,
    hamletAddress,
    communeAddress,
    cityAddress,
    fullAddress,
    workPlace:
      dto.work_place !== undefined
        ? normalizeNullableString(dto.work_place)
        : fallback?.workPlace ?? null,
    healthInsuranceNumber:
      dto.health_insurance_number !== undefined || dto.bhyt_code !== undefined
        ? normalizeNullableString(dto.health_insurance_number ?? dto.bhyt_code)
        : fallback?.healthInsuranceNumber ?? null,
    healthInsuranceValidate:
      dto.health_insurance_validate !== undefined ||
      dto.health_insurance_valid_until !== undefined
        ? normalizeNullableString(
            dto.health_insurance_validate ?? dto.health_insurance_valid_until,
          )
        : fallback?.healthInsuranceValidate ?? null,
    nextOfKinName:
      dto.next_of_kin_name !== undefined ||
      dto.emergency_contact_name_address !== undefined ||
      dto.emergency_contact_name_and_address !== undefined
        ? normalizeNullableString(
            dto.next_of_kin_name ??
              dto.emergency_contact_name_address ??
              dto.emergency_contact_name_and_address,
          )
        : fallback?.nextOfKinName ?? null,
    nextOfKinPhone:
      dto.next_of_kin_phone !== undefined ||
      dto.emergency_contact_phone !== undefined ||
      dto.emergency_contact_phone_number !== undefined
        ? normalizeNullableString(
            dto.next_of_kin_phone ??
              dto.emergency_contact_phone ??
              dto.emergency_contact_phone_number,
          )
        : fallback?.nextOfKinPhone ?? null,
    firstVisit: parseFirstVisit(dto.first_visit, fallback?.firstVisit ?? false),
    ...(dto.avatar_url !== undefined || fallback?.avatarUrl !== undefined
      ? {
          avatarUrl:
            dto.avatar_url !== undefined
              ? normalizeNullableString(dto.avatar_url)
              : fallback?.avatarUrl ?? null,
        }
      : {}),
    ...(dto.branch_id !== undefined || fallback?.branchId !== undefined
      ? {
          branchId:
            dto.branch_id !== undefined
              ? parseOptionalPositiveInt(dto.branch_id)
              : fallback?.branchId ?? null,
        }
      : {}),
    ...(dto.branch_name !== undefined || fallback?.branchName !== undefined
      ? {
          branchName:
            dto.branch_name !== undefined
              ? normalizeNullableString(dto.branch_name)
              : fallback?.branchName ?? null,
        }
      : {}),
  };
}

export const mapPersonProfile = mapDtoToPatientProfile;
export const mapPatientProfile = mapDtoToPatientProfile;

export function mapProfileToBackendUpdateDto(
  payload: UpdateProfilePayload,
): Partial<BackendProfileDto> {
  const dto: Partial<BackendProfileDto> = {};

  if (payload.fullName !== undefined) {
    dto.full_name = payload.fullName.trim();
  }
  if (payload.gender !== undefined) {
    dto.gender = mapGenderToBackend(payload.gender);
  }
  if (payload.yearOfBirth !== undefined) {
    dto.year_of_birth = payload.yearOfBirth;
  }

  const hasAddressFields =
    payload.hamletAddress !== undefined ||
    payload.communeAddress !== undefined ||
    payload.cityAddress !== undefined ||
    payload.fullAddress !== undefined;

  if (hasAddressFields) {
    const joined = joinThreeLevelAddress({
      hamletAddress: payload.hamletAddress,
      communeAddress: payload.communeAddress,
      cityAddress: payload.cityAddress,
    });
    dto.address = joined ?? normalizeNullableString(payload.fullAddress);
  }

  if (payload.ethnic !== undefined) {
    dto.ethnic = normalizeNullableString(payload.ethnic);
  }
  if (payload.career !== undefined) {
    dto.occupation = normalizeNullableString(payload.career);
  }
  if (payload.healthInsuranceNumber !== undefined) {
    dto.bhyt_code = normalizeNullableString(payload.healthInsuranceNumber);
  }

  return dto;
}

export function mapProfileToSlideUpdateDto(
  payload: UpdateProfilePayload,
): Partial<SlideProfileDto> {
  const dto: Partial<SlideProfileDto> = {};

  if (payload.fullName !== undefined) {
    dto.full_name = payload.fullName.trim();
  }
  if (payload.gender !== undefined) {
    dto.gender = payload.gender;
  }
  if (payload.yearOfBirth !== undefined && payload.yearOfBirth !== null) {
    dto.year_of_birth = payload.yearOfBirth;
  }
  if (payload.career !== undefined) {
    dto.career = normalizeNullableString(payload.career);
  }
  if (payload.ethnic !== undefined) {
    dto.ethnic = normalizeNullableString(payload.ethnic);
  }
  if (payload.hamletAddress !== undefined) {
    dto.hamlet_address = normalizeNullableString(payload.hamletAddress);
  }
  if (payload.communeAddress !== undefined) {
    dto.commune_address = normalizeNullableString(payload.communeAddress);
  }
  if (payload.cityAddress !== undefined) {
    dto.city_address = normalizeNullableString(payload.cityAddress);
  }
  if (payload.workPlace !== undefined) {
    dto.work_place = normalizeNullableString(payload.workPlace);
  }
  if (payload.healthInsuranceNumber !== undefined) {
    dto.health_insurance_number = normalizeNullableString(
      payload.healthInsuranceNumber,
    );
  }
  if (payload.healthInsuranceValidate !== undefined) {
    dto.health_insurance_validate = normalizeNullableString(
      payload.healthInsuranceValidate,
    );
  }
  if (payload.nextOfKinName !== undefined) {
    dto.next_of_kin_name = normalizeNullableString(payload.nextOfKinName);
  }
  if (payload.nextOfKinPhone !== undefined) {
    dto.next_of_kin_phone = normalizeNullableString(payload.nextOfKinPhone);
  }
  if (payload.firstVisit !== undefined) {
    dto.first_visit = payload.firstVisit;
  }

  return dto;
}

import { z } from 'zod';

const OCCUPATION_ALIASES: Record<string, BackendOccupation> = {
  'cong nhan': 'Cong nhan',
  'công nhân': 'Cong nhan',
  'nong dan': 'Nong dan',
  'nông dân': 'Nong dan',
  'hs-sv': 'Hoc sinh - Sinh vien',
  'hs - sv': 'Hoc sinh - Sinh vien',
  'hs/sv': 'Hoc sinh - Sinh vien',
  'hoc sinh - sinh vien': 'Hoc sinh - Sinh vien',
  'học sinh - sinh viên': 'Hoc sinh - Sinh vien',
  'học sinh / sinh viên': 'Hoc sinh - Sinh vien',
  'học sinh': 'Hoc sinh - Sinh vien',
  'sinh viên': 'Hoc sinh - Sinh vien',
  'can bo cong chuc': 'Can bo cong chuc',
  'cán bộ công chức': 'Can bo cong chuc',
  khac: 'Khac',
  khác: 'Khac',
};

const VALID_BACKEND_OCCUPATIONS = new Set<BackendOccupation>([
  'Cong nhan',
  'Nong dan',
  'Hoc sinh - Sinh vien',
  'Can bo cong chuc',
  'Khac',
]);

export function normalizeBackendOccupation(
  career: string | null | undefined,
): BackendOccupation {
  const trimmed = career?.trim() ?? '';
  if (!trimmed) {
    return 'Khac';
  }
  if (VALID_BACKEND_OCCUPATIONS.has(trimmed as BackendOccupation)) {
    return trimmed;
  }
  const normalized = trimmed.toLowerCase();
  return OCCUPATION_ALIASES[normalized] ?? 'Khac';
}

/**
 * Maps domain `UpdateProfilePayload` to DrMayDayBackend `PUT /api/v1/profile/person`.
 * Backend requires `gender` in `^(Nam|Nu)$` (unaccented `Nu`) and rejects empty update payloads.
 */
export function mapProfileToPersonUpdateDto(
  payload: UpdateProfilePayload,
  options?: {
    previousDateOfBirth?: string | null;
    previousBirthYear?: number | null;
  },
): BackendPersonUpdateDto {
  const dto: BackendPersonUpdateDto = {};

  const fullName = normalizeNullableString(payload.fullName);
  if (fullName) {
    dto.full_name = fullName;
  }

  if (payload.gender === 'male') {
    dto.gender = 'Nam';
  } else if (payload.gender === 'female') {
    dto.gender = 'Nu';
  }

  const explicitDob = payload.dateOfBirth?.trim() ?? '';
  if (isValidCalendarYmd(explicitDob)) {
    dto.date_of_birth = explicitDob;
  } else if (
    payload.yearOfBirth !== undefined &&
    payload.yearOfBirth !== null
  ) {
    const year = Math.trunc(payload.yearOfBirth);
    const prevDob = options?.previousDateOfBirth?.trim();
    const prevBirthYear =
      options?.previousBirthYear !== undefined &&
      options?.previousBirthYear !== null &&
      Number.isFinite(options.previousBirthYear)
        ? Math.trunc(options.previousBirthYear)
        : null;
    if (prevDob && /^\d{4}-\d{2}-\d{2}$/.test(prevDob)) {
      dto.date_of_birth = prevDob.startsWith(`${year}-`)
        ? prevDob
        : `${year}-${prevDob.slice(5)}`;
    } else if (prevBirthYear !== year) {
      dto.date_of_birth = `${year}-01-01`;
    }
  }

  const streetAddress = normalizeNullableString(payload.hamletAddress);
  if (streetAddress) {
    dto.street_address = streetAddress;
  }

  const wardCommune = normalizeNullableString(payload.communeAddress);
  if (wardCommune) {
    dto.ward_commune = wardCommune;
  }

  const provinceCity = normalizeNullableString(payload.cityAddress);
  if (provinceCity) {
    dto.province_city = provinceCity;
  }

  return dto;
}

/**
 * Maps domain `UpdateProfilePayload` to DrMayDayBackend `PUT /api/v1/profile/patient`.
 * Returns `null` when no patient-specific fields are provided so Backend `hasUpdates()` is satisfied.
 */
export function mapProfileToPatientUpdateDto(
  payload: UpdateProfilePayload,
  personId: number,
): BackendPatientUpdateDto | null {
  const dto: BackendPatientUpdateDto = {
    person_id: personId,
  };
  let hasField = false;

  if (normalizeNullableString(payload.career)) {
    dto.occupation = normalizeBackendOccupation(payload.career);
    hasField = true;
  }

  const ethnicity = normalizeNullableString(payload.ethnic);
  if (ethnicity) {
    dto.ethnicity = ethnicity;
    hasField = true;
  }

  const workPlace = normalizeNullableString(payload.workPlace);
  if (workPlace) {
    dto.work_place = workPlace;
    hasField = true;
  }

  const bhyt = normalizeNullableString(payload.healthInsuranceNumber);
  if (bhyt) {
    dto.health_insurance_number = bhyt;
    hasField = true;
  }

  const validUntil = normalizeNullableString(payload.healthInsuranceValidate);
  if (validUntil && /^\d{4}-\d{2}-\d{2}$/.test(validUntil)) {
    dto.health_insurance_valid_until = validUntil;
    hasField = true;
  }

  const emergencyName = normalizeNullableString(payload.nextOfKinName);
  if (emergencyName) {
    dto.emergency_contact_name_and_address = emergencyName;
    hasField = true;
  }

  const emergencyPhone = normalizeNullableString(payload.nextOfKinPhone);
  if (emergencyPhone && /^\d{10}$/.test(emergencyPhone)) {
    dto.emergency_contact_phone_number = emergencyPhone;
    hasField = true;
  }

  return hasField ? dto : null;
}

/**
 * Maps domain `UpdateProfilePayload` to DrMayDayBackend `PUT /api/v1/profile/employee`.
 * Backend requires both `person_id` and `branch_id` to be non-null positive integers.
 */
export function mapProfileToEmployeeUpdateDto(
  payload: UpdateProfilePayload,
  personId: number,
): BackendEmployeeUpdateDto | null {
  const branchId = parseOptionalPositiveInt(payload.branchId);
  if (!Number.isInteger(personId) || personId <= 0 || branchId === null) {
    return null;
  }
  return {
    person_id: personId,
    branch_id: branchId,
  };
}

export function createProfileFormSchema(
  _currentYear: number = new Date().getFullYear(),
  options?: { allowLegacyBirthYear?: number | null },
) {
  return z.object({
    fullName: z.string().trim().min(1, 'Vui lòng nhập họ và tên.'),
    gender: z.enum(['male', 'female', 'other']),
    yearOfBirth: z
      .string()
      .trim()
      .refine(
        value => {
          if (value.length === 0) {
            return true;
          }
          if (/^\d{4}$/.test(value)) {
            return (
              options?.allowLegacyBirthYear !== undefined &&
              options?.allowLegacyBirthYear !== null &&
              Number(value) === Math.trunc(options.allowLegacyBirthYear)
            );
          }
          return isValidCalendarYmd(parseBirthDateInputToYmd(value));
        },
        {
          message: DOB_INVALID_ERROR,
        },
      ),
    career: z.string(),
    ethnic: z.string(),
    hamletAddress: z.string(),
    communeAddress: z.string(),
    cityAddress: z.string(),
    workPlace: z.string(),
    healthInsuranceNumber: z.string(),
    healthInsuranceValidate: z
      .string()
      .trim()
      .refine(
        value => value.length === 0 || /^\d{4}-\d{2}-\d{2}$/.test(value),
        'Hạn thẻ BHYT phải theo định dạng YYYY-MM-DD.',
      ),
    nextOfKinName: z.string(),
    nextOfKinPhone: z
      .string()
      .trim()
      .refine(
        value => value.length === 0 || /^0\d{9}$/.test(value),
        'Số điện thoại người thân phải gồm 10 chữ số bắt đầu bằng 0.',
      ),
  });
}

export type ProfileFormValues = z.infer<
  ReturnType<typeof createProfileFormSchema>
>;
