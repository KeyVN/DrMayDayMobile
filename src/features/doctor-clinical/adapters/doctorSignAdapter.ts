import type { DoctorSignAuditReceipt } from '../../../contracts/doctorClinicalV3.contract';
import { ApiError } from '../../../core/api/apiClient';
import { getSessionState } from '../../../core/session/sessionStore';
import { isOfflineReadOnlyMode } from '../../../core/storage/QueryPersistProvider';
import { getMedicalMmkv } from '../../../core/storage/mmkvStorage';
import { closeDoctorCase } from '../../doctor/api/doctorCaseDetailRepository';
import { clinicalDraftStore } from './clinicalDraftStore';

const SIGN_RECEIPT_KEY_PREFIX = 'doctor-clinical:v3:sign-receipt:';
const PIN_REGEX = /^\d{4}$/;

function buildSignReceiptKey(medicalRecordId: string): string {
  return `${SIGN_RECEIPT_KEY_PREFIX}${medicalRecordId}`;
}

/**
 * Local electronic sign / 4-digit PIN adapter (mockup Assumption)
 * that verifies practitioner credentials locally, stores an MMKV audit receipt,
 * and invokes the live `PUT /api/v1/medical-records/{id}` endpoint (`status: 'completed'`).
 */
export const doctorSignAdapter = {
  validatePin(pin: string, expectedPin?: string): void {
    const trimmed = pin.trim();
    if (!PIN_REGEX.test(trimmed)) {
      throw new Error('Mã PIN xác nhận phải gồm đúng 4 chữ số.');
    }
    if (expectedPin !== undefined && trimmed !== expectedPin.trim()) {
      throw new Error('Mã PIN xác nhận không chính xác.');
    }
  },

  getAuditReceipt(medicalRecordId: string): DoctorSignAuditReceipt | null {
    const raw = getMedicalMmkv().getString(
      buildSignReceiptKey(medicalRecordId),
    );
    if (!raw) {
      return null;
    }
    try {
      return JSON.parse(raw) as DoctorSignAuditReceipt;
    } catch {
      getMedicalMmkv().remove(buildSignReceiptKey(medicalRecordId));
      return null;
    }
  },

  clearAuditReceipt(medicalRecordId: string): void {
    getMedicalMmkv().remove(buildSignReceiptKey(medicalRecordId));
  },

  async signAndCloseRecord(input: {
    medicalRecordId: string;
    doctorId?: string | null;
    doctorName: string;
    practiceLicenseCode: string;
    signatureData?: string | null;
    pin: string;
    expectedPin?: string;
    instructions?: string | null;
  }): Promise<DoctorSignAuditReceipt> {
    const doctorName = input.doctorName.trim();
    if (!doctorName) {
      throw new Error('Vui lòng nhập họ tên bác sĩ xác nhận.');
    }

    const practiceLicenseCode = input.practiceLicenseCode.trim();
    if (!practiceLicenseCode) {
      throw new Error('Vui lòng nhập mã hành nghề.');
    }

    this.validatePin(input.pin, input.expectedPin);

    if (isOfflineReadOnlyMode()) {
      throw new ApiError(
        'Đang ngoại tuyến — không thể ký và hoàn tất bệnh án khi mất kết nối mạng.',
        { code: 'NETWORK_ERROR' },
      );
    }

    const resolvedDoctorId =
      input.doctorId !== undefined
        ? input.doctorId
        : getSessionState().user?.id ?? null;

    await closeDoctorCase(
      input.medicalRecordId,
      {
        status: 'completed',
        instructions: input.instructions ?? null,
      },
      resolvedDoctorId,
    );

    const receipt: DoctorSignAuditReceipt = {
      medicalRecordId: input.medicalRecordId,
      doctorId: resolvedDoctorId ?? 'unknown',
      doctorName,
      practiceLicenseCode,
      signatureData: input.signatureData ?? null,
      pinVerified: true,
      pinVerificationMode:
        input.expectedPin !== undefined
          ? 'exact_match'
          : 'format_only_assumption',
      signedAt: new Date().toISOString(),
      instructions: input.instructions ?? null,
      recordStatus: 'completed',
      source: 'local_adapter',
    };

    getMedicalMmkv().set(
      buildSignReceiptKey(input.medicalRecordId),
      JSON.stringify(receipt),
    );
    clinicalDraftStore.markDraftSynced(input.medicalRecordId);

    return receipt;
  },
};
