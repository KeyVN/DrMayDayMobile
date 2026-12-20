import type { PaginatedResponse } from '../../../contracts/api.contract';
import type { SlideGender } from '../../../contracts/profile.contract';
import { ApiError } from '../../../core/api/apiClient';
import {
  matchesBirthYearFilter,
  normalizeBirthYearFilter,
  type BirthYearRawInput,
} from '../patients/utils/birthYearFilter';

/**
 * Slide APIs SLIDE 5 (`docpat01` / `docpat02`) DTO for Doctor Patient records.
 */
export interface DoctorPatientDto {
  id: string;
  full_name: string;
  phone: string;
  gender: SlideGender;
  year_of_birth: number | string;
  career?: string | null;
  ethnic?: string | null;
  hamlet_address?: string | null;
  commune_address?: string | null;
  city_address?: string | null;
  work_place?: string | null;
  health_insurance_number?: string | null;
  health_insurance_validate?: string | null;
  next_of_kin_name?: string | null;
  next_of_kin_phone?: string | null;
  first_visit?: boolean | string | number | null;
  created_at?: string;
}

export interface DoctorPatient {
  id: string;
  fullName: string;
  phone: string;
  gender: SlideGender;
  yearOfBirth: number;
  career: string | null;
  ethnic: string | null;
  hamletAddress: string | null;
  communeAddress: string | null;
  cityAddress: string | null;
  workPlace: string | null;
  healthInsuranceNumber: string | null;
  healthInsuranceValidate: string | null;
  nextOfKinName: string | null;
  nextOfKinPhone: string | null;
  firstVisit: boolean;
  createdAt: string | null;
}

export interface DoctorPatientCurrentRecordDto {
  record_id?: string | number | null;
  record_type?: string | null;
  status?: string | null;
  created_at?: string | null;
}

export interface DoctorPatientDetailDto {
  patient_id: string | number;
  full_name: string;
  date_of_birth?: string | null;
  year_of_birth?: number | string | null;
  gender: SlideGender;
  phone: string;
  his_code?: string | null;
  avatar_url?: string | null;
  province_city?: string | null;
  ward_commune?: string | null;
  street_address?: string | null;
  occupation?: string | null;
  ethnicity?: string | null;
  health_insurance_number?: string | null;
  health_insurance_valid_until?: string | null;
  emergency_contact_name_and_address?: string | null;
  emergency_contact_phone_number?: string | null;
  current_record?: DoctorPatientCurrentRecordDto | null;
}

export interface DoctorPatientDetail {
  patientId: string;
  fullName: string;
  dateOfBirth: string | null;
  yearOfBirth: number | null;
  gender: SlideGender;
  phone: string;
  hisCode: string | null;
  avatarUrl: string | null;
  provinceCity: string | null;
  wardCommune: string | null;
  streetAddress: string | null;
  occupation: string | null;
  ethnicity: string | null;
  healthInsuranceNumber: string | null;
  healthInsuranceValidUntil: string | null;
  emergencyContactNameAndAddress: string | null;
  emergencyContactPhoneNumber: string | null;
  currentRecord: {
    recordId: string | null;
    recordType: string | null;
    status: string | null;
    createdAt: string | null;
  } | null;
}

export interface DoctorPatientSearchParams {
  keyword?: string;
  gender?: SlideGender | 'all';
  minYear?: BirthYearRawInput;
  maxYear?: BirthYearRawInput;
  page?: number;
  limit?: number;
}

export interface CreateDoctorPatientPayload {
  full_name: string;
  phone: string;
  gender: SlideGender;
  year_of_birth: number;
  career?: string;
  ethnic?: string;
  hamlet_address?: string;
  commune_address?: string;
  city_address?: string;
  work_place?: string;
  health_insurance_number?: string;
  health_insurance_validate?: string;
  next_of_kin_name?: string;
  next_of_kin_phone?: string;
  first_visit?: boolean;
}

const SEED_DOCTOR_PATIENTS: DoctorPatientDto[] = [
  {
    id: 'pat-001',
    full_name: 'Nguyễn Văn An',
    phone: '0901234501',
    gender: 'male',
    year_of_birth: '1985',
    career: 'Kỹ sư xây dựng',
    ethnic: 'Kinh',
    hamlet_address: '12 Lý Thường Kiệt',
    commune_address: 'Phường Hàng Bài',
    city_address: 'Hà Nội',
    work_place: 'Công ty Xây dựng Sông Đà',
    health_insurance_number: 'DN4012345678901',
    health_insurance_validate: '2027-12-31',
    next_of_kin_name: 'Nguyễn Thị Lan',
    next_of_kin_phone: '0909888701',
    first_visit: 'false',
    created_at: '2026-01-10T08:00:00Z',
  },
  {
    id: 'pat-002',
    full_name: 'Trần Thị Bình',
    phone: '0901234502',
    gender: 'female',
    year_of_birth: 1990,
    career: 'Giáo viên',
    ethnic: 'Kinh',
    hamlet_address: '45 Nguyễn Huệ',
    commune_address: 'Phường Bến Nghé',
    city_address: 'TP. Hồ Chí Minh',
    work_place: 'Trường THPT Lê Quý Đôn',
    health_insurance_number: 'HC4792345678902',
    health_insurance_validate: '2027-06-30',
    next_of_kin_name: 'Trần Văn Hùng',
    next_of_kin_phone: '0909888702',
    first_visit: 'true',
    created_at: '2026-01-12T09:15:00Z',
  },
  {
    id: 'pat-003',
    full_name: 'Lê Minh Cường',
    phone: '0901234503',
    gender: 'male',
    year_of_birth: 1990,
    career: 'Lập trình viên',
    ethnic: 'Kinh',
    hamlet_address: '88 Cầu Giấy',
    commune_address: 'Phường Quan Hoa',
    city_address: 'Hà Nội',
    work_place: 'FPT Software',
    health_insurance_number: 'DN4012345678903',
    health_insurance_validate: '2026-12-31',
    next_of_kin_name: 'Lê Thị Hoa',
    next_of_kin_phone: '0909888703',
    first_visit: '0',
    created_at: '2026-01-15T10:30:00Z',
  },
  {
    id: 'pat-004',
    full_name: 'Phạm Thị Dung',
    phone: '0901234504',
    gender: 'female',
    year_of_birth: 1978,
    career: 'Kế toán',
    ethnic: 'Kinh',
    hamlet_address: '20 Lê Lợi',
    commune_address: 'Phường Hải Châu 1',
    city_address: 'Đà Nẵng',
    work_place: 'Ngân hàng Vietcombank',
    health_insurance_number: 'DN4482345678904',
    health_insurance_validate: '2027-03-31',
    next_of_kin_name: 'Phạm Văn Nam',
    next_of_kin_phone: '0909888704',
    first_visit: false,
    created_at: '2026-01-18T11:00:00Z',
  },
  {
    id: 'pat-005',
    full_name: 'Hoàng Quốc Em',
    phone: '0901234505',
    gender: 'male',
    year_of_birth: 1995,
    career: 'Nhân viên kinh doanh',
    ethnic: 'Tày',
    hamlet_address: '5 Trần Phú',
    commune_address: 'Phường Lộc Thọ',
    city_address: 'Khánh Hòa',
    work_place: 'Vinpearl Nha Trang',
    health_insurance_number: 'DN4562345678905',
    health_insurance_validate: '2027-09-30',
    next_of_kin_name: 'Hoàng Thị Mai',
    next_of_kin_phone: '0909888705',
    first_visit: '1',
    created_at: '2026-01-20T14:20:00Z',
  },
  {
    id: 'pat-006',
    full_name: 'Vũ Thị Giang',
    phone: '0901234506',
    gender: 'female',
    year_of_birth: 2000,
    career: 'Sinh viên',
    ethnic: 'Kinh',
    hamlet_address: '101 Giải Phóng',
    commune_address: 'Phường Đồng Tâm',
    city_address: 'Hà Nội',
    work_place: 'Đại học Bách Khoa Hà Nội',
    health_insurance_number: 'SV4012345678906',
    health_insurance_validate: '2026-09-30',
    next_of_kin_name: 'Vũ Văn Sơn',
    next_of_kin_phone: '0909888706',
    first_visit: true,
    created_at: '2026-01-22T08:45:00Z',
  },
  {
    id: 'pat-007',
    full_name: 'Đặng Bảo Hân',
    phone: '0901234507',
    gender: 'other',
    year_of_birth: 1998,
    career: 'Thiết kế đồ họa',
    ethnic: 'Kinh',
    hamlet_address: '33 Võ Văn Tần',
    commune_address: 'Phường Võ Thị Sáu',
    city_address: 'TP. Hồ Chí Minh',
    work_place: 'Studio Sáng Tạo',
    health_insurance_number: 'GD4792345678907',
    health_insurance_validate: '2027-01-31',
    next_of_kin_name: 'Đặng Văn Hải',
    next_of_kin_phone: '0909888707',
    first_visit: false,
    created_at: '2026-01-25T16:10:00Z',
  },
  {
    id: 'pat-008',
    full_name: 'Bùi Đức Khoa',
    phone: '0901234508',
    gender: 'male',
    year_of_birth: 1982,
    career: 'Tài xế',
    ethnic: 'Kinh',
    hamlet_address: '77 Lạch Tray',
    commune_address: 'Phường Lạch Tray',
    city_address: 'Hải Phòng',
    work_place: 'Công ty Vận tải Hoàng Long',
    health_insurance_number: 'DN4312345678908',
    health_insurance_validate: '2027-05-31',
    next_of_kin_name: 'Bùi Thị Nga',
    next_of_kin_phone: '0909888708',
    first_visit: false,
    created_at: '2026-02-01T09:00:00Z',
  },
  {
    id: 'pat-009',
    full_name: 'Đỗ Thu Linh',
    phone: '0901234509',
    gender: 'female',
    year_of_birth: 1992,
    career: 'Dược sĩ',
    ethnic: 'Kinh',
    hamlet_address: '15 Phan Đình Phùng',
    commune_address: 'Phường Quán Thánh',
    city_address: 'Hà Nội',
    work_place: 'Nhà thuốc Long Châu',
    health_insurance_number: 'DN4012345678909',
    health_insurance_validate: '2027-08-31',
    next_of_kin_name: 'Đỗ Văn Tuấn',
    next_of_kin_phone: '0909888709',
    first_visit: true,
    created_at: '2026-02-04T13:30:00Z',
  },
  {
    id: 'pat-010',
    full_name: 'Ngô Quang Minh',
    phone: '0901234510',
    gender: 'male',
    year_of_birth: 2005,
    career: 'Học sinh',
    ethnic: 'Mường',
    hamlet_address: '9 Quang Trung',
    commune_address: 'Phường Quang Trung',
    city_address: 'Hòa Bình',
    work_place: 'Trường THPT Hoàng Văn Thụ',
    health_insurance_number: 'HS4172345678910',
    health_insurance_validate: '2026-12-31',
    next_of_kin_name: 'Ngô Thị Yến',
    next_of_kin_phone: '0909888710',
    first_visit: true,
    created_at: '2026-02-07T07:50:00Z',
  },
  {
    id: 'pat-011',
    full_name: 'Lý Thị Ngọc',
    phone: '0901234511',
    gender: 'female',
    year_of_birth: 1988,
    career: 'Nội trợ',
    ethnic: 'Hoa',
    hamlet_address: '62 Nguyễn Trãi',
    commune_address: 'Phường 3',
    city_address: 'TP. Hồ Chí Minh',
    work_place: null,
    health_insurance_number: 'GD4792345678911',
    health_insurance_validate: '2027-04-30',
    next_of_kin_name: 'Lý Văn Tài',
    next_of_kin_phone: '0909888711',
    first_visit: false,
    created_at: '2026-02-10T15:00:00Z',
  },
  {
    id: 'pat-012',
    full_name: 'Phan Anh Tuấn',
    phone: '0901234512',
    gender: 'male',
    year_of_birth: 2002,
    career: 'Nhân viên văn phòng',
    ethnic: 'Kinh',
    hamlet_address: '140 Cách Mạng Tháng 8',
    commune_address: 'Phường Cái Khế',
    city_address: 'Cần Thơ',
    work_place: 'VNPT Cần Thơ',
    health_insurance_number: 'DN4922345678912',
    health_insurance_validate: '2027-11-30',
    next_of_kin_name: 'Phan Thị Thu',
    next_of_kin_phone: '0909888712',
    first_visit: true,
    created_at: '2026-02-12T10:15:00Z',
  },
];

let mockPatientsStore: DoctorPatientDto[] = SEED_DOCTOR_PATIENTS.map(item => ({
  ...item,
}));

export function resetDoctorPatientMockStore(): void {
  mockPatientsStore = SEED_DOCTOR_PATIENTS.map(item => ({ ...item }));
}

export function searchDoctorPatientsMock(
  params: DoctorPatientSearchParams = {},
): PaginatedResponse<DoctorPatientDto> {
  const page = Math.max(1, Math.floor(params.page ?? 1));
  const limit = Math.max(1, Math.floor(params.limit ?? 10));
  const keyword = params.keyword?.trim().toLowerCase() ?? '';
  const gender = params.gender && params.gender !== 'all' ? params.gender : null;

  const yearFilter = normalizeBirthYearFilter({
    minYear: params.minYear,
    maxYear: params.maxYear,
  });

  if (!yearFilter.isValid) {
    throw new ApiError(
      yearFilter.errorMessage ?? 'Khoảng năm sinh không hợp lệ.',
      {
        code: '1001',
        status: 400,
      },
    );
  }

  const filtered = mockPatientsStore.filter(patient => {
    if (keyword.length > 0) {
      const nameMatch = patient.full_name.toLowerCase().includes(keyword);
      const phoneMatch = patient.phone.toLowerCase().includes(keyword);
      const bhytMatch = (patient.health_insurance_number ?? '')
        .toLowerCase()
        .includes(keyword);
      if (!nameMatch && !phoneMatch && !bhytMatch) {
        return false;
      }
    }

    if (gender && patient.gender !== gender) {
      return false;
    }

    const numericYear =
      typeof patient.year_of_birth === 'number'
        ? patient.year_of_birth
        : Number(patient.year_of_birth);
    if (!matchesBirthYearFilter(numericYear, yearFilter)) {
      return false;
    }

    return true;
  });

  const totalRecords = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / limit));
  const startIndex = (page - 1) * limit;
  const items = filtered.slice(startIndex, startIndex + limit);

  return {
    items,
    page,
    limit,
    total_records: totalRecords,
    total_pages: totalPages,
  };
}

export function createDoctorPatientMock(
  payload: CreateDoctorPatientPayload,
): DoctorPatientDto {
  const normalizedPhone = payload.phone.trim();
  const duplicate = mockPatientsStore.some(
    item => item.phone.trim() === normalizedPhone,
  );
  if (duplicate) {
    throw new ApiError('Số điện thoại bệnh nhân đã tồn tại trong hệ thống.', {
      code: '1005',
      status: 409,
    });
  }

  const created: DoctorPatientDto = {
    id: `pat-${String(mockPatientsStore.length + 1).padStart(3, '0')}`,
    full_name: payload.full_name.trim(),
    phone: normalizedPhone,
    gender: payload.gender,
    year_of_birth: payload.year_of_birth,
    career: payload.career?.trim() || null,
    ethnic: payload.ethnic?.trim() || null,
    hamlet_address: payload.hamlet_address?.trim() || null,
    commune_address: payload.commune_address?.trim() || null,
    city_address: payload.city_address?.trim() || null,
    work_place: payload.work_place?.trim() || null,
    health_insurance_number: payload.health_insurance_number?.trim() || null,
    health_insurance_validate: payload.health_insurance_validate?.trim() || null,
    next_of_kin_name: payload.next_of_kin_name?.trim() || null,
    next_of_kin_phone: payload.next_of_kin_phone?.trim() || null,
    first_visit: payload.first_visit ?? true,
    created_at: new Date().toISOString(),
  };

  mockPatientsStore = [created, ...mockPatientsStore];
  return created;
}

export function getDoctorPatientDetailMock(
  patientId: string,
): DoctorPatientDetailDto {
  const found = mockPatientsStore.find(
    item => String(item.id) === String(patientId),
  );
  if (!found) {
    throw new ApiError(`Không tìm thấy bệnh nhân "${patientId}".`, {
      code: '1004',
      status: 404,
    });
  }

  return {
    patient_id: found.id,
    full_name: found.full_name,
    date_of_birth: null,
    year_of_birth: found.year_of_birth,
    gender: found.gender,
    phone: found.phone,
    his_code: `HIS-${String(found.id).toUpperCase()}`,
    avatar_url: null,
    province_city: found.city_address ?? null,
    ward_commune: found.commune_address ?? null,
    street_address: found.hamlet_address ?? null,
    occupation: found.career ?? null,
    ethnicity: found.ethnic ?? null,
    health_insurance_number: found.health_insurance_number ?? null,
    health_insurance_valid_until: found.health_insurance_validate ?? null,
    emergency_contact_name_and_address: found.next_of_kin_name ?? null,
    emergency_contact_phone_number: found.next_of_kin_phone ?? null,
    current_record: null,
  };
}
