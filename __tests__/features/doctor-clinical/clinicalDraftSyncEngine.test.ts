import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ApiError } from '../../../src/core/api/apiClient';
import { clearMedicalCache } from '../../../src/core/storage/mmkvStorage';
import { ThemeProvider } from '../../../src/core/theme/ThemeProvider';
import { clinicalDraftStore } from '../../../src/features/doctor-clinical/adapters/clinicalDraftStore';
import { syncClinicalDraft } from '../../../src/features/doctor-clinical/adapters/clinicalDraftSyncEngine';
import { promsLocalAdapter } from '../../../src/features/doctor-clinical/adapters/promsLocalAdapter';
import { resetDoctorClinicalMockStore } from '../../../src/features/doctor-clinical/api/doctorClinicalMock';
import * as examRepository from '../../../src/features/doctor-clinical/api/examRepository';
import {
  PatientStrip,
  type PatientStripProps,
} from '../../../src/features/doctor-clinical/components/PatientStrip';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

async function flushPromises(): Promise<void> {
  await act(async () => {
    await new Promise<void>(resolve => {
      setTimeout(() => resolve(), 0);
    });
  });
}

function collectText(node: ReactTestRenderer.ReactTestInstance): string {
  return node
    .findAll(
      n =>
        typeof n.props?.children === 'string' ||
        typeof n.props?.children === 'number',
    )
    .map(n => String(n.props.children))
    .join(' ');
}

function findPressableByTestId(
  tree: ReactTestRenderer.ReactTestRenderer,
  testID: string,
) {
  return tree.root.find(
    node =>
      node.props?.testID === testID &&
      typeof node.props?.onPress === 'function',
  );
}

function createPatientStripElement(
  props: PatientStripProps,
  queryClient?: QueryClient,
): React.ReactElement {
  const strip = React.createElement(PatientStrip, props);
  const content = queryClient
    ? React.createElement(QueryClientProvider, { client: queryClient }, strip)
    : strip;
  return React.createElement(
    SafeAreaProvider,
    { initialMetrics },
    React.createElement(ThemeProvider, null, content),
  );
}

describe('clinicalDraftStore, PROMs API, clinicalDraftSyncEngine & PatientStrip auto-sync', () => {
  beforeEach(() => {
    jest.useRealTimers();
    const mmkv = require('react-native-mmkv');
    mmkv.__resetMockMmkv();
    clearMedicalCache();
    resetDoctorClinicalMockStore();
    onlineManager.setOnline(true);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    onlineManager.setOnline(true);
    clearMedicalCache();
  });

  describe('clinicalDraftStore pendingOps & subscribe', () => {
    it('deduplicates enqueuePendingOp by opKey (latest-wins), removes ops cleanly, and notifies subscribers', () => {
      const notifiedIds: string[] = [];
      const unsubscribe = clinicalDraftStore.subscribe(id => {
        notifiedIds.push(id);
      });

      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'group1:serum',
        type: 'update_exam',
        examId: '1001',
        payload: { serum_sample_collected: true },
      });
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'proms:1001',
        type: 'upsert_proms',
        examId: '1001',
        payload: { uct_score: 8 },
      });
      // Latest-wins overwrite for same opKey preserves insertion slot
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'group1:serum',
        type: 'update_exam',
        examId: '1001',
        payload: { serum_sample_collected: false },
      });

      const ops = clinicalDraftStore.getPendingOps('mr-001');
      expect(ops).toHaveLength(2);
      expect(ops[0].opKey).toBe('group1:serum');
      expect(ops[0].payload).toEqual({ serum_sample_collected: false });
      expect(ops[1].opKey).toBe('proms:1001');
      expect(clinicalDraftStore.getDraft('mr-001')?.syncState).toBe(
        'local_draft',
      );

      // Removing first op leaves second op pending
      const afterFirst = clinicalDraftStore.removePendingOp(
        'mr-001',
        'group1:serum',
      );
      expect(afterFirst?.pendingOps).toHaveLength(1);
      expect(afterFirst?.syncState).toBe('local_draft');

      // Removing last op transitions draft to synced
      const afterLast = clinicalDraftStore.removePendingOp(
        'mr-001',
        'proms:1001',
      );
      expect(afterLast?.pendingOps).toHaveLength(0);
      expect(afterLast?.syncState).toBe('synced');
      expect(afterLast?.lastErrorMessage).toBeNull();

      expect(notifiedIds.length).toBeGreaterThanOrEqual(5);
      const countBeforeUnsub = notifiedIds.length;
      unsubscribe();

      clinicalDraftStore.clearDraft('mr-001');
      expect(notifiedIds.length).toBe(countBeforeUnsub);
    });
  });

  describe('PROMs API client & promsLocalAdapter', () => {
    it('supports partial-merge upsertExamProms, bounds validation, and backend cache syncing', async () => {
      const empty = await examRepository.getExamProms('1001');
      expect(empty.proms_result_id).toBeNull();
      expect(empty.uct_score).toBeNull();

      const first = await examRepository.upsertExamProms('1001', {
        uct_score: 11,
        dlqi_score: 9,
      });
      expect(first.uct_score).toBe(11);
      expect(first.dlqi_score).toBe(9);
      expect(first.aect_score).toBeNull();

      // Partial update preserves existing uct_score & dlqi_score
      const second = await examRepository.upsertExamProms('1001', {
        aect_score: 13,
      });
      expect(second.uct_score).toBe(11);
      expect(second.dlqi_score).toBe(9);
      expect(second.aect_score).toBe(13);

      // Bounds check rejects invalid values
      await expect(
        examRepository.upsertExamProms('1001', { uct_score: 20 }),
      ).rejects.toMatchObject({ code: '1001' });

      // Cache backend result into MMKV
      const cached = promsLocalAdapter.fromBackendResult('mr-001', second);
      expect(cached.source).toBe('backend');
      expect(cached.uct).toBe(11);
      expect(cached.aect).toBe(13);
      expect(cached.dlqi).toBe(9);

      // Pending upsert_proms protects unsynced local cache from stale backend read
      promsLocalAdapter.saveScores({
        medicalRecordId: 'mr-001',
        examId: '1001',
        aect: 15,
        source: 'local_adapter',
      });
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'proms:1001',
        type: 'upsert_proms',
        examId: '1001',
        payload: { aect_score: 15 },
      });
      const preserved = promsLocalAdapter.fromBackendResult('mr-001', second);
      expect(preserved.aect).toBe(15);
      expect(preserved.source).toBe('local_adapter');
    });
  });

  describe('syncClinicalDraft engine', () => {
    it('skips while offline, replays queued ops including upsert_proms when online, updates caches, and invalidates queries', async () => {
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'group1:serum',
        type: 'update_exam',
        examId: '1001',
        payload: { serum_sample_collected: false },
      });
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'group2:admin',
        type: 'update_record_admin',
        payload: { onset_duration_weeks: 14 },
      });
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'proms:1001',
        type: 'upsert_proms',
        examId: '1001',
        payload: { uct_score: 12, aect_score: 14 },
      });

      onlineManager.setOnline(false);
      const offlineResult = await syncClinicalDraft('mr-001');
      expect(offlineResult).toEqual({
        status: 'skipped',
        syncedCount: 0,
        remainingCount: 3,
      });
      expect(clinicalDraftStore.getPendingOps('mr-001')).toHaveLength(3);

      const updateExamSpy = jest.spyOn(examRepository, 'updateExam');
      const updateAdminSpy = jest.spyOn(
        examRepository,
        'updateMedicalRecordAdministrative',
      );
      const upsertPromsSpy = jest.spyOn(examRepository, 'upsertExamProms');
      const queryClient = new QueryClient();
      const invalidateSpy = jest.spyOn(queryClient, 'invalidateQueries');

      onlineManager.setOnline(true);
      const onlineResult = await syncClinicalDraft('mr-001', { queryClient });

      expect(onlineResult).toEqual({
        status: 'synced',
        syncedCount: 3,
        remainingCount: 0,
      });
      expect(updateExamSpy).toHaveBeenCalledWith('1001', {
        serum_sample_collected: false,
      });
      expect(updateAdminSpy).toHaveBeenCalledWith('mr-001', {
        onset_duration_weeks: 14,
      });
      expect(upsertPromsSpy).toHaveBeenCalledWith('1001', {
        uct_score: 12,
        aect_score: 14,
      });

      const draftAfter = clinicalDraftStore.getDraft('mr-001');
      expect(draftAfter?.syncState).toBe('synced');
      expect(draftAfter?.pendingOps).toHaveLength(0);

      const cachedProms = promsLocalAdapter.getScores('mr-001', '1001');
      expect(cachedProms?.source).toBe('backend');
      expect(cachedProms?.uct).toBe(12);
      expect(cachedProms?.aect).toBe(14);

      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey:
          examRepository.DOCTOR_CLINICAL_QUERY_KEYS.examsByRecord('mr-001'),
      });
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: examRepository.DOCTOR_CLINICAL_QUERY_KEYS.examProms('1001'),
      });
      queryClient.clear();
    });

    it('stops immediately on ApiError 1003 or 1005, marks sync_error, and preserves remaining pendingOps', async () => {
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'op-1',
        type: 'update_exam',
        examId: '1001',
        payload: { serum_sample_collected: true },
      });
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'op-2',
        type: 'upsert_proms',
        examId: '1001',
        payload: { uct_score: 10 },
      });

      jest
        .spyOn(examRepository, 'updateExam')
        .mockRejectedValueOnce(
          new ApiError('Forbidden', { code: '1003', status: 403 }),
        );
      const upsertPromsSpy = jest.spyOn(examRepository, 'upsertExamProms');

      const res1003 = await syncClinicalDraft('mr-001');
      expect(res1003.status).toBe('error');
      expect(res1003.syncedCount).toBe(0);
      expect(res1003.remainingCount).toBe(2);
      expect(res1003.errorMessage).toContain('1003');
      expect(upsertPromsSpy).not.toHaveBeenCalled();
      expect(clinicalDraftStore.getDraft('mr-001')?.syncState).toBe(
        'sync_error',
      );
      expect(clinicalDraftStore.getPendingOps('mr-001')).toHaveLength(2);

      // Verify code 1005 (locked/conflict) also halts immediately
      jest
        .spyOn(examRepository, 'updateExam')
        .mockRejectedValueOnce(
          new ApiError('Locked', { code: '1005', status: 409 }),
        );

      const res1005 = await syncClinicalDraft('mr-001');
      expect(res1005.status).toBe('error');
      expect(res1005.remainingCount).toBe(2);
      expect(res1005.errorMessage).toContain('1005');
      expect(upsertPromsSpy).not.toHaveBeenCalled();
    });

    it('synthesizes fallback ops for legacy local drafts and returns guidance for unreplayable sections', async () => {
      clinicalDraftStore.saveDraftSection(
        'mr-001',
        'group1_storage',
        { serum_sample_collected: false },
        { syncState: 'local_draft' },
      );
      clinicalDraftStore.saveDraftSection(
        'mr-001',
        'group2_orientation',
        {
          onset_duration_weeks: 9,
          disease_course_manifestation: 'Chi san phu',
        },
        { syncState: 'local_draft' },
      );

      const updateExamSpy = jest.spyOn(examRepository, 'updateExam');
      const updateAdminSpy = jest.spyOn(
        examRepository,
        'updateMedicalRecordAdministrative',
      );
      const upsertDiagSpy = jest.spyOn(
        examRepository,
        'upsertChronicDiagnosis',
      );

      const legacyRes = await syncClinicalDraft('mr-001', { examId: '1001' });
      expect(legacyRes).toEqual({
        status: 'synced',
        syncedCount: 3,
        remainingCount: 0,
      });
      expect(updateExamSpy).toHaveBeenCalledWith('1001', {
        serum_sample_collected: false,
      });
      expect(updateAdminSpy).toHaveBeenCalledWith('mr-001', {
        onset_duration_weeks: 9,
      });
      expect(upsertDiagSpy).toHaveBeenCalledWith({
        record_id: 'mr-001',
        disease_course_manifestation: 'Chi san phu',
      });

      // Unreplayable legacy section returns actionable errorMessage
      clinicalDraftStore.clearDraft('mr-002');
      clinicalDraftStore.saveDraftSection(
        'mr-002',
        'custom_legacy_section',
        { note: 'draft only' },
        { syncState: 'local_draft' },
      );
      const unreplayable = await syncClinicalDraft('mr-002');
      expect(unreplayable).toEqual({
        status: 'skipped',
        syncedCount: 0,
        remainingCount: 0,
        errorMessage: 'Mở từng mục đã sửa để lưu lại lên máy chủ.',
      });
    });
  });

  describe('PatientStrip auto-sync & 1-tap retry UI', () => {
    it('auto-syncs pending ops on offline -> online transition and updates badge to synced', async () => {
      onlineManager.setOnline(false);
      clinicalDraftStore.enqueuePendingOp('mr-001', {
        opKey: 'proms:1001',
        type: 'upsert_proms',
        examId: '1001',
        payload: { uct_score: 14 },
      });

      const upsertPromsSpy = jest.spyOn(examRepository, 'upsertExamProms');
      const onSyncSuccess = jest.fn();

      let tree!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = ReactTestRenderer.create(
          createPatientStripElement({
            medicalRecordId: 'mr-001',
            examId: '1001',
            patientName: 'Nguyễn Thị Mai',
            onSyncSuccess,
          }),
        );
      });

      // While offline: badge says Nháp cục bộ, sync bar hidden
      expect(
        collectText(
          tree.root.findByProps({ testID: 'patient-strip-autosave' }),
        ),
      ).toContain('Nháp cục bộ');
      expect(
        tree.root.findAllByProps({ testID: 'patient-strip-sync-bar' }).length,
      ).toBe(0);

      // Transition offline -> online triggers auto-sync
      await act(async () => {
        onlineManager.setOnline(true);
      });
      await flushPromises();
      await flushPromises();

      expect(upsertPromsSpy).toHaveBeenCalledWith('1001', { uct_score: 14 });
      expect(onSyncSuccess).toHaveBeenCalledTimes(1);
      expect(
        collectText(
          tree.root.findByProps({ testID: 'patient-strip-autosave' }),
        ),
      ).toContain('Đã lưu');
      expect(
        tree.root.findAllByProps({ testID: 'patient-strip-sync-bar' }).length,
      ).toBe(0);

      await act(async () => {
        tree.unmount();
      });
    });

    it('renders 1-tap Đồng bộ ngay bar on sync_error and recovers when tapped', async () => {
      onlineManager.setOnline(true);
      clinicalDraftStore.enqueuePendingOp(
        'mr-001',
        {
          opKey: 'group1:serum',
          type: 'update_exam',
          examId: '1001',
          payload: { serum_sample_collected: true },
        },
        {
          syncState: 'sync_error',
          errorMessage: 'Kết nối máy chủ gián đoạn',
        },
      );

      const updateExamSpy = jest.spyOn(examRepository, 'updateExam');
      const onSyncSuccess = jest.fn();

      let tree!: ReactTestRenderer.ReactTestRenderer;
      await act(async () => {
        tree = ReactTestRenderer.create(
          createPatientStripElement({
            medicalRecordId: 'mr-001',
            examId: '1001',
            patientName: 'Nguyễn Thị Mai',
            onSyncSuccess,
          }),
        );
      });

      const syncBar = tree.root.findByProps({
        testID: 'patient-strip-sync-bar',
      });
      expect(collectText(syncBar)).toContain('Kết nối máy chủ gián đoạn');

      const syncBtn = findPressableByTestId(tree, 'patient-strip-sync-button');
      expect(collectText(syncBtn)).toContain('Đồng bộ ngay');

      await act(async () => {
        syncBtn.props.onPress();
      });
      await flushPromises();
      await flushPromises();

      expect(updateExamSpy).toHaveBeenCalledWith('1001', {
        serum_sample_collected: true,
      });
      expect(onSyncSuccess).toHaveBeenCalledTimes(1);
      expect(
        tree.root.findAllByProps({ testID: 'patient-strip-sync-bar' }).length,
      ).toBe(0);
      expect(
        collectText(
          tree.root.findByProps({ testID: 'patient-strip-autosave' }),
        ),
      ).toContain('Đã lưu');

      await act(async () => {
        tree.unmount();
      });
    });
  });
});
