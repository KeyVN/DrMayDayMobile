# DrMayDay Mobile

Ứng dụng di động đa vai trò (**Patient** & **Doctor**) thuộc hệ thống **DrMayDay**, xây dựng trên **React Native `0.88.1`** (CLI + React `19.3.0` + TypeScript `6.x`), sử dụng hệ giao diện **Warm Paper & Ink V3** (`Be Vietnam Pro`), không gian khám lâm sàng Bác sĩ V3 (**9 nhóm CSU/CIndU**, `DoctorPatientRecords`, `DoctorCreateMedicalRecord`, đồng bộ nháp ngoại tuyến MMKV) và **Single-Flight Silent Refresh Token**, kết nối với `DrMayDayBackend` (Railway HTTPS) và `AI Predict Service` trên Android và iOS.

> Xem hướng dẫn cài đặt & kiểm thử tại [docs/SETUP_AND_TESTING_GUIDE.md](./docs/SETUP_AND_TESTING_GUIDE.md), hướng dẫn sử dụng chi tiết cho Patient và Doctor tại [docs/USER_GUIDE.md](./docs/USER_GUIDE.md), kiểm thử iPhone không cần Mac tại [docs/IOS_SIDELOAD_TESTING.md](./docs/IOS_SIDELOAD_TESTING.md), đối soát API Backend tại [docs/BACKEND_SWITCH_CHECKLIST.md](./docs/BACKEND_SWITCH_CHECKLIST.md) và bảng thuật ngữ miền tại [GLOSSARY.md](./GLOSSARY.md).

---

## 1. Yêu cầu môi trường

- **Node.js**: `>= 22.11.0` (theo `engines.node` trong [`package.json`](./package.json))
- **React Native**: `0.88.1` (`react` `19.3.0`, `typescript` `6.x`, `@react-native-community/cli` `20.2.0`)
- **Android**: JDK `17` – `25` LTS + Android SDK Platform `37` / Build-Tools `37.0.0` / NDK `27.1.12297006` / CMake (xem [docs/SETUP_AND_TESTING_GUIDE.md](./docs/SETUP_AND_TESTING_GUIDE.md))
- **iOS** _(chỉ trên macOS)_: Xcode `26+` (Swift `6.2+`, yêu cầu bởi `@react-native-firebase` v27+ / Firebase Apple SDK 13) + Ruby Bundler (`>= 2.6.10`, CI dùng `3.3`) + CocoaPods _(hoặc build `.ipa` qua GitHub Actions + Sideloadly trên Windows tại [docs/IOS_SIDELOAD_TESTING.md](./docs/IOS_SIDELOAD_TESTING.md))_

---

## 2. Cài đặt & Chạy ứng dụng

### Bước 1: Cài đặt dependencies

```sh
npm ci
```

_(Lệnh `npm ci` cũng tự động kích hoạt Husky pre-commit hooks qua script `prepare`: `.husky/pre-commit` chạy Prettier bằng `lint-staged` theo `.lintstagedrc` và kiểm tra kiểu bằng `npm run typecheck`.)_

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

Cài đặt Ruby gems và CocoaPods dependencies ở lần đầu clone hoặc khi cập nhật thư viện native (`ios/Podfile` mặc định `USE_FRAMEWORKS=dynamic` bắt buộc cho `@react-native-firebase` v27+):

```sh
bundle install
bundle exec pod install --project-directory=ios
```

Sau đó chạy ứng dụng trên iOS Simulator hoặc thiết bị (tối thiểu iOS `15.1`):

```sh
npm run ios
```

_(Không có MacBook? Xem hướng dẫn build unsigned `.ipa` trên GitHub Actions và cài lên iPhone từ Windows tại [docs/IOS_SIDELOAD_TESTING.md](./docs/IOS_SIDELOAD_TESTING.md).)_

---

## 3. Các lệnh Scripts trong `package.json`

| Lệnh                       | Script thực tế                          | Mục đích                                                                                                             |
| -------------------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `npm start`                | `react-native start`                    | Khởi chạy Metro bundler                                                                                              |
| `npm run android`          | `react-native run-android`              | Build và chạy app trên Android                                                                                       |
| `npm run ios`              | `react-native run-ios`                  | Build và chạy app trên iOS                                                                                           |
| `npm run typecheck`        | `tsc --noEmit`                          | Kiểm tra kiểu dữ liệu TypeScript                                                                                     |
| `npm run lint`             | `eslint .`                              | Kiểm tra quy chuẩn mã nguồn với ESLint                                                                               |
| `npm test`                 | `jest`                                  | Chạy toàn bộ bộ test Jest (`86` test suites, `665` tests)                                                            |
| `npm run test:ci`          | `jest --maxWorkers=2 --forceExit`       | Chạy bộ test Jest ổn định trên môi trường cục bộ / CI                                                                |
| `npm run test:e2e:android` | `node scripts/e2e-android-emulator.mjs` | Script E2E 26 bước trên máy ảo Android _(hiện là kịch bản **legacy/mock-mode pre-V3**; xem lưu ý trong Setup Guide)_ |
| `npm run prepare`          | `husky`                                 | Cài đặt Husky pre-commit hooks                                                                                       |

---

## 4. Cấu hình `API_BASE_URL`, `AI_PREDICT_BASE_URL` & `USE_MOCK`

Toàn bộ cấu hình endpoint, timeout và cờ mock theo từng module được quản lý tập trung tại [`src/core/config/mockConfig.ts`](./src/core/config/mockConfig.ts).

### 4.1. Endpoint & Timeout mặc định

`API_BASE_URL` mặc định trỏ thẳng tới backend Production trên Railway qua HTTPS (`PRODUCTION_API_BASE_URL`). Khi cần phát triển cục bộ với Docker Compose, đổi `API_BASE_URL = LOCAL_API_BASE_URL` trong [`src/core/config/mockConfig.ts`](./src/core/config/mockConfig.ts):

| Hằng số               | Giá trị trên Android                                | Giá trị trên iOS                                    | Timeout                                                                                   |
| --------------------- | --------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `API_BASE_URL`        | `https://drmaydaybackend-production.up.railway.app` | `https://drmaydaybackend-production.up.railway.app` | `API_TIMEOUT_MS = 15000` (15 giây; upload ảnh ghi đè `60000` ms theo `media.contract.ts`) |
| `LOCAL_API_BASE_URL`  | `http://10.0.2.2:8080`                              | `http://localhost:8080`                             | `API_TIMEOUT_MS = 15000` (15 giây)                                                        |
| `AI_PREDICT_BASE_URL` | `http://10.0.2.2:8000`                              | `http://localhost:8000`                             | `AI_PREDICT_TIMEOUT_MS = 5000` (5 giây cứng + `AbortController`)                          |

Khi cần đóng gói Android APK Release ký số, sao chép [`android/keystore.properties.example`](./android/keystore.properties.example) thành `android/keystore.properties` (gitignored — hoặc truyền biến môi trường `DRMAYDAY_UPLOAD_*`), đặt tệp keystore tương ứng vào `android/app/` rồi chạy:

```sh
# macOS / Linux / Git Bash
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86_64
```

```powershell
# Windows PowerShell
Set-Location android; .\gradlew.bat assembleRelease -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86_64
```

### 4.2. Bảng cờ `USE_MOCK` theo từng module (`14` module)

Hiện tại **13/14 module mặc định kết nối trực tiếp tới `DrMayDayBackend` trên Railway** khi chạy app trên máy ảo/thiết bị (`auth`/`profile`: `false`; **11** module khác dùng `IS_TEST_RUNTIME` để chạy API thật ở runtime nhưng vẫn giữ mock mặc định trong unit test Jest). Chỉ duy nhất `aiPredict` vẫn bật mock (`true`) do dịch vụ AI ở cổng `8000` chưa triển khai:

| Module (`MockModuleKey`) | Giá trị hiện tại  | Chế độ khi chạy App | Chế độ khi chạy Jest | Ghi chú                                                                                                           |
| ------------------------ | ----------------- | ------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `auth`                   | `false`           | **API thật**        | API thật (mock HTTP) | Đăng nhập (SĐT/Email), Silent Refresh Token (`/auth/refresh`), đăng xuất, quên/đặt lại/đổi mật khẩu               |
| `signup`                 | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Đăng ký tài khoản mới (chọn vai trò `PATIENT` / `DOCTOR`, email tùy chọn)                                         |
| `profile`                | `false`           | **API thật**        | API thật (mock HTTP) | Hồ sơ Bệnh nhân (`/profile/person` + `/patient`) & Bác sĩ (`/profile/person` + `/employee` + `/branches`)         |
| `notificationSettings`   | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Đồng bộ 2 chiều cấu hình bật/tắt thông báo (`GET/PUT /api/v1/notification-settings`) + cache MMKV                 |
| `media`                  | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Upload `Media Attachment` 2 bước (`/api/v1/image-attachments/upload`, nén JPG 1920px, timeout 60s)                |
| `template`               | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Tải câu hỏi phân loại, `Template` biểu mẫu động 4 tầng & liên kết ảnh câu trả lời (`ansimg01/03/04`)              |
| `medicalRecord`          | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Phân loại, tạo (`draft`/`pending`, hỗ trợ Bác sĩ tạo hộ), cập nhật & xem lịch sử `Medical Record`                 |
| `uas7`                   | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Chấm điểm `UAS7` (`HSS7`/`ISS7`), chỉnh sửa điểm đã chấm (`PUT /api/v1/uas7-scores/:scoreId`) & biểu đồ lịch sử   |
| `lesion`                 | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Theo dõi tổn thương da 3 cấp (`Lesion Episode` / `Location` / `Milestone`)                                        |
| `aiPredict`              | `true`            | Mock                | Mock                 | Gợi ý số nốt sẩn & AUAS từ `AI Predict Service` (cổng `8000`, hard timeout 5s + fallback nhập tay)                |
| `doctor`                 | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Tìm/tạo `Patient`, `DoctorPatientRecords`, `DoctorSchedule` (`/api/v1/doctor/schedule`), hàng đợi & tiếp nhận ca  |
| `doctorClinical`         | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Không gian khám Bác sĩ V3: 9 nhóm lâm sàng CSU/CIndU, `/api/v1/exams`, PROMs, CLS, test CIndU, ảnh `/attachments` |
| `clinical`               | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Chỉ định/nhập kết quả `Lab Request`, kê `Prescription` & gợi ý danh mục thuốc (`GET /api/v1/medicines`)           |
| `notifications`          | `IS_TEST_RUNTIME` | **API thật**        | Mock                 | Đăng ký FCM token, hộp thư thông báo, banner foreground, đánh dấu đã đọc & deep-link cô lập vai trò               |

> **Lưu ý:** Mặc định **13/14 module** gọi thẳng `DrMayDayBackend` trên **Railway HTTPS** (`https://drmaydaybackend-production.up.railway.app`), nên bạn **không cần** chạy Docker cục bộ khi chỉ cần kết nối Internet. Chỉ khởi chạy `DrMayDayBackend` ở cổng `8080` (`docker compose up -d --build` trong thư mục `DrMayDayBackend`) khi bạn chủ động đổi `API_BASE_URL = LOCAL_API_BASE_URL` trong [`src/core/config/mockConfig.ts`](./src/core/config/mockConfig.ts).

---

## 5. Cấu hình Firebase Push Notifications (Tùy chọn)

> **Lưu ý quan trọng**: Ứng dụng **vẫn build sạch và chạy `npm run typecheck`, `npm run lint`, `npm test` bình thường ngay cả khi chưa đặt 2 file cấu hình Firebase** (`google-services.json` và `GoogleService-Info.plist`). Khi thiếu file cấu hình native, hệ thống tự động fallback an toàn về `noopMessagingAdapter` và không làm gián đoạn luồng đăng nhập hoặc build.

Khi cần bật nhận thông báo đẩy (FCM) trên thiết bị thật:

1. **Android**:
   - Tải tệp `google-services.json` từ Firebase Console cho package `com.drmaydaymobile`.
   - Đặt tệp vào đường dẫn:
     ```text
     android/app/google-services.json
     ```
2. **iOS**:
   - Tải tệp `GoogleService-Info.plist` từ Firebase Console cho Bundle ID `com.drmaydaymobile`.
   - Đặt tệp vào thư mục dự án iOS (`ios/DrMayDayMobile/GoogleService-Info.plist`) và đảm bảo tệp được thêm vào target `DrMayDayMobile` trong Xcode, sau đó chạy lại:
     ```sh
     bundle exec pod install --project-directory=ios
     ```
