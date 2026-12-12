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

## Implementation Baseline & Native Notes

- **JS / TS / RN Runtime (`package.json`, `tsconfig.json`)**:
  - `react-native@0.88.1`, `react@19.3.0`, `typescript@^6.0.3`, `@react-native-community/cli@20.2.0`, `engines.node >= 22.11.0`.
  - Bật New Architecture (`newArchEnabled=true` / `RCTNewArchEnabled=true`), Hermes (`hermesEnabled=true`) và `react-native-nitro-modules` (cho `react-native-mmkv` v4).
  - Bộ lệnh chất lượng chuẩn: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:ci`, `npm run test:e2e:android`, cùng Husky pre-commit (`.husky/pre-commit`: `lint-staged` theo `.lintstagedrc` + `npm run typecheck`).
- **Android (`android/build.gradle`, `android/app/build.gradle`, `android/gradle.properties`)**:
  - Gradle `9.4.1`, `minSdkVersion = 24`, `targetSdkVersion = 36`, `compileSdkVersion = 37`, `buildToolsVersion = "37.0.0"`, `ndkVersion = "27.1.12297006"`, `kotlinVersion = "2.2.0"`, `edgeToEdgeEnabled=true`.
  - `applicationId = "com.drmaydaymobile"`; plugin `com.google.gms:google-services:4.4.2` chỉ áp dụng có điều kiện khi có `android/app/google-services.json`; `usesCleartextTraffic` đặt `true` ở `debug` và `false` ở `release` (kèm `network_security_config.xml`).
  - Release signing đọc từ `android/keystore.properties` hoặc biến môi trường `DRMAYDAY_UPLOAD_*`.
- **iOS (`ios/Podfile`, `ios/DrMayDayMobile/Info.plist`, `.github/workflows/ios-unsigned-ipa.yml`)**:
  - `IPHONEOS_DEPLOYMENT_TARGET = 15.1`, `PRODUCT_BUNDLE_IDENTIFIER = com.drmaydaymobile`; CI sử dụng `macos-15` với Xcode `26+` (Swift `6.2+`) và Ruby Bundler (`Gemfile >= 2.6.10`).
  - `ios/Podfile` mặc định `use_frameworks! :linkage => dynamic` (`ENV['USE_FRAMEWORKS'] || 'dynamic'`) do `@react-native-firebase` v27+ (Firebase Apple SDK 13) yêu cầu dynamic frameworks, bật `:ccache_enabled => true`, guard cảnh báo khi thiếu `GoogleService-Info.plist`, và bổ sung linker flags `-framework MobileCoreServices -framework UniformTypeIdentifiers` cho `react-native-image-picker`.
  - `Info.plist` khai báo 5 tệp font `BeVietnamPro-*.ttf` trong `UIAppFonts`, `UIBackgroundModes: remote-notification`, 3 mô tả quyền Camera/Thư viện ảnh tiếng Việt và `NSAppTransportSecurity` (`NSAllowsArbitraryLoads: false`, `NSAllowsLocalNetworking: true`).
