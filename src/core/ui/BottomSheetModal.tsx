import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Warm Paper V3 bottom sheet modal with grabber handle and backdrop dismiss.
 */
export function BottomSheetModal({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
  testID = 'bottom-sheet',
  style,
}: BottomSheetModalProps): React.JSX.Element | null {
  const theme = useTheme();

  if (!visible) {
    return null;
  }

  return (
    <Modal
      testID={testID}
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          testID={`${testID}-backdrop`}
          accessibilityRole="button"
          accessibilityLabel="Đóng cửa sổ"
          onPress={onClose}
          style={[styles.backdrop, { backgroundColor: theme.colors.scrim }]}
        />
        <View
          testID={`${testID}-sheet`}
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.background,
              borderTopLeftRadius: theme.radii.hero,
              borderTopRightRadius: theme.radii.hero,
            },
            style,
          ]}
        >
          <View
            style={[
              styles.grabber,
              {
                backgroundColor: theme.colors.grabber,
                borderRadius: theme.radii.pill,
              },
            ]}
          />
          {title ? (
            <Text
              style={[
                styles.title,
                subtitle ? styles.titleWithSubtitle : styles.titleStandalone,
                {
                  color: theme.colors.text,
                  fontFamily: theme.typography.fontFamily.bold,
                  fontWeight: theme.typography.fontWeight.bold,
                },
              ]}
            >
              {title}
            </Text>
          ) : null}
          {subtitle ? (
            <Text
              style={[
                styles.subtitle,
                {
                  color: theme.colors.textMuted,
                  fontSize: theme.typography.caption,
                  lineHeight: theme.typography.lineHeight.caption,
                  fontFamily: theme.typography.fontFamily.regular,
                },
              ]}
            >
              {subtitle}
            </Text>
          ) : null}
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  sheet: {
    maxHeight: '85%',
    width: '100%',
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 28,
  },
  grabber: {
    width: 44,
    height: 5,
    alignSelf: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 19,
    lineHeight: 24,
  },
  titleWithSubtitle: {
    marginBottom: 4,
  },
  titleStandalone: {
    marginBottom: 12,
  },
  subtitle: {
    marginBottom: 13,
  },
  footer: {
    marginTop: 12,
  },
});
