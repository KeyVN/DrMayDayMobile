import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { useTheme } from '../../../core/theme/ThemeProvider';

export type BodyMapSide = 'front' | 'back';

export interface BodyPartDefinition {
  id: string;
  label: string;
  sides: readonly BodyMapSide[];
}

export const BODY_PARTS: readonly BodyPartDefinition[] = [
  { id: 'head', label: 'Đầu / Mặt', sides: ['front', 'back'] },
  { id: 'neck', label: 'Cổ', sides: ['front', 'back'] },
  { id: 'chest', label: 'Ngực', sides: ['front'] },
  { id: 'abdomen', label: 'Bụng', sides: ['front'] },
  { id: 'upper_back', label: 'Lưng trên', sides: ['back'] },
  { id: 'lower_back', label: 'Thắt lưng', sides: ['back'] },
  { id: 'left_arm', label: 'Tay trái', sides: ['front', 'back'] },
  { id: 'right_arm', label: 'Tay phải', sides: ['front', 'back'] },
  { id: 'left_leg', label: 'Chân trái', sides: ['front', 'back'] },
  { id: 'right_leg', label: 'Chân phải', sides: ['front', 'back'] },
] as const;

interface ChipGroup {
  title: string;
  sideHint?: BodyMapSide;
  partIds: readonly string[];
}

const CHIP_GROUPS: readonly ChipGroup[] = [
  {
    title: 'Mặt trước',
    sideHint: 'front',
    partIds: ['chest', 'abdomen'],
  },
  {
    title: 'Mặt sau',
    sideHint: 'back',
    partIds: ['upper_back', 'lower_back'],
  },
  {
    title: 'Đầu, Cổ & Tứ chi (Cả 2 mặt)',
    partIds: ['head', 'neck', 'left_arm', 'right_arm', 'left_leg', 'right_leg'],
  },
];

export function getBodyPartLabel(bodyPartId: string): string {
  return BODY_PARTS.find(part => part.id === bodyPartId)?.label ?? bodyPartId;
}

export interface BodyMapSvgProps {
  selectedBodyPart: string | null;
  onSelectBodyPart: (bodyPartId: string) => void;
  disabled?: boolean;
  initialSide?: BodyMapSide;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Interactive Front/Back SVG Body Map with two-way sync to `BODY_PARTS` quick-select chips.
 * Every SVG region and chip carries explicit `accessibilityLabel` and `accessibilityRole` per ADR-0003.
 */
export function BodyMapSvg({
  selectedBodyPart,
  onSelectBodyPart,
  disabled = false,
  initialSide = 'front',
  testID = 'body-map-svg',
  style,
}: BodyMapSvgProps): React.JSX.Element {
  const theme = useTheme();
  const [side, setSide] = useState<BodyMapSide>(initialSide);

  const handleSelect = (part: BodyPartDefinition) => {
    if (disabled) {
      return;
    }
    if (!part.sides.includes(side)) {
      setSide(part.sides[0]);
    }
    onSelectBodyPart(part.id);
  };

  const getRegionColors = (partId: string) => {
    const isSelected = selectedBodyPart === partId;
    return {
      fill: isSelected ? theme.colors.primary : theme.colors.surface,
      stroke: isSelected ? theme.colors.primary : theme.colors.border,
      strokeWidth: isSelected ? 2 : 1.5,
    };
  };

  const getGuideColor = (partId: string) =>
    selectedBodyPart === partId
      ? theme.colors.primaryBorder
      : theme.colors.borderSubtle;

  const renderPartProps = (partId: string) => {
    const part = BODY_PARTS.find(p => p.id === partId)!;
    const isSelected = selectedBodyPart === partId;
    const colors = getRegionColors(partId);
    return {
      ...colors,
      testID: `bodymap-region-${part.id}`,
      accessible: true,
      accessibilityRole: 'button' as const,
      accessibilityLabel: `Vùng cơ thể: ${part.label}`,
      accessibilityState: { selected: isSelected, disabled },
      onPress: () => handleSelect(part),
    };
  };

  const viewerLeftArmId = side === 'front' ? 'right_arm' : 'left_arm';
  const viewerRightArmId = side === 'front' ? 'left_arm' : 'right_arm';
  const viewerLeftLegId = side === 'front' ? 'right_leg' : 'left_leg';
  const viewerRightLegId = side === 'front' ? 'left_leg' : 'right_leg';
  const leftAnatomicalLabel = side === 'front' ? 'Phải' : 'Trái';
  const rightAnatomicalLabel = side === 'front' ? 'Trái' : 'Phải';

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View
        style={[
          styles.sideSegmentedTray,
          {
            backgroundColor: theme.colors.surfaceSubtle,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.md,
            padding: theme.spacing.xs,
            gap: theme.spacing.xs,
          },
        ]}
      >
        <Pressable
          testID="bodymap-side-front"
          accessibilityRole="button"
          accessibilityLabel="Xem mặt trước cơ thể"
          accessibilityState={{ selected: side === 'front' }}
          onPress={() => setSide('front')}
          style={[
            styles.sideSegmentButton,
            side === 'front' ? theme.shadows.sm : theme.shadows.none,
            { borderRadius: theme.radii.sm },
            side === 'front'
              ? { backgroundColor: theme.colors.surface }
              : styles.transparentBg,
          ]}
        >
          <Text
            style={[
              side === 'front'
                ? styles.sideSegmentTextActive
                : styles.sideSegmentText,
              {
                color:
                  side === 'front'
                    ? theme.colors.primary
                    : theme.colors.textMuted,
                fontSize: theme.typography.label,
              },
            ]}
          >
            Mặt trước
          </Text>
        </Pressable>

        <Pressable
          testID="bodymap-side-back"
          accessibilityRole="button"
          accessibilityLabel="Xem mặt sau cơ thể"
          accessibilityState={{ selected: side === 'back' }}
          onPress={() => setSide('back')}
          style={[
            styles.sideSegmentButton,
            side === 'back' ? theme.shadows.sm : theme.shadows.none,
            { borderRadius: theme.radii.sm },
            side === 'back'
              ? { backgroundColor: theme.colors.surface }
              : styles.transparentBg,
          ]}
        >
          <Text
            style={[
              side === 'back'
                ? styles.sideSegmentTextActive
                : styles.sideSegmentText,
              {
                color:
                  side === 'back'
                    ? theme.colors.primary
                    : theme.colors.textMuted,
                fontSize: theme.typography.label,
              },
            ]}
          >
            Mặt sau
          </Text>
        </Pressable>
      </View>

      <View
        style={[
          styles.svgWrapper,
          theme.shadows.sm,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.borderSubtle,
            borderRadius: theme.radii.lg,
          },
        ]}
      >
        <View
          style={[
            styles.orientationRow,
            { paddingHorizontal: theme.spacing.md },
          ]}
        >
          <View
            style={[
              styles.orientationBadge,
              {
                backgroundColor: theme.colors.surfaceSubtle,
                borderRadius: theme.radii.pill,
              },
            ]}
          >
            <Text
              style={[
                styles.orientationText,
                {
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.caption,
                },
              ]}
            >
              {leftAnatomicalLabel}
            </Text>
          </View>
          <View
            style={[
              styles.orientationBadge,
              {
                backgroundColor: theme.colors.surfaceSubtle,
                borderRadius: theme.radii.pill,
              },
            ]}
          >
            <Text
              style={[
                styles.orientationText,
                {
                  color: theme.colors.textSecondary,
                  fontSize: theme.typography.caption,
                },
              ]}
            >
              {rightAnatomicalLabel}
            </Text>
          </View>
        </View>

        <Svg
          width={230}
          height={316}
          viewBox="0 0 240 330"
          testID={`bodymap-canvas-${side}`}
        >
          <G>
            {/* Head */}
            <Path
              d="M103 28 C103 13 137 13 137 28 C138 41 133 52 120 53 C107 52 102 41 103 28 Z"
              {...renderPartProps('head')}
            />
            <G pointerEvents="none">
              <Path
                d="M102 27 C98 28 98 37 103 38"
                fill="none"
                stroke={getGuideColor('head')}
                strokeWidth={1.2}
              />
              <Path
                d="M138 27 C142 28 142 37 137 38"
                fill="none"
                stroke={getGuideColor('head')}
                strokeWidth={1.2}
              />
            </G>

            {/* Neck */}
            <Path
              d="M109 52 C115 55 125 55 131 52 L134 66 C125 70 115 70 106 66 Z"
              {...renderPartProps('neck')}
            />

            {/* Torso: Front (Chest + Abdomen) or Back (Upper + Lower Back) */}
            {side === 'front' ? (
              <>
                <Path
                  d="M105 66 C95 68 82 72 76 80 L82 128 L158 128 L164 80 C158 72 145 68 135 66 C126 70 114 70 105 66 Z"
                  {...renderPartProps('chest')}
                />
                <G pointerEvents="none">
                  <Path
                    d="M94 79 Q120 87 146 79"
                    fill="none"
                    stroke={getGuideColor('chest')}
                    strokeWidth={1.2}
                  />
                  <Path
                    d="M88 106 Q104 114 118 108"
                    fill="none"
                    stroke={getGuideColor('chest')}
                    strokeWidth={1.2}
                  />
                  <Path
                    d="M152 106 Q136 114 122 108"
                    fill="none"
                    stroke={getGuideColor('chest')}
                    strokeWidth={1.2}
                  />
                </G>

                <Path
                  d="M82 129 L158 129 C156 144 156 154 160 176 C152 183 134 186 120 186 C106 186 88 183 80 176 C84 154 84 144 82 129 Z"
                  {...renderPartProps('abdomen')}
                />
                <G pointerEvents="none">
                  <Path
                    d="M92 146 Q120 150 148 146"
                    fill="none"
                    stroke={getGuideColor('abdomen')}
                    strokeWidth={1.2}
                  />
                  <Circle
                    cx={120}
                    cy={156}
                    r={1.6}
                    fill={getGuideColor('abdomen')}
                  />
                </G>
              </>
            ) : (
              <>
                <Path
                  d="M105 66 C95 68 82 72 76 80 L82 128 L158 128 L164 80 C158 72 145 68 135 66 C126 70 114 70 105 66 Z"
                  {...renderPartProps('upper_back')}
                />
                <G pointerEvents="none">
                  <Path
                    d="M120 72 L120 124"
                    fill="none"
                    stroke={getGuideColor('upper_back')}
                    strokeWidth={1.2}
                  />
                  <Path
                    d="M92 84 Q104 96 98 112"
                    fill="none"
                    stroke={getGuideColor('upper_back')}
                    strokeWidth={1.2}
                  />
                  <Path
                    d="M148 84 Q136 96 142 112"
                    fill="none"
                    stroke={getGuideColor('upper_back')}
                    strokeWidth={1.2}
                  />
                </G>

                <Path
                  d="M82 129 L158 129 C156 144 156 154 160 176 C152 183 134 186 120 186 C106 186 88 183 80 176 C84 154 84 144 82 129 Z"
                  {...renderPartProps('lower_back')}
                />
                <G pointerEvents="none">
                  <Path
                    d="M120 132 L120 174"
                    fill="none"
                    stroke={getGuideColor('lower_back')}
                    strokeWidth={1.2}
                  />
                  <Path
                    d="M94 164 Q120 156 146 164"
                    fill="none"
                    stroke={getGuideColor('lower_back')}
                    strokeWidth={1.2}
                  />
                </G>
              </>
            )}

            {/* Arms */}
            <Path
              d="M74 81 C66 81 60 88 57 102 L49 144 C47 154 44 168 42 178 C41 184 46 188 51 186 C55 184 58 176 60 166 L69 124 C72 112 75 98 78 86 Z"
              {...renderPartProps(viewerLeftArmId)}
            />
            <Path
              d="M166 81 C174 81 180 88 183 102 L191 144 C193 154 196 168 198 178 C199 184 194 188 189 186 C185 184 182 176 180 166 L171 124 C168 112 165 98 162 86 Z"
              {...renderPartProps(viewerRightArmId)}
            />

            {/* Legs */}
            <Path
              d="M81 182 C92 187 106 189 117 188 L114 238 C113 256 111 278 109 298 C109 306 104 312 96 312 C89 312 85 307 87 300 L89 266 C85 248 82 230 81 212 C79 198 79 188 81 182 Z"
              {...renderPartProps(viewerLeftLegId)}
            />
            <Path
              d="M159 182 C148 187 134 189 123 188 L126 238 C127 256 129 278 131 298 C131 306 136 312 144 312 C151 312 155 307 153 300 L151 266 C155 248 158 230 159 212 C161 198 161 188 159 182 Z"
              {...renderPartProps(viewerRightLegId)}
            />
            <G pointerEvents="none">
              <Path
                d="M93 242 Q100 245 107 242"
                fill="none"
                stroke={getGuideColor(viewerLeftLegId)}
                strokeWidth={1.2}
              />
              <Path
                d="M133 242 Q140 245 147 242"
                fill="none"
                stroke={getGuideColor(viewerRightLegId)}
                strokeWidth={1.2}
              />
            </G>
          </G>
        </Svg>
      </View>

      <Text
        testID="bodymap-selected-summary"
        style={[
          styles.summaryText,
          {
            color: selectedBodyPart
              ? theme.colors.primary
              : theme.colors.textSecondary,
            fontSize: theme.typography.label,
            marginTop: theme.spacing.sm,
          },
        ]}
      >
        {selectedBodyPart
          ? `Vị trí đã chọn: ${getBodyPartLabel(selectedBodyPart)}`
          : 'Chạm lên sơ đồ hoặc chọn nhanh vùng tổn thương'}
      </Text>

      <View style={[styles.chipGroupsContainer, { gap: theme.spacing.sm }]}>
        {CHIP_GROUPS.map(group => {
          const isGroupActive = group.sideHint === side;
          return (
            <View key={group.title} style={styles.chipGroup}>
              <Text
                style={[
                  styles.chipGroupTitle,
                  {
                    color: isGroupActive
                      ? theme.colors.primary
                      : theme.colors.textMuted,
                    fontSize: theme.typography.caption,
                    marginBottom: theme.spacing.xs,
                  },
                ]}
              >
                {group.title}
              </Text>
              <View style={[styles.chipsContainer, { gap: theme.spacing.xs }]}>
                {group.partIds.map(partId => {
                  const part = BODY_PARTS.find(p => p.id === partId)!;
                  const isSelected = selectedBodyPart === part.id;
                  return (
                    <Pressable
                      key={part.id}
                      testID={`bodymap-chip-${part.id}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Chọn nhanh ${part.label}`}
                      accessibilityState={{ selected: isSelected, disabled }}
                      disabled={disabled}
                      onPress={() => handleSelect(part)}
                      style={[
                        styles.chip,
                        {
                          minHeight: theme.touchTarget.min,
                          borderRadius: theme.radii.pill,
                          borderColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.border,
                          backgroundColor: isSelected
                            ? theme.colors.primary
                            : theme.colors.surface,
                          paddingHorizontal: theme.spacing.md,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: isSelected
                              ? theme.colors.onPrimary
                              : theme.colors.text,
                            fontSize: theme.typography.caption,
                          },
                        ]}
                      >
                        {part.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  sideSegmentedTray: {
    flexDirection: 'row',
    borderWidth: 1,
    marginBottom: 12,
  },
  sideSegmentButton: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  transparentBg: {
    backgroundColor: 'transparent',
  },
  sideSegmentText: {
    fontWeight: '500',
  },
  sideSegmentTextActive: {
    fontWeight: '600',
  },
  svgWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingTop: 10,
    paddingBottom: 12,
  },
  orientationRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  orientationBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  orientationText: {
    fontWeight: '600',
  },
  summaryText: {
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
  },
  chipGroupsContainer: {
    width: '100%',
  },
  chipGroup: {
    width: '100%',
  },
  chipGroupTitle: {
    fontWeight: '600',
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  chip: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  chipText: {
    fontWeight: '600',
  },
});
