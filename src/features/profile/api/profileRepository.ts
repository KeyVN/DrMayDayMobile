import type { SlideApiEnvelope } from '../../../contracts/api.contract';
import type {
  PatientProfile,
  UpdateProfilePayload,
} from '../../../contracts/profile.contract';
import { apiClient } from '../../../core/api/apiClient';
import { isMockEnabled } from '../../../core/config/mockConfig';
import {
  mapDtoToPatientProfile,
  mapProfileToBackendUpdateDto,
  type RawProfileDto,
} from './profileMapper';
import { getMockProfile, updateMockProfile } from './profileMock';

export const PROFILE_QUERY_KEY = ['profile', 'me'] as const;

export interface ProfileRepositoryOptions {
  useMock?: boolean;
  previousProfile?: PatientProfile | null;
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

export async function getProfile(
  options: ProfileRepositoryOptions = {},
): Promise<PatientProfile> {
  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    return getMockProfile();
  }

  const response = await apiClient.get<
    SlideApiEnvelope<RawProfileDto> | RawProfileDto
  >('/api/v1/profile');
  const dto = unwrapProfileDto(response.data);
  return mapDtoToPatientProfile(dto, options.previousProfile ?? undefined);
}

export async function updateProfile(
  payload: UpdateProfilePayload,
  options: ProfileRepositoryOptions = {},
): Promise<PatientProfile> {
  const useMock = options.useMock ?? isMockEnabled('profile');
  if (useMock) {
    return updateMockProfile(payload);
  }

  const backendBody = mapProfileToBackendUpdateDto(payload);
  const response = await apiClient.put<
    SlideApiEnvelope<RawProfileDto> | RawProfileDto
  >('/api/v1/profile', backendBody);

  const dto = unwrapProfileDto(response.data);
  const fallback: Partial<PatientProfile> = {
    ...(options.previousProfile ?? {}),
    ...payload,
  };
  return mapDtoToPatientProfile(dto, fallback);
}
