import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  LESION_MEDICATION_UNITS,
  type LesionMedicationUnit,
} from '../../../contracts/lesion.contract';
import type { LesionStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { FormField } from '../../../core/ui/FormField';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import {
  createLesionEpisode,
  getLesionEpisode,
  LESION_QUERY_KEYS,
  updateLesionEpisode,
} from '../api/lesionRepository';
import { validateLesionEpisodeInput } from '../utils/lesionValidator';

const PRESET_CONTEXT_TAGS = [
  'Sau ăn hải sản',
  'Thời tiết lạnh',
  'Vận động mạnh',
  'Căng thẳng',
  'Tiếp xúc dị nguyên',
] as const;

export interface LesionEpisodeFormScreenProps
  extends Partial<
    NativeStackScreenProps<LesionStackParamList, 'LesionEpisodeForm'>
  > {
  medicalRecordId?: string;
  episodeId?: string;
  onSuccess?: (episodeId: string) => void;
}

export function LesionEpisodeFormScreen({
  route,
  navigation,
  medicalRecordId: propMedicalRecordId,
  episodeId: propEpisodeId,
  onSuccess,
}: LesionEpisodeFormScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const medicalRecordId =
    route?.params?.medicalRecordId ?? propMedicalRecordId ?? 'mr-active-001';
  const episodeId = route?.params?.episodeId ?? propEpisodeId;
  const isEditing = Boolean(episodeId);

  const [name, setName] = useState('');
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString());
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [contextOther, setContextOther] = useState('');
  const [medicationName, setMedicationName] = useState('');
  const [medicationTakenAgo, setMedicationTakenAgo] = useState('');
  const [medicationUnit, setMedicationUnit] =
    useState<LesionMedicationUnit>('hour');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const existingQuery = useQuery({
    queryKey: LESION_QUERY_KEYS.episode(episodeId ?? ''),
    queryFn: () => getLesionEpisode(episodeId!),
    enabled: isEditing && Boolean(episodeId),
  });

  useEffect(() => {
    const ep = existingQuery.data;
    if (!ep) {
      return;
    }
    setName(ep.name);
    setOccurredAt(ep.occurred_at);
    setSelectedTags(ep.context_tags);
    setContextOther(ep.context_other ?? '');
    setMedicationName(ep.medication_name ?? '');
    setMedicationTakenAgo(
      ep.medication_taken_ago !== null && ep.medication_taken_ago !== undefined
        ? String(ep.medication_taken_ago)
        : '',
    );
    if (ep.medication_unit) {
      setMedicationUnit(ep.medication_unit);
    }
    setDescription(ep.description ?? '');
  }, [existingQuery.data]);

  const mutation = useMutation({
    mutationFn: async () => {
      const validation = validateLesionEpisodeInput({
        medical_record_id: medicalRecordId,
        name,
        occurred_at: occurredAt,
        context_tags: selectedTags,
        context_other: contextOther,
        medication_name: medicationName,
        medication_taken_ago: medicationTakenAgo,
        medication_unit: medicationTakenAgo.trim() ? medicationUnit : null,
        description,
      });

      if (!validation.valid || !validation.data) {
        setFieldErrors(validation.errors);
        throw new Error('Vui lòng kiểm tra lại thông tin đợt bùng phát.');
      }

      setFieldErrors({});
      if (isEditing && episodeId) {
        return updateLesionEpisode(episodeId, validation.data);
      }
      return createLesionEpisode(validation.data);
    },
    onSuccess: saved => {
      setSubmitError(null);
      queryClient.invalidateQueries({ queryKey: LESION_QUERY_KEYS.all });
      if (onSuccess) {
        onSuccess(saved.id);
        return;
      }
      navigation?.replace('LesionLocation', { episodeId: saved.id });
    },
    onError: error => {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Không thể lưu đợt bùng phát. Vui lòng thử lại.',
      );
    },
  });

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(item => item !== tag) : [...prev, tag],
    );
  };

  return (
    <ScreenContainer testID="lesion-episode-form-screen">
      <Text
        style={[
          styles.title,
          { color: theme.colors.text, fontSize: theme.typography.heading },
        ]}
      >
        {isEditing ? 'Cập nhật đợt bùng phát' : 'Ghi nhận đợt bùng phát'}
      </Text>

      <ErrorBanner
        testID="lesion-episode-submit-error"
        message={submitError}
        style={{ marginBottom: theme.spacing.md }}
      />

      <FormField
        testID="lesion-episode-name-input"
        label="Tên đợt bùng phát"
        required
        placeholder="Ví dụ: Bùng phát tối thứ Hai"
        value={name}
        onChangeText={setName}
        errorMessage={fieldErrors.name}
        containerStyle={{ marginBottom: theme.spacing.md }}
      />

      <FormField
        testID="lesion-episode-occurred-at-input"
        label="Thời điểm khởi phát"
        required
        placeholder="YYYY-MM-DDTHH:mm:ssZ"
        value={occurredAt}
        onChangeText={setOccurredAt}
        errorMessage={fieldErrors.occurred_at}
        containerStyle={{ marginBottom: theme.spacing.md }}
      />

      <Text
        style={[
          styles.sectionLabel,
          { color: theme.colors.text, fontSize: theme.typography.label },
        ]}
      >
        Bối cảnh khởi phát
      </Text>
      <View style={[styles.chipsRow, { gap: theme.spacing.xs }]}>
        {PRESET_CONTEXT_TAGS.map(tag => {
          const isSelected = selectedTags.includes(tag);
          return (
            <Pressable
              key={tag}
              testID={`lesion-context-tag-${tag}`}
              accessibilityRole="button"
              accessibilityLabel={`Bối cảnh ${tag}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => toggleTag(tag)}
              style={[
                styles.chip,
                {
                  borderColor: isSelected
                    ? theme.colors.primary
                    : theme.colors.border,
                  backgroundColor: isSelected
                    ? theme.colors.primary
                    : theme.colors.surface,
                  borderRadius: 999,
                },
              ]}
            >
              <Text
                style={{
                  color: isSelected
                    ? theme.colors.onPrimary
                    : theme.colors.text,
                  fontSize: theme.typography.caption,
                  fontWeight: '600',
                }}
              >
                {tag}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FormField
        testID="lesion-episode-context-other-input"
        label="Bối cảnh khác"
        placeholder="Ghi chú thêm nếu có"
        value={contextOther}
        onChangeText={setContextOther}
        containerStyle={{ marginBottom: theme.spacing.md }}
      />

      <FormField
        testID="lesion-episode-medication-name-input"
        label="Thuốc đã dùng"
        placeholder="Ví dụ: Cetirizine 10mg"
        value={medicationName}
        onChangeText={setMedicationName}
        containerStyle={{ marginBottom: theme.spacing.md }}
      />

      <FormField
        testID="lesion-episode-medication-ago-input"
        label="Đã dùng cách đây"
        placeholder="Số giờ hoặc số ngày"
        keyboardType="numeric"
        value={medicationTakenAgo}
        onChangeText={setMedicationTakenAgo}
        errorMessage={fieldErrors.medication_taken_ago}
        containerStyle={{ marginBottom: theme.spacing.sm }}
      />

      <View style={[styles.unitRow, { gap: theme.spacing.sm }]}>
        {LESION_MEDICATION_UNITS.map(unit => {
          const isSelected = medicationUnit === unit;
          return (
            <Pressable
              key={unit}
              testID={`lesion-medication-unit-${unit}`}
              accessibilityRole="button"
              accessibilityLabel={unit === 'hour' ? 'Đơn vị giờ' : 'Đơn vị ngày'}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setMedicationUnit(unit)}
              style={[
                styles.unitButton,
                {
                  minHeight: theme.touchTarget.min,
                  borderColor: isSelected
                    ? theme.colors.primary
                    : theme.colors.border,
                  backgroundColor: isSelected
                    ? theme.colors.primary
                    : theme.colors.surface,
                  borderRadius: theme.radii.md,
                },
              ]}
            >
              <Text
                style={{
                  color: isSelected
                    ? theme.colors.onPrimary
                    : theme.colors.text,
                  fontWeight: '700',
                }}
              >
                {unit === 'hour' ? 'Giờ (hour)' : 'Ngày (day)'}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FormField
        testID="lesion-episode-description-input"
        label="Mô tả thêm"
        placeholder="Triệu chứng toàn thân hoặc ghi chú"
        multiline
        value={description}
        onChangeText={setDescription}
        containerStyle={{ marginBottom: theme.spacing.lg }}
      />

      <LargeButton
        testID="lesion-episode-submit-btn"
        label={isEditing ? 'Lưu thay đổi' : 'Tiếp tục chọn vị trí'}
        loading={mutation.isPending}
        disabled={isOffline || mutation.isPending}
        onPress={() => mutation.mutate()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    fontWeight: '700',
    marginBottom: 16,
  },
  sectionLabel: {
    fontWeight: '600',
    marginBottom: 8,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  chip: {
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  unitRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  unitButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
});
