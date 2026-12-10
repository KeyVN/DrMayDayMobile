import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type {
  ClinicalRecordType,
  LabBinaryResult,
  LabResultRecord,
  LabTriStateResult,
  UpsertLabResultsPayload,
} from '../../../contracts/doctorClinicalV3.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  BottomSheetModal,
  ErrorBanner,
  FormField,
  LargeButton,
  SegmentedControl,
  type SegmentedOption,
} from '../../../core/ui';

export type DoctorLabEntryFields = Omit<
  UpsertLabResultsPayload,
  'record_id' | 'phien_kham_id'
>;

export interface DoctorLabEntrySheetProps {
  visible: boolean;
  onClose: () => void;
  recordType: ClinicalRecordType;
  initialLabResult?: Partial<LabResultRecord> | null;
  isOffline?: boolean;
  isSubmitting?: boolean;
  submitError?: string | null;
  onSubmit: (fields: DoctorLabEntryFields) => void;
}

const TRI_STATE_LABELS: Record<LabTriStateResult, string> = {
  'Duong tinh': 'Dương tính',
  'Am tinh': 'Âm tính',
  'Chua lam': 'Chưa làm',
};

function buildTriStateOptions(
  prefix: string,
): ReadonlyArray<SegmentedOption<LabTriStateResult>> {
  return (['Duong tinh', 'Am tinh', 'Chua lam'] as const).map(value => ({
    value,
    label: TRI_STATE_LABELS[value],
    testID: `${prefix}-${value}`,
  }));
}

const ASST_OPTIONS = buildTriStateOptions('lab-entry-asst');
const BAT_OPTIONS = buildTriStateOptions('lab-entry-bat');
const IGE_TPO_OPTIONS = buildTriStateOptions('lab-entry-ige-tpo');
const IGE_IL24_OPTIONS = buildTriStateOptions('lab-entry-ige-il24');

const ANA_OPTIONS: ReadonlyArray<SegmentedOption<LabBinaryResult>> = [
  { value: 'Duong tinh', label: 'Dương tính', testID: 'lab-entry-ana-Duong tinh' },
  { value: 'Am tinh', label: 'Âm tính', testID: 'lab-entry-ana-Am tinh' },
];

function parseOptionalNonNegativeNumber(
  raw: string,
  fieldLabel: string,
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed) || parsed < 0) {
    return {
      value: null,
      error: `${fieldLabel} phải là số không âm hợp lệ.`,
    };
  }
  return { value: parsed, error: null };
}

/**
 * Warm Paper V3 bottom sheet (`labSheet`) for doctor-entered specific labs
 * (ASST + diameter, BAT, qualitative IgE anti-TPO, IgE anti-IL-24, ANA Hep2, and other notes).
 */
export function DoctorLabEntrySheet({
  visible,
  onClose,
  recordType,
  initialLabResult,
  isOffline = false,
  isSubmitting = false,
  submitError = null,
  onSubmit,
}: DoctorLabEntrySheetProps): React.JSX.Element | null {
  const theme = useTheme();

  const [asstResult, setAsstResult] = useState<LabTriStateResult | ''>('');
  const [asstDiameter, setAsstDiameter] = useState('');
  const [asstDiameterError, setAsstDiameterError] = useState<string | null>(
    null,
  );
  const [batResult, setBatResult] = useState<LabTriStateResult | ''>('');
  const [igeTpoResult, setIgeTpoResult] = useState<LabTriStateResult | ''>('');
  const [igeIl24Result, setIgeIl24Result] = useState<LabTriStateResult | ''>('');
  const [anaResult, setAnaResult] = useState<LabBinaryResult | ''>('');
  const [otherTest, setOtherTest] = useState('');
  const [otherNote, setOtherNote] = useState('');
  const [tryptaseCap, setTryptaseCap] = useState('');
  const [tryptaseNen, setTryptaseNen] = useState('');
  const [tryptaseError, setTryptaseError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }
    setAsstResult(
      (initialLabResult?.test_huyet_thanh_tu_than as LabTriStateResult) ?? '',
    );
    setAsstDiameter(
      initialLabResult?.asst_duong_kinh_mm != null
        ? String(initialLabResult.asst_duong_kinh_mm)
        : '',
    );
    setAsstDiameterError(null);
    setBatResult((initialLabResult?.bat_ket_qua as LabTriStateResult) ?? '');
    setIgeTpoResult(
      (initialLabResult?.ige_khang_tpo_ket_qua as LabTriStateResult) ?? '',
    );
    setIgeIl24Result(
      (initialLabResult?.ige_khang_il24_ket_qua as LabTriStateResult) ?? '',
    );
    setAnaResult((initialLabResult?.ana_hep2 as LabBinaryResult) ?? '');
    setOtherTest(initialLabResult?.xet_nghiem_khac ?? '');
    setOtherNote(initialLabResult?.can_lam_sang_khac_ghi_chu ?? '');
    setTryptaseCap(
      initialLabResult?.tryptase_cap != null
        ? String(initialLabResult.tryptase_cap)
        : '',
    );
    setTryptaseNen(
      initialLabResult?.tryptase_nen != null
        ? String(initialLabResult.tryptase_nen)
        : '',
    );
    setTryptaseError(null);
  }, [visible, initialLabResult]);

  const handleSelectAsst = (next: LabTriStateResult) => {
    setAsstResult(next);
    if (next !== 'Duong tinh') {
      setAsstDiameter('');
      setAsstDiameterError(null);
    }
  };

  const handleSave = () => {
    let resolvedDiameter: number | null = null;
    if (asstResult === 'Duong tinh') {
      const diameterCheck = parseOptionalNonNegativeNumber(
        asstDiameter,
        'Đường kính ASST',
      );
      if (diameterCheck.error) {
        setAsstDiameterError(diameterCheck.error);
        return;
      }
      resolvedDiameter = diameterCheck.value;
    } else if (asstDiameter.trim().length > 0) {
      setAsstDiameterError(
        'Đường kính ASST chỉ được nhập khi ASST Dương tính.',
      );
      return;
    }
    setAsstDiameterError(null);

    let parsedTryptaseCap: number | null | undefined;
    let parsedTryptaseNen: number | null | undefined;
    if (recordType === 'CAP') {
      const capCheck = parseOptionalNonNegativeNumber(
        tryptaseCap,
        'Tryptase cấp',
      );
      if (capCheck.error) {
        setTryptaseError(capCheck.error);
        return;
      }
      const nenCheck = parseOptionalNonNegativeNumber(
        tryptaseNen,
        'Tryptase nền',
      );
      if (nenCheck.error) {
        setTryptaseError(nenCheck.error);
        return;
      }
      parsedTryptaseCap = capCheck.value;
      parsedTryptaseNen = nenCheck.value;
    }
    setTryptaseError(null);

    onSubmit({
      test_huyet_thanh_tu_than: asstResult || null,
      asst_duong_kinh_mm: resolvedDiameter,
      bat_ket_qua: batResult || null,
      ige_khang_tpo_ket_qua: igeTpoResult || null,
      ige_khang_il24_ket_qua: igeIl24Result || null,
      ana_hep2: anaResult || null,
      xet_nghiem_khac: otherTest.trim() || null,
      can_lam_sang_khac_ghi_chu: otherNote.trim() || null,
      ...(recordType === 'CAP'
        ? {
            tryptase_cap: parsedTryptaseCap,
            tryptase_nen: parsedTryptaseNen,
          }
        : {}),
    });
  };

  const footer = (
    <View style={[styles.footerRow, { gap: theme.spacing.sm }]}>
      <LargeButton
        testID="lab-entry-close-button"
        label="Đóng"
        variant="surface"
        size="compact"
        onPress={onClose}
        style={styles.footerCol}
      />
      <LargeButton
        testID="lab-entry-save-button"
        label={isOffline ? 'Lưu nháp cục bộ' : 'Lưu kết quả'}
        variant="primary"
        loading={isSubmitting}
        onPress={handleSave}
        style={styles.footerCol}
      />
    </View>
  );

  return (
    <BottomSheetModal
      testID="lab-entry-sheet"
      visible={visible}
      onClose={onClose}
      title="Thêm CLS bác sĩ nhập"
      subtitle="Phân biệt định tính BS nhập với chỉ số định lượng đồng bộ từ HIS."
      footer={footer}
    >
      {submitError ? (
        <ErrorBanner
          testID="lab-entry-submit-error"
          message={submitError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOffline ? (
        <AlertBox
          testID="lab-entry-offline-alert"
          tone="warn"
          message="Đang ngoại tuyến — kết quả sẽ lưu vào bản nháp cục bộ trên thiết bị."
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      <View style={styles.fieldBlock}>
        <Text
          style={[
            styles.fieldLabel,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          Test huyết thanh tự thân (ASST)
        </Text>
        <SegmentedControl
          testID="lab-entry-asst-control"
          options={ASST_OPTIONS}
          value={asstResult}
          columns={3}
          onChange={val => handleSelectAsst(val as LabTriStateResult)}
        />
      </View>

      {asstResult === 'Duong tinh' ? (
        <FormField
          testID="lab-entry-asst-diameter-input"
          label="Đường kính sẩn phù ASST"
          unitLabel="mm"
          keyboardType="numeric"
          placeholder="Ví dụ: 6"
          helperText="Chỉ nhập khi ASST Dương tính."
          value={asstDiameter}
          onChangeText={text => {
            setAsstDiameter(text);
            if (asstDiameterError) {
              setAsstDiameterError(null);
            }
          }}
          errorMessage={asstDiameterError}
          containerStyle={styles.fieldBlock}
        />
      ) : null}

      <View style={styles.fieldBlock}>
        <Text
          style={[
            styles.fieldLabel,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          BAT (Basophil Activation Test)
        </Text>
        <SegmentedControl
          testID="lab-entry-bat-control"
          options={BAT_OPTIONS}
          value={batResult}
          columns={3}
          onChange={val => setBatResult(val as LabTriStateResult)}
        />
      </View>

      <View style={styles.fieldBlock}>
        <Text
          style={[
            styles.fieldLabel,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          IgE kháng TPO (định tính · BS nhập)
        </Text>
        <Text
          style={[
            styles.helperText,
            {
              color: theme.colors.textMuted,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        >
          Khác với Anti-TPO định lượng (IU/mL) từ HIS.
        </Text>
        <SegmentedControl
          testID="lab-entry-ige-tpo-control"
          options={IGE_TPO_OPTIONS}
          value={igeTpoResult}
          columns={3}
          onChange={val => setIgeTpoResult(val as LabTriStateResult)}
        />
      </View>

      <View style={styles.fieldBlock}>
        <Text
          style={[
            styles.fieldLabel,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          IgE kháng IL-24
        </Text>
        <SegmentedControl
          testID="lab-entry-ige-il24-control"
          options={IGE_IL24_OPTIONS}
          value={igeIl24Result}
          columns={3}
          onChange={val => setIgeIl24Result(val as LabTriStateResult)}
        />
      </View>

      <View style={styles.fieldBlock}>
        <Text
          style={[
            styles.fieldLabel,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.semibold,
              fontWeight: theme.typography.fontWeight.semibold,
            },
          ]}
        >
          ANA Hep2
        </Text>
        <SegmentedControl
          testID="lab-entry-ana-control"
          options={ANA_OPTIONS}
          value={anaResult}
          columns={2}
          onChange={val => setAnaResult(val as LabBinaryResult)}
        />
      </View>

      {recordType === 'CAP' ? (
        <View style={styles.fieldBlock}>
          <View style={[styles.rowGap, { gap: theme.spacing.sm }]}>
            <FormField
              testID="lab-entry-tryptase-cap-input"
              label="Tryptase cấp"
              unitLabel="ng/mL"
              keyboardType="numeric"
              placeholder="..."
              value={tryptaseCap}
              onChangeText={text => {
                setTryptaseCap(text);
                if (tryptaseError) {
                  setTryptaseError(null);
                }
              }}
              containerStyle={styles.footerCol}
            />
            <FormField
              testID="lab-entry-tryptase-nen-input"
              label="Tryptase nền"
              unitLabel="ng/mL"
              keyboardType="numeric"
              placeholder="..."
              value={tryptaseNen}
              onChangeText={text => {
                setTryptaseNen(text);
                if (tryptaseError) {
                  setTryptaseError(null);
                }
              }}
              containerStyle={styles.footerCol}
            />
          </View>
          {tryptaseError ? (
            <ErrorBanner
              testID="lab-entry-tryptase-error"
              message={tryptaseError}
              style={{ marginTop: theme.spacing.xs }}
            />
          ) : null}
        </View>
      ) : null}

      <FormField
        testID="lab-entry-other-test-input"
        label="Xét nghiệm khác"
        placeholder="Ví dụ: D-dimer, H. pylori..."
        value={otherTest}
        onChangeText={setOtherTest}
        containerStyle={styles.fieldBlock}
      />

      <FormField
        testID="lab-entry-other-note-input"
        label="Ghi chú cận lâm sàng khác"
        placeholder="Nhập ghi chú thêm..."
        multiline
        value={otherNote}
        onChangeText={setOtherNote}
        containerStyle={styles.fieldBlock}
      />
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  fieldBlock: {
    marginBottom: 13,
  },
  fieldLabel: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 7,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 7,
  },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  footerCol: {
    flex: 1,
  },
});
