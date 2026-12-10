import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { ClinicalRecordType } from '../../../contracts/doctorClinicalV3.contract';
import { useTheme } from '../../../core/theme/ThemeProvider';

export type ClinicalStepRouteName =
  | 'DoctorClinicalRecordHub'
  | 'DoctorWheal'
  | 'DoctorAngioedema'
  | 'DoctorHistory'
  | 'DoctorPhysicalExam'
  | 'DoctorLabs'
  | 'DoctorCinduTest'
  | 'DoctorDiagnosis'
  | 'DoctorTreatment'
  | 'DoctorPhotos'
  | 'DoctorFollowUp'
  | 'DoctorRecordReviewSign';

export interface ClinicalStepItem {
  key: ClinicalStepRouteName;
  label: string;
  routeName: ClinicalStepRouteName;
}

export const CLINICAL_STEPS: readonly ClinicalStepItem[] = [
  {
    key: 'DoctorClinicalRecordHub',
    label: 'Tổng quan',
    routeName: 'DoctorClinicalRecordHub',
  },
  { key: 'DoctorWheal', label: 'Sẩn phù', routeName: 'DoctorWheal' },
  { key: 'DoctorAngioedema', label: 'Phù mạch', routeName: 'DoctorAngioedema' },
  { key: 'DoctorHistory', label: 'Bệnh sử', routeName: 'DoctorHistory' },
  { key: 'DoctorPhysicalExam', label: 'Khám', routeName: 'DoctorPhysicalExam' },
  { key: 'DoctorLabs', label: 'CLS', routeName: 'DoctorLabs' },
  { key: 'DoctorCinduTest', label: 'Test CIndU', routeName: 'DoctorCinduTest' },
  { key: 'DoctorDiagnosis', label: 'Chẩn đoán', routeName: 'DoctorDiagnosis' },
  { key: 'DoctorTreatment', label: 'Điều trị', routeName: 'DoctorTreatment' },
  { key: 'DoctorPhotos', label: 'Ảnh', routeName: 'DoctorPhotos' },
  { key: 'DoctorFollowUp', label: 'Hẹn & Ký', routeName: 'DoctorFollowUp' },
];

export interface ClinicalStepNavBarProps {
  currentStep: ClinicalStepRouteName;
  completedSteps?: ReadonlyArray<ClinicalStepRouteName>;
  hiddenSteps?: ReadonlyArray<ClinicalStepRouteName>;
  recordType?: ClinicalRecordType;
  onSelectStep?: (step: ClinicalStepItem) => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Horizontal step navigation bar shared across Wave 3 clinical record screens.
 */
export function ClinicalStepNavBar({
  currentStep,
  completedSteps = [],
  hiddenSteps = [],
  recordType,
  onSelectStep,
  testID = 'clinical-step-nav-bar',
  style,
}: ClinicalStepNavBarProps): React.JSX.Element {
  const theme = useTheme();
  const normalizedCurrent: ClinicalStepRouteName =
    currentStep === 'DoctorRecordReviewSign' ? 'DoctorFollowUp' : currentStep;

  const hiddenSet = new Set<ClinicalStepRouteName>(hiddenSteps);
  if (recordType === 'CAP') {
    hiddenSet.add('DoctorCinduTest');
  }
  const completedSet = new Set<ClinicalStepRouteName>(completedSteps);

  const visibleSteps = CLINICAL_STEPS.filter(step => !hiddenSet.has(step.key));

  return (
    <ScrollView
      testID={testID}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[styles.scrollContent, style]}
    >
      {visibleSteps.map(step => {
        const isActive = step.key === normalizedCurrent;
        const isDone = !isActive && completedSet.has(step.key);

        const backgroundColor = isActive
          ? theme.colors.primary
          : isDone
          ? theme.colors.primarySoft
          : theme.colors.surfaceSubtle;
        const textColor = isActive
          ? theme.colors.onPrimary
          : isDone
          ? theme.colors.primary
          : theme.colors.textMuted;

        return (
          <Pressable
            key={step.key}
            testID={`clinical-step-${step.key}`}
            onPress={() => onSelectStep?.(step)}
            accessibilityRole="button"
            accessibilityLabel={step.label}
            accessibilityState={{ selected: isActive }}
            style={({ pressed }) => [
              styles.pill,
              {
                minHeight: theme.touchTarget.min,
                backgroundColor,
                borderRadius: theme.radii.pill,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: textColor,
                  fontFamily:
                    isActive || isDone
                      ? theme.typography.fontFamily.bold
                      : theme.typography.fontFamily.medium,
                  fontWeight:
                    isActive || isDone
                      ? theme.typography.fontWeight.bold
                      : theme.typography.fontWeight.medium,
                },
              ]}
            >
              {isDone ? `✓ ${step.label}` : step.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 4,
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
  },
});
