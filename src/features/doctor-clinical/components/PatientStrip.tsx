import React from 'react';
import {
  Pressable,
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
import { formatDisplayDate, formatLocalYmd } from '../../../core/ui/dateUtils';
import { AvatarBadge } from '../../../core/ui/V3Badges';
import { useClinicalDraftSync } from '../adapters/clinicalDraftSyncEngine';

export interface PatientStripProps {
  medicalRecordId?: string;
  examId?: string | null;
  patientName: string;
  patientCode?: string | null;
  age?: number | string | null;
  genderLabel?: string | null;
  visitLabel?: string | null;
  healthInsuranceNumber?: string | null;
  healthInsuranceValidUntil?: string | null;
  subtitle?: string | null;
  draftRecord?: ClinicalDraftRecord | null;
  syncState?: ClinicalDraftSyncState;
  lastSavedAt?: string | null;
  isOffline?: boolean;
  disableAutoSync?: boolean;
  onSyncSuccess?: () => void;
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
  if (
    props.age !== undefined &&
    props.age !== null &&
    String(props.age).trim().length > 0
  ) {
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

function isBhytExpired(rawDate?: string | null): boolean {
  if (!rawDate) {
    return false;
  }
  const trimmed = rawDate.trim();
  const ymdMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (ymdMatch) {
    return ymdMatch[1] < formatLocalYmd(new Date());
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }
  return formatLocalYmd(parsed) < formatLocalYmd(new Date());
}

/**
 * Shared Warm Paper V3 patient context strip with teal avatar and live
 * `clinicalDraftStore` autosave indicator for all Wave 3 clinical screens.
 */
export function PatientStrip({
  medicalRecordId,
  examId,
  patientName,
  patientCode,
  age,
  genderLabel,
  visitLabel,
  healthInsuranceNumber,
  healthInsuranceValidUntil,
  subtitle,
  draftRecord,
  syncState,
  lastSavedAt,
  isOffline,
  disableAutoSync = false,
  onSyncSuccess,
  statusTextOverride,
  rightAccessory,
  testID = 'patient-strip',
  style,
}: PatientStripProps): React.JSX.Element {
  const theme = useTheme();
  const { isOffline: networkOffline } = useNetworkStatus();
  const effectiveOffline = isOffline ?? networkOffline;

  const {
    draft: liveDraft,
    isSyncing,
    pendingCount,
    syncFeedback,
    triggerSync,
  } = useClinicalDraftSync({
    medicalRecordId,
    examId,
    disabled: disableAutoSync,
    onSyncSuccess: onSyncSuccess ? () => onSyncSuccess() : undefined,
  });

  const resolvedDraft: ClinicalDraftRecord | null = (() => {
    if (!medicalRecordId) {
      return draftRecord ?? null;
    }
    if (draftRecord === undefined || draftRecord === null) {
      return liveDraft;
    }
    if (!liveDraft) {
      return draftRecord;
    }
    return liveDraft.lastSavedAt >= draftRecord.lastSavedAt
      ? liveDraft
      : draftRecord;
  })();

  const effectivePendingCount =
    resolvedDraft?.pendingOps?.length ?? pendingCount;

  const effectiveSyncState: ClinicalDraftSyncState = effectiveOffline
    ? 'local_draft'
    : syncState ?? resolvedDraft?.syncState ?? 'synced';

  const savedTime = formatSavedTime(lastSavedAt ?? resolvedDraft?.lastSavedAt);

  let statusLabel: string;
  let statusColor: string;
  if (statusTextOverride) {
    statusLabel = statusTextOverride;
    statusColor = theme.colors.textMuted;
  } else if (isSyncing) {
    statusLabel = '↻ Đang đồng bộ...';
    statusColor = theme.colors.primary;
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

  const showSyncBar =
    Boolean(medicalRecordId) &&
    !disableAutoSync &&
    !effectiveOffline &&
    !syncState &&
    ((effectiveSyncState === 'local_draft' && effectivePendingCount > 0) ||
      effectiveSyncState === 'sync_error');

  const isErrorSyncBar = effectiveSyncState === 'sync_error';
  const syncBarMessage = isErrorSyncBar
    ? resolvedDraft?.lastErrorMessage
      ? `Lỗi đồng bộ: ${resolvedDraft.lastErrorMessage}`
      : syncFeedback ?? 'Lỗi đồng bộ dữ liệu nháp.'
    : `Có ${effectivePendingCount} thay đổi nháp chờ đồng bộ`;

  const resolvedSubtitle = buildPatientSubtitle({
    subtitle,
    patientCode,
    age,
    genderLabel,
    visitLabel,
  });

  const normalizedBhyt = healthInsuranceNumber?.trim() || null;
  const bhytExpired = isBhytExpired(healthInsuranceValidUntil);
  const bhytDateLabel = healthInsuranceValidUntil
    ? formatDisplayDate(healthInsuranceValidUntil)
    : null;

  return (
    <View testID={testID} style={style}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
            borderRadius: theme.radii.md,
          },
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
          {normalizedBhyt ? (
            <Text
              testID="patient-strip-bhyt"
              numberOfLines={1}
              style={[
                styles.meta,
                {
                  color: bhytExpired
                    ? theme.colors.warningText
                    : theme.colors.textSecondary,
                  fontFamily: theme.typography.fontFamily.medium,
                  fontWeight: theme.typography.fontWeight.medium,
                },
              ]}
            >
              {`BHYT: ${normalizedBhyt}${
                bhytDateLabel ? ` · ${bhytDateLabel}` : ''
              }${bhytExpired ? ' · Hết hạn' : ''}`}
            </Text>
          ) : null}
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

      {showSyncBar ? (
        <View
          testID="patient-strip-sync-bar"
          style={[
            styles.syncBar,
            {
              backgroundColor: isErrorSyncBar
                ? theme.colors.dangerSurface
                : theme.colors.warningSurface,
              borderColor: isErrorSyncBar
                ? theme.colors.dangerBorder
                : theme.colors.warningBorder,
              borderRadius: theme.radii.sm,
            },
          ]}
        >
          <Text
            numberOfLines={2}
            style={[
              styles.syncBarText,
              {
                color: isErrorSyncBar
                  ? theme.colors.dangerText
                  : theme.colors.warningText,
                fontFamily: theme.typography.fontFamily.medium,
                fontWeight: theme.typography.fontWeight.medium,
              },
            ]}
          >
            {syncBarMessage}
          </Text>
          <Pressable
            testID="patient-strip-sync-button"
            accessibilityRole="button"
            accessibilityLabel={isSyncing ? 'Đang đồng bộ' : 'Đồng bộ ngay'}
            disabled={isSyncing}
            onPress={() => {
              triggerSync().catch(() => {});
            }}
            style={({ pressed }) => [
              styles.syncButton,
              {
                backgroundColor: isErrorSyncBar
                  ? theme.colors.danger
                  : theme.colors.primary,
                borderRadius: theme.radii.sm,
                opacity: isSyncing ? 0.65 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.syncButtonText,
                {
                  color: isErrorSyncBar
                    ? theme.colors.onDanger
                    : theme.colors.onPrimary,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontWeight: theme.typography.fontWeight.bold,
                },
              ]}
            >
              {isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}
            </Text>
          </Pressable>
        </View>
      ) : null}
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
  syncBar: {
    marginTop: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  syncBarText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
  },
  syncButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  syncButtonText: {
    fontSize: 11,
    lineHeight: 15,
  },
});
