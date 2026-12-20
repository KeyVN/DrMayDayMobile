import type {
  AvatarResponse,
  AvatarUploadFile,
  BranchSummary,
  PatientProfile,
  SlideProfileDto,
  UpdateProfilePayload,
} from '../../../contracts/profile.contract';
import { ApiError } from '../../../core/api/apiClient';
import { getSessionState } from '../../../core/session/sessionStore';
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

export const DEFAULT_MOCK_BRANCHES: BranchSummary[] = [
  {
    branchId: 1,
    branchName: 'Cơ sở 1 - Hai Bà Trưng',
    address: 'Số 100 Lê Duẩn, Hai Bà Trưng, Hà Nội',
    phoneNumber: '02438881111',
    isActive: true,
  },
  {
    branchId: 2,
    branchName: 'Cơ sở 2 - Cầu Giấy',
    address: 'Số 55 Xuân Thủy, Cầu Giấy, Hà Nội',
    phoneNumber: '02438882222',
    isActive: true,
  },
];

export const DEFAULT_MOCK_DOCTOR_PROFILE_DTO: SlideProfileDto & {
  branch_id: number | null;
} = {
  id: '3',
  full_name: 'BS. Trần Minh Khoa',
  gender: 'male',
  year_of_birth: 1985,
  hamlet_address: 'Số 10 Phố Huế',
  commune_address: 'Hai Bà Trưng',
  city_address: 'Hà Nội',
  first_visit: false,
  branch_id: 1,
};

let currentMockProfileDto: SlideProfileDto & { avatar_url?: string | null } = {
  ...DEFAULT_MOCK_PROFILE_DTO,
};
let currentMockDoctorProfileDto: SlideProfileDto & {
  branch_id: number | null;
  avatar_url?: string | null;
} = { ...DEFAULT_MOCK_DOCTOR_PROFILE_DTO };

function resolveMockBranchName(branchId: number | null | undefined): string | null {
  if (branchId === null || branchId === undefined) {
    return null;
  }
  return (
    DEFAULT_MOCK_BRANCHES.find(branch => branch.branchId === branchId)
      ?.branchName ?? null
  );
}

export function resetMockProfile(): void {
  currentMockProfileDto = { ...DEFAULT_MOCK_PROFILE_DTO };
  currentMockDoctorProfileDto = { ...DEFAULT_MOCK_DOCTOR_PROFILE_DTO };
}

export async function uploadMockProfileAvatar(
  file: AvatarUploadFile,
): Promise<AvatarResponse> {
  const safeName = file.name?.trim() || 'avatar.jpg';
  const avatarUrl = `https://mock.drmayday.local/avatars/${Date.now()}-${safeName}`;
  if (getSessionState().role === 'DOCTOR') {
    currentMockDoctorProfileDto = {
      ...currentMockDoctorProfileDto,
      avatar_url: avatarUrl,
    };
  } else {
    currentMockProfileDto = {
      ...currentMockProfileDto,
      avatar_url: avatarUrl,
    };
  }
  return { avatar_url: avatarUrl };
}

export async function deleteMockProfileAvatar(): Promise<void> {
  if (getSessionState().role === 'DOCTOR') {
    currentMockDoctorProfileDto = {
      ...currentMockDoctorProfileDto,
      avatar_url: null,
    };
  } else {
    currentMockProfileDto = {
      ...currentMockProfileDto,
      avatar_url: null,
    };
  }
}

export async function listMockBranches(): Promise<BranchSummary[]> {
  return DEFAULT_MOCK_BRANCHES.map(branch => ({ ...branch }));
}

export async function getMockProfile(): Promise<PatientProfile> {
  if (getSessionState().role === 'DOCTOR') {
    return mapDtoToPatientProfile({
      ...currentMockDoctorProfileDto,
      branch_name: resolveMockBranchName(currentMockDoctorProfileDto.branch_id),
    });
  }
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
  if (getSessionState().role === 'DOCTOR') {
    const nextBranchId =
      payload.branchId !== undefined
        ? payload.branchId
        : currentMockDoctorProfileDto.branch_id;
    currentMockDoctorProfileDto = {
      ...currentMockDoctorProfileDto,
      ...slidePatch,
      branch_id: nextBranchId ?? null,
    };
    return mapDtoToPatientProfile({
      ...currentMockDoctorProfileDto,
      branch_name:
        payload.branchName ??
        resolveMockBranchName(currentMockDoctorProfileDto.branch_id),
    });
  }

  currentMockProfileDto = {
    ...currentMockProfileDto,
    ...slidePatch,
  };

  return mapDtoToPatientProfile(currentMockProfileDto);
}
