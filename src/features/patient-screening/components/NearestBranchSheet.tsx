import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import type { BranchSummary } from '../../../contracts/profile.contract';
import { useTheme, type ThemeTokens } from '../../../core/theme/ThemeProvider';
import {
  AppIcon,
  BottomSheetModal,
  ErrorBanner,
  LargeButton,
  WarmCard,
} from '../../../core/ui';
import { listBranches } from '../../profile/api/profileRepository';
import {
  buildGoogleMapsSearchUrl,
  DEFAULT_NEAREST_FACILITY_QUERY,
  openSafeMapUrl,
} from '../utils/safeMapUrl';

export interface NearestBranchSheetProps {
  visible: boolean;
  onClose: () => void;
  testID?: string;
}

export function NearestBranchSheet({
  visible,
  onClose,
  testID = 'nearest-branch-sheet',
}: NearestBranchSheetProps): React.JSX.Element {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [branches, setBranches] = useState<BranchSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  const requestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const fetchBranches = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setLoadError(null);

    try {
      const items = await listBranches();
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      setBranches(items.filter(branch => branch.isActive !== false));
    } catch {
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return;
      }
      setBranches([]);
      setLoadError(
        'Không thể tải danh sách cơ sở y tế lúc này. Bạn vẫn có thể mở bản đồ để tìm cơ sở y tế gần nhất.',
      );
    } finally {
      if (isMountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!visible) {
      setMapError(null);
      return;
    }
    fetchBranches();
  }, [fetchBranches, visible]);

  const handleOpenMap = useCallback(async (query: string) => {
    setMapError(null);
    const result = await openSafeMapUrl(buildGoogleMapsSearchUrl(query));
    if (!result.opened && isMountedRef.current) {
      setMapError(
        result.errorMessage ?? 'Không thể mở ứng dụng bản đồ trên thiết bị.',
      );
    }
  }, []);

  const handleOpenNearestFacility = useCallback(() => {
    handleOpenMap(DEFAULT_NEAREST_FACILITY_QUERY);
  }, [handleOpenMap]);

  const footerContent = (
    <LargeButton
      testID="nearest-branch-search-map-button"
      label="Tìm cơ sở y tế gần nhất trên bản đồ"
      variant="primary"
      onPress={handleOpenNearestFacility}
    />
  );

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      title="Cơ sở y tế gần nhất"
      subtitle="Danh sách cơ sở thuộc hệ thống hoặc mở bản đồ tìm nhanh."
      footer={footerContent}
      testID={testID}
    >
      <View style={styles.content}>
        {mapError ? (
          <ErrorBanner
            testID="nearest-branch-map-error"
            title="Không mở được bản đồ"
            message={mapError}
          />
        ) : null}

        {loading ? (
          <View
            testID="nearest-branch-loading"
            style={styles.loadingContainer}
          >
            <ActivityIndicator size="small" color={theme.colors.primary} />
            <Text style={styles.loadingText}>
              Đang tải danh sách cơ sở y tế...
            </Text>
          </View>
        ) : loadError ? (
          <ErrorBanner
            testID="nearest-branch-load-error"
            title="Chưa tải được danh sách cơ sở"
            message={loadError}
            onRetry={() => {
              fetchBranches();
            }}
            retryLabel="Thử tải lại"
          />
        ) : branches.length === 0 ? (
          <WarmCard
            testID="nearest-branch-empty"
            variant="subtle"
            style={styles.emptyCard}
          >
            <AppIcon name="inbox" size={20} color={theme.colors.textMuted} />
            <Text style={styles.emptyTitle}>
              Chưa có cơ sở y tế khả dụng
            </Text>
            <Text style={styles.emptyBody}>
              Bạn vẫn có thể nhấn nút bên dưới để tìm cơ sở y tế gần nhất trên
              bản đồ.
            </Text>
          </WarmCard>
        ) : (
          <View style={styles.branchList}>
            {branches.map(branch => {
              const addressText = branch.address?.trim();
              const phoneText = branch.phoneNumber?.trim();
              const mapQuery = addressText || branch.branchName;

              return (
                <WarmCard
                  key={String(branch.branchId)}
                  testID={`nearest-branch-item-${branch.branchId}`}
                  variant="default"
                  style={styles.branchCard}
                >
                  <View style={styles.branchHeader}>
                    <View style={styles.branchIconWrap}>
                      <AppIcon
                        name="home"
                        size={18}
                        color={theme.colors.primary}
                      />
                    </View>
                    <View style={styles.branchInfo}>
                      <Text style={styles.branchName}>{branch.branchName}</Text>
                      <Text style={styles.branchAddress}>
                        {addressText || 'Đang cập nhật địa chỉ'}
                      </Text>
                      {phoneText ? (
                        <Text style={styles.branchPhone}>
                          Điện thoại: {phoneText}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <LargeButton
                    testID={`nearest-branch-open-map-${branch.branchId}`}
                    label="Mở bản đồ"
                    variant="outline"
                    size="compact"
                    onPress={() => {
                      handleOpenMap(mapQuery);
                    }}
                  />
                </WarmCard>
              );
            })}
          </View>
        )}
      </View>
    </BottomSheetModal>
  );
}

function createStyles(theme: ThemeTokens) {
  return StyleSheet.create({
    content: {
      gap: theme.spacing.md,
      paddingBottom: theme.spacing.sm,
    },
    loadingContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: theme.spacing.lg,
      gap: theme.spacing.sm,
    },
    loadingText: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.regular,
    },
    emptyCard: {
      alignItems: 'center',
      gap: theme.spacing.xs,
      paddingVertical: theme.spacing.lg,
    },
    emptyTitle: {
      color: theme.colors.text,
      fontSize: theme.typography.label,
      lineHeight: theme.typography.lineHeight.label,
      fontFamily: theme.typography.fontFamily.semibold,
      fontWeight: theme.typography.fontWeight.semibold,
      textAlign: 'center',
    },
    emptyBody: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
      textAlign: 'center',
    },
    branchList: {
      gap: theme.spacing.smd,
    },
    branchCard: {
      gap: theme.spacing.smd,
    },
    branchHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: theme.spacing.sm,
    },
    branchIconWrap: {
      width: 34,
      height: 34,
      borderRadius: theme.radii.sm,
      backgroundColor: theme.colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    branchInfo: {
      flex: 1,
      gap: theme.spacing.xxs,
    },
    branchName: {
      color: theme.colors.text,
      fontSize: theme.typography.body,
      lineHeight: theme.typography.lineHeight.body,
      fontFamily: theme.typography.fontFamily.bold,
      fontWeight: theme.typography.fontWeight.bold,
    },
    branchAddress: {
      color: theme.colors.textSecondary,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.regular,
    },
    branchPhone: {
      color: theme.colors.textMuted,
      fontSize: theme.typography.caption,
      lineHeight: theme.typography.lineHeight.caption,
      fontFamily: theme.typography.fontFamily.medium,
      fontWeight: theme.typography.fontWeight.medium,
    },
  });
}
