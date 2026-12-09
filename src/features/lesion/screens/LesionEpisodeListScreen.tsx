import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LesionEpisode } from '../../../contracts/lesion.contract';
import { isMockEnabled } from '../../../core/config/mockConfig';
import type { LesionStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import { ErrorBanner } from '../../../core/ui/ErrorBanner';
import { LargeButton } from '../../../core/ui/LargeButton';
import { ScreenContainer } from '../../../core/ui/ScreenContainer';
import { StateView } from '../../../core/ui/StateView';
import { getMockMedicalRecordStatus } from '../api/lesionMock';
import {
  deleteLesionEpisode,
  isCompletedMedicalRecordError,
  isNoActiveMedicalRecordError,
  LESION_QUERY_KEYS,
  listLesionEpisodes,
} from '../api/lesionRepository';

export interface LesionEpisodeListScreenProps
  extends Partial<
    NativeStackScreenProps<LesionStackParamList, 'LesionEpisodeList'>
  > {
  medicalRecordId?: string;
  isRecordCompleted?: boolean;
  onNavigateForm?: (params: {
    medicalRecordId?: string;
    episodeId?: string;
  }) => void;
  onNavigateLocation?: (params: { episodeId: string }) => void;
}

export function LesionEpisodeListScreen({
  route,
  navigation,
  medicalRecordId: propMedicalRecordId,
  isRecordCompleted: propIsRecordCompleted,
  onNavigateForm,
  onNavigateLocation,
}: LesionEpisodeListScreenProps): React.JSX.Element {
  const theme = useTheme();
  const queryClient = useQueryClient();
  const { isOffline } = useNetworkStatus();

  const medicalRecordId =
    route?.params?.medicalRecordId ?? propMedicalRecordId ?? 'mr-active-001';

  const [mutationError, setMutationError] = useState<string | null>(null);
  const [lockedByServer, setLockedByServer] = useState(false);

  const episodesQuery = useQuery({
    queryKey: LESION_QUERY_KEYS.episodes({ medical_record_id: medicalRecordId }),
    queryFn: () => listLesionEpisodes({ medical_record_id: medicalRecordId }),
  });

  const deleteMutation = useMutation({
    mutationFn: (episodeId: string) => deleteLesionEpisode(episodeId),
    onSuccess: () => {
      setMutationError(null);
      queryClient.invalidateQueries({ queryKey: LESION_QUERY_KEYS.all });
    },
    onError: error => {
      if (isCompletedMedicalRecordError(error)) {
        setLockedByServer(true);
      }
      setMutationError(
        error instanceof Error
          ? error.message
          : 'Không thể xóa đợt bùng phát. Vui lòng thử lại.',
      );
    },
  });

  const hasNoActiveRecord =
    episodesQuery.isError && isNoActiveMedicalRecordError(episodesQuery.error);

  const isMockCompleted =
    isMockEnabled('lesion') &&
    getMockMedicalRecordStatus(medicalRecordId) === 'completed';

  const isCompletedLocked =
    Boolean(propIsRecordCompleted) ||
    isMockCompleted ||
    lockedByServer ||
    (episodesQuery.isError && isCompletedMedicalRecordError(episodesQuery.error));

  const canMutate = !isOffline && !hasNoActiveRecord && !isCompletedLocked;

  const handleCreateEpisode = () => {
    if (!canMutate) {
      return;
    }
    if (onNavigateForm) {
      onNavigateForm({ medicalRecordId });
      return;
    }
    navigation?.navigate('LesionEpisodeForm', { medicalRecordId });
  };

  const handleEditEpisode = (episodeId: string) => {
    if (!canMutate) {
      return;
    }
    if (onNavigateForm) {
      onNavigateForm({ medicalRecordId, episodeId });
      return;
    }
    navigation?.navigate('LesionEpisodeForm', { medicalRecordId, episodeId });
  };

  const handleOpenLocations = (episodeId: string) => {
    if (onNavigateLocation) {
      onNavigateLocation({ episodeId });
      return;
    }
    navigation?.navigate('LesionLocation', { episodeId });
  };

  const episodes: LesionEpisode[] = episodesQuery.data?.items ?? [];

  return (
    <ScreenContainer
      testID="lesion-episode-list-screen"
      edges={['left', 'right']}
    >
      <View
        style={[
          styles.recordPill,
          {
            backgroundColor: theme.colors.surfaceSubtle,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.sm,
            paddingHorizontal: theme.spacing.smd,
            paddingVertical: theme.spacing.xs,
            marginBottom: theme.spacing.md,
          },
        ]}
      >
        <Text
          style={[
            styles.subtitle,
            {
              color: theme.colors.textSecondary,
              fontSize: theme.typography.caption,
            },
          ]}
        >
          {`Hồ sơ: ${medicalRecordId}`}
        </Text>
      </View>

      {hasNoActiveRecord ? (
        <ErrorBanner
          testID="lesion-no-active-record-banner"
          message="Bạn chưa có hồ sơ bệnh án đang hoạt động (9994). Vui lòng tạo hồ sơ trước khi ghi nhận tổn thương."
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {isCompletedLocked ? (
        <ErrorBanner
          testID="lesion-completed-lock-banner"
          message="Hồ sơ bệnh án đã hoàn tất (1010). Chế độ chỉ đọc — không thể tạo mới hoặc chỉnh sửa đợt bùng phát."
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      <ErrorBanner
        testID="lesion-list-mutation-error"
        message={mutationError}
        style={{ marginBottom: theme.spacing.md }}
      />

      {!hasNoActiveRecord ? (
        <LargeButton
          testID="lesion-create-episode-btn"
          label="+ Ghi nhận đợt bùng phát mới"
          disabled={!canMutate}
          onPress={handleCreateEpisode}
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {episodesQuery.isLoading ? (
        <StateView
          testID="lesion-list-state"
          status="loading"
          loadingMessage="Đang tải danh sách đợt bùng phát..."
        />
      ) : episodesQuery.isError && !hasNoActiveRecord ? (
        <StateView
          testID="lesion-list-state"
          status="error"
          errorMessage={
            episodesQuery.error instanceof Error
              ? episodesQuery.error.message
              : 'Không thể tải danh sách tổn thương.'
          }
          onRetry={() => episodesQuery.refetch()}
        />
      ) : !hasNoActiveRecord && episodes.length === 0 ? (
        <StateView
          testID="lesion-list-state"
          status="empty"
          emptyTitle="Chưa có đợt bùng phát nào"
          emptyDescription="Nhấn nút phía trên để ghi nhận đợt bùng phát và đánh dấu vị trí tổn thương trên cơ thể."
        />
      ) : (
        episodes.map(episode => (
          <View
            key={episode.id}
            testID={`lesion-episode-card-${episode.id}`}
            style={[
              styles.card,
              theme.shadows.sm,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.borderSubtle,
                borderLeftColor: theme.colors.primary,
                borderRadius: theme.radii.md,
                padding: theme.spacing.md,
                marginBottom: theme.spacing.md,
              },
            ]}
          >
            <Pressable
              testID={`lesion-episode-open-${episode.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Mở chi tiết vị trí cho ${episode.name}`}
              onPress={() => handleOpenLocations(episode.id)}
            >
              <Text
                style={[
                  styles.cardTitle,
                  { color: theme.colors.text, fontSize: theme.typography.title },
                ]}
              >
                {episode.name}
              </Text>
              <Text
                style={[
                  styles.cardMeta,
                  {
                    color: theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                  },
                ]}
              >
                {`Khởi phát: ${episode.occurred_at}`}
              </Text>

              {episode.context_tags.length > 0 ? (
                <View style={[styles.tagsRow, { gap: theme.spacing.xs }]}>
                  {episode.context_tags.map(tag => (
                    <View
                      key={tag}
                      style={[
                        styles.tagChip,
                        {
                          backgroundColor: theme.colors.surfaceSubtle,
                          borderColor: theme.colors.borderSubtle,
                          borderRadius: theme.radii.pill,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.tagText,
                          {
                            color: theme.colors.text,
                            fontSize: theme.typography.caption,
                          },
                        ]}
                      >
                        {tag}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {episode.medication_name ? (
                <Text
                  style={[
                    styles.cardMeta,
                    {
                      color: theme.colors.text,
                      fontSize: theme.typography.caption,
                    },
                  ]}
                >
                  {`Thuốc: ${episode.medication_name}${
                    episode.medication_taken_ago !== null &&
                    episode.medication_taken_ago !== undefined
                      ? ` (${episode.medication_taken_ago} ${
                          episode.medication_unit === 'day' ? 'ngày' : 'giờ'
                        } trước)`
                      : ''
                  }`}
                </Text>
              ) : null}
            </Pressable>

            <View style={[styles.cardActions, { gap: theme.spacing.sm }]}>
              <Pressable
                testID={`lesion-episode-locations-btn-${episode.id}`}
                accessibilityRole="button"
                accessibilityLabel={`Xem vị trí ${episode.name}`}
                onPress={() => handleOpenLocations(episode.id)}
                style={[
                  styles.smallBtn,
                  {
                    borderColor: theme.colors.primary,
                    borderRadius: theme.radii.sm,
                  },
                ]}
              >
                <Text
                  style={[styles.smallBtnText, { color: theme.colors.primary }]}
                >
                  Vị trí & Ảnh
                </Text>
              </Pressable>

              {canMutate ? (
                <>
                  <Pressable
                    testID={`lesion-episode-edit-${episode.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Sửa ${episode.name}`}
                    onPress={() => handleEditEpisode(episode.id)}
                    style={[
                      styles.smallBtn,
                      {
                        borderColor: theme.colors.border,
                        borderRadius: theme.radii.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[styles.smallBtnText, { color: theme.colors.text }]}
                    >
                      Sửa
                    </Text>
                  </Pressable>
                  <Pressable
                    testID={`lesion-episode-delete-${episode.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ${episode.name}`}
                    onPress={() => deleteMutation.mutate(episode.id)}
                    style={[
                      styles.smallBtn,
                      {
                        borderColor: theme.colors.danger,
                        borderRadius: theme.radii.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.smallBtnText,
                        { color: theme.colors.danger },
                      ]}
                    >
                      Xóa
                    </Text>
                  </Pressable>
                </>
              ) : null}
            </View>
          </View>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  recordPill: {
    alignSelf: 'flex-start',
    borderWidth: 1,
  },
  subtitle: {
    fontWeight: '500',
  },
  card: {
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  cardTitle: {
    fontWeight: '700',
    marginBottom: 4,
  },
  cardMeta: {
    marginBottom: 6,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  tagChip: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: {
    fontWeight: '500',
  },
  cardActions: {
    flexDirection: 'row',
    marginTop: 8,
  },
  smallBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  smallBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
