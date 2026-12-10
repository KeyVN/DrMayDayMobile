import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type {
  ClinicalDraftRecord,
  ClinicalDraftSyncState,
} from '../../../contracts/doctorClinicalV3.contract';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { AvatarBadge } from '../../../core/ui/V3Badges';
import { clinicalDraftStore } from '../adapters/clinicalDraftStore';

export interface PatientStripProps {
  medicalRecordId?: string;
  patientName: string;
  patientCode?: string | null;
  age?: number | string | null;
  genderLabel?: string | null;
  visitLabel?: string | null;
  subtitle?: string | null;
  draftRecord?: ClinicalDraftRecord | null;
  syncState?: ClinicalDraftSyncState;
  lastSavedAt?: string | null;
  isOffline?: boolean;
  statusTextOverride?: string | null;
  rightAccessory?: React.ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Formats an ISO timestamp or HH:mm string to `HH:mm` for compact autosave display.
 */
export function formatSavedTime(timestamp?: string | null): string | null {
  if (!timestamp) {
    return null;
  }
  const trimmed = timestamp.trim();
  if (!trimmed) {
    return null;
  }
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mm = String(parsed.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function buildPatientSubtitle(props: {
  subtitle?: string | null;
  patientCode?: string | null;
  age?: number | string | null;
  genderLabel?: string | null;
  visitLabel?: string | null;
}): string {
  if (props.subtitle && props.subtitle.trim().length > 0) {
    return props.subtitle.trim();
  }
  const parts: string[] = [];
  if (props.patientCode && props.patientCode.trim().length > 0) {
    parts.push(props.patientCode.trim());
  }
  if (props.age !== undefined && props.age !== null && String(props.age).trim().length > 0) {
    parts.push(`${props.age} tuổi`);
  }
  if (props.genderLabel && props.genderLabel.trim().length > 0) {
    parts.push(props.genderLabel.trim());
  }
  if (props.visitLabel && props.visitLabel.trim().length > 0) {
    parts.push(props.visitLabel.trim());
  }
  return parts.join(' · ') || 'Hồ sơ bệnh án';
}

/**
 * Shared Warm Paper V3 patient context strip with teal avatar and live
 * `clinicalDraftStore` autosave indicator for all Wave 3 clinical screens.
 */
export function PatientStrip({
  medicalRecordId,
  patientName,
  patientCode,
  age,
  genderLabel,
  visitLabel,
  subtitle,
  draftRecord,
  syncState,
  lastSavedAt,
  isOffline,
  statusTextOverride,
  rightAccessory,
  testID = 'patient-strip',
  style,
}: PatientStripProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline: networkOffline } = useNetworkStatus();
  const effectiveOffline = isOffline ?? networkOffline;

  const resolvedDraft =
    draftRecord !== undefined
      ? draftRecord
      : medicalRecordId
      ? clinicalDraftStore.getDraft(medicalRecordId)
      : null;

  const effectiveSyncState: ClinicalDraftSyncState = effectiveOffline
    ? 'local_draft'
    : syncState ?? resolvedDraft?.syncState ?? 'synced';

  const savedTime = formatSavedTime(lastSavedAt ?? resolvedDraft?.lastSavedAt);

  let statusLabel: string;
  let statusColor: string;
  if (statusTextOverride) {
    statusLabel = statusTextOverride;
    statusColor = theme.colors.textMuted;
  } else if (effectiveOffline || effectiveSyncState === 'local_draft') {
    statusLabel = savedTime ? `⚠ Nháp cục bộ ${savedTime}` : '⚠ Nháp cục bộ';
    statusColor = theme.colors.warning;
  } else if (effectiveSyncState === 'sync_error') {
    statusLabel = '⚠ Lỗi đồng bộ';
    statusColor = theme.colors.danger;
  } else {
    statusLabel = savedTime ? `✓ Đã lưu ${savedTime}` : '✓ Đã lưu';
    statusColor = theme.colors.success;
  }

  const resolvedSubtitle = buildPatientSubtitle({
    subtitle,
    patientCode,
    age,
    genderLabel,
    visitLabel,
  });

  return (
    <View
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderRadius: theme.radii.md,
        },
        style,
      ]}
    >
      <AvatarBadge name={patientName} variant="patient" size={38} />
      <View style={styles.identity}>
        <Text
          numberOfLines={1}
          style={[
            styles.name,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.extrabold,
              fontWeight: theme.typography.fontWeight.extrabold,
            },
          ]}
        >
          {patientName}
        </Text>
        <Text
          numberOfLines={1}
          style={[
            styles.meta,
            {
              color: theme.colors.textMuted,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          {resolvedSubtitle}
        </Text>
      </View>
      {rightAccessory ?? (
        <Text
          testID="patient-strip-autosave"
          numberOfLines={1}
          style={[
            styles.autosave,
            {
              color: statusColor,
              fontFamily: theme.typography.fontFamily.bold,
              fontWeight: theme.typography.fontWeight.bold,
            },
          ]}
        >
          {statusLabel}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  identity: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 13,
    lineHeight: 17,
  },
  meta: {
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
  },
  autosave: {
    fontSize: 11,
    lineHeight: 15,
    flexShrink: 0,
  },
});
