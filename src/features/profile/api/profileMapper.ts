import { z } from 'zod';
import type {
  BackendProfileDto,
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
  user_id?: string | number;
  gender?: string | null;
  year_of_birth?: number | string | null;
  phone?: string | null;
};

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

function parseYearOfBirth(
  value: unknown,
  fallback: number | null,
): number | null {
  if (value === undefined || value === null) {
    return fallback;
  }
  const parsed = zodOptionalStringNumber.safeParse(value);
  if (parsed.success && parsed.data !== undefined) {
    return Math.trunc(parsed.data);
  }
  return fallback;
}

export function mapDtoToPatientProfile(
  dto: RawProfileDto,
  fallback?: Partial<PatientProfile>,
): PatientProfile {
  const rawId = dto.id ?? dto.user_id ?? fallback?.id ?? '';
  const hasThreeLevelAddress =
    dto.hamlet_address !== undefined ||
    dto.commune_address !== undefined ||
    dto.city_address !== undefined;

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
      fallback?.yearOfBirth ?? null,
    ),
    career:
      dto.career !== undefined || dto.occupation !== undefined
        ? normalizeNullableString(dto.career ?? dto.occupation)
        : fallback?.career ?? null,
    ethnic:
      dto.ethnic !== undefined
        ? normalizeNullableString(dto.ethnic)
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
      dto.health_insurance_validate !== undefined
        ? normalizeNullableString(dto.health_insurance_validate)
        : fallback?.healthInsuranceValidate ?? null,
    nextOfKinName:
      dto.next_of_kin_name !== undefined
        ? normalizeNullableString(dto.next_of_kin_name)
        : fallback?.nextOfKinName ?? null,
    nextOfKinPhone:
      dto.next_of_kin_phone !== undefined
        ? normalizeNullableString(dto.next_of_kin_phone)
        : fallback?.nextOfKinPhone ?? null,
    firstVisit: parseFirstVisit(dto.first_visit, fallback?.firstVisit ?? false),
  };
}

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

export function createProfileFormSchema(
  currentYear: number = new Date().getFullYear(),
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
          if (!/^\d{4}$/.test(value)) {
            return false;
          }
          return validateYearOfBirth(Number(value), currentYear).valid;
        },
        {
          message: `Năm sinh phải nằm trong khoảng ${MIN_BIRTH_YEAR}–${currentYear}.`,
        },
      ),
    career: z.string(),
    ethnic: z.string(),
    hamletAddress: z.string(),
    communeAddress: z.string(),
    cityAddress: z.string(),
    workPlace: z.string(),
    healthInsuranceNumber: z.string(),
    healthInsuranceValidate: z.string(),
    nextOfKinName: z.string(),
    nextOfKinPhone: z
      .string()
      .trim()
      .refine(
        value => value.length === 0 || /^0\d{8,10}$/.test(value),
        'Số điện thoại người thân không hợp lệ.',
      ),
  });
}

export type ProfileFormValues = z.infer<
  ReturnType<typeof createProfileFormSchema>
>;
