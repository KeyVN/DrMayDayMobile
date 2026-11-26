import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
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
      strokeWidth: isSelected ? 2.5 : 1.5,
    };
  };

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

  return (
    <View testID={testID} style={[styles.container, style]}>
      <View style={[styles.sideToggleRow, { gap: theme.spacing.sm }]}>
        <Pressable
          testID="bodymap-side-front"
          accessibilityRole="button"
          accessibilityLabel="Xem mặt trước cơ thể"
          accessibilityState={{ selected: side === 'front' }}
          onPress={() => setSide('front')}
          style={[
            styles.sideButton,
            {
              minHeight: theme.touchTarget.min,
              borderRadius: theme.radii.md,
              borderColor:
                side === 'front' ? theme.colors.primary : theme.colors.border,
              backgroundColor:
                side === 'front'
                  ? theme.colors.primary
                  : theme.colors.surface,
            },
          ]}
        >
          <Text
            style={[
              styles.sideButtonText,
              {
                color:
                  side === 'front'
                    ? theme.colors.onPrimary
                    : theme.colors.text,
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
            styles.sideButton,
            {
              minHeight: theme.touchTarget.min,
              borderRadius: theme.radii.md,
              borderColor:
                side === 'back' ? theme.colors.primary : theme.colors.border,
              backgroundColor:
                side === 'back' ? theme.colors.primary : theme.colors.surface,
            },
          ]}
        >
          <Text
            style={[
              styles.sideButtonText,
              {
                color:
                  side === 'back'
                    ? theme.colors.onPrimary
                    : theme.colors.text,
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
          {
            backgroundColor: theme.colors.background,
            borderColor: theme.colors.border,
            borderRadius: theme.radii.lg,
          },
        ]}
      >
        <Svg
          width={220}
          height={290}
          viewBox="0 0 220 290"
          testID={`bodymap-canvas-${side}`}
        >
          <G>
            {/* Head */}
            <Circle cx={110} cy={32} r={20} {...renderPartProps('head')} />
            {/* Neck */}
            <Rect
              x={98}
              y={54}
              width={24}
              height={16}
              rx={4}
              {...renderPartProps('neck')}
            />

            {/* Torso: Front (Chest + Abdomen) or Back (Upper + Lower Back) */}
            {side === 'front' ? (
              <>
                <Rect
                  x={78}
                  y={72}
                  width={64}
                  height={48}
                  rx={8}
                  {...renderPartProps('chest')}
                />
                <Rect
                  x={82}
                  y={122}
                  width={56}
                  height={46}
                  rx={8}
                  {...renderPartProps('abdomen')}
                />
              </>
            ) : (
              <>
                <Rect
                  x={78}
                  y={72}
                  width={64}
                  height={48}
                  rx={8}
                  {...renderPartProps('upper_back')}
                />
                <Rect
                  x={82}
                  y={122}
                  width={56}
                  height={46}
                  rx={8}
                  {...renderPartProps('lower_back')}
                />
              </>
            )}

            {/* Arms */}
            <Path
              d="M44 76 L74 76 L70 156 L40 156 Z"
              {...renderPartProps('left_arm')}
            />
            <Path
              d="M146 76 L176 76 L180 156 L150 156 Z"
              {...renderPartProps('right_arm')}
            />

            {/* Legs */}
            <Rect
              x={80}
              y={172}
              width={26}
              height={104}
              rx={8}
              {...renderPartProps('left_leg')}
            />
            <Rect
              x={114}
              y={172}
              width={26}
              height={104}
              rx={8}
              {...renderPartProps('right_leg')}
            />
          </G>
        </Svg>
      </View>

      <Text
        testID="bodymap-selected-summary"
        style={[
          styles.summaryText,
          {
            color: theme.colors.text,
            fontSize: theme.typography.label,
            marginTop: theme.spacing.sm,
          },
        ]}
      >
        {selectedBodyPart
          ? `Vị trí đã chọn: ${getBodyPartLabel(selectedBodyPart)}`
          : 'Chạm lên sơ đồ hoặc chọn nhanh vùng tổn thương'}
      </Text>

      <View style={[styles.chipsContainer, { gap: theme.spacing.xs }]}>
        {BODY_PARTS.map(part => {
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
                  borderRadius: 999,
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
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  sideToggleRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  sideButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  sideButtonText: {
    fontWeight: '700',
    fontSize: 15,
  },
  svgWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingVertical: 12,
  },
  summaryText: {
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 10,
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
