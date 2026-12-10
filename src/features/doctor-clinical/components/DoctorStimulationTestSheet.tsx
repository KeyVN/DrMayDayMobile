import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type {
  StimulationTestResultInput,
  StimulationTestResultItem,
  StimulationTestResultValue,
  TestTypeItem,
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

export interface DoctorStimulationTestSheetProps {
  visible: boolean;
  onClose: () => void;
  testTypes: TestTypeItem[];
  editingResult?: StimulationTestResultItem | null;
  isOffline?: boolean;
  isSubmitting?: boolean;
  submitError?: string | null;
  onSubmit: (input: StimulationTestResultInput) => void;
}

const RESULT_OPTIONS: ReadonlyArray<
  SegmentedOption<StimulationTestResultValue>
> = [
  {
    value: 'Duong tinh',
    label: 'Dương tính',
    testID: 'stimulation-sheet-result-Duong tinh',
  },
  {
    value: 'Am tinh',
    label: 'Âm tính',
    testID: 'stimulation-sheet-result-Am tinh',
  },
];

/**
 * Returns default clinical threshold unit for each of the 7 CIndU test categories.
 */
export function getDefaultUnitForTestType(testType: TestTypeItem): string {
  const id = testType.test_type_id;
  const name = testType.test_type_name.toLowerCase();
  if (id === '1' || name.includes('da vẽ nổi') || name.includes('dermograph')) {
    return 'mm';
  }
  if (id === '2' || name.includes('lạnh') || name.includes('cold')) {
    return '°C';
  }
  if (id === '3' || name.includes('cholinergic')) {
    return 'phút';
  }
  if (id === '4' || name.includes('nóng') || name.includes('heat')) {
    return '°C';
  }
  if (id === '5' || name.includes('áp lực') || name.includes('pressure')) {
    return 'kg';
  }
  if (id === '6' || name.includes('ánh sáng') || name.includes('solar')) {
    return 'J/cm²';
  }
  if (id === '7' || name.includes('nước') || name.includes('aquagenic')) {
    return 'phút';
  }
  return '';
}

function parseOptionalNumber(
  raw: string,
  label: string,
  options?: { min?: number; max?: number },
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: null };
  }
  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed)) {
    return { value: null, error: `${label} phải là số hợp lệ.` };
  }
  if (options?.min !== undefined && parsed < options.min) {
    return {
      value: null,
      error:
        options.max !== undefined
          ? `${label} phải từ ${options.min} đến ${options.max}.`
          : `${label} phải >= ${options.min}.`,
    };
  }
  if (options?.max !== undefined && parsed > options.max) {
    return {
      value: null,
      error:
        options.min !== undefined
          ? `${label} phải từ ${options.min} đến ${options.max}.`
          : `${label} phải <= ${options.max}.`,
    };
  }
  return { value: parsed, error: null };
}

/**
 * Warm Paper V3 bottom sheet (`testSheet`) loading the 7 CIndU provocation tests
 * from `getTestTypes()`, capturing positive/negative result, threshold + unit, and 0-10 NRS scores.
 */
export function DoctorStimulationTestSheet({
  visible,
  onClose,
  testTypes,
  editingResult = null,
  isOffline = false,
  isSubmitting = false,
  submitError = null,
  onSubmit,
}: DoctorStimulationTestSheetProps): React.JSX.Element | null {
  const theme = useTheme();

  const [selectedTypeId, setSelectedTypeId] = useState<string>('');
  const [typeError, setTypeError] = useState<string | null>(null);
  const [resultValue, setResultValue] =
    useState<StimulationTestResultValue>('Duong tinh');
  const [numericThreshold, setNumericThreshold] = useState('');
  const [thresholdError, setThresholdError] = useState<string | null>(null);
  const [unit, setUnit] = useState('');
  const [textThreshold, setTextThreshold] = useState('');
  const [otherTriggerName, setOtherTriggerName] = useState('');
  const [itchNrs, setItchNrs] = useState('');
  const [itchNrsError, setItchNrsError] = useState<string | null>(null);
  const [painNrs, setPainNrs] = useState('');
  const [painNrsError, setPainNrsError] = useState<string | null>(null);
  const [burningNrs, setBurningNrs] = useState('');
  const [burningNrsError, setBurningNrsError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }
    if (editingResult) {
      setSelectedTypeId(editingResult.test_type_id);
      setResultValue(
        editingResult.result === 'Am tinh' ? 'Am tinh' : 'Duong tinh',
      );
      setNumericThreshold(
        editingResult.numeric_threshold != null
          ? String(editingResult.numeric_threshold)
          : '',
      );
      setUnit(editingResult.unit ?? '');
      setTextThreshold(editingResult.text_threshold ?? '');
      setOtherTriggerName(editingResult.other_trigger_name ?? '');
      setItchNrs(
        editingResult.itch_nrs_score != null
          ? String(editingResult.itch_nrs_score)
          : '',
      );
      setPainNrs(
        editingResult.pain_nrs_score != null
          ? String(editingResult.pain_nrs_score)
          : '',
      );
      setBurningNrs(
        editingResult.burning_nrs_score != null
          ? String(editingResult.burning_nrs_score)
          : '',
      );
    } else {
      const firstType = testTypes[0];
      setSelectedTypeId(firstType?.test_type_id ?? '');
      setResultValue('Duong tinh');
      setNumericThreshold('');
      setUnit(firstType ? getDefaultUnitForTestType(firstType) : '');
      setTextThreshold('');
      setOtherTriggerName('');
      setItchNrs('');
      setPainNrs('');
      setBurningNrs('');
    }
    setTypeError(null);
    setThresholdError(null);
    setItchNrsError(null);
    setPainNrsError(null);
    setBurningNrsError(null);
  }, [visible, editingResult, testTypes]);

  const handleSelectTestType = (item: TestTypeItem) => {
    setSelectedTypeId(item.test_type_id);
    setTypeError(null);
    if (!editingResult) {
      setUnit(getDefaultUnitForTestType(item));
    }
  };

  const handleSave = () => {
    if (!selectedTypeId) {
      setTypeError('Vui lòng chọn loại test kích thích.');
      return;
    }
    setTypeError(null);

    const thresholdCheck = parseOptionalNumber(numericThreshold, 'Ngưỡng số', {
      min: 0,
    });
    const itchCheck = parseOptionalNumber(itchNrs, 'NRS Ngứa', {
      min: 0,
      max: 10,
    });
    const painCheck = parseOptionalNumber(painNrs, 'NRS Đau', {
      min: 0,
      max: 10,
    });
    const burningCheck = parseOptionalNumber(burningNrs, 'NRS Nóng rát', {
      min: 0,
      max: 10,
    });

    setThresholdError(thresholdCheck.error);
    setItchNrsError(itchCheck.error);
    setPainNrsError(painCheck.error);
    setBurningNrsError(burningCheck.error);

    if (
      thresholdCheck.error ||
      itchCheck.error ||
      painCheck.error ||
      burningCheck.error
    ) {
      return;
    }

    onSubmit({
      test_type_id: selectedTypeId,
      result: resultValue,
      other_trigger_name: otherTriggerName.trim() || null,
      numeric_threshold: thresholdCheck.value,
      text_threshold: textThreshold.trim() || null,
      unit: unit.trim() || null,
      itch_nrs_score: itchCheck.value,
      pain_nrs_score: painCheck.value,
      burning_nrs_score: burningCheck.value,
    });
  };

  const footer = (
    <View style={[styles.footerRow, { gap: theme.spacing.sm }]}>
      <LargeButton
        testID="stimulation-sheet-close-button"
        label="Đóng"
        variant="surface"
        size="compact"
        onPress={onClose}
        style={styles.footerCol}
      />
      <LargeButton
        testID="stimulation-sheet-save-button"
        label={
          isOffline
            ? 'Lưu nháp cục bộ'
            : editingResult
            ? 'Cập nhật test'
            : 'Lưu test'
        }
        variant="primary"
        loading={isSubmitting}
        onPress={handleSave}
        style={styles.footerCol}
      />
    </View>
  );

  return (
    <BottomSheetModal
      testID="stimulation-test-sheet"
      visible={visible}
      onClose={onClose}
      title={editingResult ? 'Cập nhật test kích thích' : 'Thêm test kích thích'}
      subtitle="Đủ 7 nhóm test kích thích CIndU; chọn test phù hợp với thể lâm sàng."
      footer={footer}
    >
      {submitError ? (
        <ErrorBanner
          testID="stimulation-sheet-submit-error"
          message={submitError}
          style={{ marginBottom: theme.spacing.sm }}
        />
      ) : null}

      {isOffline ? (
        <AlertBox
          tone="warn"
          message="Đang ngoại tuyến — kết quả test sẽ được lưu vào bản nháp cục bộ."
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
          Chọn nhóm test kích thích ({testTypes.length})
        </Text>
        <View style={{ gap: theme.spacing.sm }}>
          {testTypes.map(item => {
            const isSelected = item.test_type_id === selectedTypeId;
            return (
              <Pressable
                key={item.test_type_id}
                testID={`stimulation-sheet-type-${item.test_type_id}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => handleSelectTestType(item)}
                style={({ pressed }) => [
                  styles.typeCard,
                  {
                    minHeight: theme.touchTarget.min,
                    backgroundColor: isSelected
                      ? theme.colors.primarySoft
                      : theme.colors.surface,
                    borderColor: isSelected
                      ? theme.colors.primary
                      : theme.colors.border,
                    borderRadius: theme.radii.md,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.typeName,
                    {
                      color: isSelected
                        ? theme.colors.primary
                        : theme.colors.text,
                      fontFamily: theme.typography.fontFamily.bold,
                      fontWeight: theme.typography.fontWeight.bold,
                    },
                  ]}
                >
                  {`${item.test_type_id}. ${item.test_type_name}`}
                </Text>
                {item.procedure_method ? (
                  <Text
                    style={[
                      styles.typeMeta,
                      {
                        color: theme.colors.textMuted,
                        fontFamily: theme.typography.fontFamily.regular,
                      },
                    ]}
                  >
                    {item.standard_duration
                      ? `${item.procedure_method} · ${item.standard_duration} phút`
                      : item.procedure_method}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
        {typeError ? (
          <ErrorBanner
            testID="stimulation-sheet-type-error"
            message={typeError}
            style={{ marginTop: theme.spacing.xs }}
          />
        ) : null}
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
          Kết quả test
        </Text>
        <SegmentedControl
          testID="stimulation-sheet-result-control"
          options={RESULT_OPTIONS}
          value={resultValue}
          columns={2}
          onChange={val => setResultValue(val as StimulationTestResultValue)}
        />
      </View>

      <View style={[styles.rowGap, styles.fieldBlock, { gap: theme.spacing.sm }]}>
        <FormField
          testID="stimulation-sheet-threshold-input"
          label="Ngưỡng số"
          keyboardType="numeric"
          placeholder="Ví dụ: 3"
          value={numericThreshold}
          onChangeText={text => {
            setNumericThreshold(text);
            if (thresholdError) {
              setThresholdError(null);
            }
          }}
          errorMessage={thresholdError}
          containerStyle={styles.footerCol}
        />
        <FormField
          testID="stimulation-sheet-unit-input"
          label="Đơn vị"
          placeholder="mm, °C..."
          value={unit}
          onChangeText={setUnit}
          containerStyle={styles.footerCol}
        />
      </View>

      <FormField
        testID="stimulation-sheet-text-threshold-input"
        label="Ngưỡng mô tả (tùy chọn)"
        placeholder="Ví dụ: FricTest bậc 3 / mảng phù ranh giới rõ"
        value={textThreshold}
        onChangeText={setTextThreshold}
        containerStyle={styles.fieldBlock}
      />

      <FormField
        testID="stimulation-sheet-other-trigger-input"
        label="Tác nhân kích thích khác (nếu có)"
        placeholder="Ghi rõ tác nhân kích thích..."
        value={otherTriggerName}
        onChangeText={setOtherTriggerName}
        containerStyle={styles.fieldBlock}
      />

      <View style={[styles.rowGap, styles.fieldBlock, { gap: theme.spacing.sm }]}>
        <FormField
          testID="stimulation-sheet-itch-nrs-input"
          label="NRS Ngứa"
          unitLabel="/ 10"
          keyboardType="numeric"
          placeholder="0–10"
          value={itchNrs}
          onChangeText={text => {
            setItchNrs(text);
            if (itchNrsError) {
              setItchNrsError(null);
            }
          }}
          errorMessage={itchNrsError}
          containerStyle={styles.footerCol}
        />
        <FormField
          testID="stimulation-sheet-pain-nrs-input"
          label="NRS Đau"
          unitLabel="/ 10"
          keyboardType="numeric"
          placeholder="0–10"
          value={painNrs}
          onChangeText={text => {
            setPainNrs(text);
            if (painNrsError) {
              setPainNrsError(null);
            }
          }}
          errorMessage={painNrsError}
          containerStyle={styles.footerCol}
        />
        <FormField
          testID="stimulation-sheet-burning-nrs-input"
          label="NRS Nóng rát"
          unitLabel="/ 10"
          keyboardType="numeric"
          placeholder="0–10"
          value={burningNrs}
          onChangeText={text => {
            setBurningNrs(text);
            if (burningNrsError) {
              setBurningNrsError(null);
            }
          }}
          errorMessage={burningNrsError}
          containerStyle={styles.footerCol}
        />
      </View>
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
  typeCard: {
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 11,
  },
  typeName: {
    fontSize: 14,
    lineHeight: 19,
  },
  typeMeta: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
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
