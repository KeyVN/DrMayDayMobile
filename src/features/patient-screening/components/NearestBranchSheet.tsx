import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { BranchSummary } from '../../../contracts/profile.contract';
import { AppIcon, BottomSheetModal, ErrorBanner } from '../../../core/ui';
import { listBranches } from '../../profile/api/profileRepository';
import {
  buildGoogleMapsSearchUrl,
  DEFAULT_NEAREST_FACILITY_QUERY,
  openSafeMapUrl,
} from '../utils/safeMapUrl';
import { SLIDE_COLORS, SLIDE_METRICS, SLIDE_TYPOGRAPHY } from '../ui';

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
    <Pressable
      testID="nearest-branch-search-map-button"
      accessibilityRole="button"
      onPress={handleOpenNearestFacility}
      style={({ pressed }) => [
        styles.primaryFooterBtn,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text style={styles.primaryFooterLabel}>
        Tìm cơ sở y tế gần nhất trên bản đồ
      </Text>
    </Pressable>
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
            <ActivityIndicator size="small" color={SLIDE_COLORS.teal} />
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
          <View testID="nearest-branch-empty" style={styles.emptyCard}>
            <AppIcon name="inbox" size={20} color={SLIDE_COLORS.textMuted} />
            <Text style={styles.emptyTitle}>
              Chưa có cơ sở y tế khả dụng
            </Text>
            <Text style={styles.emptyBody}>
              Bạn vẫn có thể nhấn nút bên dưới để tìm cơ sở y tế gần nhất trên
              bản đồ.
            </Text>
          </View>
        ) : (
          <View style={styles.branchList}>
            {branches.map(branch => {
              const addressText = branch.address?.trim();
              const phoneText = branch.phoneNumber?.trim();
              const mapQuery = addressText || branch.branchName;

              return (
                <View
                  key={String(branch.branchId)}
                  testID={`nearest-branch-item-${branch.branchId}`}
                  style={styles.branchCard}
                >
                  <View style={styles.branchHeader}>
                    <View style={styles.branchIconWrap}>
                      <AppIcon name="home" size={18} color={SLIDE_COLORS.teal} />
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

                  <Pressable
                    testID={`nearest-branch-open-map-${branch.branchId}`}
                    accessibilityRole="button"
                    onPress={() => {
                      handleOpenMap(mapQuery);
                    }}
                    style={({ pressed }) => [
                      styles.openMapBtn,
                      pressed ? styles.pressed : null,
                    ]}
                  >
                    <Text style={styles.openMapLabel}>Mở bản đồ</Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </View>
    </BottomSheetModal>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 12,
    paddingBottom: 8,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 8,
  },
  loadingText: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  emptyCard: {
    alignItems: 'center',
    backgroundColor: SLIDE_COLORS.sand,
    borderRadius: SLIDE_METRICS.radiusCard,
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 20,
  },
  emptyTitle: {
    color: SLIDE_COLORS.text,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
    textAlign: 'center',
  },
  emptyBody: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
    textAlign: 'center',
  },
  branchList: {
    gap: 10,
  },
  branchCard: {
    backgroundColor: SLIDE_COLORS.surface,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.border,
    borderRadius: SLIDE_METRICS.radiusCard,
    padding: 14,
    gap: 12,
  },
  branchHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  branchIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: SLIDE_COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  branchInfo: {
    flex: 1,
    gap: 2,
  },
  branchName: {
    color: SLIDE_COLORS.text,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  branchAddress: {
    color: SLIDE_COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.regular,
  },
  branchPhone: {
    color: SLIDE_COLORS.textMuted,
    fontSize: 13,
    lineHeight: 19,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.medium,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.medium,
  },
  openMapBtn: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: SLIDE_METRICS.defaultBorderWidth,
    borderColor: SLIDE_COLORS.tealBorder,
    backgroundColor: SLIDE_COLORS.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  openMapLabel: {
    color: SLIDE_COLORS.tealDark,
    fontSize: 14,
    lineHeight: 20,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.semibold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.semibold,
  },
  primaryFooterBtn: {
    minHeight: SLIDE_METRICS.touchMin,
    borderRadius: SLIDE_METRICS.radiusButton,
    backgroundColor: SLIDE_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryFooterLabel: {
    color: SLIDE_COLORS.onSolid,
    fontSize: SLIDE_TYPOGRAPHY.button.fontSize,
    lineHeight: SLIDE_TYPOGRAPHY.button.lineHeight,
    fontFamily: SLIDE_TYPOGRAPHY.fontFamily.bold,
    fontWeight: SLIDE_TYPOGRAPHY.fontWeight.bold,
  },
  pressed: {
    opacity: 0.85,
  },
});
