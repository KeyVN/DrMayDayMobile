import type {
  DeepLinkTarget,
  NotificationType,
} from '../../../contracts/notification.contract';
import { navigateSafe, navigationRef } from '../../../core/navigation/navigationRef';
import type { RootParamList } from '../../../core/navigation/routeTypes';
import { getSessionState, type UserRole } from '../../../core/session/sessionStore';

export type DeepLinkFailureReason =
  | 'UNAUTHENTICATED'
  | 'CROSS_ROLE_DENIED'
  | 'NAVIGATION_NOT_READY'
  | 'INVALID_TARGET';

export interface DeepLinkOpenOptions {
  role?: UserRole | null;
  targetRole?: UserRole;
  title?: string | null;
  body?: string | null;
  resolvedRecordId?: string | null;
}

export interface NotificationRouteDescriptor {
  type?: NotificationType;
  referenceId?: string | null;
  title?: string | null;
  body?: string | null;
}

export interface RecordCandidate {
  id: string;
  status?: string | null;
  exam_id?: string | null;
}

export type DeepLinkResolvedRoute =
  | {
      rootScreen: 'PatientTabs';
      params: RootParamList['PatientTabs'];
    }
  | {
      rootScreen: 'DoctorRootStack';
      params: RootParamList['DoctorRootStack'];
    };

export type DeepLinkResult =
  | {
      ok: true;
      rootScreen: 'PatientTabs' | 'DoctorRootStack';
      params: RootParamList['PatientTabs'] | RootParamList['DoctorRootStack'];
      role: UserRole;
    }
  | {
      ok: false;
      reason: DeepLinkFailureReason;
      message: string;
    };

const VALID_NOTIFICATION_TYPES = new Set<NotificationType>([
  'appointment',
  'lab_result',
  'general',
]);

const DOCTOR_ONLY_PREFIXES = ['doctor_case:', 'clinical_lab:', 'clinical_rx:'];
const PATIENT_ONLY_PREFIXES = ['patient_lab:', 'uas7:', 'uas7_history:', 'rx:', 'prescription:'];
const PRESCRIPTION_KEYWORDS = [
  'đơn thuốc',
  'toa thuốc',
  'kê đơn',
  'prescription',
  'thuốc được kê',
];

/**
 * Identifies whether a notification represents a prescription update
 * (either via `rx:`/`prescription:` prefix or `general` title/body keywords).
 */
export function isPrescriptionNotification(
  input: NotificationRouteDescriptor,
): boolean {
  const normalizedRef = input.referenceId?.trim().toLowerCase() ?? '';
  if (
    normalizedRef.startsWith('rx:') ||
    normalizedRef.startsWith('prescription:')
  ) {
    return true;
  }
  if (input.type !== 'general') {
    return false;
  }
  const combined = `${input.title ?? ''} ${input.body ?? ''}`.toLowerCase();
  return PRESCRIPTION_KEYWORDS.some(keyword => combined.includes(keyword));
}

/**
 * Resolves a patient medical record ID from a list of records for
 * prescription (`active_record_id`) and appointment (`exam_id` → `record_id`)
 * notifications without passing foreign IDs as `medicalRecordId`.
 */
export function findRecordIdForNotification(
  records: readonly RecordCandidate[],
  target: NotificationRouteDescriptor,
): string | null {
  if (records.length === 0) {
    return null;
  }
  if (isPrescriptionNotification(target)) {
    const active = records.find(
      record =>
        record.status === 'in_progress' ||
        record.status === 'pending' ||
        record.status === 'draft',
    );
    const chosen = active ?? records[0];
    return chosen.id.trim().length > 0 ? chosen.id.trim() : null;
  }
  if (target.type === 'appointment') {
    const cleanId = stripReferencePrefix(target.referenceId);
    if (!cleanId) {
      return null;
    }
    const byExam = records.find(record => record.exam_id === cleanId);
    if (byExam) {
      return byExam.id;
    }
    const byId = records.find(record => record.id === cleanId);
    if (byId) {
      return byId.id;
    }
    return null;
  }
  return null;
}

function inferTargetRoleFromReference(referenceId?: string | null): UserRole | null {
  if (!referenceId) {
    return null;
  }
  const normalized = referenceId.trim().toLowerCase();
  if (DOCTOR_ONLY_PREFIXES.some(prefix => normalized.startsWith(prefix))) {
    return 'DOCTOR';
  }
  if (PATIENT_ONLY_PREFIXES.some(prefix => normalized.startsWith(prefix))) {
    return 'PATIENT';
  }
  return null;
}

function stripReferencePrefix(referenceId?: string | null): string | null {
  if (!referenceId) {
    return null;
  }
  const trimmed = referenceId.trim();
  if (trimmed.length === 0) {
    return null;
  }
  const colonIndex = trimmed.indexOf(':');
  if (colonIndex > 0) {
    const rest = trimmed.slice(colonIndex + 1).trim();
    return rest.length > 0 ? rest : null;
  }
  return trimmed;
}

function resolvePatientRoute(
  type: NotificationType,
  rawReferenceId?: string | null,
  options?: DeepLinkOpenOptions,
): DeepLinkResolvedRoute {
  const normalizedRef = rawReferenceId?.trim().toLowerCase() ?? '';
  const cleanId = stripReferencePrefix(rawReferenceId);
  const hasExplicitResolvedId = Boolean(options && 'resolvedRecordId' in options);
  const resolvedId =
    options?.resolvedRecordId && options.resolvedRecordId.trim().length > 0
      ? options.resolvedRecordId.trim()
      : null;

  if (type === 'lab_result') {
    const labRecordId = hasExplicitResolvedId ? resolvedId : cleanId;
    if (labRecordId) {
      return {
        rootScreen: 'PatientTabs',
        params: {
          screen: 'HomeRecords',
          params: {
            screen: 'PatientLabResult',
            params: { medicalRecordId: labRecordId },
          },
        },
      };
    }
    return {
      rootScreen: 'PatientTabs',
      params: {
        screen: 'HomeRecords',
        params: { screen: 'MedicalRecordHistory' },
      },
    };
  }

  if (normalizedRef.startsWith('uas7_history:')) {
    return {
      rootScreen: 'PatientTabs',
      params: {
        screen: 'Uas7Tab',
        params: {
          screen: 'Uas7History',
          params: cleanId ? { medicalRecordId: cleanId } : undefined,
        },
      },
    };
  }

  if (normalizedRef === 'uas7' || normalizedRef.startsWith('uas7:')) {
    return {
      rootScreen: 'PatientTabs',
      params: {
        screen: 'Uas7Tab',
        params: { screen: 'Uas7DailyScore' },
      },
    };
  }

  const isPrescription = isPrescriptionNotification({
    type,
    referenceId: rawReferenceId,
    title: options?.title,
    body: options?.body,
  });

  if (isPrescription) {
    const isPrefixedRx =
      normalizedRef.startsWith('rx:') ||
      normalizedRef.startsWith('prescription:');
    const rxRecordId =
      resolvedId ?? (!hasExplicitResolvedId && isPrefixedRx ? cleanId : null);

    if (rxRecordId) {
      return {
        rootScreen: 'PatientTabs',
        params: {
          screen: 'HomeRecords',
          params: {
            screen: 'PatientPrescription',
            params: { medicalRecordId: rxRecordId },
          },
        },
      };
    }
    return {
      rootScreen: 'PatientTabs',
      params: {
        screen: 'HomeRecords',
        params: { screen: 'MedicalRecordHistory' },
      },
    };
  }

  if (type === 'appointment') {
    const appointmentRecordId = hasExplicitResolvedId ? resolvedId : cleanId;
    if (appointmentRecordId) {
      return {
        rootScreen: 'PatientTabs',
        params: {
          screen: 'HomeRecords',
          params: {
            screen: 'MedicalRecordDetail',
            params: { medicalRecordId: appointmentRecordId },
          },
        },
      };
    }
    return {
      rootScreen: 'PatientTabs',
      params: {
        screen: 'HomeRecords',
        params: { screen: 'MedicalRecordHistory' },
      },
    };
  }

  if (cleanId) {
    return {
      rootScreen: 'PatientTabs',
      params: {
        screen: 'HomeRecords',
        params: {
          screen: 'MedicalRecordDetail',
          params: { medicalRecordId: cleanId },
        },
      },
    };
  }

  return {
    rootScreen: 'PatientTabs',
    params: {
      screen: 'NotificationsTab',
      params: { screen: 'NotificationList' },
    },
  };
}

function resolveDoctorRoute(
  type: NotificationType,
  rawReferenceId?: string | null,
): DeepLinkResolvedRoute {
  const normalizedRef = rawReferenceId?.trim().toLowerCase() ?? '';
  const cleanId = stripReferencePrefix(rawReferenceId);

  if (normalizedRef.startsWith('clinical_lab:') && cleanId) {
    return {
      rootScreen: 'DoctorRootStack',
      params: {
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: {
            screen: 'DoctorLabs',
            params: { medicalRecordId: cleanId },
          },
        },
      },
    };
  }

  if (normalizedRef.startsWith('clinical_rx:') && cleanId) {
    return {
      rootScreen: 'DoctorRootStack',
      params: {
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: {
            screen: 'DoctorTreatment',
            params: { medicalRecordId: cleanId },
          },
        },
      },
    };
  }

  if (cleanId) {
    return {
      rootScreen: 'DoctorRootStack',
      params: {
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: {
            screen: 'DoctorPreExamSummary',
            params: { medicalRecordId: cleanId },
          },
        },
      },
    };
  }

  if (type === 'appointment') {
    return {
      rootScreen: 'DoctorRootStack',
      params: {
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: { screen: 'DoctorSchedule' },
        },
      },
    };
  }

  if (type === 'lab_result') {
    return {
      rootScreen: 'DoctorRootStack',
      params: {
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: { screen: 'DoctorHome' },
        },
      },
    };
  }

  return {
    rootScreen: 'DoctorRootStack',
    params: {
      screen: 'DoctorTabs',
      params: {
        screen: 'DoctorNotificationsTab',
        params: { screen: 'NotificationList' },
      },
    },
  };
}

/**
 * Resolves and dispatches deep-link navigation for notifications.
 * Enforces authenticated role and blocks cross-role navigation (ADR-0003).
 */
export function openDeepLink(
  target: DeepLinkTarget,
  options?: DeepLinkOpenOptions,
): DeepLinkResult {
  if (!target || !VALID_NOTIFICATION_TYPES.has(target.type)) {
    return {
      ok: false,
      reason: 'INVALID_TARGET',
      message: 'Loại thông báo không hợp lệ để điều hướng.',
    };
  }

  const sessionRole =
    options && 'role' in options ? options.role : getSessionState().role;

  if (sessionRole !== 'PATIENT' && sessionRole !== 'DOCTOR') {
    return {
      ok: false,
      reason: 'UNAUTHENTICATED',
      message: 'Người dùng chưa đăng nhập, không thể mở liên kết thông báo.',
    };
  }

  const inferredTargetRole = inferTargetRoleFromReference(target.referenceId);
  const expectedTargetRole = options?.targetRole ?? inferredTargetRole;

  if (expectedTargetRole && expectedTargetRole !== sessionRole) {
    return {
      ok: false,
      reason: 'CROSS_ROLE_DENIED',
      message: `Từ chối điều hướng chéo vai trò: phiên ${sessionRole} không được phép mở luồng ${expectedTargetRole}.`,
    };
  }

  if (!navigationRef.isReady()) {
    return {
      ok: false,
      reason: 'NAVIGATION_NOT_READY',
      message: 'Hệ thống điều hướng chưa sẵn sàng.',
    };
  }

  const resolved =
    sessionRole === 'PATIENT'
      ? resolvePatientRoute(target.type, target.referenceId, options)
      : resolveDoctorRoute(target.type, target.referenceId);

  const dispatched =
    resolved.rootScreen === 'PatientTabs'
      ? navigateSafe('PatientTabs', resolved.params)
      : navigateSafe('DoctorRootStack', resolved.params);

  if (!dispatched) {
    return {
      ok: false,
      reason: 'NAVIGATION_NOT_READY',
      message: 'Hệ thống điều hướng chưa sẵn sàng.',
    };
  }

  return {
    ok: true,
    rootScreen: resolved.rootScreen,
    params: resolved.params,
    role: sessionRole,
  };
}

export const deepLinkRouter = {
  open: openDeepLink,
};
