import type {
  PatientProfile,
  SlideProfileDto,
  UpdateProfilePayload,
} from '../../../contracts/profile.contract';
import { ApiError } from '../../../core/api/apiClient';
import {
  mapDtoToPatientProfile,
  mapProfileToSlideUpdateDto,
  validateYearOfBirth,
} from './profileMapper';

export const DEFAULT_MOCK_PROFILE_DTO: SlideProfileDto = {
  id: '2',
  full_name: 'Nguyễn Văn Bệnh Nhân',
  gender: 'male',
  year_of_birth: 1996,
  career: 'Hoc sinh - Sinh vien',
  ethnic: 'Kinh',
  hamlet_address: 'Số 1 Đại Cồ Việt',
  commune_address: 'Hai Bà Trưng',
  city_address: 'Hà Nội',
  work_place: 'Đại học Bách Khoa Hà Nội',
  health_insurance_number: 'GD4010123456789',
  health_insurance_validate: '2027-12-31',
  next_of_kin_name: 'Nguyễn Thị Lan',
  next_of_kin_phone: '0912345678',
  first_visit: false,
};

let currentMockProfileDto: SlideProfileDto = { ...DEFAULT_MOCK_PROFILE_DTO };

export function resetMockProfile(): void {
  currentMockProfileDto = { ...DEFAULT_MOCK_PROFILE_DTO };
}

export async function getMockProfile(): Promise<PatientProfile> {
  return mapDtoToPatientProfile(currentMockProfileDto);
}

export async function updateMockProfile(
  payload: UpdateProfilePayload,
): Promise<PatientProfile> {
  const birthValidation = validateYearOfBirth(payload.yearOfBirth);
  if (!birthValidation.valid) {
    throw new ApiError(birthValidation.error ?? 'Năm sinh không hợp lệ', {
      code: '1003',
      status: 400,
    });
  }

  const slidePatch = mapProfileToSlideUpdateDto(payload);
  currentMockProfileDto = {
    ...currentMockProfileDto,
    ...slidePatch,
  };

  return mapDtoToPatientProfile(currentMockProfileDto);
}
