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
 * Trình chọn ảnh của hệ thống không cần quyền đọc toàn bộ thư viện,
 * nên ứng dụng tự hỏi người dùng trước khi mở.
 */
export function requestLibraryAccess(): Promise<boolean> {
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
