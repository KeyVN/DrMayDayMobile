# 0001. Sử dụng React Native CLI thuần (TypeScript) cho ứng dụng Mobile

- **Status**: accepted

Sử dụng **React Native Community CLI** thuần với **TypeScript** làm nền tảng phát triển ứng dụng di động `DrMayDayMobile`, tách thành repository độc lập ngang hàng với `DrMayDayBackend`.

## Considered Options

- **React Native CLI thuần (TypeScript)**: Kiểm soát trực tiếp native `android/` và `ios/`, tích hợp SDK native không bị giới hạn bởi managed workflow.
- **Expo (Managed / Prebuild)**: Khởi tạo và OTA tiện lợi nhưng thêm lớp trừu tượng cấu hình native không cần thiết cho định hướng dự án.
- **Flutter (Dart)**: Hiệu năng tốt nhưng tách biệt hoàn toàn hệ sinh thái JavaScript/TypeScript.

## Consequences

- Đội ngũ quản lý trực tiếp thư mục `android/` (Gradle) và `ios/` (Xcode / CocoaPods) trong repo.
- Mọi thư viện native mới cần liên kết và kiểm tra build trên cả Android và iOS.
