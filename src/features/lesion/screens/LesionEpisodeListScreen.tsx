import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LesionEpisode } from '../../../contracts/lesion.contract';
import { isMockEnabled } from '../../../core/config/mockConfig';
import type { LesionStackParamList } from '../../../core/navigation/routeTypes';
import { useNetworkStatus } from '../../../core/storage/QueryPersistProvider';
import { useTheme } from '../../../core/theme/ThemeProvider';
import {
  AlertBox,
  ErrorBanner,
  LargeButton,
  ScreenContainer,
  SectionHeader,
  StateView,
  StatusBadge,
  WarmCard,
} from '../../../core/ui';
import { getMockMedicalRecordStatus } from '../api/lesionMock';
import { patientRecordRepository } from '../../medical-record/api/patientRecordRepository';
import { checkUas7Eligibility } from '../../uas7/api/uas7Repository';
import {
  deleteLesionEpisode,
  isCompletedMedicalRecordError,
  isNoActiveMedicalRecordError,
  LESION_QUERY_KEYS,
  listLesionEpisodes,
} from '../api/lesionRepository';

const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

function formatEpisodeOccurredAt(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return trimmed;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) {
    return trimmed;
  }
  const vnDate = new Date(date.getTime() + VIETNAM_OFFSET_MS);
  const dd = String(vnDate.getUTCDate()).padStart(2, '0');
  const mm = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = vnDate.getUTCFullYear();
  const hh = String(vnDate.getUTCHours()).padStart(2, '0');
  const min = String(vnDate.getUTCMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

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

  const explicitMedicalRecordId =
    route?.params?.medicalRecordId ?? propMedicalRecordId;
  const shouldResolveLiveRecordId =
    !explicitMedicalRecordId && !isMockEnabled('lesion');

  const eligibilityQuery = useQuery({
    queryKey: ['lesion', 'active-record-id'],
    queryFn: async (): Promise<string | null> => {
      try {
        const eligibility = await checkUas7Eligibility();
        if (
          eligibility?.active_record_id != null &&
          String(eligibility.active_record_id).trim().length > 0
        ) {
          return String(eligibility.active_record_id).trim();
        }
      } catch {
        // Fall back to patient medical records (covers active CAP records too).
      }
      const page = await patientRecordRepository.getMyMedicalRecords();
      const activePriority = ['in_progress', 'pending', 'draft'];
      for (const status of activePriority) {
        const match = page.items.find(item => item.status === status);
        if (match?.id) {
          return String(match.id).trim();
        }
      }
      return null;
    },
    enabled: shouldResolveLiveRecordId,
  });

  const resolvedLiveRecordId = eligibilityQuery.data?.trim() ?? '';

  const medicalRecordId =
    explicitMedicalRecordId ??
    (isMockEnabled('lesion') ? 'mr-active-001' : resolvedLiveRecordId);

  const [mutationError, setMutationError] = useState<string | null>(null);
  const [lockedByServer, setLockedByServer] = useState(false);

  const episodesQuery = useQuery({
    queryKey: LESION_QUERY_KEYS.episodes({
      medical_record_id: medicalRecordId,
    }),
    queryFn: () => listLesionEpisodes({ medical_record_id: medicalRecordId }),
    enabled: Boolean(medicalRecordId),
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
      const message =
        error instanceof Error && error.message.trim().length > 0
          ? error.message
          : 'Không thể xóa đợt bùng phát. Vui lòng thử lại.';
      setMutationError(message);
    },
  });

  const hasNoActiveRecord =
    (shouldResolveLiveRecordId &&
      !eligibilityQuery.isLoading &&
      !medicalRecordId) ||
    (episodesQuery.isError &&
      isNoActiveMedicalRecordError(episodesQuery.error));

  const isMockCompleted =
    isMockEnabled('lesion') &&
    getMockMedicalRecordStatus(medicalRecordId) === 'completed';

  const isCompletedLocked =
    Boolean(propIsRecordCompleted) ||
    isMockCompleted ||
    lockedByServer ||
    (episodesQuery.isError &&
      isCompletedMedicalRecordError(episodesQuery.error));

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
      <View style={[styles.topMetaRow, { marginBottom: theme.spacing.md }]}>
        <StatusBadge
          tone="teal"
          label={
            medicalRecordId
              ? `Hồ sơ: ${medicalRecordId}`
              : eligibilityQuery.isLoading
              ? 'Đang tải hồ sơ...'
              : 'Chưa có hồ sơ hoạt động'
          }
        />
      </View>

      {hasNoActiveRecord ? (
        <AlertBox
          testID="lesion-no-active-record-banner"
          tone="danger"
          message="Bạn chưa có hồ sơ bệnh án đang hoạt động. Vui lòng tạo hồ sơ trước khi ghi nhận tổn thương."
          style={{ marginBottom: theme.spacing.md }}
        />
      ) : null}

      {isCompletedLocked ? (
        <AlertBox
          testID="lesion-completed-lock-banner"
          tone="warn"
          message="Hồ sơ bệnh án đã hoàn tất. Chế độ chỉ đọc — không thể tạo mới hoặc chỉnh sửa đợt bùng phát."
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

      <SectionHeader
        title="Các đợt bùng phát"
        rightAccessory={
          <StatusBadge label={`${episodes.length} đợt`} tone="neutral" />
        }
        style={{ marginBottom: theme.spacing.sm }}
      />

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
          <WarmCard
            key={episode.id}
            testID={`lesion-episode-card-${episode.id}`}
            accentColor={theme.colors.primary}
            style={{ marginBottom: theme.spacing.md }}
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
                  {
                    color: theme.colors.text,
                    fontSize: theme.typography.label,
                    fontFamily: theme.typography.fontFamily.bold,
                  },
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
                    fontFamily: theme.typography.fontFamily.regular,
                  },
                ]}
              >
                {`Khởi phát: ${formatEpisodeOccurredAt(episode.occurred_at)}`}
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
                          borderColor: theme.colors.border,
                          borderRadius: theme.radii.pill,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.tagText,
                          {
                            color: theme.colors.textSecondary,
                            fontSize: theme.typography.small,
                            fontFamily: theme.typography.fontFamily.medium,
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
                      fontFamily: theme.typography.fontFamily.medium,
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
                    style={({ pressed }) => [
                      styles.smallBtn,
                      {
                        minHeight: theme.touchTarget.min,
                        borderColor: theme.colors.border,
                        backgroundColor: theme.colors.surface,
                        borderRadius: theme.radii.sm,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.smallBtnText,
                        {
                          color: theme.colors.text,
                          fontFamily: theme.typography.fontFamily.bold,
                        },
                      ]}
                    >
                      Sửa
                    </Text>
                  </Pressable>
                  <Pressable
                    testID={`lesion-episode-delete-${episode.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Xóa ${episode.name}`}
                    onPress={() => deleteMutation.mutate(episode.id)}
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
                </>
              ) : null}
            </View>
          </WarmCard>
        ))
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
