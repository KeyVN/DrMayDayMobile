import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  PatientProfile,
  UpdateProfilePayload,
} from '../../../contracts/profile.contract';
import { apiClient, ApiError } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import { getSessionState } from '../../../core/session/sessionStore';
import {
  mapDtoToPatientProfile,
  mapProfileToPatientUpdateDto,
  mapProfileToPersonUpdateDto,
  type RawProfileDto,
} from './profileMapper';
import { getMockProfile, updateMockProfile } from './profileMock';

export const PROFILE_QUERY_KEY = ['profile', 'me'] as const;

export interface ProfileRepositoryOptions {
  useMock?: boolean;
  previousProfile?: PatientProfile | null;
}

const cachedPersonDobById = new Map<string, string>();

export function resetProfileRepositoryCache(): void {
  cachedPersonDobById.clear();
}

function unwrapProfileDto(
  body: SlideApiEnvelope<RawProfileDto> | RawProfileDto,
): RawProfileDto {
  if (
    body &&
    typeof body === 'object' &&
    'data' in body &&
    body.data &&
    typeof body.data === 'object'
  ) {
    return body.data;
  }
  return body as RawProfileDto;
}

function rememberPersonDob(dto: RawProfileDto): void {
  const id = dto.person_id ?? dto.id ?? dto.user_id;
  if (
    id !== undefined &&
    id !== null &&
    typeof dto.date_of_birth === 'string'
  ) {
    cachedPersonDobById.set(String(id), dto.date_of_birth);
  }
}

function isPatientProfileMissingError(error: unknown): boolean {
  if (error instanceof ApiError) {
    const rawCode = error.normalized?.rawCode;
    return (
      error.code === '9994' ||
      rawCode === '3007' ||
      rawCode === '3009' ||
      rawCode === 3009 ||
      error.status === 404
    );
  }
  return false;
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
  const personDto = unwrapProfileDto(personRes.data);
  rememberPersonDob(personDto);

  let patientDto: RawProfileDto = {};
  if (role !== 'DOCTOR') {
    try {
      const patientRes = await apiClient.get<
        SlideApiEnvelope<RawProfileDto> | RawProfileDto
      >('/api/v1/profile/patient');
      patientDto = unwrapProfileDto(patientRes.data);
    } catch (error) {
      if (!isPatientProfileMissingError(error)) {
        throw error;
      }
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
  if (!Number.isInteger(personId) || personId <= 0) {
    const personRes = await apiClient.get<
      SlideApiEnvelope<RawProfileDto> | RawProfileDto
    >('/api/v1/profile/person');
    const fetchedPerson = unwrapProfileDto(personRes.data);
    rememberPersonDob(fetchedPerson);
    personId = Number(
      fetchedPerson.person_id ?? fetchedPerson.id ?? fetchedPerson.user_id ?? 0,
    );
  }

  const previousDateOfBirth =
    personId > 0 ? cachedPersonDobById.get(String(personId)) ?? null : null;

  let mergedDto: RawProfileDto = {};

  const personBody = mapProfileToPersonUpdateDto(payload, {
    previousDateOfBirth,
  });
  if (Object.keys(personBody).length > 0) {
    const personUpdateRes = await apiClient.put<
      SlideApiEnvelope<RawProfileDto> | RawProfileDto
    >('/api/v1/profile/person', personBody);
    const updatedPersonDto = unwrapProfileDto(personUpdateRes.data);
    rememberPersonDob(updatedPersonDto);
    mergedDto = { ...mergedDto, ...updatedPersonDto };
  }

  if (role !== 'DOCTOR' && Number.isInteger(personId) && personId > 0) {
    const patientBody = mapProfileToPatientUpdateDto(payload, personId);
    if (patientBody !== null) {
      try {
        const patientUpdateRes = await apiClient.put<
          SlideApiEnvelope<RawProfileDto> | RawProfileDto
        >('/api/v1/profile/patient', patientBody);
        const updatedPatientDto = unwrapProfileDto(patientUpdateRes.data);
        mergedDto = { ...mergedDto, ...updatedPatientDto };
      } catch (error) {
        if (!isPatientProfileMissingError(error)) {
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
