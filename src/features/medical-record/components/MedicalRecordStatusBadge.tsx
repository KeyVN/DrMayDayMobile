import React from 'react';
import type { MedicalRecordStatus } from '../../../contracts/medicalRecord.contract';
import { StatusBadge, type StatusBadgeTone } from '../../../core/ui';
import { getMedicalRecordStatusLabel } from '../utils/medicalRecordStatus';

export interface MedicalRecordStatusBadgeProps {
  status: MedicalRecordStatus;
  testID?: string;
}

const STATUS_TONE_MAP: Record<MedicalRecordStatus, StatusBadgeTone> = {
  draft: 'neutral',
  pending: 'wait',
  in_progress: 'info',
  completed: 'ok',
  cancelled: 'danger',
};

export function MedicalRecordStatusBadge({
  status,
  testID = 'medical-record-status-badge',
}: MedicalRecordStatusBadgeProps): React.JSX.Element {
  return (
    <StatusBadge
      testID={testID}
      label={getMedicalRecordStatusLabel(status)}
      tone={STATUS_TONE_MAP[status]}
    />
  );
}
