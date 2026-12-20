import { ApiError } from '../../../src/core/api/apiClient';
import {
  assertAssignedDoctor,
  getClinicalErrorMessage,
  isAssignedDoctor,
  isUnauthorizedClinicalError,
  UNAUTHORIZED_CLINICAL_MESSAGE,
  validateLabRequestPayload,
  validateLabResultPayload,
  validatePrescriptionPayload,
} from '../../../src/features/clinical/utils/clinicalValidators';

describe('clinicalValidators', () => {
  describe('validateLabRequestPayload', () => {
    it('accepts valid lab request with multiple items and trims optional fields', () => {
      const result = validateLabRequestPayload({
        medical_record_id: 'mr-001',
        note: '  Ghi chú chung  ',
        items: [
          { test_name: '  IgE toàn phần ', description: '   ' },
          { test_name: 'Công thức máu', description: ' Theo dõi bạch cầu ' },
        ],
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.note).toBe('Ghi chú chung');
        expect(result.data.items[0]).toEqual({
          test_name: 'IgE toàn phần',
          description: null,
        });
        expect(result.data.items[1]).toEqual({
          test_name: 'Công thức máu',
          description: 'Theo dõi bạch cầu',
        });
      }
    });

    it('rejects empty items[] array', () => {
      const result = validateLabRequestPayload({
        medical_record_id: 'mr-001',
        items: [],
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.formError).toContain('ít nhất một hạng mục');
      }
    });

    it('rejects item with blank test_name and missing medical_record_id', () => {
      const result = validateLabRequestPayload({
        medical_record_id: '   ',
        items: [{ test_name: '   ' }],
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.formError).toBe('Thiếu mã bệnh án.');
        expect(result.itemErrors[0]?.test_name).toBe(
          'Vui lòng nhập tên xét nghiệm.',
        );
      }
    });
  });

  describe('validateLabResultPayload', () => {
    it('accepts valid result payload', () => {
      const result = validateLabResultPayload({
        lab_request_item_id: 'lab-item-2',
        result_value: ' 120 IU/mL ',
        result_note: ' Bình thường ',
      });

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.result_value).toBe('120 IU/mL');
        expect(result.data.result_note).toBe('Bình thường');
      }
    });

    it('rejects empty result_value', () => {
      const result = validateLabResultPayload({
        lab_request_item_id: 'lab-item-2',
        result_value: '  ',
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error).toBe('Vui lòng nhập giá trị kết quả.');
      }
    });
  });

  describe('validatePrescriptionPayload', () => {
    it('accepts valid prescription with multiple items', () => {
      const result = validatePrescriptionPayload({
        medical_record_id: 'mr-001',
        note: null,
        items: [
          {
            medicine_name: 'Cetirizine 10mg',
            dosage: '1 viên',
            frequency: '1 lần/ngày',
            duration: '14 ngày',
            instruction: 'Uống tối',
          },
        ],
      });

      expect(result.success).toBe(true);
    });

    it('rejects empty items[] array', () => {
      const result = validatePrescriptionPayload({
        medical_record_id: 'mr-001',
        items: [],
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.formError).toContain('ít nhất một dòng thuốc');
      }
    });

    it('rejects row missing medicine_name, dosage, frequency, or duration', () => {
      const result = validatePrescriptionPayload({
        medical_record_id: 'mr-001',
        items: [
          {
            medicine_name: '',
            dosage: ' ',
            frequency: '',
            duration: '',
          },
        ],
      });

      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.itemErrors[0]).toEqual({
          medicine_name: 'Vui lòng nhập tên thuốc.',
          dosage: 'Vui lòng nhập liều dùng.',
          frequency: 'Vui lòng nhập tần suất dùng.',
          duration: 'Vui lòng nhập thời gian điều trị.',
        });
      }
    });
  });

  describe('assigned_doctor_id & 1003 error helpers', () => {
    it('allows matching DOCTOR assigned_doctor_id', () => {
      expect(
        isAssignedDoctor({
          assignedDoctorId: 'doc-1',
          currentDoctorId: 'doc-1',
          currentRole: 'DOCTOR',
        }),
      ).toBe(true);
      expect(() =>
        assertAssignedDoctor({
          assignedDoctorId: 'doc-1',
          currentDoctorId: 'doc-1',
          currentRole: 'DOCTOR',
        }),
      ).not.toThrow();
    });

    it('blocks mismatched doctor, non-DOCTOR role, or missing IDs with 1003', () => {
      expect(
        isAssignedDoctor({
          assignedDoctorId: 'doc-1',
          currentDoctorId: 'doc-2',
          currentRole: 'DOCTOR',
        }),
      ).toBe(false);
      expect(
        isAssignedDoctor({
          assignedDoctorId: 'doc-1',
          currentDoctorId: 'doc-1',
          currentRole: 'PATIENT',
        }),
      ).toBe(false);
      expect(
        isAssignedDoctor({
          assignedDoctorId: '',
          currentDoctorId: 'doc-1',
        }),
      ).toBe(false);

      try {
        assertAssignedDoctor({
          assignedDoctorId: 'doc-1',
          currentDoctorId: 'doc-2',
          currentRole: 'DOCTOR',
        });
        fail('Expected assertAssignedDoctor to throw');
      } catch (err) {
        expect(err).toBeInstanceOf(ApiError);
        expect((err as ApiError).code).toBe('1003');
        expect((err as ApiError).status).toBe(403);
        expect(isUnauthorizedClinicalError(err)).toBe(true);
        expect(getClinicalErrorMessage(err)).toBe(
          UNAUTHORIZED_CLINICAL_MESSAGE,
        );
      }
    });

    it('recognizes canonical 1003 / HTTP 403 and does not misclassify 1009 (HTTP 413)', () => {
      const backendAuthErr = {
        isAxiosError: true,
        response: {
          status: 403,
          data: { code: '3102', message: 'Forbidden' },
        },
      };
      expect(isUnauthorizedClinicalError(backendAuthErr)).toBe(true);
      expect(getClinicalErrorMessage(backendAuthErr)).toBe(
        UNAUTHORIZED_CLINICAL_MESSAGE,
      );

      const envelope1003Err = new ApiError('DOCTOR_NOT_ASSIGNED', {
        code: '1003',
        status: 200,
      });
      expect(isUnauthorizedClinicalError(envelope1003Err)).toBe(true);

      const fileTooLargeErr = new ApiError('File too large', {
        code: '1009',
        status: 413,
      });
      expect(isUnauthorizedClinicalError(fileTooLargeErr)).toBe(false);

      const otherApiErr = new ApiError('Lỗi khác', {
        code: '1001',
        status: 400,
      });
      expect(isUnauthorizedClinicalError(otherApiErr)).toBe(false);
      expect(getClinicalErrorMessage(otherApiErr)).toBe('Lỗi khác');

      expect(getClinicalErrorMessage(new Error('Network down'))).toBe(
        'Network down',
      );
    });
  });
});
