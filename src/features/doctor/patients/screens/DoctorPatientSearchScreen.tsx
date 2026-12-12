import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type {
  DoctorWorkspaceStackParamList,
  PatientSearchCriteria,
  PatientSearchGenderFilter,
} from '../../../../core/navigation/routeTypes';
import { useTheme } from '../../../../core/theme/ThemeProvider';
import { AppIcon } from '../../../../core/ui/AppIcon';
import { ErrorBanner } from '../../../../core/ui/ErrorBanner';
import { FormField } from '../../../../core/ui/FormField';
import { LargeButton } from '../../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../../core/ui/ScreenContainer';
import { WarmCard } from '../../../../core/ui/V3Primitives';
import { normalizeBirthYearFilter } from '../utils/birthYearFilter';

export type DoctorPatientSearchScreenProps = NativeStackScreenProps<
  DoctorWorkspaceStackParamList,
  'DoctorPatientSearch'
>;

const GENDER_OPTIONS: Array<{
  value: PatientSearchGenderFilter;
  label: string;
}> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'male', label: 'Nam' },
  { value: 'female', label: 'Nữ' },
  { value: 'other', label: 'Khác' },
];

const EMPTY_SEARCH: PatientSearchCriteria = {
  keyword: '',
  gender: 'all',
  minYear: '',
  maxYear: '',
};

export function DoctorPatientSearchScreen({
  navigation,
  route,
}: DoctorPatientSearchScreenProps): React.JSX.Element {
  const theme = useTheme();
  const initial = route.params?.initialFilters ?? EMPTY_SEARCH;

  const [keywordInput, setKeywordInput] = useState(initial.keyword);
  const [genderInput, setGenderInput] = useState<PatientSearchGenderFilter>(
    initial.gender,
  );
  const [minYearInput, setMinYearInput] = useState(initial.minYear);
  const [maxYearInput, setMaxYearInput] = useState(initial.maxYear);

  const draftYearFilter = useMemo(
    () =>
      normalizeBirthYearFilter({
        minYear: minYearInput,
        maxYear: maxYearInput,
      }),
    [minYearInput, maxYearInput],
  );

  const yearHint = useMemo(() => {
    if (!draftYearFilter.isValid) {
      return null;
    }
    if (draftYearFilter.mode === 'exact' && draftYearFilter.exactYear) {
      return `Đang lọc chính xác năm sinh: ${draftYearFilter.exactYear}`;
    }
    if (
      draftYearFilter.mode === 'range' &&
      draftYearFilter.minYear &&
      draftYearFilter.maxYear
    ) {
      return `Đang lọc khoảng năm sinh: ${draftYearFilter.minYear} – ${draftYearFilter.maxYear}`;
    }
    return 'Nhập 1 năm (hoặc trùng nhau) để tìm chính xác năm đó.';
  }, [draftYearFilter]);

  const commitCriteria = (criteria: PatientSearchCriteria): void => {
    navigation.navigate('DoctorPatientSearchResults', {
      filters: criteria,
    });
  };

  const handleApplyFilters = (): void => {
    if (!draftYearFilter.isValid) {
      return;
    }
    commitCriteria({
      keyword: keywordInput.trim(),
      gender: genderInput,
      minYear: minYearInput.trim(),
      maxYear: maxYearInput.trim(),
    });
  };

  const handleResetFilters = (): void => {
    setKeywordInput('');
    setGenderInput('all');
    setMinYearInput('');
    setMaxYearInput('');
    navigation.navigate('DoctorPatientsList', {
      appliedSearchFilters: EMPTY_SEARCH,
    });
  };

  return (
    <ScreenContainer
      edges={['left', 'right']}
      testID="doctor-patient-search-screen"
    >
      <WarmCard style={{ marginBottom: theme.spacing.smd }}>
        <FormField
          label="Tìm kiếm (Họ tên, SĐT, BHYT)"
          value={keywordInput}
          onChangeText={setKeywordInput}
          placeholder="Tên, mã BN, số điện thoại..."
          rightAccessory={
            <AppIcon
              name="search"
              size={theme.icon.sm}
              color={theme.colors.textMuted}
            />
          }
          testID="doctor-patient-search-keyword"
          containerStyle={{ marginBottom: theme.spacing.sm }}
        />

        <View
          style={[
            styles.inlineGenderRow,
            { marginBottom: theme.spacing.sm, gap: theme.spacing.xs },
          ]}
        >
          <Text
            style={[
              styles.sectionLabel,
              {
                color: theme.colors.textSecondary,
                fontSize: theme.typography.caption,
              },
            ]}
          >
            Giới tính:
          </Text>
          {GENDER_OPTIONS.map(option => {
            const selected = genderInput === option.value;
            return (
              <Pressable
                key={option.value}
                testID={`doctor-patient-gender-${option.value}`}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setGenderInput(option.value)}
                style={[
                  styles.chip,
                  {
                    borderRadius: theme.radii.pill,
                    borderColor: selected
                      ? theme.colors.secondary
                      : theme.colors.border,
                    backgroundColor: selected
                      ? theme.colors.secondary
                      : theme.colors.surface,
                    paddingHorizontal: theme.spacing.smd,
                    paddingVertical: theme.spacing.xs,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: selected
                        ? theme.colors.onSecondary
                        : theme.colors.text,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.yearRow, { gap: theme.spacing.sm }]}>
          <View style={styles.yearField}>
            <FormField
              label="Năm sinh từ"
              value={minYearInput}
              onChangeText={setMinYearInput}
              keyboardType="numeric"
              testID="doctor-patient-min-year"
            />
          </View>
          <View style={styles.yearField}>
            <FormField
              label="Năm sinh đến"
              value={maxYearInput}
              onChangeText={setMaxYearInput}
              keyboardType="numeric"
              testID="doctor-patient-max-year"
            />
          </View>
        </View>

        {!draftYearFilter.isValid && draftYearFilter.errorMessage ? (
          <ErrorBanner
            message={draftYearFilter.errorMessage}
            testID="doctor-patient-year-error"
            style={{ marginTop: theme.spacing.sm }}
          />
        ) : yearHint ? (
          <Text
            testID="doctor-patient-year-hint"
            style={[
              styles.hintText,
              {
                color: theme.colors.textMuted,
                fontSize: theme.typography.caption,
                marginTop: theme.spacing.xs,
              },
            ]}
          >
            {yearHint}
          </Text>
        ) : null}

        <View
          style={[
            styles.actionRow,
            { marginTop: theme.spacing.sm, gap: theme.spacing.sm },
          ]}
        >
          <LargeButton
            label="Áp dụng lọc"
            size="compact"
            onPress={handleApplyFilters}
            disabled={!draftYearFilter.isValid}
            testID="doctor-patient-search-submit"
            style={styles.actionButton}
          />
          <LargeButton
            label="Đặt lại"
            variant="surface"
            size="compact"
            onPress={handleResetFilters}
            testID="doctor-patient-search-reset"
            style={styles.actionButton}
          />
        </View>
      </WarmCard>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  sectionLabel: {
    fontWeight: '600',
  },
  inlineGenderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  chip: {
    minHeight: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontWeight: '600',
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  yearField: {
    flex: 1,
  },
  hintText: {
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  actionButton: {
    flex: 1,
  },
});
