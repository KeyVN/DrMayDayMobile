import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import {
  getProfile,
  updateProfile,
} from '../../../src/features/profile/api/profileRepository';
import { resetMockProfile } from '../../../src/features/profile/api/profileMock';

describe('profileRepository', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetMockProfile();
  });

  describe('mock mode (USE_MOCK.profile = true)', () => {
    it('returns full SLIDE 2 profile and updates it in memory', async () => {
      const initial = await getProfile({ useMock: true });
      expect(initial.fullName).toBeTruthy();
      expect(initial.hamletAddress).toBeTruthy();
      expect(initial.workPlace).toBeTruthy();

      const updated = await updateProfile(
        {
          fullName: 'Nguyễn Văn Mock',
          gender: 'female',
          yearOfBirth: 1995,
          career: 'Công nhân',
          hamletAddress: 'Số 10 Xuân Thủy',
          communeAddress: 'Cầu Giấy',
          cityAddress: 'Hà Nội',
          healthInsuranceNumber: 'GD4010999888777',
          nextOfKinName: 'Nguyễn Thị M',
          nextOfKinPhone: '0912345678',
        },
        { useMock: true },
      );

      expect(updated.fullName).toBe('Nguyễn Văn Mock');
      expect(updated.gender).toBe('female');
      expect(updated.fullAddress).toBe('Số 10 Xuân Thủy, Cầu Giấy, Hà Nội');
      expect(updated.healthInsuranceNumber).toBe('GD4010999888777');

      const refetched = await getProfile({ useMock: true });
      expect(refetched.fullName).toBe('Nguyễn Văn Mock');
    });

    it('rejects invalid year_of_birth with normalized code 1003 (mapped from 2003)', async () => {
      await expect(
        updateProfile({ yearOfBirth: 1850 }, { useMock: true }),
      ).rejects.toMatchObject({
        name: 'ApiError',
        code: '1003',
      });
    });
  });

  describe('real API mode (USE_MOCK.profile = false)', () => {
    it('calls GET /api/v1/profile and maps DrMayDayBackend response to PatientProfile', async () => {
      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: 1000,
          message: 'Success',
          data: {
            user_id: 2,
            full_name: 'Nguyễn Văn Bệnh Nhân',
            phone: '0912345678',
            gender: 'Nam',
            year_of_birth: 1996,
            address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
            ethnic: 'Kinh',
            occupation: 'Hoc sinh - Sinh vien',
            bhyt_code: 'GD4010123456789',
          },
        },
      });

      const profile = await getProfile({ useMock: false });

      expect(getSpy).toHaveBeenCalledWith('/api/v1/profile');
      expect(profile.id).toBe('2');
      expect(profile.gender).toBe('male');
      expect(profile.career).toBe('Hoc sinh - Sinh vien');
      expect(profile.healthInsuranceNumber).toBe('GD4010123456789');
      expect(profile.hamletAddress).toBe('Số 1 Đại Cồ Việt');
      expect(profile.communeAddress).toBe('Hai Bà Trưng');
      expect(profile.cityAddress).toBe('Hà Nội');
    });

    it('calls PUT /api/v1/profile with Backend DTO and preserves SLIDE 2 extra fields', async () => {
      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: {
          code: 1000,
          message: 'Cập nhật thông tin thành công',
          data: {
            user_id: 2,
            full_name: 'Nguyễn Văn Cập Nhật',
            gender: 'Nam',
            year_of_birth: 1996,
            address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
            ethnic: 'Kinh',
            occupation: 'Hoc sinh - Sinh vien',
            bhyt_code: 'GD4010123456789',
          },
        },
      });

      const updated = await updateProfile(
        {
          fullName: 'Nguyễn Văn Cập Nhật',
          gender: 'male',
          yearOfBirth: 1996,
          career: 'Hoc sinh - Sinh vien',
          ethnic: 'Kinh',
          hamletAddress: 'Số 1 Đại Cồ Việt',
          communeAddress: 'Hai Bà Trưng',
          cityAddress: 'Hà Nội',
          workPlace: 'ĐH Bách Khoa',
          healthInsuranceNumber: 'GD4010123456789',
          healthInsuranceValidate: '2027-12-31',
          nextOfKinName: 'Nguyễn Thị B',
          nextOfKinPhone: '0909123456',
        },
        { useMock: false },
      );

      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile', {
        full_name: 'Nguyễn Văn Cập Nhật',
        gender: 'Nam',
        year_of_birth: 1996,
        address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
        ethnic: 'Kinh',
        occupation: 'Hoc sinh - Sinh vien',
        bhyt_code: 'GD4010123456789',
      });
      expect(updated.workPlace).toBe('ĐH Bách Khoa');
      expect(updated.healthInsuranceValidate).toBe('2027-12-31');
      expect(updated.nextOfKinName).toBe('Nguyễn Thị B');
      expect(updated.nextOfKinPhone).toBe('0909123456');
    });

    it('propagates ApiError when backend rejects invalid year_of_birth (code 2003 -> 1003)', async () => {
      jest.spyOn(apiClient, 'put').mockRejectedValueOnce(
        new ApiError('Năm sinh không hợp lệ', {
          code: '1003',
          status: 400,
        }),
      );

      await expect(
        updateProfile({ yearOfBirth: 1850 }, { useMock: false }),
      ).rejects.toThrow('Năm sinh không hợp lệ');
    });
  });
});
