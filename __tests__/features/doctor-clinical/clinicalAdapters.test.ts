import { onlineManager } from '@tanstack/react-query';
import {
  PROMS_SCORE_BOUNDS,
  type ExamRecord,
} from '../../../src/contracts/doctorClinicalV3.contract';
import type { MedicalRecordSummary } from '../../../src/contracts/medicalRecord.contract';
import * as doctorCaseDetailRepository from '../../../src/features/doctor/api/doctorCaseDetailRepository';
import {
  clinicalDraftStore,
  doctorScheduleAdapter,
} from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { doctorSignAdapter } from '../../../src/features/doctor-clinical/adapters/doctorSignAdapter';
import { hisSourceAdapter } from '../../../src/features/doctor-clinical/adapters/hisSourceAdapter';
import { promsLocalAdapter } from '../../../src/features/doctor-clinical/adapters/promsLocalAdapter';

describe('Doctor Clinical V3 Local Adapters', () => {
  beforeEach(() => {
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    onlineManager.setOnline(true);
    jest.restoreAllMocks();
  });

  describe('clinicalDraftStore & doctorScheduleAdapter', () => {
    it('autosaves section drafts, manages sync states, and CRUDs prior medications', () => {
      const saved = clinicalDraftStore.saveDraftSection('mr-001', 'wheal', {
        currently_has_wheals: true,
        aas7_score: 12,
      });
      expect(saved.medicalRecordId).toBe('mr-001');
      expect(saved.syncState).toBe('local_draft');
      expect(saved.lastSavedAt).toBeTruthy();

      const synced = clinicalDraftStore.markDraftSynced('mr-001');
      expect(synced?.syncState).toBe('synced');

      const errored = clinicalDraftStore.markDraftSyncError(
        'mr-001',
        'Không thể đồng bộ HIS',
      );
      expect(errored?.syncState).toBe('sync_error');
      expect(errored?.lastErrorMessage).toBe('Không thể đồng bộ HIS');

      const med1 = clinicalDraftStore.addPriorMedication('mr-001', {
        medication_name: 'Cetirizine 10mg',
        dosage_duration: '1 viên/ngày · 2 tuần',
        response_note: 'Giảm ngứa một phần',
      });
      expect(clinicalDraftStore.getPriorMedications('mr-001')).toHaveLength(1);

      clinicalDraftStore.updatePriorMedication('mr-001', med1.id, {
        response_note: 'Đáp ứng kém khi ngưng thuốc',
      });
      expect(
        clinicalDraftStore.getPriorMedications('mr-001')[0].response_note,
      ).toBe('Đáp ứng kém khi ngưng thuốc');

      clinicalDraftStore.removePriorMedication('mr-001', med1.id);
      expect(clinicalDraftStore.getPriorMedications('mr-001')).toHaveLength(0);
    });

    it('builds schedule items from open medical records and exam follow_up_date', () => {
      const records: MedicalRecordSummary[] = [
        {
          id: 'mr-001',
          patient_id: 'pat-1',
          patient_name: 'Nguyễn Thị Mai',
          template_id: 'tmpl-1',
          status: 'in_progress',
          created_at: '2026-09-29T08:00:00Z',
        },
        {
          id: 'mr-002',
          patient_id: 'pat-2',
          patient_name: 'Trần Quốc Long',
          template_id: 'tmpl-2',
          status: 'pending',
          created_at: '2026-09-29T09:00:00Z',
        },
      ];
      const examsByRecordId: Record<string, ExamRecord[]> = {
        'mr-001': [
          {
            exam_id: '1001',
            record_id: 'mr-001',
            record_type: 'MAN',
            visit_number: 2,
            exam_date: '2026-09-29',
            follow_up_date: '2026-10-02',
            visit_summary: 'CSU + CIndU',
          },
        ],
      };

      const allItems = doctorScheduleAdapter.buildDoctorSchedule({
        records,
        examsByRecordId,
        referenceDate: '2026-09-29',
        filter: 'all',
      });
      expect(allItems.length).toBeGreaterThanOrEqual(2);

      const followUps = doctorScheduleAdapter.buildDoctorSchedule({
        records,
        examsByRecordId,
        referenceDate: '2026-09-29',
        filter: 'follow_up',
      });
      expect(followUps).toHaveLength(1);
      expect(followUps[0].scheduledDate).toBe('2026-10-02');
      expect(followUps[0].visitType).toBe('follow_up');
      expect(followUps[0].source).toBe('local_adapter');
    });
  });

  describe('promsLocalAdapter', () => {
    it('saves and reads UCT/AECT/DLQI/CU-Q2oL within bounds and rejects out-of-range scores', () => {
      const saved = promsLocalAdapter.saveScores({
        medicalRecordId: 'mr-001',
        examId: '1001',
        uct: 7,
        aect: 9,
        dlqi: 11,
        cuQ2ol: 54,
      });
      expect(saved.source).toBe('local_adapter');
      expect(saved.uct).toBe(7);
      expect(saved.cuQ2ol).toBe(54);

      const loaded = promsLocalAdapter.getScores('mr-001', '1001');
      expect(loaded?.dlqi).toBe(11);

      expect(() =>
        promsLocalAdapter.saveScores({
          medicalRecordId: 'mr-001',
          uct: PROMS_SCORE_BOUNDS.UCT.max + 1,
        }),
      ).toThrow(/UCT/);

      expect(() =>
        promsLocalAdapter.saveScores({
          medicalRecordId: 'mr-001',
          dlqi: -1,
        }),
      ).toThrow(/DLQI/);

      expect(() =>
        promsLocalAdapter.saveScores({
          medicalRecordId: 'mr-001',
          cuQ2ol: 101,
        }),
      ).toThrow(/CU-Q2oL/);

      const synced = promsLocalAdapter.fromBackendResult(
        'mr-001',
        {
          proms_id: '5',
          exam_id: '1001',
          uct_score: 13,
          aect_score: 11,
          act_legacy_score: 9,
          dlqi_score: 5,
          cu_q2ol_score: 30,
        },
        { force: true },
      );
      expect(synced.source).toBe('backend');
      expect(synced.actLegacy).toBe(9);
      expect(synced.uct).toBe(13);
    });
  });

  describe('hisSourceAdapter', () => {
    it('returns provenance badges and tracks linked/unlinked/sync_error HIS states', () => {
      const linked = hisSourceAdapter.buildSourceSummary({
        medicalRecordId: 'mr-001',
        patientId: 'pat-1',
        hisCode: 'HIS-BN-029184',
        lastSyncedAt: '2026-09-29T09:45:00Z',
      });
      expect(linked.status).toBe('linked');
      expect(linked.fieldProvenance.administrative.label).toBe('HIS');
      expect(linked.fieldProvenance.administrative.readOnly).toBe(true);
      expect(linked.fieldProvenance.patient_reported.label).toBe('BN nhập');
      expect(linked.fieldProvenance.system_generated.label).toBe('Hệ thống');

      const unlinked = hisSourceAdapter.buildSourceSummary({
        medicalRecordId: 'mr-002',
      });
      expect(unlinked.status).toBe('unlinked');

      const errored = hisSourceAdapter.markSyncError(
        'mr-001',
        'Không thể tải dữ liệu HIS',
        'HIS-BN-029184',
      );
      expect(errored.status).toBe('sync_error');
      expect(errored.errorMessage).toBe('Không thể tải dữ liệu HIS');
      expect(hisSourceAdapter.getStoredSyncState('mr-001')?.status).toBe(
        'sync_error',
      );
    });
  });

  describe('doctorSignAdapter', () => {
    it('validates 4-digit PIN and practice license, calls closeDoctorCase, and stores audit receipt', async () => {
      const closeSpy = jest
        .spyOn(doctorCaseDetailRepository, 'closeDoctorCase')
        .mockResolvedValueOnce({
          id: 'mr-001',
          patient_id: 'pat-1',
          template_id: 'tmpl-1',
          status: 'completed',
          instructions: 'Tái khám sau 2 tuần',
          created_at: '2026-09-29T08:00:00Z',
          answers: [],
        });

      await expect(
        doctorSignAdapter.signAndCloseRecord({
          medicalRecordId: 'mr-001',
          doctorId: 'doc-1',
          doctorName: 'BS. Nguyễn Minh An',
          practiceLicenseCode: 'CCHN-001234',
          pin: '12',
        }),
      ).rejects.toThrow(/4 chữ số/);

      await expect(
        doctorSignAdapter.signAndCloseRecord({
          medicalRecordId: 'mr-001',
          doctorId: 'doc-1',
          doctorName: 'BS. Nguyễn Minh An',
          practiceLicenseCode: 'CCHN-001234',
          pin: '1234',
          expectedPin: '9999',
        }),
      ).rejects.toThrow(/PIN/);

      onlineManager.setOnline(false);
      await expect(
        doctorSignAdapter.signAndCloseRecord({
          medicalRecordId: 'mr-001',
          doctorId: 'doc-1',
          doctorName: 'BS. Nguyễn Minh An',
          practiceLicenseCode: 'CCHN-001234',
          pin: '1234',
        }),
      ).rejects.toMatchObject({ code: 'NETWORK_ERROR' });

      onlineManager.setOnline(true);
      const receipt = await doctorSignAdapter.signAndCloseRecord({
        medicalRecordId: 'mr-001',
        doctorId: 'doc-1',
        doctorName: 'BS. Nguyễn Minh An',
        practiceLicenseCode: 'CCHN-001234',
        signatureData: 'sig-vector-an',
        pin: '1234',
        expectedPin: '1234',
        instructions: 'Tái khám sau 2 tuần',
      });

      expect(closeSpy).toHaveBeenCalledWith(
        'mr-001',
        { status: 'completed', instructions: 'Tái khám sau 2 tuần' },
        'doc-1',
      );
      expect(receipt.pinVerified).toBe(true);
      expect(receipt.pinVerificationMode).toBe('exact_match');
      expect(receipt.recordStatus).toBe('completed');
      expect(receipt.source).toBe('local_adapter');
      expect(
        doctorSignAdapter.getAuditReceipt('mr-001')?.practiceLicenseCode,
      ).toBe('CCHN-001234');

      closeSpy.mockResolvedValueOnce({
        id: 'mr-002',
        patient_id: 'pat-2',
        template_id: 'tmpl-2',
        status: 'completed',
        instructions: null,
        created_at: '2026-09-29T08:00:00Z',
        answers: [],
      });

      const assumptionReceipt = await doctorSignAdapter.signAndCloseRecord({
        medicalRecordId: 'mr-002',
        doctorId: 'doc-1',
        doctorName: 'BS. Nguyễn Minh An',
        practiceLicenseCode: 'CCHN-001234',
        pin: '0000',
      });
      expect(assumptionReceipt.pinVerificationMode).toBe(
        'format_only_assumption',
      );
    });
  });
});
