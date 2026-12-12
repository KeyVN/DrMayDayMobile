import { Alert, Linking, PermissionsAndroid, Platform } from 'react-native';

export function showCameraPermissionDenied(): void {
  Alert.alert(
    'Chưa có quyền máy ảnh',
    'Vui lòng bật quyền Máy ảnh cho ứng dụng trong Cài đặt để chụp ảnh.',
    [
      { text: 'Để sau', style: 'cancel' },
      {
        text: 'Mở Cài đặt',
        onPress: () => {
          Linking.openSettings().catch(() => {});
        },
      },
    ],
  );
}

/**
 * Android: hiện hộp thoại cấp quyền máy ảnh của hệ thống.
 * iOS: hệ thống tự hỏi khi mở máy ảnh (NSCameraUsageDescription).
 */
export async function requestCameraAccess(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return true;
  }
  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
  );
  if (result === PermissionsAndroid.RESULTS.GRANTED) {
    return true;
  }
  showCameraPermissionDenied();
  return false;
}

/**
 * iOS (PHPickerViewController): mở thẳng trình chọn ảnh cách ly quyền của hệ thống
 * để tránh xung đột UIKit khi UIAlertController đang đóng làm rơi PHPicker.
 * Android: tự hỏi xác nhận trước khi mở trình chọn ảnh.
 */
export function requestLibraryAccess(): Promise<boolean> {
  if (Platform.OS === 'ios') {
    return Promise.resolve(true);
  }
  return new Promise(resolve => {
    Alert.alert(
      'Truy cập thư viện ảnh',
      'Cho phép Dr Mày Đay truy cập ảnh bạn chọn để đính kèm vào hồ sơ bệnh án?',
      [
        { text: 'Hủy', style: 'cancel', onPress: () => resolve(false) },
        { text: 'Đồng ý', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
