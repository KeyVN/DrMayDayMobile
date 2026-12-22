# Checklist Tắt `USE_MOCK` & Đối Soát Hợp Đồng API Backend (`feat/sync-team-api-170`)

- **Mốc mã nguồn**: Nhánh `feat/sync-team-api-170`, **HEAD `e1bfcd1`** (`2026-12-22`), **`226` tệp `src/` (`90.325` LOC, `54` màn hình)**, **`112/112` suites / `980/980` tests PASS**.
- **Trạng thái kết nối**: **`14/15` module** đã nối API thật ở runtime (`auth`/`profile`: `false`, `12` module: `IS_TEST_RUNTIME`; chỉ `aiPredict: true` còn mock fallback `5s`) tới **`TEAM_API_BASE_URL = http://160.191.46.107:8090`**.
- **Lưu ý bảo toàn `main`**: Nhánh `main` vẫn giữ nguyên `PRODUCTION_API_BASE_URL` (Railway HTTPS). Khi merge `feat/sync-team-api-170` vào `main`, **bắt buộc** đổi `API_BASE_URL` về `PRODUCTION_API_BASE_URL` và tắt cleartext HTTP không cần thiết.

---

## 1. Cấu hình kết nối & Nguyên tắc chuyển đổi

### 1.1. Tham số mạng mặc định tại `src/core/config/mockConfig.ts`

| Hằng số | Giá trị hiện tại | Ghi chú |
| --- | --- | --- |
| `PRODUCTION_API_BASE_URL` | `https://drmaydaybackend-production.up.railway.app` | Endpoint Railway HTTPS **bắt buộc** khi merge vào `main` / build production. |
| `TEAM_API_BASE_URL` | `http://160.191.46.107:8090` | Server staging nhóm (OpenAPI 170) đang dùng trên nhánh `feat/sync-team-api-170`. |
| `LOCAL_API_BASE_URL` | `http://10.0.2.2:8080` (Android) / `http://localhost:8080` (iOS) | Dùng khi trỏ về Backend chạy Docker/local. |
| `API_BASE_URL` | `TEAM_API_BASE_URL` _(đổi về `PRODUCTION_API_BASE_URL` trước khi merge `main`)_ | Hằng số mà `apiClient` sử dụng mặc định. |
| `AI_PREDICT_BASE_URL` | `http://10.0.2.2:8000` (Android) / `http://localhost:8000` (iOS) | Dịch vụ AI Predict độc lập, không đi qua JWT interceptor của `apiClient`. |
| `API_TIMEOUT_MS` | `15000` (15 giây) | Timeout mặc định; riêng upload ảnh (`/api/v1/attachments`) ghi đè `60000` ms (`60` giây). |
| `AI_PREDICT_TIMEOUT_MS` | `5000` (5 giây) | Hard timeout cho `AiPredictClient` (ADR-0006, cưỡng bức thêm `AbortController`); quá `5s` fallback nhập tay. |

### 1.2. Chuẩn mã phản hồi `1000–1012` & Chuẩn hóa Role (OpenAPI 170 / `e1bfcd1`)

- **Mã thành công**: Mobile coi `1000` (`isApiSuccessCode`) là thành công tại [`src/contracts/api.contract.ts`](../src/contracts/api.contract.ts).
- **Việt hóa lỗi API tập trung**: Từ Deep QA Wave 1 (`4c38c83`), `errorCodes.ts` tự động Việt hóa các thông báo tiếng Anh mặc định từ server, trích xuất `field_errors`, đồng thời bảo toàn nguyên văn thông báo tiếng Việt chi tiết cùng `code`/`rawCode` để xử lý chính xác `409`/`1005`.
- **Silent Refresh Token (Single-Flight)**: Khi gặp HTTP `401` hoặc mã hết hạn `1002` (`3001`/`3002`/`3003`), trừ mã xác thực `1007`/`1008`/`3008`/`3021` và các endpoint `/auth/login`, `/auth/register`, `/auth/refresh-token`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `interceptors.ts` gọi `POST /api/v1/auth/refresh-token` một lần duy nhất (`single-flight`). Đã chặn banner đỏ `401` ngay sau khi người dùng chủ động đăng xuất (`487d7ee`).
- **Bảng 12 mã lỗi chuẩn (`1001–1012`)** tại [`src/core/api/errorCodes.ts`](../src/core/api/errorCodes.ts):
  - `1001`: Thiếu/sai tham số hoặc validation (`400`/`422`)
  - `1002`: Hết hạn phiên đăng nhập (`401`, `3001`/`3002`/`3003` → silent refresh)
  - `1003`: Không có quyền / sai `assigned_doctor_id` (`403`, `3102`/`3103`/`3106`)
  - `1004`: Không tìm thấy dữ liệu / chưa có hồ sơ active (`404`)
  - `1005`: Xung đột / trùng ngày UAS7–AAS7 / hồ sơ đã khóa hoặc đang active (`409`)
  - `1006`: Rate limit (`429`)
  - `1007`: Sai thông tin đăng nhập / mật khẩu (`401`, `3008`, `isAuthExpired: false`)
  - `1008`: OTP / refresh token không hợp lệ (`401`, `3021`, `isAuthExpired: false`)
  - `1009`: Kích thước tệp vượt giới hạn (`413`)
  - `1010`: Định dạng tệp/dữ liệu không hỗ trợ (`415`)
  - `1011`: Dịch vụ tạm gián đoạn (`502`/`503`/`504`)
  - `1012`: Lỗi nội bộ máy chủ (`500`)
- **Chuẩn hóa Role** (`src/contracts/auth.contract.ts`, `src/features/auth/api/authMapper.ts`): `DOCTOR`/`BAC_SI`/`BACSI`/`role_id=2` → `'DOCTOR'`; `PATIENT`/`BENH_NHAN`/`BENHNHAN`/`role_id=4` → `'PATIENT'`; từ chối `ADMIN`.

---

## 2. Bảng đối chiếu đầy đủ 15 cờ `USE_MOCK` (`14/15` đã nối API thật)

> `IS_TEST_RUNTIME` tự động trả `false` trên app thật (Android/iOS) và `true` trong môi trường Jest (`JEST_WORKER_ID`).

| # | Cờ trong `USE_MOCK` | Giá trị trong `mockConfig.ts` | Module / Repository sử dụng | Trạng thái OpenAPI 170 | Ghi chú hợp đồng & điểm mới đến `e1bfcd1` |
| --- | --- | --- | --- | --- | --- |
| 1 | `auth` | `false` | `authRepository` (`login`, `refreshToken`, `logout`, `forgotPassword`, `resetPassword`, `changePassword`) | **Đã nối API thật** | `/login`, `/refresh-token` (`single-flight`), `/logout`, `/change-password`. _(Lưu ý: `Quên mật khẩu` staging đang HTTP `500`.)_ |
| 2 | `signup` | `IS_TEST_RUNTIME` (`false` runtime) | `authRepository.register` | **Đã nối API thật** | `POST /api/v1/auth/register`, đầy đủ trường thông tin, chặn trùng `1005`. |
| 3 | `profile` | `false` | `profileRepository` (`getProfile`, `updateProfile`, `uploadProfileAvatar`, `deleteProfileAvatar`, `listBranches`) | **Đã nối API thật** | `/profile/person` (`street_address`, giữ nguyên `date_of_birth` khi năm sinh không đổi — `e1bfcd1`), `/profile/patient` (**5 enum nghề nghiệp**), `/profile/employee`, `PUT/DELETE /profile/avatar`. |
| 4 | `notificationSettings` | `IS_TEST_RUNTIME` (`false` runtime) | `notificationSettingsRepository` + `notificationSettingsStore` | **Đã nối API thật** | `GET/PUT /api/v1/notification-settings` đồng bộ 2 chiều với `drmayday-preferences` kèm fallback an toàn. |
| 5 | `media` | `IS_TEST_RUNTIME` (`false` runtime) | `mediaRepository` | **Đã nối API thật** | `POST/GET/DELETE /api/v1/attachments` (`multipart/form-data`, timeout `60s`, nén `1920px` JPG, chuẩn hóa MIME iOS). |
| 6 | `template` | `IS_TEST_RUNTIME` (`false` runtime) | `templateRepository` | **Đã nối API thật** | `/templates/all`, `/templates/{id}`, `/medical_records/{id}/answers`, `/answer-images`; fallback `A.1–A.9` (`organ_3tier`) & `B.1–B.10` (`matrix_cards`, `medication_list`). |
| 7 | `medicalRecord` | `IS_TEST_RUNTIME` (`false` runtime) | `patientRecordRepository`, `preVisitReportRepository`, `doctorCaseDetailRepository` | **Đã nối API thật** | `POST /api/v1/medical_records` (BN), `/patients/{id}/medical-records/history`, `/exams?record_id=`, `GET/PUT /exams/{id}/pre-visit-report` (**B.9/B.10**), tự lưu nháp MMKV (`formDraftStore`). |
| 8 | `triage` | `IS_TEST_RUNTIME` (`false` runtime) | `triageRepository` + `RedAlertScreeningScreen` | **Đã nối API thật** | `GET /triage/red-alert/config`, `POST/GET /triage/red-alert`, `POST .../attach-patient` (chỉ role `PATIENT` — `b6f7408`), `PUT .../emergency-call` (`tel:115`), màn `0.3` sơ cứu. |
| 9 | `uas7` | `IS_TEST_RUNTIME` (`false` runtime) | `uas7Repository` + `aas7Repository` | **Đã nối API thật** | `/uas7-scores*`, `/patients/{id}/uas7-cycles`, `/uas7-cycles/{id}`, `Uas7SevenDayStrip`, `/aas7-scores*` (3 ca giờ `0h–8h`, `8h–16h`, `16h–0h`), xử lý `409`/`1005` EN/VI, UTC+7. |
| 10 | `lesion` | `IS_TEST_RUNTIME` (`false` runtime) | `lesionRepository` | **Đã nối API thật** | `/lesion-episodes*`, `/lesion-locations?episode_id=`, `/lesion-photos?location_id=`, nối `record_id` 3 cấp, giờ VN, nhãn Việt. |
| 11 | `aiPredict` | `true` | `aiPredictClient` (`POST /predict`) | **Chưa deploy AI service** | Chạy ở `AI_PREDICT_BASE_URL`, hard timeout `5000ms` + `AbortController` và fallback nhập tay. |
| 12 | `doctor` | `IS_TEST_RUNTIME` (`false` runtime) | `doctorPatientRepository`, `doctorPendingRepository`, `doctorCaseDetailRepository`, `doctorScheduleRepository` | **Đã nối API thật** | `/doctor/patients/search`, `/doctor/patients/{id}` (kèm **BHYT**), `/doctor/schedule`, `/medical_records/{id}/answers`, đóng hồ sơ `PUT /medical-records/{id}`. |
| 13 | `doctorClinical` | `IS_TEST_RUNTIME` (`false` runtime) | `examRepository`, `clinicalCatalogRepository`, `clinicalDraftSyncEngine` | **Đã nối API thật** | `GET/PUT /proms`, `/activity-assessments`, `/lab-results`, `/stop-instructions`, `/prescriptions`, `/attachments`, Offline Draft Sync `15` ops (dừng sớm ở `1003`/`1005`). |
| 14 | `clinical` | `IS_TEST_RUNTIME` (`false` runtime) | `clinicalRepository` | **Đã nối API thật** | `GET/PUT /lab-results`, `GET/POST /prescriptions`, `PUT /prescriptions/{id}`, `/stop-instructions`, `GET /medicines` (autocomplete danh mục thuốc). |
| 15 | `notifications` | `IS_TEST_RUNTIME` (`false` runtime) | `notificationRepository` + `usePushNotificationListener` | **Đã nối API thật** | `POST /notifications/token` (`fcm_token`, `device_type`), `GET/PUT/DELETE /notifications*`, deep-link resolver cho `general`/Đơn thuốc, `appointment`, `lab_result`. |

---

## 3. Ràng buộc Staging & Điểm Phụ thuộc Backend / Hạ tầng còn lại

### 3.1. Ràng buộc dữ liệu trên server staging `160.191.46.107:8090`

1. **5 giá trị enum nghề nghiệp chuẩn (`profileMapper.ts`)**: Server staging chỉ chấp nhận chính xác 5 giá trị:
   - `'Cong nhan'`
   - `'Nong dan'`
   - `'Hoc sinh - Sinh vien'`
   - `'Can bo cong chuc'`
   - `'Khac'`
   - _Mobile đã chuẩn hóa alias tiếng Việt có dấu sang 5 enum này qua `normalizeBackendOccupation()`, nhưng khi demo/nhập tay nghề tự do cần lưu ý hành vi backend staging._
2. **Bảo toàn `date_of_birth` khi cập nhật hồ sơ (`e1bfcd1`)**: Mobile giữ nguyên `date_of_birth` gốc từ server nếu người dùng không thay đổi năm sinh.
3. **Bảo vệ dữ liệu hồ sơ `record_id = 3` và chống trùng ngày UAS7/AAS7 (`409`/`1005`)**: Không chốt đóng (`close`) `record_id = 3` khi demo để giữ nguyên dữ liệu kiểm chứng cho cả hai vai trò; tránh ghi trùng ngày UAS7/AAS7.

### 3.2. Các hạng mục còn phụ thuộc Backend / Y khoa / Hạ tầng Production

1. **`Quên mật khẩu` staging trả HTTP `500`**: Cần Backend kiểm tra và sửa endpoint khôi phục mật khẩu trên `160.191.46.107:8090` (client đã đồng bộ payload `phone_number`, `reset_token`, `confirm_password`).
2. **`aiPredict` (`USE_MOCK.aiPredict = true`)**: Chỉ chuyển sang `false` khi dịch vụ Python AI Predict được triển khai và khai báo `AI_PREDICT_BASE_URL` (HTTPS + `X-API-Key`).
3. **FCM Push Notification thật**: Backend cần `FCM_ENABLED=true` + `FIREBASE_CREDENTIALS_JSON`; Mobile cần `android/app/google-services.json` và `ios/DrMayDayMobile/GoogleService-Info.plist` (khi thiếu config, `firebaseMessagingAdapter` tự fallback sang `noopMessagingAdapter`).
4. **Cloudinary & SMTP Production**: Production cần `APP_STORAGE_PROVIDER=cloudinary` + `CLOUDINARY_*` để lưu ảnh bền vững và `spring.mail.*` cho email OTP.
5. **Mở rộng schema chờ Backend / Y khoa (ngoài phạm vi Đợt 3)**:
   - *Slide 4*: Tra cứu Mã HIS và trường Chiều cao / Cân nặng trên `/api/v1/profile/patient`.
   - *Slide 16*: Bộ câu hỏi chi tiết tiếng Việt chuẩn hóa cho `UCT`, `AECT`, `DLQI`, `CU-Q2oL`.

---

## 4. Checklist Chuyển Môi trường trước khi Merge `feat/sync-team-api-170` → `main`

- [ ] Đổi `API_BASE_URL = PRODUCTION_API_BASE_URL` (`https://drmaydaybackend-production.up.railway.app`) trong `src/core/config/mockConfig.ts`.
- [ ] Xác nhận Backend production (Railway) đã đồng bộ đầy đủ schema OpenAPI 170 (gồm `/triage/red-alert*`, `/aas7-scores*`, `/exams/{id}/pre-visit-report`, `/profile/avatar`, `/notifications/token`, `/refresh-token`, `/branches`).
- [ ] Rà lại `android/app/src/main/res/xml/network_security_config.xml`: gỡ cleartext HTTP cho IP staging `160.191.46.107` trên bản Release production.
- [ ] Chạy lại `npm run typecheck`, `npm run lint`, `npm run test:ci -- --coverage` và xác nhận xanh 100%.
- [ ] Bổ sung `google-services.json` / `GoogleService-Info.plist` (nếu bật FCM production) và smoke-test 2 vai trò trên endpoint HTTPS chính thức.
