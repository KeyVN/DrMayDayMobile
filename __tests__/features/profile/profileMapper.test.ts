import type {
  BackendProfileDto,
  BranchSummary,
  EmployeeProfile,
  PatientProfile,
  SlideProfileDto,
  UpdateProfilePayload,
} from '../../../src/contracts/profile.contract';
import {
  joinThreeLevelAddress,
  mapAvatarResponse,
  mapBranchListResponse,
  mapDtoToEmployeeProfile,
  mapDtoToPatientProfile,
  mapGenderToBackend,
  mapGenderToDomain,
  mapProfileToBackendUpdateDto,
  mapProfileToEmployeeUpdateDto,
  mapProfileToPatientUpdateDto,
  mapProfileToPersonUpdateDto,
  mapProfileToSlideUpdateDto,
  normalizeBackendOccupation,
  splitAddressToThreeLevels,
  validateYearOfBirth,
} from '../../../src/features/profile/api/profileMapper';

describe('profileMapper (two-way SLIDE 2 <-> DrMayDayBackend)', () => {
  describe('gender mapping', () => {
    it('maps Backend Vietnamese genders and Slide genders to canonical SlideGender', () => {
      expect(mapGenderToDomain('Nam')).toBe('male');
      expect(mapGenderToDomain('male')).toBe('male');
      expect(mapGenderToDomain('Nữ')).toBe('female');
      expect(mapGenderToDomain('Nu')).toBe('female');
      expect(mapGenderToDomain('female')).toBe('female');
      expect(mapGenderToDomain('Khác')).toBe('other');
      expect(mapGenderToDomain('other')).toBe('other');
      expect(mapGenderToDomain(null)).toBe('other');
      expect(mapGenderToDomain(undefined)).toBe('other');
    });

    it('maps canonical SlideGender to Backend Vietnamese gender', () => {
      expect(mapGenderToBackend('male')).toBe('Nam');
      expect(mapGenderToBackend('female')).toBe('Nữ');
      expect(mapGenderToBackend('other')).toBe('Khác');
    });
  });

  describe('three-level address reconciliation', () => {
    it('splits single backend address string into hamlet, commune, and city', () => {
      expect(
        splitAddressToThreeLevels('Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội'),
      ).toEqual({
        hamletAddress: 'Số 1 Đại Cồ Việt',
        communeAddress: 'Hai Bà Trưng',
        cityAddress: 'Hà Nội',
      });
    });

    it('handles addresses with 4 segments by keeping extra prefix in hamletAddress', () => {
      expect(
        splitAddressToThreeLevels('Tổ 5, Thôn Trung, Xã An Khánh, Hà Nội'),
      ).toEqual({
        hamletAddress: 'Tổ 5, Thôn Trung',
        communeAddress: 'Xã An Khánh',
        cityAddress: 'Hà Nội',
      });
    });

    it('handles 2-part and 1-part addresses gracefully', () => {
      expect(splitAddressToThreeLevels('Hai Bà Trưng, Hà Nội')).toEqual({
        hamletAddress: null,
        communeAddress: 'Hai Bà Trưng',
        cityAddress: 'Hà Nội',
      });
      expect(splitAddressToThreeLevels('Hà Nội')).toEqual({
        hamletAddress: 'Hà Nội',
        communeAddress: null,
        cityAddress: null,
      });
      expect(splitAddressToThreeLevels('')).toEqual({
        hamletAddress: null,
        communeAddress: null,
        cityAddress: null,
      });
    });

    it('joins non-empty three-level address fields into a single string', () => {
      expect(
        joinThreeLevelAddress({
          hamletAddress: 'Số 1 Đại Cồ Việt',
          communeAddress: 'Hai Bà Trưng',
          cityAddress: 'Hà Nội',
        }),
      ).toBe('Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội');

      expect(
        joinThreeLevelAddress({
          hamletAddress: '',
          communeAddress: 'Quận 1',
          cityAddress: 'TP. HCM',
        }),
      ).toBe('Quận 1, TP. HCM');

      expect(joinThreeLevelAddress({})).toBeNull();
    });
  });

  describe('DTO -> PatientProfile domain mapping', () => {
    it('maps real DrMayDayBackend payload (api-requests.http lines 78-91) to PatientProfile', () => {
      const backendDto: BackendProfileDto & { user_id?: number } = {
        user_id: 2,
        full_name: 'Nguyễn Văn Bệnh Nhân Cập Nhật',
        gender: 'Nam',
        year_of_birth: 1996,
        address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
        ethnic: 'Kinh',
        occupation: 'Hoc sinh - Sinh vien',
        bhyt_code: 'GD4010123456789',
      };

      const profile = mapDtoToPatientProfile(backendDto);

      expect(profile).toEqual<PatientProfile>({
        id: '2',
        fullName: 'Nguyễn Văn Bệnh Nhân Cập Nhật',
        gender: 'male',
        yearOfBirth: 1996,
        career: 'Hoc sinh - Sinh vien',
        ethnic: 'Kinh',
        hamletAddress: 'Số 1 Đại Cồ Việt',
        communeAddress: 'Hai Bà Trưng',
        cityAddress: 'Hà Nội',
        fullAddress: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
        workPlace: null,
        healthInsuranceNumber: 'GD4010123456789',
        healthInsuranceValidate: null,
        nextOfKinName: null,
        nextOfKinPhone: null,
        firstVisit: false,
      });
    });

    it('maps full 12-field SLIDE 2 payload including string-encoded first_visit', () => {
      const slideDto: SlideProfileDto = {
        id: 'pat-101',
        full_name: 'Trần Thị Mai',
        gender: 'female',
        year_of_birth: 1992,
        career: 'Cán bộ công chức',
        ethnic: 'Kinh',
        hamlet_address: '12 Nguyễn Trãi',
        commune_address: 'Thanh Xuân',
        city_address: 'Hà Nội',
        work_place: 'Bệnh viện Da liễu TW',
        health_insurance_number: 'DN4010199887766',
        health_insurance_validate: '2027-12-31',
        next_of_kin_name: 'Trần Văn Nam',
        next_of_kin_phone: '0987654321',
        first_visit: '1',
      };

      const profile = mapDtoToPatientProfile(slideDto);

      expect(profile).toEqual<PatientProfile>({
        id: 'pat-101',
        fullName: 'Trần Thị Mai',
        gender: 'female',
        yearOfBirth: 1992,
        career: 'Cán bộ công chức',
        ethnic: 'Kinh',
        hamletAddress: '12 Nguyễn Trãi',
        communeAddress: 'Thanh Xuân',
        cityAddress: 'Hà Nội',
        fullAddress: '12 Nguyễn Trãi, Thanh Xuân, Hà Nội',
        workPlace: 'Bệnh viện Da liễu TW',
        healthInsuranceNumber: 'DN4010199887766',
        healthInsuranceValidate: '2027-12-31',
        nextOfKinName: 'Trần Văn Nam',
        nextOfKinPhone: '0987654321',
        firstVisit: true,
      });
    });

    it('preserves SLIDE 2 extended fields from fallback when Backend returns reduced schema', () => {
      const fallback: Partial<PatientProfile> = {
        workPlace: 'Công ty ABC',
        healthInsuranceValidate: '2028-06-30',
        nextOfKinName: 'Nguyễn Thị Lan',
        nextOfKinPhone: '0911223344',
        firstVisit: true,
      };

      const backendResponse: BackendProfileDto & { user_id: number } = {
        user_id: 2,
        full_name: 'Nguyễn Văn A',
        gender: 'Nam',
        year_of_birth: 1996,
        address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
        ethnic: 'Kinh',
        occupation: 'Cong nhan',
        bhyt_code: 'GD4010123456789',
      };

      const merged = mapDtoToPatientProfile(backendResponse, fallback);

      expect(merged.workPlace).toBe('Công ty ABC');
      expect(merged.healthInsuranceValidate).toBe('2028-06-30');
      expect(merged.nextOfKinName).toBe('Nguyễn Thị Lan');
      expect(merged.nextOfKinPhone).toBe('0911223344');
      expect(merged.firstVisit).toBe(true);
      expect(merged.career).toBe('Cong nhan');
      expect(merged.healthInsuranceNumber).toBe('GD4010123456789');
    });
  });

  describe('PatientProfile update payload -> Backend & SLIDE 2 DTOs', () => {
    const updatePayload: UpdateProfilePayload = {
      fullName: 'Nguyễn Văn Bệnh Nhân Cập Nhật',
      gender: 'male',
      yearOfBirth: 1996,
      career: 'Hoc sinh - Sinh vien',
      ethnic: 'Kinh',
      hamletAddress: 'Số 1 Đại Cồ Việt',
      communeAddress: 'Hai Bà Trưng',
      cityAddress: 'Hà Nội',
      workPlace: 'ĐH Bách Khoa Hà Nội',
      healthInsuranceNumber: 'GD4010123456789',
      healthInsuranceValidate: '2027-12-31',
      nextOfKinName: 'Nguyễn Thị B',
      nextOfKinPhone: '0909123456',
      firstVisit: false,
    };

    it('maps domain UpdateProfilePayload to DrMayDayBackend PUT /api/v1/profile DTO', () => {
      const backendPayload = mapProfileToBackendUpdateDto(updatePayload);

      expect(backendPayload).toEqual<Partial<BackendProfileDto>>({
        full_name: 'Nguyễn Văn Bệnh Nhân Cập Nhật',
        gender: 'Nam',
        year_of_birth: 1996,
        address: 'Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội',
        ethnic: 'Kinh',
        occupation: 'Hoc sinh - Sinh vien',
        bhyt_code: 'GD4010123456789',
      });
    });

    it('maps domain UpdateProfilePayload to full SLIDE 2 PUT DTO preserving all 12 fields', () => {
      const slidePayload = mapProfileToSlideUpdateDto(updatePayload);

      expect(slidePayload).toEqual<Partial<SlideProfileDto>>({
        full_name: 'Nguyễn Văn Bệnh Nhân Cập Nhật',
        gender: 'male',
        year_of_birth: 1996,
        career: 'Hoc sinh - Sinh vien',
        ethnic: 'Kinh',
        hamlet_address: 'Số 1 Đại Cồ Việt',
        commune_address: 'Hai Bà Trưng',
        city_address: 'Hà Nội',
        work_place: 'ĐH Bách Khoa Hà Nội',
        health_insurance_number: 'GD4010123456789',
        health_insurance_validate: '2027-12-31',
        next_of_kin_name: 'Nguyễn Thị B',
        next_of_kin_phone: '0909123456',
        first_visit: false,
      });
    });
  });

  describe('year_of_birth validation (Backend error code 2003)', () => {
    it('rejects birth years below 1900 (e.g. 1850 from api-requests.http line 99) or in the future', () => {
      expect(validateYearOfBirth(1850, 2026).valid).toBe(false);
      expect(validateYearOfBirth(1899, 2026).valid).toBe(false);
      expect(validateYearOfBirth(2027, 2026).valid).toBe(false);
    });

    it('accepts valid birth years between 1900 and currentYear', () => {
      expect(validateYearOfBirth(1900, 2026).valid).toBe(true);
      expect(validateYearOfBirth(1996, 2026).valid).toBe(true);
      expect(validateYearOfBirth(2026, 2026).valid).toBe(true);
    });
  });

  describe('DrMayDayBackend split /person and /patient DTOs', () => {
    it('maps PersonProfileResponse + PatientProfileResponse including comma-separated address_line', () => {
      const profile = mapDtoToPatientProfile({
        person_id: 2,
        full_name: 'Nguyễn Văn A',
        date_of_birth: '1990-05-12',
        gender: 'Nam',
        phone_number: '0912345678',
        province_city: null,
        ward_commune: null,
        address_line: '123 Đường ABC, Phường 1, TP.HCM',
        occupation: 'Khac',
        ethnicity: 'Kinh',
        health_insurance_number: 'DN4010123456789',
        health_insurance_valid_until: '2028-12-31',
        emergency_contact_name_address: 'Nguyễn Thị B',
        emergency_contact_phone: '0987654321',
      });

      expect(profile).toMatchObject({
        id: '2',
        fullName: 'Nguyễn Văn A',
        gender: 'male',
        yearOfBirth: 1990,
        hamletAddress: '123 Đường ABC',
        communeAddress: 'Phường 1',
        cityAddress: 'TP.HCM',
        career: 'Khac',
        ethnic: 'Kinh',
        healthInsuranceNumber: 'DN4010123456789',
        healthInsuranceValidate: '2028-12-31',
        nextOfKinName: 'Nguyễn Thị B',
        nextOfKinPhone: '0987654321',
      });
    });

    it('maps UpdateProfilePayload to /profile/person (unaccented Nu, preserved DOB) and /profile/patient', () => {
      const personDto = mapProfileToPersonUpdateDto(
        {
          fullName: 'Trần Thị Mai',
          gender: 'female',
          yearOfBirth: 1990,
          hamletAddress: '12 Nguyễn Trãi',
          communeAddress: 'Thanh Xuân',
          cityAddress: 'Hà Nội',
        },
        { previousDateOfBirth: '1990-05-12' },
      );
      expect(personDto).toEqual({
        full_name: 'Trần Thị Mai',
        gender: 'Nu',
        date_of_birth: '1990-05-12',
        street_address: '12 Nguyễn Trãi',
        ward_commune: 'Thanh Xuân',
        province_city: 'Hà Nội',
      });
      expect('address_line' in personDto).toBe(false);

      expect(
        mapProfileToPersonUpdateDto({
          gender: 'other',
          yearOfBirth: 1995,
        }),
      ).toEqual({
        date_of_birth: '1995-01-01',
      });

      expect(
        mapProfileToPersonUpdateDto(
          { yearOfBirth: 1995 },
          { previousDateOfBirth: '1994-05-17' },
        ),
      ).toEqual({
        date_of_birth: '1995-05-17',
      });

      const unchangedYearOnlyDto = mapProfileToPersonUpdateDto(
        {
          gender: 'female',
          yearOfBirth: 1994,
        },
        {
          previousDateOfBirth: null,
          previousBirthYear: 1994,
        },
      );
      expect(unchangedYearOnlyDto).toEqual({ gender: 'Nu' });
      expect('date_of_birth' in unchangedYearOnlyDto).toBe(false);

      expect(
        mapProfileToPersonUpdateDto(
          { yearOfBirth: 1994 },
          {
            previousDateOfBirth: '1994',
            previousBirthYear: 1994,
          },
        ),
      ).toEqual({});

      expect(
        mapProfileToPersonUpdateDto(
          { yearOfBirth: 1995 },
          {
            previousDateOfBirth: '1994',
            previousBirthYear: 1994,
          },
        ),
      ).toEqual({
        date_of_birth: '1995-01-01',
      });

      expect(normalizeBackendOccupation('Công nhân')).toBe('Cong nhan');
      expect(normalizeBackendOccupation('Lập trình viên')).toBe(
        'Lập trình viên',
      );
      expect(normalizeBackendOccupation('  Kỹ sư phần mềm  ')).toBe(
        'Kỹ sư phần mềm',
      );
      expect(normalizeBackendOccupation('   ')).toBe('Khac');

      expect(
        mapProfileToPatientUpdateDto(
          {
            career: 'Công nhân',
            ethnic: 'Kinh',
            workPlace: 'Nhà máy Dệt 8/3',
            healthInsuranceNumber: 'GD4010123456789',
            healthInsuranceValidate: '2027-12-31',
            nextOfKinName: 'Nguyễn Thị B',
            nextOfKinPhone: '0909123456',
          },
          2,
        ),
      ).toEqual({
        person_id: 2,
        occupation: 'Cong nhan',
        ethnicity: 'Kinh',
        work_place: 'Nhà máy Dệt 8/3',
        health_insurance_number: 'GD4010123456789',
        health_insurance_valid_until: '2027-12-31',
        emergency_contact_name_and_address: 'Nguyễn Thị B',
        emergency_contact_phone_number: '0909123456',
      });

      expect(
        mapProfileToPatientUpdateDto({ fullName: 'Only Name' }, 2),
      ).toBeNull();
    });

    it('maps street_address, emergency_contact_name_and_address, emergency_contact_phone_number, and work_place', () => {
      const profile = mapDtoToPatientProfile({
        person_id: 7,
        full_name: 'Phạm Thị D',
        date_of_birth: '1993-08-20',
        gender: 'Nu',
        street_address: 'Số 99 Giải Phóng',
        ward_commune: 'Phương Liệt',
        province_city: 'Hà Nội',
        work_place: 'Bệnh viện Bạch Mai',
        emergency_contact_name_and_address: 'Phạm Văn E - Hà Nội',
        emergency_contact_phone_number: '0911223344',
      });

      expect(profile).toMatchObject({
        id: '7',
        fullName: 'Phạm Thị D',
        gender: 'female',
        yearOfBirth: 1993,
        hamletAddress: 'Số 99 Giải Phóng',
        communeAddress: 'Phương Liệt',
        cityAddress: 'Hà Nội',
        fullAddress: 'Số 99 Giải Phóng, Phương Liệt, Hà Nội',
        workPlace: 'Bệnh viện Bạch Mai',
        nextOfKinName: 'Phạm Văn E - Hà Nội',
        nextOfKinPhone: '0911223344',
      });
    });
  });

  describe('Doctor employee profile & branch mapping (/profile/employee & /branches)', () => {
    it('maps EmployeeProfileResponse DTO to EmployeeProfile with numeric or null branch_id', () => {
      expect(
        mapDtoToEmployeeProfile({
          person_id: 3,
          branch_id: 2,
          branch_name: 'Cơ sở 2 - Cầu Giấy',
        }),
      ).toEqual<EmployeeProfile>({
        personId: '3',
        branchId: 2,
        branchName: 'Cơ sở 2 - Cầu Giấy',
      });

      expect(
        mapDtoToEmployeeProfile({
          person_id: '4',
          branch_id: null,
        }),
      ).toEqual<EmployeeProfile>({
        personId: '4',
        branchId: null,
        branchName: null,
      });
    });

    it('maps UpdateProfilePayload to PUT /api/v1/profile/employee only when valid branchId is present', () => {
      expect(mapProfileToEmployeeUpdateDto({ branchId: 2 }, 3)).toEqual({
        person_id: 3,
        branch_id: 2,
      });

      expect(
        mapProfileToEmployeeUpdateDto(
          { fullName: 'BS. Minh', branchId: null },
          3,
        ),
      ).toBeNull();

      expect(
        mapProfileToEmployeeUpdateDto({ fullName: 'BS. Minh' }, 3),
      ).toBeNull();
    });

    it('maps paginated /api/v1/branches response into BranchSummary[]', () => {
      const branches = mapBranchListResponse({
        items: [
          {
            branch_id: 1,
            branch_name: 'Cơ sở 1 - Hai Bà Trưng',
            address: '100 Lê Duẩn, Hà Nội',
            phone_number: '02438881111',
            is_active: true,
          },
          {
            branch_id: '2',
            branch_name: 'Cơ sở 2 - Cầu Giấy',
            address: null,
            phone_number: null,
            is_active: false,
          },
        ],
      });

      expect(branches).toEqual<BranchSummary[]>([
        {
          branchId: 1,
          branchName: 'Cơ sở 1 - Hai Bà Trưng',
          address: '100 Lê Duẩn, Hà Nội',
          phoneNumber: '02438881111',
          isActive: true,
        },
        {
          branchId: 2,
          branchName: 'Cơ sở 2 - Cầu Giấy',
          address: null,
          phoneNumber: null,
          isActive: false,
        },
      ]);
    });

    it('includes branchId and branchName on mapDtoToPatientProfile when provided', () => {
      const doctorProfile = mapDtoToPatientProfile({
        person_id: 3,
        full_name: 'BS. Trần Minh',
        gender: 'Nam',
        date_of_birth: '1985-04-15',
        branch_id: 2,
        branch_name: 'Cơ sở 2 - Cầu Giấy',
      });

      expect(doctorProfile.branchId).toBe(2);
      expect(doctorProfile.branchName).toBe('Cơ sở 2 - Cầu Giấy');
    });

    it('maps avatar_url and numeric date_of_birth from OpenAPI PersonProfileResponse', () => {
      const profile = mapDtoToPatientProfile({
        person_id: 10,
        full_name: 'Lê Avatar',
        gender: 'Nu',
        date_of_birth: 1994,
        avatar_url: 'http://160.191.46.107:8090/avatars/10.jpg',
      });

      expect(profile.yearOfBirth).toBe(1994);
      expect(profile.avatarUrl).toBe(
        'http://160.191.46.107:8090/avatars/10.jpg',
      );
      expect(
        mapAvatarResponse({
          code: '1000',
          data: { avatar_url: 'http://160.191.46.107:8090/avatars/new.jpg' },
        }),
      ).toEqual({
        avatar_url: 'http://160.191.46.107:8090/avatars/new.jpg',
      });
    });
  });
});
