import type { MedicalRecordStatus } from '../../../contracts/medicalRecord.contract';
import type { ThemeTokens } from '../../../core/theme/ThemeProvider';

export interface MedicalRecordStatusMeta {
  status: MedicalRecordStatus;
  label: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
  accentColor: string;
}

const STATUS_LABELS: Record<MedicalRecordStatus, string> = {
  draft: 'Bản nháp',
  pending: 'Chờ tiếp nhận',
  in_progress: 'Đang khám',
  completed: 'Đã hoàn tất',
  cancelled: 'Đã hủy',
};

export function formatMedicalRecordDate(iso?: string | null): string {
  if (!iso) {
    return '—';
  }
  const datePart = iso.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) {
    return datePart;
  }
  return `${match[3]}/${match[2]}/${match[1]}`;
}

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
        backgroundColor: theme.colors.surfaceSubtle,
        textColor: theme.colors.textMuted,
        borderColor: theme.colors.border,
        accentColor: theme.colors.textMuted,
      };
    case 'pending':
      return {
        status,
        label: STATUS_LABELS.pending,
        backgroundColor: theme.colors.warningSurface,
        textColor: theme.colors.warning,
        borderColor: theme.colors.warningBorder,
        accentColor: theme.colors.warning,
      };
    case 'in_progress':
      return {
        status,
        label: STATUS_LABELS.in_progress,
        backgroundColor: theme.colors.infoSurface,
        textColor: theme.colors.info,
        borderColor: theme.colors.infoBorder,
        accentColor: theme.colors.info,
      };
    case 'completed':
      return {
        status,
        label: STATUS_LABELS.completed,
        backgroundColor: theme.colors.successSurface,
        textColor: theme.colors.success,
        borderColor: theme.colors.successBorder,
        accentColor: theme.colors.success,
      };
    case 'cancelled':
      return {
        status,
        label: STATUS_LABELS.cancelled,
        backgroundColor: theme.colors.dangerSurface,
        textColor: theme.colors.danger,
        borderColor: theme.colors.dangerBorder,
        accentColor: theme.colors.danger,
      };
  }
}

export function isMedicalRecordLockedForPatientEdit(
  status: MedicalRecordStatus,
): boolean {
  return status === 'completed' || status === 'cancelled';
}
