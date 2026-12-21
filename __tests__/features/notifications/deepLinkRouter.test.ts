import { CommonActions } from '@react-navigation/native';
import { navigationRef } from '../../../src/core/navigation/navigationRef';
import { useSessionStore } from '../../../src/core/session/sessionStore';
import {
  deepLinkRouter,
  findRecordIdForNotification,
  isPrescriptionNotification,
} from '../../../src/features/notifications/services/deepLinkRouter';

describe('deepLinkRouter', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    useSessionStore.setState({
      token: 'test-token',
      role: 'PATIENT',
      user: { id: 'user-1', role: 'PATIENT' },
      isHydrated: true,
      sessionExpiredMessage: null,
    });
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(true);
    jest.spyOn(navigationRef, 'dispatch').mockImplementation(() => {});
  });

  afterEach(() => {
    useSessionStore.setState({
      token: null,
      role: null,
      user: null,
      isHydrated: true,
      sessionExpiredMessage: null,
    });
  });

  it('rejects navigation when user is unauthenticated', () => {
    useSessionStore.setState({ token: null, role: null, user: null });

    const result = deepLinkRouter.open({
      type: 'lab_result',
      referenceId: 'medrec-1',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('UNAUTHENTICATED');
    }
    expect(navigationRef.dispatch).not.toHaveBeenCalled();
  });

  it('rejects navigation when navigationRef is not ready', () => {
    jest.spyOn(navigationRef, 'isReady').mockReturnValue(false);

    const result = deepLinkRouter.open({
      type: 'lab_result',
      referenceId: 'medrec-1',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('NAVIGATION_NOT_READY');
    }
    expect(navigationRef.dispatch).not.toHaveBeenCalled();
  });

  it('rejects invalid notification type', () => {
    const result = deepLinkRouter.open({
      // @ts-expect-error testing invalid runtime type
      type: 'unknown_type',
      referenceId: '123',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('INVALID_TARGET');
    }
    expect(navigationRef.dispatch).not.toHaveBeenCalled();
  });

  it('blocks cross-role navigation from PATIENT to DOCTOR (ADR-0003)', () => {
    const result1 = deepLinkRouter.open(
      { type: 'appointment', referenceId: 'medrec-10' },
      { role: 'PATIENT', targetRole: 'DOCTOR' },
    );
    expect(result1.ok).toBe(false);
    if (!result1.ok) {
      expect(result1.reason).toBe('CROSS_ROLE_DENIED');
    }

    const result2 = deepLinkRouter.open({
      type: 'general',
      referenceId: 'doctor_case:medrec-10',
    });
    expect(result2.ok).toBe(false);
    if (!result2.ok) {
      expect(result2.reason).toBe('CROSS_ROLE_DENIED');
    }
    expect(navigationRef.dispatch).not.toHaveBeenCalled();
  });

  it('blocks cross-role navigation from DOCTOR to PATIENT (ADR-0003)', () => {
    useSessionStore.setState({
      token: 'doc-token',
      role: 'DOCTOR',
      user: { id: 'doc-1', role: 'DOCTOR' },
    });

    const result1 = deepLinkRouter.open(
      { type: 'lab_result', referenceId: 'medrec-10' },
      { targetRole: 'PATIENT' },
    );
    expect(result1.ok).toBe(false);
    if (!result1.ok) {
      expect(result1.reason).toBe('CROSS_ROLE_DENIED');
    }

    const result2 = deepLinkRouter.open({
      type: 'general',
      referenceId: 'uas7:daily',
    });
    expect(result2.ok).toBe(false);
    if (!result2.ok) {
      expect(result2.reason).toBe('CROSS_ROLE_DENIED');
    }
    expect(navigationRef.dispatch).not.toHaveBeenCalled();
  });

  it('routes PATIENT lab_result to PatientLabResult or MedicalRecordHistory', () => {
    const withId = deepLinkRouter.open({
      type: 'lab_result',
      referenceId: 'medrec-101',
    });

    expect(withId).toEqual({
      ok: true,
      role: 'PATIENT',
      rootScreen: 'PatientTabs',
      params: {
        screen: 'HomeRecords',
        params: {
          screen: 'PatientLabResult',
          params: { medicalRecordId: 'medrec-101' },
        },
      },
    });
    expect(navigationRef.dispatch).toHaveBeenCalledWith(
      CommonActions.navigate('PatientTabs', {
        screen: 'HomeRecords',
        params: {
          screen: 'PatientLabResult',
          params: { medicalRecordId: 'medrec-101' },
        },
      }),
    );

    const withoutId = deepLinkRouter.open({
      type: 'lab_result',
      referenceId: null,
    });
    expect(withoutId.ok).toBe(true);
    if (withoutId.ok) {
      expect(withoutId.params).toEqual({
        screen: 'HomeRecords',
        params: { screen: 'MedicalRecordHistory' },
      });
    }
  });

  it('routes PATIENT appointment & general variants (MedicalRecordDetail, UAS7, Prescription, Notifications)', () => {
    const detail = deepLinkRouter.open({
      type: 'appointment',
      referenceId: 'medrec-202',
    });
    expect(detail.ok).toBe(true);
    if (detail.ok) {
      expect(detail.params).toEqual({
        screen: 'HomeRecords',
        params: {
          screen: 'MedicalRecordDetail',
          params: { medicalRecordId: 'medrec-202' },
        },
      });
    }

    const apptNoId = deepLinkRouter.open({
      type: 'appointment',
      referenceId: '',
    });
    expect(apptNoId.ok).toBe(true);
    if (apptNoId.ok) {
      expect(apptNoId.params).toEqual({
        screen: 'HomeRecords',
        params: { screen: 'MedicalRecordHistory' },
      });
    }

    const uas7 = deepLinkRouter.open({
      type: 'general',
      referenceId: 'uas7',
    });
    expect(uas7.ok).toBe(true);
    if (uas7.ok) {
      expect(uas7.params).toEqual({
        screen: 'Uas7Tab',
        params: { screen: 'Uas7DailyScore' },
      });
    }

    const uas7History = deepLinkRouter.open({
      type: 'general',
      referenceId: 'uas7_history:medrec-55',
    });
    expect(uas7History.ok).toBe(true);
    if (uas7History.ok) {
      expect(uas7History.params).toEqual({
        screen: 'Uas7Tab',
        params: {
          screen: 'Uas7History',
          params: { medicalRecordId: 'medrec-55' },
        },
      });
    }

    const rx = deepLinkRouter.open({
      type: 'general',
      referenceId: 'rx:medrec-77',
    });
    expect(rx.ok).toBe(true);
    if (rx.ok) {
      expect(rx.params).toEqual({
        screen: 'HomeRecords',
        params: {
          screen: 'PatientPrescription',
          params: { medicalRecordId: 'medrec-77' },
        },
      });
    }

    const generalEmpty = deepLinkRouter.open({
      type: 'general',
      referenceId: null,
    });
    expect(generalEmpty.ok).toBe(true);
    if (generalEmpty.ok) {
      expect(generalEmpty.params).toEqual({
        screen: 'NotificationsTab',
        params: { screen: 'NotificationList' },
      });
    }
  });

  it('routes DOCTOR targets to V3 DoctorPreExamSummary, DoctorLabs, DoctorTreatment, DoctorSchedule, DoctorHome, or DoctorNotificationsTab', () => {
    useSessionStore.setState({
      token: 'doc-token',
      role: 'DOCTOR',
      user: { id: 'doc-1', role: 'DOCTOR' },
    });

    const withId = deepLinkRouter.open({
      type: 'lab_result',
      referenceId: 'medrec-303',
    });
    expect(withId).toEqual({
      ok: true,
      role: 'DOCTOR',
      rootScreen: 'DoctorRootStack',
      params: {
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: {
            screen: 'DoctorPreExamSummary',
            params: { medicalRecordId: 'medrec-303' },
          },
        },
      },
    });

    const clinicalLab = deepLinkRouter.open({
      type: 'lab_result',
      referenceId: 'clinical_lab:medrec-404',
    });
    expect(clinicalLab.ok).toBe(true);
    if (clinicalLab.ok) {
      expect(clinicalLab.params).toEqual({
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: {
            screen: 'DoctorLabs',
            params: { medicalRecordId: 'medrec-404' },
          },
        },
      });
    }

    const clinicalRx = deepLinkRouter.open({
      type: 'general',
      referenceId: 'clinical_rx:medrec-505',
    });
    expect(clinicalRx.ok).toBe(true);
    if (clinicalRx.ok) {
      expect(clinicalRx.params).toEqual({
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: {
            screen: 'DoctorTreatment',
            params: { medicalRecordId: 'medrec-505' },
          },
        },
      });
    }

    const apptNoId = deepLinkRouter.open({
      type: 'appointment',
      referenceId: null,
    });
    expect(apptNoId.ok).toBe(true);
    if (apptNoId.ok) {
      expect(apptNoId.params).toEqual({
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: { screen: 'DoctorSchedule' },
        },
      });
    }

    const labNoId = deepLinkRouter.open({
      type: 'lab_result',
      referenceId: '',
    });
    expect(labNoId.ok).toBe(true);
    if (labNoId.ok) {
      expect(labNoId.params).toEqual({
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorWorkspaceTab',
          params: { screen: 'DoctorHome' },
        },
      });
    }

    const generalNoId = deepLinkRouter.open({
      type: 'general',
      referenceId: null,
    });
    expect(generalNoId.ok).toBe(true);
    if (generalNoId.ok) {
      expect(generalNoId.params).toEqual({
        screen: 'DoctorTabs',
        params: {
          screen: 'DoctorNotificationsTab',
          params: { screen: 'NotificationList' },
        },
      });
    }
  });

  it('detects prescription notifications and routes them with resolved active_record_id', () => {
    expect(
      isPrescriptionNotification({
        type: 'general',
        referenceId: 'rx:99',
      }),
    ).toBe(true);
    expect(
      isPrescriptionNotification({
        type: 'general',
        referenceId: '15',
        title: 'Đơn thuốc mới',
        body: 'Bác sĩ vừa cập nhật đơn thuốc cho bạn.',
      }),
    ).toBe(true);
    expect(
      isPrescriptionNotification({
        type: 'appointment',
        referenceId: '2',
        title: 'Nhắc lịch tái khám',
      }),
    ).toBe(false);

    const resolvedRx = deepLinkRouter.open(
      { type: 'general', referenceId: '15' },
      {
        title: 'Đơn thuốc mới',
        body: 'Đã có toa thuốc mới.',
        resolvedRecordId: 'mr-active-77',
      },
    );
    expect(resolvedRx.ok).toBe(true);
    if (resolvedRx.ok) {
      expect(resolvedRx.params).toEqual({
        screen: 'HomeRecords',
        params: {
          screen: 'PatientPrescription',
          params: { medicalRecordId: 'mr-active-77' },
        },
      });
    }

    const unresolvedRx = deepLinkRouter.open(
      { type: 'general', referenceId: 'rx:99' },
      { resolvedRecordId: null },
    );
    expect(unresolvedRx.ok).toBe(true);
    if (unresolvedRx.ok) {
      expect(unresolvedRx.params).toEqual({
        screen: 'HomeRecords',
        params: { screen: 'MedicalRecordHistory' },
      });
    }
  });

  it('routes PATIENT appointment using resolved record_id and falls back safely when unresolved', () => {
    const resolvedAppt = deepLinkRouter.open(
      { type: 'appointment', referenceId: '2' },
      { resolvedRecordId: 'mr-from-exam-2' },
    );
    expect(resolvedAppt.ok).toBe(true);
    if (resolvedAppt.ok) {
      expect(resolvedAppt.params).toEqual({
        screen: 'HomeRecords',
        params: {
          screen: 'MedicalRecordDetail',
          params: { medicalRecordId: 'mr-from-exam-2' },
        },
      });
    }

    const unresolvedAppt = deepLinkRouter.open(
      { type: 'appointment', referenceId: '2' },
      { resolvedRecordId: null },
    );
    expect(unresolvedAppt.ok).toBe(true);
    if (unresolvedAppt.ok) {
      expect(unresolvedAppt.params).toEqual({
        screen: 'HomeRecords',
        params: { screen: 'MedicalRecordHistory' },
      });
    }
  });

  it('resolves active record for prescription and exam_id -> record_id for appointment via findRecordIdForNotification', () => {
    const records = [
      { id: 'mr-completed', status: 'completed', exam_id: '1' },
      { id: 'mr-active', status: 'in_progress', exam_id: '2' },
    ];

    expect(findRecordIdForNotification([], { type: 'appointment', referenceId: '2' })).toBeNull();
    expect(
      findRecordIdForNotification(records, {
        type: 'general',
        title: 'Đơn thuốc mới',
      }),
    ).toBe('mr-active');
    expect(
      findRecordIdForNotification(
        [{ id: 'mr-only', status: 'completed', exam_id: '10' }],
        { type: 'general', title: 'Đơn thuốc mới' },
      ),
    ).toBe('mr-only');
    expect(
      findRecordIdForNotification(records, {
        type: 'appointment',
        referenceId: '2',
      }),
    ).toBe('mr-active');
    expect(
      findRecordIdForNotification(records, {
        type: 'appointment',
        referenceId: 'mr-completed',
      }),
    ).toBe('mr-completed');
    expect(
      findRecordIdForNotification(records, {
        type: 'appointment',
        referenceId: '999',
      }),
    ).toBeNull();
    expect(
      findRecordIdForNotification(records, {
        type: 'appointment',
        referenceId: null,
      }),
    ).toBeNull();
    expect(
      findRecordIdForNotification(records, {
        type: 'lab_result',
        referenceId: 'mr-active',
      }),
    ).toBeNull();
  });
});
