import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LesionStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  ErrorBanner,
  FormField,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import {
  createLesionLocation,
  deleteLesionLocation,
  LESION_QUERY_KEYS,
  listLesionLocationsByEpisode,
} from '../api/lesionRepository';
import { BodyMapSvg, getBodyPartLabel } from '../components/BodyMapSvg';
import { validateLesionLocationInput } from '../utils/lesionValidator';

export interface LesionLocationScreenProps
  extends Partial<
    NativeStackScreenProps<LesionStackParamList, 'LesionLocation'>
  > {
  episodeId?: string;
  readOnly?: boolean;
  onNavigatePhoto?: (params: {
    locationId: string;
    episodeId?: string;
  }) => void;
}

export function LesionLocationScreen({
  route,
  navigation,
  episodeId: propEpisodeId,
  readOnly = false,
  onNavigatePhoto,
}: LesionLocationScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const episodeId = route?.params?.episodeId ?? propEpisodeId ?? 'ep-001';

  const [selectedBodyPart, setSelectedBodyPart] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const locationsQuery = useQuery({
    queryKey: LESION_QUERY_KEYS.locations(episodeId),
    queryFn: () => listLesionLocationsByEpisode(episodeId),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const validation = validateLesionLocationInput({
        episode_id: episodeId,
        body_part: selectedBodyPart ?? '',
        description,
      });
      if (!validation.valid || !validation.data) {
        throw new Error(
          validation.errors.body_part ??
            'Vui lòng chọn vị trí tổn thương hợp lệ.',
        );
      }
      return createLesionLocation(validation.data);
    },
    onSuccess: created => {
      setFormError(null);
      setDescription('');
      queryClient.invalidateQueries({
        queryKey: LESION_QUERY_KEYS.locations(episodeId),
      });
      if (onNavigatePhoto) {
        onNavigatePhoto({ locationId: created.id, episodeId });
        return;
      }
      navigation?.navigate('LesionPhoto', {
        locationId: created.id,
        episodeId,
      });
    },
    onError: error => {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Không thể lưu vị trí tổn thương.',
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (locationId: string) => deleteLesionLocation(locationId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: LESION_QUERY_KEYS.locations(episodeId),
      });
    },
  });

  const handleOpenPhoto = (locationId: string) => {
    if (onNavigatePhoto) {
      onNavigatePhoto({ locationId, episodeId });
      return;
    }
    navigation?.navigate('LesionPhoto', { locationId, episodeId });
  };

  const locations = locationsQuery.data ?? [];

  return (
    <ScreenContainer testID="lesion-location-screen" edges={['left', 'right']}>
      <BodyMapSvg
        selectedBodyPart={selectedBodyPart}
        onSelectBodyPart={setSelectedBodyPart}
        disabled={readOnly}
        style={{ marginBottom: theme.spacing.md }}
      />

      {!readOnly ? (
        <WarmCard style={{ marginBottom: theme.spacing.lg }}>
          <ErrorBanner
            testID="lesion-location-form-error"
            message={formError}
            style={{ marginBottom: theme.spacing.sm }}
          />

          <FormField
            testID="lesion-location-description-input"
            label="Mô tả vị trí"
            value={description}
            onChangeText={setDescription}
            containerStyle={{ marginBottom: theme.spacing.md }}
          />

          <LargeButton
            testID="lesion-location-create-btn"
            label="Thêm vị trí & Chụp ảnh"
            loading={createMutation.isPending}
            disabled={isOffline || createMutation.isPending}
            onPress={() => createMutation.mutate()}
          />
        </WarmCard>
      ) : null}

      <SectionHeader
        title="Danh sách vị trí đã ghi nhận"
        rightAccessory={
          <StatusBadge label={`${locations.length} vị trí`} tone="neutral" />
        }
        style={{ marginBottom: theme.spacing.sm }}
      />

      {locationsQuery.isLoading ? (
        <StateView status="loading" loadingMessage="Đang tải vị trí..." />
      ) : locationsQuery.isError ? (
        <StateView
          status="error"
          errorMessage="Không thể tải danh sách vị trí."
          onRetry={() => locationsQuery.refetch()}
        />
      ) : locations.length === 0 ? (
        <StateView
          status="empty"
          emptyTitle="Chưa có vị trí nào"
          emptyDescription="Chọn một vùng trên sơ đồ cơ thể để thêm vị trí tổn thương."
        />
      ) : (
        locations.map(loc => (
          <WarmCard
            key={loc.id}
            testID={`lesion-location-card-${loc.id}`}
            style={[
              styles.card,
              {
                borderLeftColor: theme.colors.primary,
                marginBottom: theme.spacing.sm,
              },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                {
                  color: theme.colors.text,
                  fontSize: theme.typography.label,
                  fontFamily: theme.typography.fontFamily.bold,
                },
              ]}
            >
              {getBodyPartLabel(loc.body_part)}
            </Text>
            {loc.description ? (
              <Text
                style={[
                  styles.cardDesc,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                    fontFamily: theme.typography.fontFamily.regular,
                  },
                ]}
              >
                {loc.description}
              </Text>
            ) : null}
            <View style={[styles.cardActions, { gap: theme.spacing.sm }]}>
              <Pressable
                testID={`lesion-location-open-photo-${loc.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Xem ảnh tiến triển ${getBodyPartLabel(
                  loc.body_part,
                )}`}
                onPress={() => handleOpenPhoto(loc.id)}
                style={({ pressed }) => [
                  styles.smallBtn,
                  {
                    minHeight: theme.touchTarget.min,
                    borderColor: theme.colors.primaryBorder,
                    backgroundColor: theme.colors.primarySoft,
                    borderRadius: theme.radii.sm,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.smallBtnText,
                    {
                      color: theme.colors.primary,
                      fontFamily: theme.typography.fontFamily.bold,
                    },
                  ]}
                >
                  Ảnh tiến triển (3 mốc)
                </Text>
              </Pressable>

              {!readOnly && !isOffline ? (
                <Pressable
                  testID={`lesion-location-delete-${loc.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Xóa vị trí ${getBodyPartLabel(
                    loc.body_part,
                  )}`}
                  onPress={() => deleteMutation.mutate(loc.id)}
                  style={({ pressed }) => [
                    styles.smallBtn,
                    {
                      minHeight: theme.touchTarget.min,
                      borderColor: theme.colors.dangerBorder,
                      backgroundColor: theme.colors.dangerSurface,
                      borderRadius: theme.radii.sm,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.smallBtnText,
                      {
                        color: theme.colors.danger,
                        fontFamily: theme.typography.fontFamily.bold,
                      },
                    ]}
                  >
                    Xóa
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </WarmCard>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    borderLeftWidth: 3,
  },
  cardTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  cardDesc: {
    marginBottom: 8,
  },
  cardActions: {
    flexDirection: 'row',
    marginTop: 4,
    flexWrap: 'wrap',
  },
  smallBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  smallBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
