import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  AvatarResponse,
  AvatarUploadFile,
  BranchSummary,
  PatientProfile,
  UpdateProfilePayload,
} from '../../../contracts/profile.contract';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import { isNotFoundApiError } from '../../../core/api/errorCodes';
import { isMockEnabled } from '../../../core/config/mockConfig';
import {
  getSessionState,
  registerSensitiveCacheClearer,
} from '../../../core/session/sessionStore';
import {
  normalizeLocalMediaUri,
  normalizeMediaMimeType,
  validateMediaFile,
} from '../../media/services/imageValidator';
import {
  MIN_BIRTH_YEAR,
  mapAvatarResponse,
  mapBranchListResponse,
  mapDtoToEmployeeProfile,
  mapDtoToPatientProfile,
  mapProfileToEmployeeUpdateDto,
  mapProfileToPatientUpdateDto,
  mapProfileToPersonUpdateDto,
  type RawBranchDto,
  type RawBranchListEnvelope,
  type RawEmployeeProfileDto,
  type RawProfileDto,
} from './profileMapper';
import {
  deleteMockProfileAvatar,
  getMockProfile,
  listMockBranches,
  updateMockProfile,
  uploadMockProfileAvatar,
} from './profileMock';

export const PROFILE_QUERY_KEY = ['profile', 'me'] as const;
export const BRANCHES_QUERY_KEY = ['profile', 'branches'] as const;

export interface ProfileRepositoryOptions {
  useMock?: boolean;
  previousProfile?: PatientProfile | null;
}

const cachedPersonDobById = new Map<string, string>();
const cachedPersonBirthYearById = new Map<string, number>();

export function resetProfileRepositoryCache(): void {
  cachedPersonDobById.clear();
  cachedPersonBirthYearById.clear();
}

registerSensitiveCacheClearer(resetProfileRepositoryCache);

function unwrapDto<T extends object>(body: SlideApiEnvelope<T> | T): T {
  if (
    body &&
    typeof body === 'object' &&
    'data' in body &&
    body.data &&
    typeof body.data === 'object'
  ) {
    return body.data;
  }
  return body as T;
}

function rememberBirthYear(key: string, year: number): void {
  if (year < MIN_BIRTH_YEAR || year > 2100) {
    return;
  }
  const existingDob = cachedPersonDobById.get(key);
  if (existingDob && !existingDob.startsWith(`${year}-`)) {
    cachedPersonDobById.delete(key);
  }
  cachedPersonBirthYearById.set(key, year);
}

function rememberPersonDob(dto: RawProfileDto): void {
  const id = dto.person_id ?? dto.id ?? dto.user_id;
  if (id === undefined || id === null) {
    return;
  }
  const key = String(id);
  const dob = dto.date_of_birth;
  if (typeof dob === 'string') {
    const trimmed = dob.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      cachedPersonDobById.set(key, trimmed);
      cachedPersonBirthYearById.set(key, Number(trimmed.slice(0, 4)));
    } else if (/^\d{4}$/.test(trimmed)) {
      rememberBirthYear(key, Number(trimmed));
    }
  } else if (typeof dob === 'number' && Number.isInteger(dob)) {
    rememberBirthYear(key, dob);
  }
}

function isSubProfileMissingError(error: unknown): boolean {
  if (isNotFoundApiError(error)) {
    return true;
  }
  if (error instanceof ApiError) {
    const rawCode = error.normalized?.rawCode;
    return rawCode === '3007' || rawCode === '3009' || rawCode === 3009;
  }
  return false;
}

export async function getPersonProfile(
  options: ProfileRepositoryOptions = {},
): Promise<PatientProfile> {
  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    return getMockProfile();
  }
  const personRes = await apiClient.get<
    SlideApiEnvelope<RawProfileDto> | RawProfileDto
  >('/api/v1/profile/person');
  const personDto = unwrapDto(personRes.data);
  rememberPersonDob(personDto);
  return mapDtoToPatientProfile(
    personDto,
    options.previousProfile ?? undefined,
  );
}

export async function uploadProfileAvatar(
  file: AvatarUploadFile,
  options: Pick<ProfileRepositoryOptions, 'useMock'> = {},
): Promise<AvatarResponse> {
  const normalizedUri = normalizeLocalMediaUri(file.uri ?? '');
  const fileName = file.name?.trim() || 'avatar.jpg';
  const normalizedMime =
    normalizeMediaMimeType(file.type, fileName || normalizedUri) ||
    'image/jpeg';

  const validation = validateMediaFile({
    uri: normalizedUri,
    fileName,
    mimeType: normalizedMime,
  });
  if (!validation.valid) {
    const canonicalCode = validation.error.code === '1006' ? '1009' : '1010';
    throw new ApiError(validation.error.message, {
      code: canonicalCode,
      status: canonicalCode === '1009' ? 413 : 415,
    });
  }

  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    return uploadMockProfileAvatar({
      uri: normalizedUri,
      name: fileName,
      type: normalizedMime,
    });
  }

  const formData = new FormData();
  formData.append('file', {
    uri: normalizedUri,
    name: fileName,
    type: normalizedMime,
  } as unknown as Blob);

  const res = await apiClient.put<
    SlideApiEnvelope<AvatarResponse> | AvatarResponse
  >('/api/v1/profile/avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return mapAvatarResponse(res.data);
}

export async function deleteProfileAvatar(
  options: Pick<ProfileRepositoryOptions, 'useMock'> = {},
): Promise<void> {
  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    await deleteMockProfileAvatar();
    return;
  }
  await apiClient.delete('/api/v1/profile/avatar');
}

export const uploadAvatar = uploadProfileAvatar;
export const deleteAvatar = deleteProfileAvatar;

export async function listBranches(
  options: Pick<ProfileRepositoryOptions, 'useMock'> = {},
): Promise<BranchSummary[]> {
  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    return listMockBranches();
  }

  const res = await apiClient.get<
    | SlideApiEnvelope<RawBranchListEnvelope | RawBranchDto[]>
    | RawBranchListEnvelope
    | RawBranchDto[]
  >('/api/v1/branches');
  return mapBranchListResponse(unwrapDto(res.data));
}

export async function getProfile(
  options: ProfileRepositoryOptions = {},
): Promise<PatientProfile> {
  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    return getMockProfile();
  }

  const role = getSessionState().role;
  const personRes = await apiClient.get<
    SlideApiEnvelope<RawProfileDto> | RawProfileDto
  >('/api/v1/profile/person');
  const personDto = unwrapDto(personRes.data);
  rememberPersonDob(personDto);

  if (role === 'DOCTOR') {
    let branchId: number | null = null;
    try {
      const employeeRes = await apiClient.get<
        SlideApiEnvelope<RawEmployeeProfileDto> | RawEmployeeProfileDto
      >('/api/v1/profile/employee');
      const employeeProfile = mapDtoToEmployeeProfile(
        unwrapDto(employeeRes.data),
      );
      branchId = employeeProfile.branchId;
    } catch (error) {
      if (!isSubProfileMissingError(error)) {
        throw error;
      }
    }

    let branches: BranchSummary[] = [];
    try {
      branches = await listBranches({ useMock: false });
    } catch {
      branches = [];
    }

    const branchName =
      branchId !== null
        ? branches.find(branch => branch.branchId === branchId)?.branchName ??
          null
        : null;

    return mapDtoToPatientProfile(
      {
        ...personDto,
        branch_id: branchId,
        branch_name: branchName,
      },
      options.previousProfile ?? undefined,
    );
  }

  let patientDto: RawProfileDto = {};
  try {
    const patientRes = await apiClient.get<
      SlideApiEnvelope<RawProfileDto> | RawProfileDto
    >('/api/v1/profile/patient');
    patientDto = unwrapDto(patientRes.data);
  } catch (error) {
    if (!isSubProfileMissingError(error)) {
      throw error;
    }
  }

  return mapDtoToPatientProfile(
    { ...personDto, ...patientDto },
    options.previousProfile ?? undefined,
  );
}

export async function updateProfile(
  payload: UpdateProfilePayload,
  options: ProfileRepositoryOptions = {},
): Promise<PatientProfile> {
  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    return updateMockProfile(payload);
  }

  const role = getSessionState().role;
  let personId = Number(options.previousProfile?.id ?? '');
  const hasKnownDob =
    cachedPersonDobById.has(String(personId)) ||
    cachedPersonBirthYearById.has(String(personId));
  const needsDobLookup =
    payload.yearOfBirth !== undefined &&
    payload.yearOfBirth !== null &&
    (!Number.isInteger(personId) || personId <= 0 || !hasKnownDob);
  if (!Number.isInteger(personId) || personId <= 0 || needsDobLookup) {
    try {
      const personRes = await apiClient.get<
        SlideApiEnvelope<RawProfileDto> | RawProfileDto
      >('/api/v1/profile/person');
      const fetchedPerson = unwrapDto(personRes.data);
      rememberPersonDob(fetchedPerson);
      if (!Number.isInteger(personId) || personId <= 0) {
        personId = Number(
          fetchedPerson.person_id ??
            fetchedPerson.id ??
            fetchedPerson.user_id ??
            0,
        );
      }
    } catch (error) {
      if (!Number.isInteger(personId) || personId <= 0) {
        throw error;
      }
    }
  }

  const previousDateOfBirth =
    personId > 0 ? cachedPersonDobById.get(String(personId)) ?? null : null;
  const previousBirthYear =
    personId > 0
      ? cachedPersonBirthYearById.get(String(personId)) ??
        options.previousProfile?.yearOfBirth ??
        null
      : options.previousProfile?.yearOfBirth ?? null;

  let mergedDto: RawProfileDto = {};

  const personBody = mapProfileToPersonUpdateDto(payload, {
    previousDateOfBirth,
    previousBirthYear,
  });
  if (Object.keys(personBody).length > 0) {
    const personUpdateRes = await apiClient.put<
      SlideApiEnvelope<RawProfileDto> | RawProfileDto
    >('/api/v1/profile/person', personBody);
    const updatedPersonDto = unwrapDto(personUpdateRes.data);
    rememberPersonDob(updatedPersonDto);
    mergedDto = { ...mergedDto, ...updatedPersonDto };
  }

  if (role === 'DOCTOR' && Number.isInteger(personId) && personId > 0) {
    const employeeBody = mapProfileToEmployeeUpdateDto(payload, personId);
    if (employeeBody !== null) {
      const employeeUpdateRes = await apiClient.put<
        SlideApiEnvelope<RawEmployeeProfileDto> | RawEmployeeProfileDto
      >('/api/v1/profile/employee', employeeBody);
      const updatedEmployee = mapDtoToEmployeeProfile(
        unwrapDto(employeeUpdateRes.data),
      );
      mergedDto = {
        ...mergedDto,
        branch_id: updatedEmployee.branchId,
      };
    }
  } else if (role !== 'DOCTOR' && Number.isInteger(personId) && personId > 0) {
    const patientBody = mapProfileToPatientUpdateDto(payload, personId);
    if (patientBody !== null) {
      try {
        const patientUpdateRes = await apiClient.put<
          SlideApiEnvelope<RawProfileDto> | RawProfileDto
        >('/api/v1/profile/patient', patientBody);
        const updatedPatientDto = unwrapDto(patientUpdateRes.data);
        mergedDto = { ...mergedDto, ...updatedPatientDto };
      } catch (error) {
        if (!isSubProfileMissingError(error)) {
          throw error;
        }
      }
    }
  }

  const fallback: Partial<PatientProfile> = {
    ...(options.previousProfile ?? {}),
    ...payload,
    ...(Number.isInteger(personId) && personId > 0
      ? { id: String(personId) }
      : {}),
  };
  return mapDtoToPatientProfile(mergedDto, fallback);
}
