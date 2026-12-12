# Báo cáo Tổng kết Phát hành Kỹ thuật — `DrMayDayMobile` (`EPIC-12b4b`)

- **Phiên bản / Mốc đo hiện tại**: Nhánh `main` (tính từ HEAD `084a92a`, đồng bộ ngày `2026-12-12`).
- **Phạm vi**: Tổng kết kỹ thuật toàn bộ **Wave 0 → Wave 4.5** (`EPIC-01` → `EPIC-12`), **Wave 1–3 Gap Remediation**, **Warm Paper & Ink V3 + Không gian khám Bác sĩ V3** (14 màn hình `doctor-clinical` / 9 nhóm CSU–CIndU, `DoctorPatientRecords`, `DoctorCreateMedicalRecord`, `DoctorSchedule`, PROMs, Offline Draft Sync), các cải tiến UX/Media (sửa điểm UAS7, gợi ý thuốc `/medicines`, `DatePickerField`, keyboard avoidance, banner đổi mật khẩu, bản vá media/MIME iOS) và đồng bộ **13/14 module** với `DrMayDayBackend` trên Railway HTTPS.

---

## 1. Đối chiếu Phạm vi: 37 Task nguồn, 12 EPIC Tickets, Gap Remediation & Đợt phát hành V3

Toàn bộ **37 task Mobile** từ `Quan_ly_cong_viec_nhom-1.xlsx` đã được gom thành **12 tracer-bullet EPIC** (`EPIC-01` → `EPIC-12`) và hoàn thành qua **5 Wave** (Wave 0 → Wave 4) + **Wave 4.5**, sau đó mở rộng qua **Gap Remediation** và **Warm Paper & Ink V3**:

| EPIC         | Tên hạng mục                                                                     | Wave                                    | Trạng thái hiện tại | Ghi chú triển khai hiện hành                                                                                                                                                     |
| ------------ | -------------------------------------------------------------------------------- | --------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EPIC-01`    | Khung ứng dụng lõi, Nav, Theme, Network, Storage & Contracts                     | Wave 0.0 & 0                            | **Hoàn thành**      | `src/core/**`, `src/contracts/*.contract.ts` (11 file), `USE_MOCK` (14 cờ), Zod coercion, mã `1000/1001` & `2xxx–8xxx`, Warm Paper & Ink V3 (`tokens.ts`)                        |
| `EPIC-02`    | A1: Xác thực, Lưu JWT, Quên MK/OTP & Đổi MK                                      | Wave 1                                  | **Hoàn thành**      | `auth` (`false`) & `signup` (`IS_TEST_RUNTIME`) đều nối Railway thật; hỗ trợ chọn role `PATIENT`/`DOCTOR`, Email auth, Silent Refresh Token & `SuccessBanner` sau đổi MK         |
| `EPIC-03`    | A1: Hồ sơ cá nhân & Cấu hình thông báo                                           | Wave 1                                  | **Hoàn thành**      | `profileMapper` 2 chiều (`/profile/person`, `/profile/patient`, `/profile/employee` + `/branches`), `DatePickerField` BHYT; `notificationSettings` đồng bộ 2 chiều server + MMKV |
| `EPIC-04`    | D5: Pipeline Media Upload 2 bước (tối đa 10 ảnh, song song 3)                    | Wave 1                                  | **Hoàn thành**      | `MediaUploadQueue`, nén `1920px` JPG `0.8`, timeout `60s`, validate `1003`/`1006`/`1008`, tương thích iOS `PHPicker`/HEIC/`syncCompressedMediaMetadata`                          |
| `EPIC-05`    | A2: Dynamic Form Engine (4 tầng, rẽ nhánh, `< 500ms`, MMKV)                      | Wave 2                                  | **Hoàn thành**      | `visibilityEngine` (cycle protection, `allowEditPatientSections`), `answerReducer`, `formValidator`, `DatePickerField`, `sanitizeExampleHint`, giữ-rồi-strip                     |
| `EPIC-06`    | A2: Bệnh nhân — Phân loại, Tạo & Lịch sử Bệnh án, XN & Đơn thuốc                 | Wave 3                                  | **Hoàn thành**      | `medrec01–03/05/06/08/10/13` (hỗ trợ `draft`/`pending`), `lab02`, đọc cache MMKV Read-only khi offline                                                                           |
| `EPIC-07`    | A4: Chấm & Sửa điểm UAS7 hằng ngày (`HSS7`/`ISS7`/`note`), chặn `1010` & Biểu đồ | Wave 1                                  | **Hoàn thành**      | `uas701/02/04` + **`PUT /api/v1/uas7-scores/:scoreId`** (sửa điểm & chọn ngày quá khứ bằng `DatePickerField`), `uas7Calculator`, `Uas7ChartCard`                                 |
| `EPIC-08`    | A3: Theo dõi tổn thương da 3 cấp & Body Map SVG                                  | Wave 2                                  | **Hoàn thành**      | `Episode → Location (BodyMapSvg) → Photo (start/peak/normal)`, `DatePickerField`, `lesionValidator`                                                                              |
| `EPIC-09`    | A3: `AiPredictClient` độc lập (5s timeout, fallback) & Nối `LesionPhotoScreen`   | Wave 2 (`09a`) & Wave 3 (`09b`)         | **Hoàn thành**      | `aiPredictClient` tách khỏi `apiClient` (`POST /predict`), hard timeout `5s`, fallback nhập tay cả `hives_count` & `local_auas`                                                  |
| `EPIC-10`    | B: Luồng Bác sĩ — Tìm/Tạo BN, Pending Queue, Chi tiết & Chốt ca                  | Wave 1 (`10a`), Wave 3 (`10b1`, `10b2`) | **Hoàn thành**      | Đã nâng cấp lên không gian **Doctor V3** (4 tab đáy, `DoctorHome`, `DoctorPatientRecords`, `DoctorCreateMedicalRecord`, `DoctorSchedule`, 14 màn `doctor-clinical`)              |
| `EPIC-11`    | B: Luồng Bác sĩ — Chỉ định Xét nghiệm, Nhập kết quả & Kê đơn                     | Wave 2                                  | **Hoàn thành**      | `lab01/02`, `PUT .../result`, `rx01`, **`GET /api/v1/medicines`** (gợi ý thuốc tối đa 5 mục trên `PrescriptionScreen` & `DoctorDrugOrderSheet`)                                  |
| `EPIC-12b0`  | D: Kiểm thử tích hợp sớm Wave 1–2 & Benchmark Dynamic Form                       | Wave 3                                  | **Hoàn thành**      | `coreFlowsAndBenchmark.test.tsx` (`6/6` PASS) & [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](./uat/BENCHMARK_DYNAMIC_FORM.md)                                                          |
| `EPIC-12b1`  | D: Firebase Native SDK, Post-Login `token01`, Build & HTTPS/TLS                  | Wave 4                                  | **Hoàn thành**      | `@react-native-firebase/app` & `messaging` (guard an toàn khi thiếu config), `network_security_config`, `AppDelegate`/ATS, `coverageThreshold >= 80%`                            |
| `EPIC-12b2`  | D: Kiểm thử tích hợp & UAT Luồng Bệnh nhân + Deep-link                           | Wave 4                                  | **Hoàn thành**      | `patientFlow.test.tsx` (`7/7` PASS) & [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md)                                                                                          |
| `EPIC-12b3`  | D: Kiểm thử tích hợp & UAT Luồng Bác sĩ + Cô lập Role                            | Wave 4                                  | **Hoàn thành**      | `doctorFlow.test.tsx` (**`6/6` PASS**, gồm 2 test tích hợp V3 mới) & [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md)                                                             |
| `EPIC-12b4a` | D: Tài liệu Hướng dẫn Sử dụng (Patient & Doctor) & `README.md`                   | Wave 4                                  | **Hoàn thành**      | [`docs/USER_GUIDE.md`](./USER_GUIDE.md) & [`README.md`](../README.md)                                                                                                            |
| `EPIC-12b4b` | D: Checklist Backend (`USE_MOCK`) & Báo cáo Tổng kết Phát hành                   | Wave 4                                  | **Hoàn thành**      | [`docs/BACKEND_SWITCH_CHECKLIST.md`](./BACKEND_SWITCH_CHECKLIST.md) & [`docs/RELEASE_REPORT.md`](./RELEASE_REPORT.md)                                                            |
| **Wave 4.5** | Bugfix Gate trước Release Gate                                                   | Wave 4.5                                | **Hoàn thành**      | Vá flaky `ProfileNavigator.test.tsx` (`waitFor`) & nâng `mediaUploadQueue.ts` vượt ngưỡng `80%` branches                                                                         |

### 1.1. Bổ sung Gap Remediation (Wave 1–3, `2026-12-10`)

| Hạng mục                                   | Repo              | Trạng thái     | Điểm mới đã triển khai                                                                                                                                                                                                                                                                             |
| ------------------------------------------ | ----------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mobile UX & Profile Bác sĩ** (`02`)      | `DrMayDayMobile`  | **Hoàn thành** | Đăng xuất gọi `POST /api/v1/auth/logout` thật; Bác sĩ xem/cập nhật cơ sở qua `GET/PUT /api/v1/profile/employee` & `GET /api/v1/branches`; bấm bệnh nhân điều hướng sang **`DoctorPatientRecords`** (nâng cấp thêm từ `87cdc20`).                                                                   |
| **Silent Refresh & Email Auth** (`09`)     | `DrMayDayMobile`  | **Hoàn thành** | `interceptors.ts` hỗ trợ silent refresh token `single-flight` (`POST /api/v1/auth/refresh`) khi gặp `401`/`3001`–`3003`/`9998`; lưu/xoay vòng `refresh_token` trong Keychain; hỗ trợ đăng nhập & khôi phục mật khẩu bằng **Email** ngoài SĐT.                                                      |
| **FCM Foreground & 2-way Settings** (`10`) | `DrMayDayMobile`  | **Hoàn thành** | `ForegroundNotificationBanner` & `usePushNotificationListener` nhận push khi app đang mở (`onForegroundMessage`), tự refresh Inbox và deep-link; `notificationSettingsRepository` đồng bộ 2 chiều `GET/PUT /api/v1/notification-settings` với cache MMKV.                                          |
| **Backend Gap Remediation** (`01, 03–08`)  | `DrMayDayBackend` | **Hoàn thành** | `SchemaUpgradeRunner` tự nâng cấp DB Railway; `POST /api/v1/auth/refresh` + Email/OTP fallback; 9 API Form Builder CRUD; `Department` CRUD; `CloudinaryStorageService`; `FirebasePushNotificationSender` + `notification-settings` + `PrescriptionNotificationListener` + `Uas7ReminderScheduler`. |

### 1.2. Phát hành Warm Paper & Ink V3 & Cải tiến sau Wave 1–3 (`2026-12-10` → `2026-12-12`)

| Hạng mục / Mốc commit                                                              | Phạm vi & Điểm mới đã bàn giao trên `main`                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Warm Paper & Ink V3 Design System** (`9ff796c`)                                  | Chuẩn hóa bảng màu giấy ấm & mực tối (`src/core/theme/tokens.ts`), 5 trọng lượng font `Be Vietnam Pro` (`assets/fonts/`), mở rộng `src/core/ui/` lên **21 tệp** (`WarmCard`, `V3Badges`, `V3DataDisplay`, `BottomSheetModal`, `FilterChip`, `SegmentedControl`, `DatePickerField`, `SuccessBanner`, `useKeyboardAvoidance`...).                                                                                                                                                               |
| **Doctor Clinical V3 Workspace** (`9ff796c`, `d472cd2`)                            | Không gian Bác sĩ 4 tab (`Trang chủ`, `Bệnh nhân`, `Lịch khám`, `Hồ sơ`), `DoctorWorkspaceNavigator` **24 routes**, **14 màn hình `src/features/doctor-clinical/screens/*`** phủ đủ **9 nhóm CSU/CIndU** (`MAN`) / **8 nhóm** (`CAP`), **5 adapters** (gồm **Offline Draft Sync** 15 loại `pendingOps`, `promsLocalAdapter`, `doctorSignAdapter`, `hisSourceAdapter`), hub tự động tạo `POST /api/v1/exams`, tích hợp `GET /api/v1/doctor/schedule` và `GET/PUT /api/v1/exams/:examId/proms`. |
| **Hồ sơ theo Bệnh nhân & Tạo bệnh án hộ** (`87cdc20`, `91c58cd`)                   | Thêm **`DoctorPatientRecordsScreen`** (kiểm tra hồ sơ active tránh lỗi `1010`) và **`DoctorCreateMedicalRecordScreen`** (`DynamicFormWizard` với `allowEditPatientSections`, tự link ảnh & tự claim sang Hub); sửa điểm UAS7 (`PUT /api/v1/uas7-scores/:scoreId`), gợi ý danh mục thuốc (`GET /api/v1/medicines`).                                                                                                                                                                            |
| **UX, Quyền Media & Tương thích iOS** (`602a803`, `f846ef8`, `f392778`, `084a92a`) | `DatePickerField` (hỗ trợ mở nội tuyến trong `BottomSheetModal`), nâng cấp keyboard avoidance & chống cắt viền bo tròn, `SuccessBanner` sau đổi mật khẩu, bảo vệ quyền camera/thư viện, bản vá iOS `PHPickerViewController` + chuẩn hóa MIME (`image/jpg`/`heif`/`heic`) + `syncCompressedMediaMetadata` sau nén, và tài liệu build/test iPhone không cần Mac ([`docs/IOS_SIDELOAD_TESTING.md`](./IOS_SIDELOAD_TESTING.md)).                                                                  |

---

## 2. Tổng kết Kiến trúc theo 6 ADR (`0001` → `0006`)

| ADR          | Quyết định kiến trúc                                                    | Hiện thực trong mã nguồn                                                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **ADR-0001** | React Native Community CLI thuần + TypeScript                           | RN `0.88.1`, React `19.3.0`, TS `6.x`, Node `>= 22.11.0`, New Arch + Hermes; Android Gradle `9.4.1` / SDK `24–37`; iOS `15.1+`, Xcode `26+`, `use_frameworks: dynamic`                                                      |
| **ADR-0002** | `Slide APIs` + Clinical V3 Contracts & `USE_MOCK` theo module           | **14 cờ** tại [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts): **13/14 module nối API thật trên runtime** (`auth`/`profile`: `false`, **11** module: `IS_TEST_RUNTIME`), chỉ `aiPredict: true` còn mock |
| **ADR-0003** | 1 ứng dụng đa Role (`PATIENT`/`DOCTOR`), Feature-First, Warm Paper V3   | `RootNavigator` tách `AuthStack`, `PatientTabs` (5 tab), `DoctorRootStack` (4 tab V3 + 24 routes + modal `ClinicalFlow`); Silent Refresh Token `single-flight` trước khi dọn Keychain + MMKV                                |
| **ADR-0004** | MMKV mã hóa Read-Only + Mở rộng Hybrid Draft Sync cho Bác sĩ V3         | Tách 2 instance MMKV (`drmayday-medical-cache` mã hóa vs `drmayday-preferences`); giữ Read-Only cho Bệnh nhân/tác vụ chốt, bổ sung hàng đợi **Offline Draft Sync (15 ops)** cho 9 nhóm lâm sàng Bác sĩ V3                   |
| **ADR-0005** | Dynamic Form Engine: Zod coercion, Multi-step Section, giữ-rồi-strip    | `zodCoercion.ts` (4 helper); `DynamicFormWizard` phục vụ 4 màn (`Create/Detail` Bệnh nhân, `DoctorCreateMedicalRecord`, legacy `DoctorCaseDetail`); Bác sĩ V3 9 nhóm dùng Structured Forms riêng                            |
| **ADR-0006** | Upload ảnh (2 bước Slide APIs / 1 bước V3) & `AiPredictClient` fallback | `MediaUploadQueue` (`img01` → `ansimg01`/`lphoto01`, timeout `60s`, nén `1920px` JPG `0.8`, vá iOS `PHPicker`/MIME) + nhánh 1 bước `POST /api/v1/attachments` của Bác sĩ V3; `aiPredictClient` timeout cứng `5s`            |

---

## 3. Kết quả Kiểm thử & Bảng Coverage Thực đo

### 3.1. Kết quả chạy Gate trên `main` (`2026-12-12`)

- **Mobile (`DrMayDayMobile`)**:
  - `npm run typecheck` (`tsc --noEmit`): **PASS** (`0` errors)
  - `npm run lint` (`eslint .`): **PASS** (`0` errors, `1` warning tại `App.tsx:22:5` `no-void`)
  - `npm test` (`jest --watchAll=false`): **PASS** — **`86/86` test suites, `665/665` tests** (`17.034 s`)
  - `npm run test:ci -- --coverage`: **PASS** — **`86/86` test suites, `665/665` tests** (`68.86 s`), đạt 100% `coverageThreshold` trong `jest.config.js` (`>= 80%` ở cả 4 chỉ số `statements`, `branches`, `functions`, `lines` cho `./src/core/` và toàn bộ 9 pure engines/validators).
- **Backend (`DrMayDayBackend`)** _(mốc xác minh trước đó trên `main` sau Wave 3)_:
  - `.\mvnw.cmd -B test`: **BUILD SUCCESS** — **319** test suites, **911** tests, `0` errors, `0` failures, `0` skipped.

### 3.2. Bảng Coverage Tổng thể & `src/core/**` (Thực đo `2026-12-12`, Mục tiêu `>= 80%`)

| Phạm vi                                                                          | % Stmts    | % Branch   | % Funcs    | % Lines    | Đánh giá mục tiêu `>= 80%`                                                                              |
| -------------------------------------------------------------------------------- | ---------- | ---------- | ---------- | ---------- | ------------------------------------------------------------------------------------------------------- |
| **All files**                                                                    | **83.66**  | **73.38**  | **86.12**  | **83.83**  | Stmts/Funcs/Lines đạt `> 80%` trên toàn bộ codebase đã mở rộng V3                                       |
| `src/core/api` (`apiClient`, `errorCodes`, `interceptors`, `zodCoercion`)        | **94.81**  | **85.87**  | **100.00** | **94.79**  | **Đạt**                                                                                                 |
| `src/core/config/mockConfig.ts`                                                  | **100.00** | **50.00**  | **100.00** | **100.00** | Stmts đạt; Branch `50%` (nhánh `Platform.OS === 'android'` dòng `40`)                                   |
| `src/core/navigation` (7 files)                                                  | **98.64**  | **90.19**  | **100.00** | **98.59**  | **Đạt**                                                                                                 |
| `src/core/session/sessionStore.ts`                                               | **83.60**  | **84.44**  | **100.00** | **83.33**  | **Đạt** (cả 4 chỉ số `> 80%`)                                                                           |
| `src/core/storage` (`QueryPersistProvider`, `keychainTokenStore`, `mmkvStorage`) | **66.66**  | **54.16**  | **78.57**  | **67.46**  | `keychainTokenStore.ts`: `100%`; `mmkvStorage.ts`: `79.31%` / `80.00%`; tổng `./src/core/` đạt `>= 80%` |
| `src/core/theme` (`ThemeProvider`, `tokens`)                                     | **100.00** | **100.00** | **100.00** | **100.00** | **Đạt**                                                                                                 |
| `src/core/ui` (21 files)                                                         | **89.30**  | **86.88**  | **84.74**  | **90.63**  | **Đạt**                                                                                                 |

### 3.3. Bảng Coverage Pure Engines & Validators (Thực đo `2026-12-12`, khóa tại `jest.config.js`)

| Module / File                                           | % Stmts    | % Branch  | % Funcs    | % Lines    | Đánh giá `coverageThreshold >= 80%` |
| ------------------------------------------------------- | ---------- | --------- | ---------- | ---------- | ----------------------------------- |
| `src/features/ai-predict/api/aiPredictClient.ts`        | **100.00** | **96.15** | **100.00** | **100.00** | **Đạt**                             |
| `src/features/dynamic-form/engine/visibilityEngine.ts`  | **97.59**  | **93.42** | **100.00** | **97.40**  | **Đạt**                             |
| `src/features/dynamic-form/engine/answerReducer.ts`     | **100.00** | **95.00** | **100.00** | **100.00** | **Đạt**                             |
| `src/features/dynamic-form/engine/formValidator.ts`     | **100.00** | **96.29** | **100.00** | **100.00** | **Đạt**                             |
| `src/features/notifications/services/deepLinkRouter.ts` | **97.14**  | **94.93** | **100.00** | **97.05**  | **Đạt**                             |
| `src/features/lesion/utils/lesionValidator.ts`          | **99.26**  | **98.38** | **100.00** | **99.26**  | **Đạt**                             |
| `src/features/clinical/utils/clinicalValidators.ts`     | **98.43**  | **89.83** | **100.00** | **98.43**  | **Đạt**                             |
| `src/features/media/services/mediaUploadQueue.ts`       | **100.00** | **88.09** | **100.00** | **100.00** | **Đạt**                             |
| `src/features/uas7/utils/uas7Calculator.ts`             | **100.00** | **93.75** | **100.00** | **100.00** | **Đạt**                             |

---

## 4. Tách biệt Kết quả: Jest Integration vs Build Native vs Device UAT

### 4.1. Jest Integration & Benchmark (Môi trường JS / Mock)

- **Suite [`__tests__/integration/coreFlowsAndBenchmark.test.tsx`](../__tests__/integration/coreFlowsAndBenchmark.test.tsx)** (`EPIC-12b0`): **PASS `6/6` tests**:
  1. Auth + Keychain/MMKV + `RootNavigator` + Profile + Logout.
  2. UAS7 Daily Score (`HSS7`/`ISS7`, chặn `1010`, khóa offline ADR-0004).
  3. Media Queue + Dynamic Form rẽ nhánh 2 cấp + giữ-rồi-strip.
  4. **Dynamic Form Benchmark `< 500ms`** trên fixture `tmpl-benchmark-50` (50 câu hỏi, 5 sections): **8 ms** (initial render + section switch), `DynamicFormWizard.test.tsx` (`8/8` tests): **17 ms** (theo [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](./uat/BENCHMARK_DYNAMIC_FORM.md)).
  5. Notifications & Deep-link Role Isolation (`CROSS_ROLE_DENIED`).
  6. Doctor Home / Patients List / Search / Create & Clinical (`docpat01/02`, `lab01`, kết quả XN, `rx01`, chặn `1009`).
- **Suite [`__tests__/integration/patientFlow.test.tsx`](../__tests__/integration/patientFlow.test.tsx)** (`EPIC-12b2` — [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md)): **PASS `7/7` tests** (A1 Auth/Profile/Logout, A2 Classify + Dynamic Form rẽ nhánh + `trigger_image_upload` + `medrec03`, Offline Read-only MMKV + khóa UAS7, A4 UAS7 + chặn `1010`, A3 Lesion 3 cấp + AI Predict fallback, A2 Clinical Read `lab02` & đơn thuốc, Notification Inbox + Deep-link Role Isolation).
- **Suite [`__tests__/integration/doctorFlow.test.tsx`](../__tests__/integration/doctorFlow.test.tsx)** (`EPIC-12b3` — [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md)): **PASS `6/6` tests**:
  1. Cô lập Role 2 chiều (`Doctor` ↔ `Patient`) & Deep-link.
  2. Tìm/Tạo BN (`docpat01`/`02`) + Hàng đợi Pending (`medrec04`/`06`/`07`) + chặn `1010`.
  3. Chi tiết ca + `ClinicalFlow` + chốt & khóa `medrec11`.
  4. Bảo mật `401`/`9998`/`3003` & chặn sai bác sĩ `1009`.
  5. **Điều hướng `DoctorTabs` V3** (4 tab đáy `Trang chủ` / `Bệnh nhân` / `Lịch khám` / `Hồ sơ`).
  6. **Doctor V3 E2E toàn tuyến**: `DoctorHome` → `DoctorPreExamSummary` → `DoctorDataSource` → `DoctorClinicalRecordHub` → 10 màn bước lâm sàng (9 nhóm CSU/CIndU) → `DoctorRecordReviewSign` → Done → `DoctorHome`.

### 4.2. Kiểm chứng Build Native (Android / iOS)

- **Android Gradle Build** (đo thực tế trên `main` không có `android/app/google-services.json`, môi trường OpenJDK `25.0.4.1` LTS, Android SDK `android-35`/`android-37.0`, Gradle `9.4.1`, `@react-native-firebase/app` & `messaging` `27.2.0` / Firebase BOM `35.2.0`):
  - `.\android\gradlew.bat :app:tasks`: **PASS** (`22 s`).
  - `.\android\gradlew.bat assembleDebug --no-daemon --console=plain`: **BUILD SUCCESSFUL in 5m 58s** (`423 actionable tasks`).
- **iOS Build & Sideload**: Đã thiết lập workflow GitHub Actions **Build iOS Unsigned IPA** (`.github/workflows/ios-unsigned-ipa.yml`, runner `macos-15`, Xcode `26+`, `use_frameworks: dynamic`) cùng hướng dẫn sideload trên iPhone không cần MacBook tại [`docs/IOS_SIDELOAD_TESTING.md`](./IOS_SIDELOAD_TESTING.md); kiểm chứng chạy build local trên macOS giữ trạng thái `Pending macOS/Xcode run`.

### 4.3. Device Smoke / Manual E2E & Live-API Check (Thiết bị thật / Emulator)

Theo [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](./uat/BENCHMARK_DYNAMIC_FORM.md), [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md), [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md) và [`docs/IOS_SIDELOAD_TESTING.md`](./IOS_SIDELOAD_TESTING.md):

- **Android Emulator Live E2E nền tảng (mốc `2026-12-09` trước V3 — `Medium_Phone_API_37.0` ↔ Railway HTTPS)**: `12/12` module nền tảng PASS (`47/47` ảnh chụp).
- **Kiểm thử thủ công trên thiết bị thật (Android & iOS Sideload) cho các luồng V3 & sau Wave 1–3** (`13/14` module live gồm `doctorClinical`, `doctorSchedule`, `DoctorPatientRecords`, `DoctorCreateMedicalRecord`, PROMs, Offline Draft Sync, sửa điểm UAS7, gợi ý thuốc `/medicines`, Silent Refresh, Email auth, `notification-settings` 2 chiều, iOS `PHPicker`/HEIC upload, FCM Push với config thật, System Font Scale `1.3x–1.5x`): **`Pending manual device/live run`**.

---

## 5. Giới hạn Đã biết (Known Issues)

- **Tổng hợp đến `2026-12-12`**: **`0` lỗi `priority/high`**.

1. **`[bug]` `[priority/low]` Jest open handle / worker force-exit & `act(...)` warning**:
   - Khi chạy full suite với `NavigationContainer` / `QueryClient` / `react-native-gifted-charts`, Jest báo `A worker process has failed to exit gracefully and has been force exited`, và `ClinicalScreens.test.tsx` in cảnh báo `act(...)` ở `LabRequestScreen` / `PrescriptionScreen`. Toàn bộ **`86/86` suites (`665/665` tests)** vẫn PASS; khuyến nghị chạy bằng `npm run test:ci`.
2. **`[blocked]` Chỉ còn `1/14` module (`aiPredict`) bật `USE_MOCK: true` (ADR-0002)**:
   - **`13/14` module** đã nối `DrMayDayBackend` thật trên runtime (`auth: false`, `profile: false`, **11** module dùng `IS_TEST_RUNTIME`); chỉ còn `aiPredict` chờ deploy dịch vụ Python AI riêng (vẫn có fallback nhập tay sau `5000ms`).
3. **`[triage]` Script E2E Android legacy & Kiểm thử live thiết bị cho V3 / iOS / FCM**:
   - `scripts/e2e-android-emulator.mjs` vẫn đang bám chế độ mock + UI Bác sĩ pre-V3 (3 tab), cần cập nhật theo Doctor V3 (4 tab). Ngoài ra chờ cấu hình `google-services.json` / `GoogleService-Info.plist` + `FCM_ENABLED=true` và chạy checklist UAT V3/iOS sideload trên thiết bị thật.

---

## 6. Khung Mô tả PR Release Tổng hợp (Wave 0 → Warm Paper & Ink V3)

```markdown
## Summary

Tổng hợp phát hành `DrMayDayMobile` (React Native `0.88.1` + TypeScript `6.x`) hoàn chỉnh luồng Bệnh nhân (A1–A4), Không gian khám Bác sĩ V3 (14 màn hình / 9 nhóm CSU–CIndU) và đồng bộ **13/14 module** với `DrMayDayBackend` (Railway HTTPS):

- **Wave 0 (`EPIC-01`)**: Core architecture (`api`, `storage` MMKV + Keychain, `session`, `theme`, `ui`, `navigation`, `config/USE_MOCK`), 11 contracts & Zod coercion.
- **Wave 1–3 (`EPIC-02..12b0`)**: Auth, Profile mapper 2 chiều, MediaUploadQueue 2 bước, UAS7 & biểu đồ, Dynamic Form Engine 4 tầng (`< 500ms`), Lesion 3 cấp + BodyMap SVG, Standalone `AiPredictClient` (5s fallback), Lab & Prescription, Notification Inbox & Deep-link Router.
- **Wave 4–4.5 (`EPIC-12b1..12b4b`) & Gap Remediation**: Firebase Native SDK + HTTPS/TLS guard, Silent Refresh Token `single-flight`, Email auth, `POST /api/v1/auth/logout`, Hồ sơ Bác sĩ (`/profile/employee` + `/branches`), `ForegroundNotificationBanner` FCM và đồng bộ 2 chiều `GET/PUT /api/v1/notification-settings`.
- **Warm Paper & Ink V3 & Hậu Wave 1–3**: Hệ thiết kế Warm Paper & Ink (`Be Vietnam Pro`, 21 UI files), 4 tab Bác sĩ V3 + 24 routes (`DoctorHome`, `DoctorSchedule`, `DoctorPatientRecords`, `DoctorCreateMedicalRecord`, 14 màn `doctor-clinical` 9 nhóm CSU/CIndU), Hub auto-exam, PROMs (`/exams/:examId/proms`), Offline Draft Sync (15 ops), sửa điểm UAS7 (`PUT /uas7-scores/:scoreId`), gợi ý thuốc (`/medicines`), `DatePickerField`, banner đổi mật khẩu và bản vá tương thích iOS (`PHPicker`, HEIC/MIME, `syncCompressedMediaMetadata`, `docs/IOS_SIDELOAD_TESTING.md`).

## Verification

- Mobile (`DrMayDayMobile` — `2026-12-12`):
  - `npm run typecheck`: PASS (`0` errors)
  - `npm run lint`: PASS (`0` errors, `1` warning tại `App.tsx:22:5`)
  - `npm run test:ci -- --coverage`: PASS (`86/86` suites, `665/665` tests; All files `83.66%` Stmts / `73.38%` Branch / `86.12%` Funcs / `83.83%` Lines; 100% đạt `coverageThreshold >= 80%`)
  - Integration suites: `coreFlowsAndBenchmark` (`6/6`, benchmark `8 ms`), `patientFlow` (`7/7`), `doctorFlow` (`6/6`)
  - Android Gradle (`.\android\gradlew.bat assembleDebug --no-daemon`): **BUILD SUCCESSFUL in 5m 58s** (khi chưa có `google-services.json`)
- Backend (`DrMayDayBackend`, mốc Wave 3):
  - `.\mvnw.cmd -B test`: **BUILD SUCCESS** (`319` suites, `911` tests, `0` failures)
- Device / Live E2E: Nền tảng pre-V3 đã PASS `12/12` module (`2026-12-09`); checklist thiết bị thật cho V3 & iOS Sideload ở trạng thái `Pending manual device/live run`.
```
