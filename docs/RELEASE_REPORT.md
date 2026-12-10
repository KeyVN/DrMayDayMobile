# Báo cáo Tổng kết Phát hành Kỹ thuật — `DrMayDayMobile` (`EPIC-12b4b`)

- **Phiên bản / Mốc đo hiện tại**: `main` sau **Wave 1–3 Gap Remediation** (`cebdd17` trên `DrMayDayMobile`, `52cefbc` trên `DrMayDayBackend`, đồng bộ ngày `2026-12-10` trên nhánh `docs/sync-release-and-verify`).
- **Phạm vi**: Tổng kết kỹ thuật toàn bộ **Wave 0 → Wave 4.5** (`EPIC-01` → `EPIC-12`) và **Wave 1–3 Gap Remediation** (đồng bộ 12/13 module với `DrMayDayBackend`, silent refresh token, email auth, FCM foreground banner, đồng bộ 2 chiều `notification-settings`, Hồ sơ Bác sĩ `/profile/employee` và điều hướng lịch sử bệnh nhân).

---

## 1. Đối chiếu Phạm vi: 37 Task nguồn, 12 EPIC Tickets & Gap Remediation (Wave 1–3)

Toàn bộ **37 task Mobile** từ `Quan_ly_cong_viec_nhom-1.xlsx` đã được gom thành **12 tracer-bullet EPIC** (`EPIC-01` → `EPIC-12` trong [`docs/epic/TICKETS.md`](./epic/TICKETS.md)) và hoàn thành qua **5 Wave** (Wave 0 → Wave 4) + **Wave 4.5**:

| EPIC         | Tên hạng mục                                                                   | Wave                                    | Trạng thái tại `e953647` | Ghi chú triển khai                                                                                                                             |
| ------------ | ------------------------------------------------------------------------------ | --------------------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `EPIC-01`    | Khung ứng dụng lõi, Nav, Theme, Network, Storage & Contracts                   | Wave 0.0 & 0                            | **Hoàn thành**           | `src/core/**`, `src/contracts/*.contract.ts`, `USE_MOCK`, Zod coercion, mã `1000/1001` & `2xxx/3xxx`                                           |
| `EPIC-02`    | A1: Xác thực, Lưu JWT, Quên MK/OTP & Đổi MK                                    | Wave 1                                  | **Hoàn thành**           | `auth` nối `DrMayDayBackend` thật (`login`, `logout`, `forgot/reset/change-password`), `signup` mock                                           |
| `EPIC-03`    | A1: Hồ sơ cá nhân & Cấu hình thông báo                                         | Wave 1                                  | **Hoàn thành**           | `profileMapper` 2 chiều (`/profile/person` & `/profile/patient`); `notificationSettings` lưu MMKV                                              |
| `EPIC-04`    | D5: Pipeline Media Upload 2 bước (tối đa 10 ảnh, song song 3)                  | Wave 1                                  | **Hoàn thành**           | `MediaUploadQueue`, nén ảnh, validate `<= 10MB` (`1006`) & định dạng (`1003`), retry từng ảnh                                                  |
| `EPIC-05`    | A2: Dynamic Form Engine (4 tầng, rẽ nhánh, `< 500ms`, MMKV)                    | Wave 2                                  | **Hoàn thành**           | `visibilityEngine`, `answerReducer`, `formValidator`, `filled_by`, `trigger_image_upload`, giữ-rồi-strip                                       |
| `EPIC-06`    | A2: Bệnh nhân — Phân loại, Tạo & Lịch sử Bệnh án, XN & Đơn thuốc               | Wave 3                                  | **Hoàn thành**           | `medrec01–03/05/06/08/10/13`, `lab02`, đọc cache MMKV Read-only khi offline                                                                    |
| `EPIC-07`    | A4: Chấm điểm UAS7 hằng ngày (`HSS7`/`ISS7`/`note`), chặn `1010` & Biểu đồ     | Wave 1                                  | **Hoàn thành**           | `uas701/02/04`, `uas7Calculator`, `Uas7ChartCard` (`react-native-gifted-charts`)                                                               |
| `EPIC-08`    | A3: Theo dõi tổn thương da 3 cấp & Body Map SVG                                | Wave 2                                  | **Hoàn thành**           | `Episode → Location (BodyMapSvg) → Photo (start/peak/normal)`, `lesionValidator`                                                               |
| `EPIC-09`    | A3: `AiPredictClient` độc lập (5s timeout, fallback) & Nối `LesionPhotoScreen` | Wave 2 (`09a`) & Wave 3 (`09b`)         | **Hoàn thành**           | `aiPredictClient` tách khỏi `apiClient`, fallback nhập tay khi timeout/lỗi                                                                     |
| `EPIC-10`    | B: Luồng Bác sĩ — Tìm/Tạo BN, Pending Queue, Chi tiết & Chốt ca                | Wave 1 (`10a`), Wave 3 (`10b1`, `10b2`) | **Hoàn thành**           | `docpat01/02`, `medrec04/06/07/08/10/11/13`, chặn `1009`/`1010`, xem UAS7 & ảnh Lesion                                                         |
| `EPIC-11`    | B: Luồng Bác sĩ — Chỉ định Xét nghiệm, Nhập kết quả & Kê đơn                   | Wave 2                                  | **Hoàn thành**           | `lab01/02`, `rx01`, `clinicalValidators`, kèm 2 contract nội bộ nhập KQ XN & GET đơn thuốc                                                     |
| `EPIC-12b0`  | D: Kiểm thử tích hợp sớm Wave 1–2 & Benchmark Dynamic Form                     | Wave 3                                  | **Hoàn thành**           | `coreFlowsAndBenchmark.test.tsx` (6/6 PASS) & `BENCHMARK_DYNAMIC_FORM.md`                                                                      |
| `EPIC-12b1`  | D: Firebase Native SDK, Post-Login `token01`, Build & HTTPS/TLS                | Wave 4                                  | **Hoàn thành**           | `@react-native-firebase/app` & `messaging` (guard an toàn khi thiếu config), `network_security_config`, `AppDelegate`/ATS, `coverageThreshold` |
| `EPIC-12b2`  | D: Kiểm thử tích hợp & UAT Luồng Bệnh nhân + Deep-link                         | Wave 4                                  | **Hoàn thành**           | `patientFlow.test.tsx` (7/7 PASS) & [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md)                                                          |
| `EPIC-12b3`  | D: Kiểm thử tích hợp & UAT Luồng Bác sĩ + Cô lập Role                          | Wave 4                                  | **Hoàn thành**           | `doctorFlow.test.tsx` (4/4 PASS) & [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md)                                                             |
| `EPIC-12b4a` | D: Tài liệu Hướng dẫn Sử dụng (Patient & Doctor) & `README.md`                 | Wave 4                                  | **Hoàn thành**           | [`docs/USER_GUIDE.md`](./USER_GUIDE.md) & [`README.md`](../README.md)                                                                          |
| `EPIC-12b4b` | D: Checklist Backend (`USE_MOCK`) & Báo cáo Tổng kết Phát hành                 | Wave 4                                  | **Hoàn thành**           | [`docs/BACKEND_SWITCH_CHECKLIST.md`](./BACKEND_SWITCH_CHECKLIST.md) & [`docs/RELEASE_REPORT.md`](./RELEASE_REPORT.md)                          |
| **Wave 4.5** | Bugfix Gate trước Release Gate                                                 | Wave 4.5                                | **Hoàn thành**           | `fix/w4.5-profile-navigator-flaky` (`9fb6b18`) & `fix/w4.5-media-queue-coverage` (`e953647`)                                                   |

### 1.1. Bổ sung Gap Remediation (Wave 1–3, `2026-12-10`)

| Hạng mục | Repo | Trạng thái | Điểm mới đã triển khai |
| --- | --- | --- | --- |
| **Mobile UX & Profile Bác sĩ** (`02`) | `DrMayDayMobile` | **Hoàn thành** | Đăng xuất gọi `POST /api/v1/auth/logout` thật; Bác sĩ xem/cập nhật cơ sở qua `GET/PUT /api/v1/profile/employee` & `GET /api/v1/branches`; bấm bệnh nhân ở `DoctorPatientSearchScreen` mở `DoctorPendingQueue` xem lịch sử hồ sơ (`initialPatientId`). |
| **Silent Refresh & Email Auth** (`09`) | `DrMayDayMobile` | **Hoàn thành** | `interceptors.ts` hỗ trợ silent refresh token `single-flight` (`POST /api/v1/auth/refresh`) khi gặp `401`/`3003`; lưu/xoay vòng `refresh_token` trong Keychain; hỗ trợ đăng nhập & khôi phục mật khẩu bằng **Email** ngoài SĐT. |
| **FCM Foreground & 2-way Settings** (`10`) | `DrMayDayMobile` | **Hoàn thành** | `ForegroundNotificationBanner` & `usePushNotificationListener` nhận push khi app đang mở (`onForegroundMessage`), tự refresh Inbox và deep-link; `notificationSettingsRepository` đồng bộ 2 chiều `GET/PUT /api/v1/notification-settings` với cache MMKV. |
| **Backend Gap Remediation** (`01, 03–08`) | `DrMayDayBackend` | **Hoàn thành** | `SchemaUpgradeRunner` tự nâng cấp DB Railway; `POST /api/v1/auth/refresh` + Email/OTP fallback; 9 API Form Builder CRUD; `Department` CRUD; `CloudinaryStorageService`; `FirebasePushNotificationSender` + `POST /api/v1/notifications` + `notification-settings` + `PrescriptionNotificationListener` + `Uas7ReminderScheduler`. |

---

## 2. Tổng kết Kiến trúc theo 6 ADR (`0001` → `0006`)

| ADR          | Quyết định kiến trúc                                                    | Hiện thực trong mã nguồn                                                                                                                                     |
| ------------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **ADR-0001** | React Native Community CLI thuần + TypeScript                           | Repo độc lập với `DrMayDayBackend`, quản lý trực tiếp `android/` & `ios/`                                                                                    |
| **ADR-0002** | `Slide APIs` làm chuẩn Contract + `USE_MOCK` theo từng module           | 13 cờ tại [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts): **12/13 module nối API thật trên runtime** (`auth`/`profile`: `false`, 10 module: `IS_TEST_RUNTIME`), chỉ `aiPredict: true` còn mock |
| **ADR-0003** | 1 ứng dụng đa Role (`PATIENT`/`DOCTOR`), Feature-First, Core Stack      | `RootNavigator` tách `AuthStack`, `PatientTabs`, `DoctorRootStack`; silent refresh token `single-flight` trước khi dọn Keychain + MMKV khi `401`/`9998`/`3003`; Hồ sơ Bác sĩ nối `/profile/employee` |
| **ADR-0004** | Offline Read-Only bằng `react-native-mmkv` mã hóa                       | `QueryPersistProvider` + `mmkvStorage`; mọi mutation (tạo bệnh án, UAS7, upload ảnh, kê đơn, chốt ca, cài đặt thông báo) đều chặn khi offline                |
| **ADR-0005** | Dynamic Form Engine: Zod coercion, Multi-step Section, giữ-rồi-strip    | `zodStringBoolean`/`zodStringNumber`; Wizard theo `filled_by`; giữ giá trị câu hỏi con khi ẩn và strip trước submit                                          |
| **ADR-0006** | Upload ảnh 2 bước (song song 3, tối đa 10) & `AiPredictClient` fallback | `MediaUploadQueue` (`img01` → `ansimg01`/`lphoto01`); `aiPredictClient` timeout cứng `5000ms` không chặn lưu tổn thương                                      |

---

## 3. Kết quả Kiểm thử & Bảng Coverage Thực đo

### 3.1. Kết quả chạy Gate sau Wave 1–3 (`2026-12-10`)

- **Mobile (`DrMayDayMobile`)**:
  - `npm run typecheck` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run lint` (`eslint .`): **PASS** (`0` errors, `1` warning tại `App.tsx`)
  - `npm run test:ci -- --coverage`: **PASS** — **62/62** test suites, **491/491** tests (`24.567 s`), đạt 100% `coverageThreshold` trong `jest.config.js` (`>= 80%` ở cả 4 chỉ số `statements`, `branches`, `functions`, `lines` cho `./src/core/` và toàn bộ 9 pure engines/validators).
- **Backend (`DrMayDayBackend`)**:
  - `.\mvnw.cmd -B test`: **BUILD SUCCESS** — **319** test suites, **911** tests, `0` errors, `0` failures, `0` skipped (tổng hợp từ `target/surefire-reports/TEST-*.xml` trên `main` sau Wave 3).

### 3.2. Bảng Coverage Tổng thể & `src/core/**` (Mục tiêu `>= 80%`)

| Phạm vi                                                                          | % Stmts    | % Branch   | % Funcs    | % Lines    | Đánh giá mục tiêu `>= 80%`                                               |
| -------------------------------------------------------------------------------- | ---------- | ---------- | ---------- | ---------- | ------------------------------------------------------------------------ |
| **All files**                                                                    | **85.22**  | **75.57**  | **85.99**  | **85.40**  | Stmts/Funcs/Lines đạt `> 80%`                                            |
| `src/core/api` (`apiClient`, `errorCodes`, `interceptors`, `zodCoercion`)        | **94.81**  | **85.87**  | **100.00** | **94.79**  | **Đạt**                                                                  |
| `src/core/config/mockConfig.ts`                                                  | **100.00** | **50.00**  | **100.00** | **100.00** | Stmts đạt; Branch `50%` (nhánh `Platform.OS === 'android'` dòng 39)      |
| `src/core/navigation` (6 files)                                                  | **100.00** | **100.00** | **100.00** | **100.00** | **Đạt**                                                                  |
| `src/core/session/sessionStore.ts`                                               | **82.35**  | **78.12**  | **100.00** | **82.00**  | Stmts/Funcs/Lines `> 80%`; tổng `./src/core/` đạt `>= 80%`               |
| `src/core/storage` (`QueryPersistProvider`, `keychainTokenStore`, `mmkvStorage`) | **66.66**  | **54.16**  | **78.57**  | **67.46**  | `keychainTokenStore.ts`: `100%`; `mmkvStorage.ts`: `79.31%`/`80.00%`     |
| `src/core/theme` (`ThemeProvider`, `tokens`)                                     | **100.00** | **100.00** | **100.00** | **100.00** | **Đạt**                                                                  |
| `src/core/ui` (7 primitives)                                                     | **98.70**  | **90.32**  | **100.00** | **98.70**  | **Đạt**                                                                  |

### 3.3. Bảng Coverage Pure Engines & Validators (Mục tiêu `>= 80%` đã khóa tại `jest.config.js`)

| Module / File                                           | % Stmts    | % Branch  | % Funcs    | % Lines    | Đánh giá `coverageThreshold >= 80%`                         |
| ------------------------------------------------------- | ---------- | --------- | ---------- | ---------- | ----------------------------------------------------------- |
| `src/features/ai-predict/api/aiPredictClient.ts`        | **100.00** | **96.15** | **100.00** | **100.00** | **Đạt**                                                     |
| `src/features/dynamic-form/engine/visibilityEngine.ts`  | **97.59**  | **93.24** | **100.00** | **97.40**  | **Đạt**                                                     |
| `src/features/dynamic-form/engine/answerReducer.ts`     | **100.00** | **95.00** | **100.00** | **100.00** | **Đạt**                                                     |
| `src/features/dynamic-form/engine/formValidator.ts`     | **98.70**  | **94.93** | **100.00** | **98.70**  | **Đạt**                                                     |
| `src/features/notifications/services/deepLinkRouter.ts` | **96.82**  | **94.20** | **100.00** | **96.72**  | **Đạt**                                                     |
| `src/features/lesion/utils/lesionValidator.ts`          | **99.26**  | **98.38** | **100.00** | **99.26**  | **Đạt**                                                     |
| `src/features/clinical/utils/clinicalValidators.ts`     | **98.43**  | **89.83** | **100.00** | **98.43**  | **Đạt**                                                     |
| `src/features/media/services/mediaUploadQueue.ts`       | **100.00** | **90.54** | **100.00** | **100.00** | **Đạt** (nâng từ `71.62%` lên `90.54%` branches ở Wave 4.5) |
| `src/features/uas7/utils/uas7Calculator.ts`             | **100.00** | **93.75** | **100.00** | **100.00** | **Đạt**                                                     |

---

## 4. Tách biệt Kết quả: Jest Integration vs Build Native vs Device UAT

### 4.1. Jest Integration & Benchmark (Môi trường JS / Mock)

- **Suite [`__tests__/integration/coreFlowsAndBenchmark.test.tsx`](../__tests__/integration/coreFlowsAndBenchmark.test.tsx)** (`EPIC-12b0`): **PASS 6/6 tests**:
  1. Auth + Keychain/MMKV + `RootNavigator` + Profile + Logout.
  2. UAS7 Daily Score (`HSS7`/`ISS7`, chặn `1010`, khóa offline ADR-0004).
  3. Media Queue + Dynamic Form rẽ nhánh 2 cấp + giữ-rồi-strip.
  4. **Dynamic Form Benchmark `< 500ms`** trên fixture `tmpl-benchmark-50` (50 câu hỏi, 5 sections): **39 ms** (initial render + section switch), `DynamicFormWizard.test.tsx` riêng lẻ: **30 ms** (theo [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](./uat/BENCHMARK_DYNAMIC_FORM.md)).
  5. Notifications & Deep-link Role Isolation (`CROSS_ROLE_DENIED`).
  6. Doctor Patients & Clinical (`docpat01/02`, `lab01`, kết quả XN, `rx01`, chặn `1009`).
- **Suite [`__tests__/integration/patientFlow.test.tsx`](../__tests__/integration/patientFlow.test.tsx)** (`EPIC-12b2` — [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md)): **PASS 7/7 tests** (A1 Auth/Profile/Logout, A2 Classify + Dynamic Form rẽ nhánh + `trigger_image_upload` + `medrec03`, Offline Read-only MMKV + khóa UAS7, A4 UAS7 + chặn `1010`, A3 Lesion 3 cấp + AI Predict fallback, A2 Clinical Read `lab02` & đơn thuốc, Notification Inbox + Deep-link Role Isolation).
- **Suite [`__tests__/integration/doctorFlow.test.tsx`](../__tests__/integration/doctorFlow.test.tsx)** (`EPIC-12b3` — [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md)): **PASS 4/4 tests** (Cô lập Role 2 chiều & Deep-link, Tìm/Tạo BN `docpat01/02` + Pending Queue `medrec04/06/07` + chặn `1010`, Chi tiết ca + `ClinicalFlow` + chốt & khóa `medrec11`, Bảo mật `401`/`9998`/`3003` & chặn sai bác sĩ `1009`).

### 4.2. Kiểm chứng Build Native (Android / iOS)

- **Android Gradle Build** (đo thực tế trên `main` không có `android/app/google-services.json`, môi trường OpenJDK `25.0.4.1` LTS, Android SDK `android-35`/`android-37.0`, Gradle `9.4.1`, `@react-native-firebase/app` & `messaging` `27.2.0` / Firebase BOM `35.2.0`):
  - `.\android\gradlew.bat :app:tasks`: **PASS** (`22 s`).
  - `.\android\gradlew.bat assembleDebug --no-daemon --console=plain`: **BUILD SUCCESSFUL in 5m 58s** (`423 actionable tasks: 412 executed, 11 up-to-date`), xuất trọn vẹn `:app:packageDebug` & `:app:assembleDebug` khi thiếu `google-services.json`.
- **iOS Xcode Build**: **`Pending macOS/Xcode run`** (môi trường kiểm thử hiện tại chạy trên Windows).

### 4.3. Device Smoke / Manual E2E & Live-API Check (Thiết bị thật / Emulator)

Theo [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](./uat/BENCHMARK_DYNAMIC_FORM.md), [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md), [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md) và báo cáo live E2E (`qa-screenshots/QA_REPORT.md` ngày `2026-12-09`):

- **Android Emulator Live E2E (`Medium_Phone_API_37.0` ↔ Railway HTTPS `https://drmaydaybackend-production.up.railway.app`)**: **12/12 module PASS** (47/47 ảnh chụp kiểm chứng các luồng nền tảng Bệnh nhân & Bác sĩ trước Wave 1–3 Gap Remediation).
- **Android Emulator / Physical Device cho các luồng bổ sung Wave 1–3** (`refresh` token, Email auth, FCM foreground banner thật với `google-services.json`, 2-way `notification-settings`, `/profile/employee`): **`Pending manual device/live run`**.
- **iOS Simulator / Physical Device**: **`Pending macOS/Xcode run`** (môi trường kiểm thử hiện tại chạy trên Windows).
- **Các kịch bản native khác** (Push cold-start FCM với `google-services.json` thật, `AiPredictService` thật, System Font Scale `1.3x–1.5x` trên iOS): **`Pending manual device/live run`**.

---

## 5. Giới hạn Đã biết (Known Issues theo [`docs/TRIAGE.md`](./TRIAGE.md))

- **Tổng hợp Wave 4.5 & Gap Remediation**: **`0` lỗi `priority/high`**.

1. **`[bug]` `[priority/low]` Jest open handle / worker force-exit warning**:
   - Khi chạy full suite với `NavigationContainer` / `QueryClient` / `react-native-gifted-charts`, Jest báo `A worker process has failed to exit gracefully and has been force exited`. Toàn bộ `62/62` suites (`491/491` tests) vẫn PASS.
2. **`[blocked]` Chỉ còn `1/13` module (`aiPredict`) bật `USE_MOCK: true` (ADR-0002)**:
   - `12/13` module đã nối `DrMayDayBackend` thật trên runtime (`auth: false`, `profile: false`, 10 module dùng `IS_TEST_RUNTIME`); chỉ còn `aiPredict` chờ deploy dịch vụ Python AI riêng (vẫn có fallback nhập tay sau `5000ms`).
3. **`[triage]` Kiểm thử bổ sung sau Wave 1–3, iOS build & FCM Push thật**:
   - Chờ cấu hình `google-services.json` / `GoogleService-Info.plist` + `FCM_ENABLED=true` và kiểm thử live cho các luồng mới của Wave 1–3; build iOS giữ trạng thái `Pending macOS/Xcode run`.

---

## 6. Khung Mô tả PR Release Tổng hợp (Wave 0 → Gap Remediation Wave 1–3)

```markdown
## Summary

Tổng hợp phát hành `DrMayDayMobile` (React Native CLI + TypeScript) hoàn chỉnh luồng Bệnh nhân (A1–A4), Bác sĩ (B) và đồng bộ 12/13 module với `DrMayDayBackend` qua Wave 0 → Wave 4.5 + Wave 1–3 Gap Remediation:

- **Wave 0 (`EPIC-01`)**: Core architecture (`api`, `storage` MMKV Read-only + Keychain, `session`, `theme`, `ui`, `navigation`, `config/USE_MOCK`), contracts & Zod coercion.
- **Wave 1 (`EPIC-02, 03, 04, 07, 10a`)**: Auth (nối `DrMayDayBackend`), Profile mapper 2 chiều, MediaUploadQueue 2 bước, UAS7 & biểu đồ, Doctor Patient Search/Create.
- **Wave 2 (`EPIC-05, 08, 09a, 11, 12a`)**: Dynamic Form Engine 4 tầng (`< 500ms`), Lesion 3 cấp + BodyMap SVG, Standalone `AiPredictClient` (5s fallback), Lab & Prescription, Notification Inbox & Deep-link Router.
- **Wave 3 (`EPIC-06, 09b, 10b1, 10b2, 12b0`)**: Patient Medical Record & Offline Read-only, Wire AI vào `LesionPhotoScreen`, Doctor Pending Queue & Case Detail/Close, Integration & Benchmark Wave 1–2.
- **Wave 4 (`EPIC-12b1..12b4b`) & Wave 4.5**: Firebase Native SDK + HTTPS/TLS guard, Integration & UAT Bệnh nhân (`7/7`) / Bác sĩ (`4/4`), `USER_GUIDE.md` & `README.md`, vá flaky `ProfileNavigator.test.tsx` và nâng `mediaUploadQueue.ts` lên `90.54%` branches.
- **Gap Remediation Wave 1–3 (`02, 09, 10`)**: Bật `12/13` module nối Backend thật (`IS_TEST_RUNTIME` cho Jest), `POST /api/v1/auth/logout` thật, Hồ sơ Bác sĩ (`/profile/employee` + `/branches`), bấm bệnh nhân xem lịch sử hồ sơ, silent refresh token `single-flight` (`/auth/refresh`), đăng nhập/khôi phục MK bằng Email, `ForegroundNotificationBanner` FCM và đồng bộ 2 chiều `GET/PUT /api/v1/notification-settings`.

## Verification

- Mobile (`DrMayDayMobile`):
  - `npm run typecheck`: PASS (`0` errors)
  - `npm run lint`: PASS (`0` errors, `1` warning)
  - `npm run test:ci -- --coverage`: PASS (`62/62` suites, `491/491` tests; All files `85.22%` Stmts / `75.57%` Branch / `85.99%` Funcs / `85.40%` Lines)
  - Android Gradle (`.\android\gradlew.bat assembleDebug --no-daemon`): **BUILD SUCCESSFUL in 5m 58s** (đo ở Wave 4 khi chưa có `google-services.json`)
- Backend (`DrMayDayBackend`):
  - `.\mvnw.cmd -B test`: **BUILD SUCCESS** (`319` suites, `911` tests, `0` failures)
- Live E2E (`qa-screenshots/QA_REPORT.md` ngày `2026-12-09`): `12/12` module PASS trên `Medium_Phone_API_37.0` ↔ Railway HTTPS; iOS Build & smoke test bổ sung Wave 1–3 ở trạng thái `Pending macOS/Xcode run` & `Pending manual device/live run`.
```
