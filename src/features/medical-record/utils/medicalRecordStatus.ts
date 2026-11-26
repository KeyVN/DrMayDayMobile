import type { MedicalRecordStatus } from '../../../contracts/medicalRecord.contract';
import type { ThemeTokens } from '../../../core/theme/ThemeProvider';

export interface MedicalRecordStatusMeta {
  status: MedicalRecordStatus;
  label: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
}

const STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

export function getMedicalRecordStatusLabel(
  status: MedicalRecordStatus,
): string {
  return STATUS_LABELS[status];
}

export function getMedicalRecordStatusMeta(
  status: MedicalRecordStatus,
  theme: ThemeTokens,
): MedicalRecordStatusMeta {
  switch (status) {
    case 'draft':
      return {
        status,
        label: STATUS_LABELS.draft,
        backgroundColor: theme.colors.surface,
        textColor: theme.colors.textMuted,
        borderColor: theme.colors.border,
      };
    case 'pending':
      return {
        status,
        label: STATUS_LABELS.pending,
        backgroundColor: theme.colors.warningSurface,
        textColor: theme.colors.warning,
        borderColor: theme.colors.warning,
      };
    case 'in_progress':
      return {
        status,
        label: STATUS_LABELS.in_progress,
        backgroundColor: theme.colors.surface,
        textColor: theme.colors.primary,
        borderColor: theme.colors.primary,
      };
    case 'completed':
      return {
        status,
        label: STATUS_LABELS.completed,
        backgroundColor: theme.colors.successSurface,
        textColor: theme.colors.success,
        borderColor: theme.colors.success,
      };
    case 'cancelled':
      return {
        status,
        label: STATUS_LABELS.cancelled,
        backgroundColor: theme.colors.dangerSurface,
        textColor: theme.colors.danger,
        borderColor: theme.colors.danger,
      };
  }
}

export function isMedicalRecordLockedForPatientEdit(
  status: MedicalRecordStatus,
): boolean {
  return status === 'completed' || status === 'cancelled';
}
