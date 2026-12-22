import { apiClient, ApiError } from '../../../src/core/api/apiClient';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  deleteProfileAvatar,
  getProfile,
  listBranches,
  resetProfileRepositoryCache,
  updateProfile,
  uploadProfileAvatar,
} from '../../../src/features/profile/api/profileRepository';
import { resetMockProfile } from '../../../src/features/profile/api/profileMock';

describe('profileRepository', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetMockProfile();
    resetProfileRepositoryCache();
    useSessionStore.setState({
      token: 'jwt-test',
      role: 'PATIENT',
      user: { id: '2', role: 'PATIENT', fullName: 'Nguyễn Văn A' },
      isHydrated: true,
    });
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

    it('supports DOCTOR mock profile and mock branch list', async () => {
      useSessionStore.setState({
        token: 'jwt-doc-mock',
        role: 'DOCTOR',
        user: { id: '3', role: 'DOCTOR', fullName: 'BS. Trần Minh Khoa' },
        isHydrated: true,
      });

      const branches = await listBranches({ useMock: true });
      expect(branches.length).toBeGreaterThan(0);

      const doctorProfile = await getProfile({ useMock: true });
      expect(doctorProfile.branchId).toBe(branches[0].branchId);
      expect(doctorProfile.branchName).toBe(branches[0].branchName);

      const secondBranch = branches[1] ?? branches[0];
      const updated = await updateProfile(
        {
          fullName: 'BS. Cập Nhật',
          branchId: secondBranch.branchId,
        },
        { useMock: true, previousProfile: doctorProfile },
      );
      expect(updated.fullName).toBe('BS. Cập Nhật');
      expect(updated.branchId).toBe(secondBranch.branchId);
      expect(updated.branchName).toBe(secondBranch.branchName);
    });
  });

  describe('real API mode (USE_MOCK.profile = false)', () => {
    it('calls GET /api/v1/profile/person and /patient and merges response to PatientProfile', async () => {
      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockImplementation(async url => {
          if (url === '/api/v1/profile/person') {
            return {
              data: {
                code: '1000',
                message: 'Thành công',
                data: {
                  person_id: 2,
                  full_name: 'Nguyễn Văn Bệnh Nhân',
                  date_of_birth: '1996-03-15',
                  gender: 'Nam',
                  phone_number: '0912345678',
                  province_city: 'Hà Nội',
                  ward_commune: 'Hai Bà Trưng',
                  address_line: 'Số 1 Đại Cồ Việt',
                },
              },
            };
          }
          if (url === '/api/v1/profile/patient') {
            return {
              data: {
                code: '1000',
                message: 'Thành công',
                data: {
                  person_id: 2,
                  occupation: 'Hoc sinh - Sinh vien',
                  ethnicity: 'Kinh',
                  health_insurance_number: 'GD4010123456789',
                  health_insurance_valid_until: '2028-12-31',
                  emergency_contact_name_address: 'Nguyễn Thị Lan',
                  emergency_contact_phone: '0987654321',
                },
              },
            };
          }
          throw new Error(`Unexpected GET ${url}`);
        });

      const profile = await getProfile({ useMock: false });

      expect(getSpy).toHaveBeenCalledWith('/api/v1/profile/person');
      expect(getSpy).toHaveBeenCalledWith('/api/v1/profile/patient');
      expect(profile.id).toBe('2');
      expect(profile.gender).toBe('male');
      expect(profile.yearOfBirth).toBe(1996);
      expect(profile.career).toBe('Hoc sinh - Sinh vien');
      expect(profile.healthInsuranceNumber).toBe('GD4010123456789');
      expect(profile.healthInsuranceValidate).toBe('2028-12-31');
      expect(profile.nextOfKinName).toBe('Nguyễn Thị Lan');
      expect(profile.nextOfKinPhone).toBe('0987654321');
      expect(profile.hamletAddress).toBe('Số 1 Đại Cồ Việt');
      expect(profile.communeAddress).toBe('Hai Bà Trưng');
      expect(profile.cityAddress).toBe('Hà Nội');
    });

    it('calls GET /profile/person, /profile/employee, and /branches when role is DOCTOR', async () => {
      useSessionStore.setState({
        token: 'jwt-doc',
        role: 'DOCTOR',
        user: { id: '3', role: 'DOCTOR', fullName: 'Bác sĩ C' },
        isHydrated: true,
      });
      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockImplementation(async url => {
          if (url === '/api/v1/profile/person') {
            return {
              data: {
                code: '1000',
                data: {
                  person_id: 3,
                  full_name: 'Bác sĩ C',
                  date_of_birth: '1985-04-15',
                  gender: 'Nam',
                  province_city: 'Hà Nội',
                  ward_commune: 'Bạch Mai',
                  address_line: 'Số 10 phố Huế',
                },
              },
            };
          }
          if (url === '/api/v1/profile/employee') {
            return {
              data: {
                code: '1000',
                data: {
                  person_id: 3,
                  branch_id: 2,
                },
              },
            };
          }
          if (url === '/api/v1/branches') {
            return {
              data: {
                code: '1000',
                data: {
                  items: [
                    {
                      branch_id: 1,
                      branch_name: 'Cơ sở 1 - Hai Bà Trưng',
                      is_active: true,
                    },
                    {
                      branch_id: 2,
                      branch_name: 'Cơ sở 2 - Cầu Giấy',
                      is_active: true,
                    },
                  ],
                  page: 1,
                  page_size: 20,
                  total_items: 2,
                  total_pages: 1,
                },
              },
            };
          }
          throw new Error(`Unexpected GET ${url}`);
        });

      const profile = await getProfile({ useMock: false });
      expect(getSpy).toHaveBeenCalledWith('/api/v1/profile/person');
      expect(getSpy).toHaveBeenCalledWith('/api/v1/profile/employee');
      expect(getSpy).toHaveBeenCalledWith('/api/v1/branches');
      expect(profile.id).toBe('3');
      expect(profile.fullName).toBe('Bác sĩ C');
      expect(profile.yearOfBirth).toBe(1985);
      expect(profile.branchId).toBe(2);
      expect(profile.branchName).toBe('Cơ sở 2 - Cầu Giấy');
    });

    it('falls back safely to branchId = null when GET /api/v1/profile/employee returns 404/9994', async () => {
      useSessionStore.setState({
        token: 'jwt-doc',
        role: 'DOCTOR',
        user: { id: '3', role: 'DOCTOR', fullName: 'Bác sĩ mới' },
        isHydrated: true,
      });
      jest.spyOn(apiClient, 'get').mockImplementation(async url => {
        if (url === '/api/v1/profile/person') {
          return {
            data: {
              code: '1000',
              data: {
                person_id: 3,
                full_name: 'Bác sĩ mới',
                date_of_birth: '1988-02-10',
                gender: 'Nu',
              },
            },
          };
        }
        if (url === '/api/v1/profile/employee') {
          throw new ApiError('Chưa có hồ sơ nhân viên', {
            code: '9994',
            status: 404,
          });
        }
        if (url === '/api/v1/branches') {
          return {
            data: {
              code: '1000',
              data: {
                items: [
                  {
                    branch_id: 1,
                    branch_name: 'Cơ sở 1 - Hai Bà Trưng',
                    is_active: true,
                  },
                ],
              },
            },
          };
        }
        throw new Error(`Unexpected GET ${url}`);
      });

      const profile = await getProfile({ useMock: false });
      expect(profile.id).toBe('3');
      expect(profile.branchId).toBeNull();
      expect(profile.branchName).toBeNull();
    });

    it('calls PUT /api/v1/profile/person and /employee when role is DOCTOR with branchId', async () => {
      useSessionStore.setState({
        token: 'jwt-doc',
        role: 'DOCTOR',
        user: { id: '3', role: 'DOCTOR', fullName: 'Bác sĩ C' },
        isHydrated: true,
      });

      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: { person_id: 3, date_of_birth: '1985-01-01' },
        },
      });
      const putSpy = jest
        .spyOn(apiClient, 'put')
        .mockImplementation(async url => {
          if (url === '/api/v1/profile/person') {
            return {
              data: {
                code: '1000',
                data: {
                  person_id: 3,
                  full_name: 'BS. Trần Minh Cập Nhật',
                  date_of_birth: '1985-04-15',
                  gender: 'Nam',
                  address_line: 'Số 10 phố Huế',
                  ward_commune: 'Bạch Mai',
                  province_city: 'Hà Nội',
                },
              },
            };
          }
          if (url === '/api/v1/profile/employee') {
            return {
              data: {
                code: '1000',
                data: {
                  person_id: 3,
                  branch_id: 2,
                },
              },
            };
          }
          throw new Error(`Unexpected PUT ${url}`);
        });

      const updated = await updateProfile(
        {
          fullName: 'BS. Trần Minh Cập Nhật',
          gender: 'male',
          yearOfBirth: 1985,
          branchId: 2,
          branchName: 'Cơ sở 2 - Cầu Giấy',
        },
        {
          useMock: false,
          previousProfile: {
            id: '3',
            fullName: 'Bác sĩ C',
            gender: 'male',
            yearOfBirth: 1985,
            career: null,
            ethnic: null,
            hamletAddress: null,
            communeAddress: null,
            cityAddress: null,
            fullAddress: null,
            workPlace: null,
            healthInsuranceNumber: null,
            healthInsuranceValidate: null,
            nextOfKinName: null,
            nextOfKinPhone: null,
            firstVisit: false,
            branchId: 1,
            branchName: 'Cơ sở 1 - Hai Bà Trưng',
          },
        },
      );

      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/person', {
        full_name: 'BS. Trần Minh Cập Nhật',
        gender: 'Nam',
        date_of_birth: '1985-01-01',
      });
      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/employee', {
        person_id: 3,
        branch_id: 2,
      });
      expect(putSpy).not.toHaveBeenCalledWith(
        '/api/v1/profile/patient',
        expect.anything(),
      );
      expect(updated.branchId).toBe(2);
      expect(updated.branchName).toBe('Cơ sở 2 - Cầu Giấy');
    });

    it('lists branches from GET /api/v1/branches in real API mode', async () => {
      const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            items: [
              {
                branch_id: 1,
                branch_name: 'Cơ sở 1 - Hai Bà Trưng',
                address: '100 Lê Duẩn',
                phone_number: '02438881111',
                is_active: true,
              },
            ],
          },
        },
      });

      const branches = await listBranches({ useMock: false });
      expect(getSpy).toHaveBeenCalledWith('/api/v1/branches');
      expect(branches).toEqual([
        {
          branchId: 1,
          branchName: 'Cơ sở 1 - Hai Bà Trưng',
          address: '100 Lê Duẩn',
          phoneNumber: '02438881111',
          isActive: true,
        },
      ]);
    });

    it('calls PUT /api/v1/profile/person and /patient with Backend DTOs and preserves SLIDE 2 extra fields', async () => {
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: { person_id: 2, date_of_birth: '1996-01-01' },
        },
      });
      const putSpy = jest
        .spyOn(apiClient, 'put')
        .mockImplementation(async url => {
          if (url === '/api/v1/profile/person') {
            return {
              data: {
                code: '1000',
                message: 'Cập nhật thông tin thành công',
                data: {
                  person_id: 2,
                  full_name: 'Nguyễn Văn Cập Nhật',
                  date_of_birth: '1996-01-01',
                  gender: 'Nam',
                  province_city: 'Hà Nội',
                  ward_commune: 'Hai Bà Trưng',
                  address_line: 'Số 1 Đại Cồ Việt',
                },
              },
            };
          }
          if (url === '/api/v1/profile/patient') {
            return {
              data: {
                code: '1000',
                message: 'Cập nhật thông tin Bệnh nhân thành công',
                data: {
                  person_id: 2,
                  occupation: 'Hoc sinh - Sinh vien',
                  ethnicity: 'Kinh',
                  work_place: 'ĐH Bách Khoa',
                  health_insurance_number: 'GD4010123456789',
                  health_insurance_valid_until: '2027-12-31',
                  emergency_contact_name_address: 'Nguyễn Thị B',
                  emergency_contact_phone: '0909123456',
                },
              },
            };
          }
          throw new Error(`Unexpected PUT ${url}`);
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
        {
          useMock: false,
          previousProfile: {
            id: '2',
            fullName: 'Nguyễn Văn A',
            gender: 'male',
            yearOfBirth: 1996,
            career: null,
            ethnic: null,
            hamletAddress: null,
            communeAddress: null,
            cityAddress: null,
            fullAddress: null,
            workPlace: null,
            healthInsuranceNumber: null,
            healthInsuranceValidate: null,
            nextOfKinName: null,
            nextOfKinPhone: null,
            firstVisit: false,
          },
        },
      );

      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/person', {
        full_name: 'Nguyễn Văn Cập Nhật',
        gender: 'Nam',
        date_of_birth: '1996-01-01',
        street_address: 'Số 1 Đại Cồ Việt',
        ward_commune: 'Hai Bà Trưng',
        province_city: 'Hà Nội',
      });
      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/patient', {
        person_id: 2,
        occupation: 'Hoc sinh - Sinh vien',
        ethnicity: 'Kinh',
        work_place: 'ĐH Bách Khoa',
        health_insurance_number: 'GD4010123456789',
        health_insurance_valid_until: '2027-12-31',
        emergency_contact_name_and_address: 'Nguyễn Thị B',
        emergency_contact_phone_number: '0909123456',
      });
      expect(updated.workPlace).toBe('ĐH Bách Khoa');
      expect(updated.healthInsuranceValidate).toBe('2027-12-31');
      expect(updated.nextOfKinName).toBe('Nguyễn Thị B');
      expect(updated.nextOfKinPhone).toBe('0909123456');
    });

    it('propagates ApiError when backend rejects invalid year_of_birth (code 2003 -> 1003)', async () => {
      jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
        data: { code: '1000', data: { person_id: 2 } },
      });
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

    it('maps street_address, emergency_contact_name_and_address, emergency_contact_phone_number, and work_place in getProfile', async () => {
      jest.spyOn(apiClient, 'get').mockImplementation(async url => {
        if (url === '/api/v1/profile/person') {
          return {
            data: {
              code: '1000',
              data: {
                person_id: 9,
                full_name: 'Trần Minh E',
                date_of_birth: '1991-11-20',
                gender: 'Nam',
                province_city: 'Đà Nẵng',
                ward_commune: 'Hải Châu',
                street_address: '50 Bạch Đằng',
              },
            },
          };
        }
        if (url === '/api/v1/profile/patient') {
          return {
            data: {
              code: '1000',
              data: {
                person_id: 9,
                work_place: 'Cảng Đà Nẵng',
                emergency_contact_name_and_address: 'Trần Thị F',
                emergency_contact_phone_number: '0905112233',
              },
            },
          };
        }
        throw new Error(`Unexpected GET ${url}`);
      });

      const profile = await getProfile({ useMock: false });

      expect(profile).toMatchObject({
        id: '9',
        hamletAddress: '50 Bạch Đằng',
        communeAddress: 'Hải Châu',
        cityAddress: 'Đà Nẵng',
        workPlace: 'Cảng Đà Nẵng',
        nextOfKinName: 'Trần Thị F',
        nextOfKinPhone: '0905112233',
      });
    });

    it('treats backend rawCode 3009 as missing patient profile in getProfile', async () => {
      jest.spyOn(apiClient, 'get').mockImplementation(async url => {
        if (url === '/api/v1/profile/person') {
          return {
            data: {
              code: '1000',
              data: {
                person_id: 12,
                full_name: 'Người dùng mới',
                date_of_birth: '1998-01-01',
                gender: 'Nu',
              },
            },
          };
        }
        if (url === '/api/v1/profile/patient') {
          throw new ApiError('Chưa có hồ sơ bệnh nhân', {
            code: '1002',
            status: 400,
            normalized: {
              code: '1002',
              rawCode: '3009',
              httpStatus: 400,
              message: 'Chưa có hồ sơ bệnh nhân',
              isAuthExpired: false,
              retryable: false,
            },
          });
        }
        throw new Error(`Unexpected GET ${url}`);
      });

      const profile = await getProfile({ useMock: false });
      expect(profile.id).toBe('12');
      expect(profile.fullName).toBe('Người dùng mới');
      expect(profile.workPlace).toBeNull();
    });

    it('uploads and deletes profile avatar via PUT/DELETE /api/v1/profile/avatar', async () => {
      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: { avatar_url: 'http://160.191.46.107:8090/avatars/me.jpg' },
        },
      });
      const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
        data: { code: '1000', data: null },
      });

      const uploaded = await uploadProfileAvatar(
        {
          uri: 'file:///tmp/avatar.jpg',
          name: 'avatar.jpg',
          type: 'image/jpeg',
        },
        { useMock: false },
      );
      expect(putSpy).toHaveBeenCalledWith(
        '/api/v1/profile/avatar',
        expect.any(FormData),
        { headers: { 'Content-Type': 'multipart/form-data' } },
      );
      expect(uploaded).toEqual({
        avatar_url: 'http://160.191.46.107:8090/avatars/me.jpg',
      });

      await deleteProfileAvatar({ useMock: false });
      expect(deleteSpy).toHaveBeenCalledWith('/api/v1/profile/avatar');
    });

    it('rejects invalid avatar MIME type before uploading and clears DOB cache on session clear', async () => {
      await expect(
        uploadProfileAvatar(
          {
            uri: 'file:///tmp/evil.pdf',
            name: 'evil.pdf',
            type: 'application/pdf',
          },
          { useMock: false },
        ),
      ).rejects.toMatchObject({ code: '1010', status: 415 });

      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockImplementation(async url => {
          if (url === '/api/v1/profile/person') {
            return {
              data: {
                code: '1000',
                data: {
                  person_id: 77,
                  full_name: 'Lê Minh',
                  date_of_birth: '1990-07-19',
                  gender: 'Nam',
                },
              },
            };
          }
          return { data: { code: '1000', data: { person_id: 77 } } };
        });
      await getProfile({ useMock: false });
      expect(getSpy).toHaveBeenCalledWith('/api/v1/profile/person');

      await useSessionStore.getState().clearSessionAndSensitiveCache();
      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: { person_id: 77, date_of_birth: '1990-07-19' },
        },
      });
      await updateProfile(
        { yearOfBirth: 1990 },
        {
          useMock: false,
          previousProfile: {
            id: '77',
            fullName: 'Lê Minh',
            gender: 'male',
            yearOfBirth: 1990,
            career: null,
            ethnic: null,
            hamletAddress: null,
            communeAddress: null,
            cityAddress: null,
            fullAddress: null,
            workPlace: null,
            healthInsuranceNumber: null,
            healthInsuranceValidate: null,
            nextOfKinName: null,
            nextOfKinPhone: null,
            firstVisit: false,
          },
        },
      );
      // On cache miss after logout, updateProfile refetches /profile/person to preserve month/day.
      expect(
        getSpy.mock.calls.filter(([url]) => url === '/api/v1/profile/person'),
      ).toHaveLength(2);
      expect(getSpy).toHaveBeenLastCalledWith('/api/v1/profile/person');
      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/person', {
        date_of_birth: '1990-07-19',
      });
    });

    it('skips PUT /api/v1/profile/person when GET /profile/person returns integer date_of_birth: 1994 and yearOfBirth is unchanged', async () => {
      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockImplementation(async url => {
          if (url === '/api/v1/profile/person') {
            return {
              data: {
                code: '1000',
                data: {
                  person_id: 42,
                  full_name: 'Nguyễn Văn QA',
                  date_of_birth: 1994,
                  gender: 'Nam',
                },
              },
            };
          }
          if (url === '/api/v1/profile/patient') {
            return {
              data: {
                code: '1000',
                data: { person_id: 42, occupation: 'Khac' },
              },
            };
          }
          throw new Error(`Unexpected GET ${url}`);
        });
      const putSpy = jest
        .spyOn(apiClient, 'put')
        .mockImplementation(async url => {
          if (url === '/api/v1/profile/patient') {
            return {
              data: {
                code: '1000',
                data: { person_id: 42, occupation: 'Can bo cong chuc' },
              },
            };
          }
          throw new Error(`Unexpected PUT ${url}`);
        });

      const initial = await getProfile({ useMock: false });
      expect(initial.yearOfBirth).toBe(1994);

      const updated = await updateProfile(
        { yearOfBirth: 1994, career: 'Can bo cong chuc' },
        { useMock: false, previousProfile: initial },
      );

      expect(
        getSpy.mock.calls.filter(([url]) => url === '/api/v1/profile/person'),
      ).toHaveLength(1);
      expect(putSpy).not.toHaveBeenCalledWith(
        '/api/v1/profile/person',
        expect.anything(),
      );
      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/patient', {
        person_id: 42,
        occupation: 'Can bo cong chuc',
      });
      expect(updated.id).toBe('42');
      expect(updated.fullName).toBe('Nguyễn Văn QA');
      expect(updated.yearOfBirth).toBe(1994);
      expect(updated.career).toBe('Can bo cong chuc');
    });

    it('caches string year DOB without sending YYYY-01-01 when unchanged, sends YYYY-01-01 when changed, and falls back to previousProfile.yearOfBirth on lookup error', async () => {
      jest.spyOn(apiClient, 'get').mockImplementation(async url => {
        if (url === '/api/v1/profile/person') {
          return {
            data: {
              code: '1000',
              data: {
                person_id: 43,
                full_name: 'Lê Năm Sinh',
                date_of_birth: '1994',
                gender: 'Nu',
              },
            },
          };
        }
        return { data: { code: '1000', data: { person_id: 43 } } };
      });
      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({
        data: {
          code: '1000',
          data: { person_id: 43, full_name: 'Lê Năm Sinh Mới' },
        },
      });

      const initial = await getProfile({ useMock: false });
      await updateProfile(
        { fullName: 'Lê Năm Sinh Mới', yearOfBirth: 1994 },
        { useMock: false, previousProfile: initial },
      );
      expect(putSpy).toHaveBeenLastCalledWith('/api/v1/profile/person', {
        full_name: 'Lê Năm Sinh Mới',
      });

      await updateProfile(
        { yearOfBirth: 1995 },
        { useMock: false, previousProfile: initial },
      );
      expect(putSpy).toHaveBeenLastCalledWith('/api/v1/profile/person', {
        date_of_birth: '1995-01-01',
      });

      // Transient GET /profile/person error still avoids overwriting DOB using previousProfile.yearOfBirth.
      jest
        .spyOn(apiClient, 'get')
        .mockRejectedValueOnce(new Error('network timeout'));
      putSpy.mockClear();
      await updateProfile(
        { yearOfBirth: 1994, career: 'Can bo cong chuc' },
        {
          useMock: false,
          previousProfile: { ...initial, id: '44', yearOfBirth: 1994 },
        },
      );
      expect(putSpy).not.toHaveBeenCalledWith(
        '/api/v1/profile/person',
        expect.anything(),
      );
      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/patient', {
        person_id: 44,
        occupation: 'Can bo cong chuc',
      });
    });

    it('clears stale cached full DOB when a newer integer year response differs', async () => {
      const getSpy = jest
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: {
              person_id: 45,
              full_name: 'Trần Đổi Năm',
              date_of_birth: '1994-05-17',
              gender: 'Nam',
            },
          },
        })
        .mockResolvedValueOnce({
          data: { code: '1000', data: { person_id: 45 } },
        })
        .mockResolvedValueOnce({
          data: {
            code: '1000',
            data: {
              person_id: 45,
              full_name: 'Trần Đổi Năm',
              date_of_birth: 1995,
              gender: 'Nam',
            },
          },
        })
        .mockResolvedValueOnce({
          data: { code: '1000', data: { person_id: 45 } },
        });
      const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
        data: {
          code: '1000',
          data: { person_id: 45, full_name: 'Trần Đổi Năm Mới' },
        },
      });

      await getProfile({ useMock: false });
      const refreshed = await getProfile({ useMock: false });
      expect(getSpy).toHaveBeenCalledTimes(4);
      expect(refreshed.yearOfBirth).toBe(1995);

      await updateProfile(
        { fullName: 'Trần Đổi Năm Mới', yearOfBirth: 1995 },
        { useMock: false, previousProfile: refreshed },
      );
      expect(putSpy).toHaveBeenCalledWith('/api/v1/profile/person', {
        full_name: 'Trần Đổi Năm Mới',
      });
    });
  });
});
