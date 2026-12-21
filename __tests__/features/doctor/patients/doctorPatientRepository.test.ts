import { onlineManager } from '@tanstack/react-query';
import { ApiError, apiClient } from '../../../../src/core/api/apiClient';
import * as mockConfig from '../../../../src/core/config/mockConfig';
import { resetDoctorPatientMockStore } from '../../../../src/features/doctor/api/doctorPatientMock';
import {
  createDoctorPatient,
  getDoctorPatientDetail,
  searchDoctorPatients,
} from '../../../../src/features/doctor/api/doctorPatientRepository';

describe('doctorPatientRepository (USE_MOCK.doctor = true)', () => {
  beforeEach(() => {
    resetDoctorPatientMockStore();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    onlineManager.setOnline(true);
  });

  it('paginates search results with page, limit, total_records, and total_pages', async () => {
    const page1 = await searchDoctorPatients({ page: 1, limit: 5 });
    expect(page1.page).toBe(1);
    expect(page1.limit).toBe(5);
    expect(page1.total_records).toBe(12);
    expect(page1.total_pages).toBe(3);
    expect(page1.items).toHaveLength(5);
    // Verifies Zod coercion of string-encoded year_of_birth ("1985") and first_visit ("false")
    expect(page1.items[0].yearOfBirth).toBe(1985);
    expect(page1.items[0].firstVisit).toBe(false);

    const page3 = await searchDoctorPatients({ page: 3, limit: 5 });
    expect(page3.page).toBe(3);
    expect(page3.items).toHaveLength(2);
    expect(page3.total_records).toBe(12);
  });

  it('filters by keyword, gender, and all birth year conventions', async () => {
    // Keyword by phone / name / BHYT
    const byKeyword = await searchDoctorPatients({ keyword: '0901234502' });
    expect(byKeyword.total_records).toBe(1);
    expect(byKeyword.items[0].fullName).toBe('Trần Thị Bình');

    // Exact year when min == max
    const exactBoth = await searchDoctorPatients({
      minYear: 1990,
      maxYear: 1990,
    });
    expect(exactBoth.total_records).toBe(2);
    expect(exactBoth.items.every(item => item.yearOfBirth === 1990)).toBe(true);

    // Exact year when min > 0 and max = 0/empty
    const exactMinOnly = await searchDoctorPatients({
      minYear: 1990,
      maxYear: 0,
      gender: 'female',
    });
    expect(exactMinOnly.total_records).toBe(1);
    expect(exactMinOnly.items[0].fullName).toBe('Trần Thị Bình');

    // Exact year when min = empty and max > 0
    const exactMaxOnly = await searchDoctorPatients({
      minYear: '',
      maxYear: 2000,
    });
    expect(exactMaxOnly.total_records).toBe(1);
    expect(exactMaxOnly.items[0].yearOfBirth).toBe(2000);

    // Range min < max
    const rangeResult = await searchDoctorPatients({
      minYear: 1988,
      maxYear: 1992,
    });
    expect(rangeResult.total_records).toBe(4);
    expect(
      rangeResult.items.every(
        item => item.yearOfBirth >= 1988 && item.yearOfBirth <= 1992,
      ),
    ).toBe(true);

    // Rejects min > max with ApiError code 1001
    await expect(
      searchDoctorPatients({ minYear: 2000, maxYear: 1990 }),
    ).rejects.toMatchObject({
      code: '1001',
    });
  });

  it('creates a new patient with full demographics & BHYT and returns it in search', async () => {
    const created = await createDoctorPatient({
      full_name: 'Nguyễn Minh Tâm',
      phone: '0912345678',
      gender: 'female',
      year_of_birth: 1993,
      career: 'Bác sĩ thú y',
      ethnic: 'Kinh',
      hamlet_address: '10 Nguyễn Trãi',
      commune_address: 'Phường Thượng Đình',
      city_address: 'Hà Nội',
      work_place: 'Phòng khám Thú y Hà Nội',
      health_insurance_number: 'DN4019999999999',
      health_insurance_validate: '2028-12-31',
      next_of_kin_name: 'Nguyễn Văn Hùng',
      next_of_kin_phone: '0912000111',
      first_visit: true,
    });

    expect(created.id).toBeTruthy();
    expect(created.fullName).toBe('Nguyễn Minh Tâm');
    expect(created.healthInsuranceNumber).toBe('DN4019999999999');

    const found = await searchDoctorPatients({ keyword: '0912345678' });
    expect(found.total_records).toBe(1);
    expect(found.items[0].id).toBe(created.id);

    // Rejects duplicate phone with code 1005
    await expect(
      createDoctorPatient({
        full_name: 'Trùng SĐT',
        phone: '0912345678',
        gender: 'male',
        year_of_birth: 1991,
      }),
    ).rejects.toMatchObject({
      code: '1005',
    });
  });

  it('blocks createDoctorPatient when offline per ADR-0004', async () => {
    onlineManager.setOnline(false);

    await expect(
      createDoctorPatient({
        full_name: 'Bệnh nhân Offline',
        phone: '0988777666',
        gender: 'male',
        year_of_birth: 1994,
      }),
    ).rejects.toThrow(ApiError);

    await expect(
      createDoctorPatient({
        full_name: 'Bệnh nhân Offline',
        phone: '0988777666',
        gender: 'male',
        year_of_birth: 1994,
      }),
    ).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    });
  });

  it('normalizes total_pages=0 to 1 and maps work_place in real API mode', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        code: '1000',
        data: {
          items: [
            {
              id: 42,
              full_name: 'Lê Văn Công',
              phone: '0912345670',
              gender: 'male',
              year_of_birth: 1989,
              work_place: 'Công ty Xây dựng Sông Đà',
            },
          ],
          page: 1,
          limit: 10,
          total_records: 0,
          total_pages: 0,
        },
      },
    });

    const result = await searchDoctorPatients({
      keyword: 'Lê Văn Công',
      page: 1,
      limit: 10,
    });

    expect(result.total_pages).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      id: '42',
      fullName: 'Lê Văn Công',
      workPlace: 'Công ty Xây dựng Sông Đà',
    });
  });

  it('calls /api/v1/doctor/patients/search and /doctor/patients/{id} with BHYT in live mode', async () => {
    jest.spyOn(mockConfig, 'isMockEnabled').mockReturnValue(false);
    const getSpy = jest
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            items: [
              {
                patient_id: 77,
                full_name: 'Phạm Bảo Châu',
                phone: '0987654321',
                gender: 'female',
                date_of_birth: '1995-05-12',
                health_insurance_number: 'DN4010000000077',
                health_insurance_valid_until: '2028-01-31',
              },
            ],
            page: 2,
            page_size: 5,
            total_items: 11,
            total_pages: 3,
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          code: '1000',
          data: {
            patient_id: 77,
            full_name: 'Phạm Bảo Châu',
            date_of_birth: '1995-05-12',
            year_of_birth: 1995,
            gender: 'female',
            phone: '0987654321',
            his_code: 'HIS-0077',
            avatar_url: 'https://cdn.example.com/avatar.jpg',
            health_insurance_number: 'DN4010000000077',
            health_insurance_valid_until: '2028-01-31',
            current_record: {
              record_id: 901,
              record_type: 'MAN',
              status: 'in_progress',
            },
          },
        },
      });

    const page = await searchDoctorPatients({
      keyword: 'Châu',
      page: 2,
      limit: 5,
    });
    expect(getSpy).toHaveBeenNthCalledWith(
      1,
      '/api/v1/doctor/patients/search',
      {
        params: { q: 'Châu', page: 2, page_size: 5 },
      },
    );
    expect(page.total_records).toBe(11);
    expect(page.limit).toBe(5);
    expect(page.items[0].id).toBe('77');
    expect(page.items[0].yearOfBirth).toBe(1995);

    const detail = await getDoctorPatientDetail('77');
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/v1/doctor/patients/77');
    expect(detail.healthInsuranceNumber).toBe('DN4010000000077');
    expect(detail.healthInsuranceValidUntil).toBe('2028-01-31');
    expect(detail.hisCode).toBe('HIS-0077');
    expect(detail.currentRecord?.recordId).toBe('901');
  });
});
