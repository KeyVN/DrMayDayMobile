import React from 'react';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeProvider';

export type AppIconName =
  | 'file-text'
  | 'activity'
  | 'scan'
  | 'bell'
  | 'user'
  | 'stethoscope'
  | 'alert-circle'
  | 'wifi-off'
  | 'check-circle'
  | 'chevron-right'
  | 'chevron-left'
  | 'eye'
  | 'eye-off'
  | 'camera'
  | 'image'
  | 'calendar'
  | 'filter'
  | 'inbox'
  | 'home'
  | 'users'
  | 'clock'
  | 'plus'
  | 'search'
  | 'edit'
  | 'check'
  | 'more-vertical'
  | 'shield-alert'
  | 'pen-tool'
  | 'layers'
  | 'menu';

export interface AppIconProps {
  name: AppIconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  accessible?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

function renderIconPaths(name: AppIconName): React.ReactNode {
  switch (name) {
    case 'file-text':
      return (
        <>
          <Path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <Polyline points="14 2 14 8 20 8" />
          <Line x1="16" y1="13" x2="8" y2="13" />
          <Line x1="16" y1="17" x2="8" y2="17" />
          <Line x1="10" y1="9" x2="8" y2="9" />
        </>
      );
    case 'activity':
      return <Polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />;
    case 'scan':
      return (
        <>
          <Path d="M3 7V5a2 2 0 0 1 2-2h2" />
          <Path d="M17 3h2a2 2 0 0 1 2 2v2" />
          <Path d="M21 17v2a2 2 0 0 1-2 2h-2" />
          <Path d="M7 21H5a2 2 0 0 1-2-2v-2" />
          <Circle cx="12" cy="12" r="3" />
        </>
      );
    case 'bell':
      return (
        <>
          <Path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <Path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </>
      );
    case 'user':
      return (
        <>
          <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <Circle cx="12" cy="7" r="4" />
        </>
      );
    case 'stethoscope':
      return (
        <>
          <Path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
          <Path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
          <Circle cx="20" cy="10" r="2" />
        </>
      );
    case 'alert-circle':
      return (
        <>
          <Circle cx="12" cy="12" r="10" />
          <Line x1="12" y1="8" x2="12" y2="12" />
          <Line x1="12" y1="16" x2="12.01" y2="16" />
        </>
      );
    case 'wifi-off':
      return (
        <>
          <Line x1="2" y1="2" x2="22" y2="22" />
          <Path d="M8.5 16.5a5 5 0 0 1 7 0" />
          <Path d="M2 8.82a15 15 0 0 1 4.17-2.65" />
          <Path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76" />
          <Path d="M16.85 11.25a10 10 0 0 1 2.22 1.68" />
          <Path d="M5 13a10 10 0 0 1 5.24-2.76" />
          <Line x1="12" y1="20" x2="12.01" y2="20" />
        </>
      );
    case 'check-circle':
      return (
        <>
          <Path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
          <Polyline points="22 4 12 14.01 9 11.01" />
        </>
      );
    case 'chevron-right':
      return <Polyline points="9 18 15 12 9 6" />;
    case 'chevron-left':
      return <Polyline points="15 18 9 12 15 6" />;
    case 'eye':
      return (
        <>
          <Path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <Circle cx="12" cy="12" r="3" />
        </>
      );
    case 'eye-off':
      return (
        <>
          <Path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <Path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <Path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
          <Line x1="1" y1="1" x2="23" y2="23" />
        </>
      );
    case 'camera':
      return (
        <>
          <Path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
          <Circle cx="12" cy="13" r="4" />
        </>
      );
    case 'image':
      return (
        <>
          <Rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <Circle cx="8.5" cy="8.5" r="1.5" />
          <Polyline points="21 15 16 10 5 21" />
        </>
      );
    case 'calendar':
      return (
        <>
          <Rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <Line x1="16" y1="2" x2="16" y2="6" />
          <Line x1="8" y1="2" x2="8" y2="6" />
          <Line x1="3" y1="10" x2="21" y2="10" />
        </>
      );
    case 'filter':
      return <Path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />;
    case 'inbox':
      return (
        <>
          <Polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
          <Path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
        </>
      );
    case 'home':
      return (
        <>
          <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <Polyline points="9 22 9 12 15 12 15 22" />
        </>
      );
    case 'users':
      return (
        <>
          <Path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <Circle cx="9" cy="7" r="4" />
          <Path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <Path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </>
      );
    case 'clock':
      return (
        <>
          <Circle cx="12" cy="12" r="10" />
          <Polyline points="12 6 12 12 16 14" />
        </>
      );
    case 'plus':
      return (
        <>
          <Line x1="12" y1="5" x2="12" y2="19" />
          <Line x1="5" y1="12" x2="19" y2="12" />
        </>
      );
    case 'search':
      return (
        <>
          <Circle cx="11" cy="11" r="8" />
          <Line x1="21" y1="21" x2="16.65" y2="16.65" />
        </>
      );
    case 'edit':
      return (
        <>
          <Path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
          <Path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
        </>
      );
    case 'check':
      return <Polyline points="20 6 9 17 4 12" />;
    case 'more-vertical':
      return (
        <>
          <Circle cx="12" cy="12" r="1" />
          <Circle cx="12" cy="5" r="1" />
          <Circle cx="12" cy="19" r="1" />
        </>
      );
    case 'shield-alert':
      return (
        <>
          <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <Line x1="12" y1="8" x2="12" y2="12" />
          <Line x1="12" y1="16" x2="12.01" y2="16" />
        </>
      );
    case 'pen-tool':
      return (
        <>
          <Path d="M12 19l7-7 3 3-7 7-3-3z" />
          <Path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
          <Path d="M2 2l7.586 7.586" />
          <Circle cx="11" cy="11" r="2" />
        </>
      );
    case 'layers':
      return (
        <>
          <Path d="M12 2L2 7l10 5 10-5-10-5z" />
          <Polyline points="2 17 12 22 22 17" />
          <Polyline points="2 12 12 17 22 12" />
        </>
      );
    case 'menu':
      return (
        <>
          <Line x1="3" y1="12" x2="21" y2="12" />
          <Line x1="3" y1="6" x2="21" y2="6" />
          <Line x1="3" y1="18" x2="21" y2="18" />
        </>
      );
  }
}

/**
 * Unified 1.5px-stroke vector icon component built on `react-native-svg`.
 * Defaults to decorative accessibility hiding unless explicitly labeled.
 */
export function AppIcon({
  name,
  size,
  color,
  strokeWidth,
  accessible = false,
  accessibilityLabel,
  testID,
}: AppIconProps): React.JSX.Element {
  const theme = useTheme();
  const resolvedSize = size ?? theme.icon.md;
  const resolvedColor = color ?? theme.colors.textMuted;
  const resolvedStrokeWidth = strokeWidth ?? theme.icon.strokeWidth;

  return (
    <Svg
      testID={testID}
      width={resolvedSize}
      height={resolvedSize}
      viewBox="0 0 24 24"
      fill="none"
      stroke={resolvedColor}
      strokeWidth={resolvedStrokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={accessible}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessible ? 'yes' : 'no-hide-descendants'}
    >
      {renderIconPaths(name)}
    </Svg>
  );
}
