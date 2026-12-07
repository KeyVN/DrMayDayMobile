# DrMayDay Mobile

Ứng dụng di động đa vai trò (**Patient** & **Doctor**) thuộc hệ thống **DrMayDay**, xây dựng trên **React Native `0.88.1`** (CLI + TypeScript), kết nối với `DrMayDayBackend` và `AI Predict Service` để quản lý khám bệnh và theo dõi bệnh mề đay/da liễu trên Android và iOS.

> Xem hướng dẫn cài đặt & kiểm thử tự động trên Android Studio tại [docs/SETUP_AND_TESTING_GUIDE.md](./docs/SETUP_AND_TESTING_GUIDE.md), hướng dẫn sử dụng chi tiết cho Patient và Doctor tại [docs/USER_GUIDE.md](./docs/USER_GUIDE.md) và bảng thuật ngữ miền tại [GLOSSARY.md](./GLOSSARY.md).

---

## 1. Yêu cầu môi trường

- **Node.js**: `>= 22.11.0` (theo `engines.node` trong `package.json`)
- **React Native**: `0.88.1` (`@react-native-community/cli` `20.2.0`)
- **Android**: JDK + Android SDK / Android Studio (xem [React Native Environment Setup](https://reactnative.dev/docs/set-up-your-environment))
- **iOS** (chỉ trên macOS): Xcode + Ruby Bundler + CocoaPods

---

## 2. Cài đặt & Chạy ứng dụng

### Bước 1: Cài đặt dependencies

```sh
npm ci
```

_(Lệnh `npm ci` cũng tự động kích hoạt Husky git hooks thông qua script `prepare`.)_

### Bước 2: Chạy Metro bundler

```sh
npm start
```

### Bước 3: Build và chạy trên Android hoặc iOS

#### Android

```sh
npm run android
```

#### iOS (macOS)

Cài đặt Ruby gems và CocoaPods dependencies ở lần đầu clone hoặc khi cập nhật thư viện native:

```sh
bundle install
bundle exec pod install --project-directory=ios
```

Sau đó chạy ứng dụng trên iOS Simulator hoặc thiết bị:

```sh
npm run ios
```

---

## 3. Các lệnh Scripts trong `package.json`

| Lệnh                       | Script thực tế                          | Mục đích                                              |
| -------------------------- | --------------------------------------- | ----------------------------------------------------- |
| `npm start`                | `react-native start`                    | Khởi chạy Metro bundler                               |
| `npm run android`          | `react-native run-android`              | Build và chạy app trên Android                        |
| `npm run ios`              | `react-native run-ios`                  | Build và chạy app trên iOS                            |
| `npm run typecheck`        | `tsc --noEmit`                          | Kiểm tra kiểu dữ liệu TypeScript                      |
| `npm run lint`             | `eslint .`                              | Kiểm tra quy chuẩn mã nguồn với ESLint                |
| `npm test`                 | `jest`                                  | Chạy toàn bộ bộ test Jest                             |
| `npm run test:ci`          | `jest --maxWorkers=2 --forceExit`       | Chạy bộ test Jest ổn định trên môi trường cục bộ / CI |
| `npm run test:e2e:android` | `node scripts/e2e-android-emulator.mjs` | Tự động bật Metro/AVD và chạy 26 mục E2E trên máy ảo  |
| `npm run prepare`          | `husky`                                 | Cài đặt Husky pre-commit hooks                        |

---

## 4. Cấu hình `API_BASE_URL`, `AI_PREDICT_BASE_URL` & `USE_MOCK`

Toàn bộ cấu hình endpoint, timeout và cờ mock theo từng module được quản lý tập trung tại [`src/core/config/mockConfig.ts`](./src/core/config/mockConfig.ts).

### 4.1. Endpoint & Timeout mặc định

`API_BASE_URL` mặc định trỏ thẳng tới backend Production trên Railway qua HTTPS (`PRODUCTION_API_BASE_URL`). Khi cần phát triển cục bộ với Docker Compose, đổi `API_BASE_URL = LOCAL_API_BASE_URL` trong [`src/core/config/mockConfig.ts`](./src/core/config/mockConfig.ts):

| Hằng số               | Giá trị trên Android                                | Giá trị trên iOS                                    | Timeout                                 |
| --------------------- | --------------------------------------------------- | --------------------------------------------------- | --------------------------------------- |
| `API_BASE_URL`        | `https://drmaydaybackend-production.up.railway.app` | `https://drmaydaybackend-production.up.railway.app` | `API_TIMEOUT_MS = 15000` (15 giây)      |
| `LOCAL_API_BASE_URL`  | `http://10.0.2.2:8080`                              | `http://localhost:8080`                             | `API_TIMEOUT_MS = 15000` (15 giây)      |
| `AI_PREDICT_BASE_URL` | `http://10.0.2.2:8000`                              | `http://localhost:8000`                             | `AI_PREDICT_TIMEOUT_MS = 5000` (5 giây) |

Khi cần đóng gói Android APK Release ký số, sao chép [`android/keystore.properties.example`](./android/keystore.properties.example) thành `android/keystore.properties` (gitignored), đặt tệp keystore tương ứng vào `android/app/` rồi chạy:

```sh
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86_64
```

### 4.2. Bảng cờ `USE_MOCK` theo từng module

Hiện tại **12/13 module mặc định kết nối trực tiếp tới `DrMayDayBackend`** khi chạy app trên máy ảo/thiết bị (`auth`/`profile`: `false`; 10 module khác dùng `IS_TEST_RUNTIME` để chạy API thật ở runtime nhưng vẫn giữ mock mặc định trong unit test Jest). Chỉ duy nhất `aiPredict` vẫn bật mock (`true`) do dịch vụ AI ở cổng `8000` chưa triển khai:

| Module (`MockModuleKey`) | Giá trị hiện tại  | Chế độ khi chạy App | Chế độ khi chạy Jest | Ghi chú                                                                    |
| ------------------------ | ----------------- | ------------------- | -------------------- | -------------------------------------------------------------------------- |
| `auth`                   | `false`           | **API thật**        | API thật (mock HTTP) | Đăng nhập, đăng xuất, quên mật khẩu, đổi mật khẩu                          |
| `signup`                 | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Đăng ký tài khoản mới                                                      |
| `profile`                | `false`           | **API thật**        | API thật (mock HTTP) | Hồ sơ cá nhân                                                              |
| `notificationSettings`   | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Cấu hình bật/tắt thông báo                                                 |
| `media`                  | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Upload `Media Attachment` 2 bước (`/api/v1/image-attachments/upload`)      |
| `template`               | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Tải câu hỏi phân loại & `Template` biểu mẫu động 4 tầng                    |
| `medicalRecord`          | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Phân loại, tạo/cập nhật/xem lịch sử `Medical Record`                       |
| `uas7`                   | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Chấm điểm `UAS7` (`HSS7`/`ISS7`) & biểu đồ lịch sử                         |
| `lesion`                 | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Theo dõi tổn thương da 3 cấp (`Lesion Episode` / `Location` / `Milestone`) |
| `aiPredict`              | `true`            | Mock                | Mock                 | Gợi ý số nốt sẩn & AUAS từ `AI Predict Service` (cổng `8000`)              |
| `doctor`                 | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Tìm/tạo `Patient`, hàng đợi khám & tiếp nhận ca của `Doctor`               |
| `clinical`               | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Chỉ định/nhập kết quả `Lab Request` & kê `Prescription`                    |
| `notifications`          | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Hộp thư thông báo, đánh dấu đã đọc & deep-link                             |

> **Lưu ý:** Vì 12/13 module gọi API thật ở runtime, hãy khởi chạy `DrMayDayBackend` ở cổng `8080` (`docker compose up -d --build` trong thư mục `DrMayDayBackend`) trước khi đăng nhập trên ứng dụng.

---

## 5. Cấu hình Firebase Push Notifications (Tùy chọn)

> **Lưu ý quan trọng**: Ứng dụng **vẫn build sạch và chạy `npm run typecheck`, `npm run lint`, `npm test` bình thường ngay cả khi chưa đặt 2 file cấu hình Firebase** (`google-services.json` và `GoogleService-Info.plist`). Khi thiếu file cấu hình native, hệ thống tự động fallback an toàn về `noopMessagingAdapter` và không làm gián đoạn luồng đăng nhập hoặc build.

Khi cần bật nhận thông báo đẩy (FCM) trên thiết bị thật:

1. **Android**:
   - Tải tệp `google-services.json` từ Firebase Console cho package ứng dụng Android.
   - Đặt tệp vào đường dẫn:
     ```text
     android/app/google-services.json
     ```
2. **iOS**:
   - Tải tệp `GoogleService-Info.plist` từ Firebase Console cho Bundle ID ứng dụng iOS.
   - Đặt tệp vào thư mục dự án iOS (`ios/DrMayDayMobile/GoogleService-Info.plist`) và đảm bảo tệp được thêm vào target `DrMayDayMobile` trong Xcode, sau đó chạy lại:
     ```sh
     bundle exec pod install --project-directory=ios
     ```
