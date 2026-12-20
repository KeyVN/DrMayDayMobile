# Checklist Tắt `USE_MOCK` & Đối Soát Hợp Đồng API Backend (`EPIC-12b4b`)

Tài liệu này phản ánh trạng thái kết nối thực tế giữa **Backend (`DrMayDayBackend`)** và **Mobile (`DrMayDayMobile`)** sau khi hoàn tất **Wave 1–3 Gap Remediation**, **Warm Paper & Ink V3**, **Doctor Clinical V3** (9 nhóm CSU/CIndU, `DoctorPatientRecords`, `DoctorCreateMedicalRecord`, `DoctorSchedule`, PROMs, Offline Draft Sync) và các bản vá tương thích media iOS, cùng kịch bản **Live-API Contract Smoke Test** cho **13/14 module đang nối API thật** và điều kiện mở khóa `aiPredict`.

---

## 1. Cấu hình kết nối & Nguyên tắc chuyển đổi

### 1.1. Tham số mạng mặc định tại `src/core/config/mockConfig.ts`

| Hằng số                   | Giá trị hiện tại                                                                | Ghi chú                                                                                                                                                              |
| ------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PRODUCTION_API_BASE_URL` | `https://drmaydaybackend-production.up.railway.app`                             | Endpoint Railway HTTPS bắt buộc khi merge vào `main` / build production.                                                                                             |
| `TEAM_API_BASE_URL`       | `http://160.191.46.107:8090`                                                    | Server staging nhóm (OpenAPI 170) dùng để smoke-test trên nhánh `feat/sync-team-api-170`.                                                                            |
| `LOCAL_API_BASE_URL`      | `http://10.0.2.2:8080` (Android) / `http://localhost:8080` (iOS)                | Dùng khi trỏ về Backend chạy Docker/local.                                                                                                                           |
| `API_BASE_URL`            | `TEAM_API_BASE_URL` _(đổi về `PRODUCTION_API_BASE_URL` trước khi merge `main`)_ | Hằng số mà `apiClient` sử dụng mặc định.                                                                                                                             |
| `AI_PREDICT_BASE_URL`     | `http://10.0.2.2:8000` (Android) / `http://localhost:8000` (iOS)                | Dịch vụ AI Predict độc lập, không đi qua JWT interceptor của `apiClient`.                                                                                            |
| `API_TIMEOUT_MS`          | `15000` (15 giây)                                                               | Timeout mặc định cho `apiClient`; riêng endpoint upload ảnh (`/api/v1/attachments`) ghi đè `60000` ms (`60` giây) theo `MEDIA_UPLOAD_CONSTRAINTS.UPLOAD_TIMEOUT_MS`. |
| `AI_PREDICT_TIMEOUT_MS`   | `5000` (5 giây)                                                                 | Hard timeout cho `AiPredictClient` (ADR-0006, cưỡng bức thêm `AbortController`); quá 5s sẽ fallback nhập tay.                                                        |

### 1.2. Chuẩn mã phản hồi & Chuẩn hóa Role (ADR-0002 / OpenAPI 170)

- **Mã thành công**: Mobile chỉ coi `1000` (`isApiSuccessCode`) là thành công tại [`src/contracts/api.contract.ts`](../src/contracts/api.contract.ts).
- **Silent Refresh Token (Single-Flight)**: Khi gặp HTTP `401` hoặc mã hết hạn `1002` (`3001`/`3002`/`3003`), trừ mã xác thực `1007`/`1008`/`3008`/`3021` và trừ `/auth/login`, `/auth/register`, `/auth/refresh-token`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `interceptors.ts` gọi `POST /api/v1/auth/refresh-token` một lần duy nhất (`single-flight`), bảo toàn `user`/Keychain token khi payload tối giản và chỉ xóa phiên + MMKV khi refresh thất bại do lỗi xác thực (không xóa nháp khi `NETWORK_ERROR`/`TIMEOUT`/`1011`).
- **Bảng 12 mã lỗi chuẩn (`1001–1012`)** tại [`src/core/api/errorCodes.ts`](../src/core/api/errorCodes.ts):
  - `1001`: Thiếu/sai tham số hoặc validation (`400`/`422`, `2001`/`2002`/`2004`/`2005`/`6001`/`8001`)
  - `1002`: Hết hạn phiên đăng nhập (`401`, `3001`/`3002`/`3003` → silent refresh)
  - `1003`: Không có quyền / sai `assigned_doctor_id` (`403`, `3102`/`3103`/`3106`)
  - `1004`: Không tìm thấy dữ liệu / chưa có hồ sơ active (`404`, `2006`/`3007`/`3009`/`3010`/`3014`/`4001`/`6005`/`7001`/`8003`)
  - `1005`: Xung đột / trùng ngày UAS7-AAS7 / hồ sơ đã khóa hoặc đang active (`409`, `3006`/`4006`/`5002`/`6007`)
  - `1006`: Rate limit (`429`, `3022`)
  - `1007`: Sai thông tin đăng nhập / mật khẩu (`401`, `3008`, `isAuthExpired: false`)
  - `1008`: OTP / refresh token không hợp lệ (`401`, `3021`, `isAuthExpired: false`)
  - `1009`: Kích thước tệp vượt giới hạn (`413`, `6003`)
  - `1010`: Định dạng tệp/dữ liệu không hỗ trợ (`415`, `2003`)
  - `1011`: Dịch vụ tạm gián đoạn (`502`/`503`/`504`)
  - `1012`: Lỗi nội bộ máy chủ (`500`)
- **Chuẩn hóa Role** tại [`src/contracts/auth.contract.ts`](../src/contracts/auth.contract.ts) và [`src/features/auth/api/authMapper.ts`](../src/features/auth/api/authMapper.ts):
  - `DOCTOR`, `BAC_SI`, `BACSI`, hoặc `role_id = 2` → `'DOCTOR'`.
  - `PATIENT`, `BENH_NHAN`, `BENHNHAN`, hoặc `role_id = 4` → `'PATIENT'`.
  - Role khác (ví dụ `ADMIN`) bị từ chối rõ ràng để chống điều hướng nhầm màn hình.

---

## 2. Bảng đối chiếu đầy đủ 15 cờ `USE_MOCK` (`14/15` đã nối API thật)

> Lưu ý: Trong [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts), `IS_TEST_RUNTIME` tự động trả về `false` trên ứng dụng thật (Android/iOS) và `true` khi chạy unit/integration test Jest (`JEST_WORKER_ID`). Không có biến môi trường riêng lẻ cho từng cờ `USE_MOCK`.

| #   | Cờ trong `USE_MOCK`    | Giá trị trong `mockConfig.ts`       | Module / Repository sử dụng                                                                                       | Trạng thái OpenAPI 170             | Ghi chú hợp đồng & điểm mới hiện hành                                                                                                                                                                     |
| --- | ---------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `auth`                 | `false`                             | `authRepository` (`login`, `refreshToken`, `logout`, `forgotPassword`, `resetPassword`, `changePassword`)         | **Đã nối API thật**                | `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh-token` (`single-flight`), `POST /api/v1/auth/logout`, `PUT /api/v1/auth/change-password`.                                                           |
| 2   | `signup`               | `IS_TEST_RUNTIME` (`false` runtime) | `authRepository.register` / `signup`                                                                              | **Đã nối API thật**                | `POST /api/v1/auth/register` (`RegisterPatientRequest`), mã trùng `1005`.                                                                                                                                 |
| 3   | `profile`              | `false`                             | `profileRepository` (`getProfile`, `updateProfile`, `uploadProfileAvatar`, `deleteProfileAvatar`, `listBranches`) | **Đã nối API thật**                | `/api/v1/profile/person`, `/profile/patient` (`emergency_contact_name_and_address`, `emergency_contact_phone_number`, `health_insurance_valid_until`), `/profile/employee`, `PUT/DELETE /profile/avatar`. |
| 4   | `notificationSettings` | `IS_TEST_RUNTIME` (`false` runtime) | `notificationSettingsRepository` + `notificationSettingsStore`                                                    | **Đã nối API thật**                | `GET/PUT /api/v1/notification-settings` đồng bộ 2 chiều với `drmayday-preferences`.                                                                                                                       |
| 5   | `media`                | `IS_TEST_RUNTIME` (`false` runtime) | `mediaRepository` (`uploadMedia`, `listAttachments`, `getMediaAttachment`, `deleteMediaAttachment`)               | **Đã nối API thật**                | `POST/GET/DELETE /api/v1/attachments` (`multipart/form-data`, timeout `60s`, Zod validation).                                                                                                             |
| 6   | `template`             | `IS_TEST_RUNTIME` (`false` runtime) | `templateRepository`                                                                                              | **Đã nối API thật**                | `GET /api/v1/templates/all`, `/templates/{id}`, `/medical_records/{id}/answers`, `/answer-images`.                                                                                                        |
| 7   | `medicalRecord`        | `IS_TEST_RUNTIME` (`false` runtime) | `patientRecordRepository`, `preVisitReportRepository`, `doctorCaseDetailRepository`                               | **Đã nối API thật**                | `/patients/{id}/medical-records/history`, `/medical-records/{id}`, `GET /exams?record_id=`, `GET/PUT /exams/{id}/pre-visit-report` (B.9), tự lưu nháp MMKV (`formDraftStore`).                            |
| 8   | `triage`               | `IS_TEST_RUNTIME` (`false` runtime) | `triageRepository` + `RedAlertScreeningScreen`                                                                    | **Đã nối API thật**                | `GET /api/v1/triage/red-alert/config`, `POST/GET /api/v1/triage/red-alert`, `POST .../attach-patient`, `PUT .../emergency-call` (kiểm tra chặt số `tel:`).                                                |
| 9   | `uas7`                 | `IS_TEST_RUNTIME` (`false` runtime) | `uas7Repository` + `aas7Repository`                                                                               | **Đã nối API thật**                | `/api/v1/uas7-scores*`, `/patients/{id}/uas7-cycles`, `/uas7-cycles/{id}`, dải 7 ngày `Uas7SevenDayStrip`, và nhật ký phù mạch `/api/v1/aas7-scores*`.                                                    |
| 10  | `lesion`               | `IS_TEST_RUNTIME` (`false` runtime) | `lesionRepository`                                                                                                | **Đã nối API thật**                | `/api/v1/lesion-episodes*`, `/api/v1/lesion-locations?episode_id=`, `/api/v1/lesion-photos?location_id=`.                                                                                                 |
| 11  | `aiPredict`            | `true`                              | `aiPredictClient` (`POST /predict`)                                                                               | **Dịch vụ AI riêng (Chưa deploy)** | Chạy ở `AI_PREDICT_BASE_URL`, hard timeout `5000ms` và fallback nhập tay.                                                                                                                                 |
| 12  | `doctor`               | `IS_TEST_RUNTIME` (`false` runtime) | `doctorPatientRepository`, `doctorPendingRepository`, `doctorCaseDetailRepository`, `doctorScheduleRepository`    | **Đã nối API thật**                | `GET /api/v1/doctor/patients/search`, `GET /api/v1/doctor/patients/{id}` (kèm BHYT), `/doctor/schedule`, `/medical_records/{id}/answers`, đóng hồ sơ qua `PUT /api/v1/medical-records/{id}`.              |
| 13  | `doctorClinical`       | `IS_TEST_RUNTIME` (`false` runtime) | `examRepository`, `clinicalCatalogRepository`, `clinicalDraftSyncEngine`                                          | **Đã nối API thật**                | `GET/PUT /api/v1/proms`, `GET/PUT /api/v1/activity-assessments`, `GET/PUT /api/v1/lab-results`, `GET/PUT /api/v1/stop-instructions`, `GET /api/v1/prescriptions`, đồng bộ nháp dừng sớm ở `1003`/`1005`.  |
| 14  | `clinical`             | `IS_TEST_RUNTIME` (`false` runtime) | `clinicalRepository`                                                                                              | **Đã nối API thật**                | `GET/PUT /api/v1/lab-results`, `GET/POST /api/v1/prescriptions`, `PUT /api/v1/prescriptions/{id}`, `GET /api/v1/medicines`.                                                                               |
| 15  | `notifications`        | `IS_TEST_RUNTIME` (`false` runtime) | `notificationRepository` + `usePushNotificationListener`                                                          | **Đã nối API thật**                | `POST /api/v1/notifications/token` (`fcm_token`, `device_type`), `GET/PUT/DELETE /api/v1/notifications*`.                                                                                                 |

---

## 3. Trạng thái Đối soát Endpoint & Hạ tầng còn cần cấu hình

### 3.1. Các sai lệch Schema đã đồng bộ xong

- **`auth` (`signup`, `refresh`, `login` email, `reset-password`, `change-password`)**: Backend đã triển khai đủ `POST /api/v1/auth/signup` (cả `PATIENT` & `DOCTOR`), `POST /api/v1/auth/refresh` (rotation), hỗ trợ `login_identifier` (SĐT/email/username), `forgot-password` / `reset-password` bằng SĐT hoặc Email.
- **`profile` (`/api/v1/profile/person`, `/patient`, `/employee`)**: Mobile đã hỗ trợ đầy đủ luồng Bác sĩ qua `GET/PUT /api/v1/profile/employee` và `GET /api/v1/branches`; Patient giữ tương thích `gender: "Nam" | "Nu"` và `occupation` enum không dấu.
- **`notification-settings` (`GET/PUT /api/v1/notification-settings`) & `POST /api/v1/notifications`**: Đồng bộ 2 chiều với bảng `user_notification_settings` và nhận thông báo đẩy/hộp thư.
- **`uas7`, `clinical` & `lesion`**: Đã đủ `PUT /api/v1/uas7-scores/:scoreId`, `PUT /api/v1/lab-requests/items/:id/result`, `GET /api/v1/medicines`, `GET /api/v1/prescriptions/medical-record/:id`, `GET /api/v1/lesion-photos/location/:location_id`.
- **Form Builder & Topology**: Backend đã mở 9 API Form Builder CRUD (`/api/v1/templates*`) và 5 API Department CRUD (`/api/v1/branches/{branch_id}/departments`, `/api/v1/departments/{department_id}`).
- **Doctor V3 (`doctor` & `doctorClinical`)**: Đã tích hợp đầy đủ lịch khám (`GET /api/v1/doctor/schedule`), lịch sử hồ sơ theo bệnh nhân & tạo bệnh án hộ (`DoctorPatientRecords` / `DoctorCreateMedicalRecord`), tự khởi tạo lượt khám (`/api/v1/exams`), PROMs (`GET/PUT /api/v1/exams/:examId/proms`), tiền sử, sẩn phù/phù mạch (`/api/v1/lesion-details/:recordType/:id`), test kích thích (`CINDU`), kết quả cận lâm sàng, đơn thuốc/hướng dẫn ngưng thuốc (có fallback nháp cục bộ), ảnh đính kèm (`/api/v1/attachments`), đồng bộ nháp ngoại tuyến và ký chốt ca (`/api/v1/medical-records/:id/close`).

### 3.2. Các điểm còn phụ thuộc hạ tầng / dịch vụ ngoài

1. **`aiPredict` (`USE_MOCK.aiPredict = true`)**:
   - Chỉ chuyển sang `false` khi dịch vụ Python AI Predict được deploy và khai báo URL thực tế tại `AI_PREDICT_BASE_URL`.
2. **FCM Push Notification thật (Backend + Mobile)**:
   - Backend cần đặt `FCM_ENABLED=true` và cung cấp `FIREBASE_CREDENTIALS_JSON`.
   - Mobile cần có `android/app/google-services.json` (Android) / `ios/DrMayDayMobile/GoogleService-Info.plist` (iOS) để `firebaseMessagingAdapter` nhận token/message thật (khi thiếu file config, adapter tự fallback an toàn sang `noopMessagingAdapter`).
3. **Cloudinary & Email OTP**:
   - Production Railway cần đặt `APP_STORAGE_PROVIDER=cloudinary` + `CLOUDINARY_*` để tránh mất file ảnh khi container restart; Email OTP cần cấu hình `spring.mail.*`.

---

## 4. Kịch bản Live-API Contract Smoke Test (`13/14` Module thật + `aiPredict`)

### 4.1. Cụm nền tảng (`auth: false`, `signup: IS_TEST_RUNTIME`, `profile: false`)

- **Xác thực, Email & Silent Refresh**:
  1. Đăng nhập bằng tài khoản `PATIENT` (`0912345678` / `Patient@123`) hoặc `DOCTOR` (`0987654321` / `Doctor@123`) bằng SĐT **hoặc Email** → điều hướng đúng `PatientTabs` / `DoctorRootStack`.
  2. Thử hết hạn `access_token` (giả lập `401`/`3001`/`3002`/`3003`/`9998`) trong khi `refresh_token` còn hạn → `interceptors.ts` gọi `POST /api/v1/auth/refresh` **1 lần** (`single-flight`) và tự retry thành công request gốc; khi `refresh_token` hết hạn/bị thu hồi → xóa Keychain + MMKV và về Login. Xác nhận lỗi `3008`/`3021` (HTTP 401 sai thông tin đăng nhập) map sang `1004` và không xóa phiên.
  3. Đổi mật khẩu (`PUT /api/v1/auth/change-password`) → tự đăng xuất và hiển thị `SuccessBanner` màu xanh trên `LoginScreen`. Bấm Đăng xuất → gọi `POST /api/v1/auth/logout` kèm `refresh_token`.
  4. Mở Đăng ký → chọn vai trò **Bệnh nhân** hoặc **Bác sĩ**, `POST /api/v1/auth/signup` tạo tài khoản mới và vào đúng `PatientTabs` / `DoctorRootStack`; trùng SĐT trả `1010`/`1004`.
- **Hồ sơ Bệnh nhân & Hồ sơ Bác sĩ**:
  1. Bệnh nhân cập nhật thông tin trên `ProfileScreen` (gồm chọn hạn BHYT qua `DatePickerField`) → `PUT /api/v1/profile/person` & `/profile/patient` trả `200`, dữ liệu giữ nguyên sau khi tải lại.
  2. Bác sĩ mở tab Hồ sơ → `GET /api/v1/profile/employee` & `GET /api/v1/branches` hiển thị đúng cơ sở công tác hiện tại, cho phép chọn cơ sở mới và lưu qua `PUT /api/v1/profile/employee`.

### 4.2. Cụm Media & Dynamic Form (`media`, `template`, `medicalRecord`)

- **Cờ `media` (`IS_TEST_RUNTIME`)**:
  1. Chọn ảnh từ thư viện/camera (Android kiểm tra xin quyền `CAMERA`/Alert thư viện; iOS kiểm tra `fullScreen` camera và mở thẳng `PHPickerViewController`, ảnh HEIC nén về `.jpg` `1920px` + đồng bộ MIME qua `syncCompressedMediaMetadata`) → `POST /api/v1/image-attachments/upload` (`img01`, timeout `60s`) trả `id` + `file_url` hợp lệ; chặn định dạng sai (`1003`), ảnh `> 10MB` (`1006`) và quá `10` ảnh (`1008`).
  2. Gọi `GET /api/v1/image-attachments/:id` (`img03`) và `DELETE /api/v1/image-attachments/:id` (`img05`) trả `200`.
- **Cờ `template` (`IS_TEST_RUNTIME`)**:
  1. Mở danh sách mẫu phiếu (`tmpl02`) và chi tiết (`tmpl03`) → render Wizard `< 500ms`, section `filled_by === 'doctor'` ẩn ở màn Bệnh nhân.
  2. Option có `trigger_image_upload === '1'` → upload ảnh (`img01`) → `POST /api/v1/answer-images` (`ansimg01`) & `DELETE /api/v1/answer-images/:id` (`ansimg04`).
- **Cờ `medicalRecord` (`IS_TEST_RUNTIME`)**:
  1. Phân loại (`medrec01` → `medrec02`) → tạo bệnh án ở cả 2 chế độ **`Lưu bản nháp` (`draft`)** và **`Nộp chính thức` (`pending`)** (`medrec03`) với rẽ nhánh và strip câu hỏi ẩn.
  2. Mở Lịch sử (`medrec13`), chi tiết (`medrec05/08`), sửa câu trả lời (`medrec10`), kiểm tra đọc offline từ MMKV Read-only.

### 4.3. Cụm Theo dõi Bệnh nhân (`uas7`, `lesion`, `aiPredict`)

- **Cờ `uas7` (`IS_TEST_RUNTIME`)**:
  1. Kiểm tra `GET /api/v1/uas7/eligibility` → chấm `HSS7` + `ISS7` + `note` (`POST /api/v1/uas7/scores`) → kiểm tra lịch sử/biểu đồ (`GET /api/v1/uas7/history`) và chặn tạo trùng ngày (`1010`).
  2. Chọn ngày hôm nay hoặc ngày quá khứ qua `DatePickerField` (`Ngày chấm điểm`) → bấm **`Chỉnh sửa điểm...`** → đổi `HSS7`/`ISS7` và bấm **`Lưu thay đổi điểm...`** (`PUT /api/v1/uas7-scores/:scoreId`), xác nhận cập nhật thành công và giữ nguyên `note`.
- **Cờ `aiPredict` (`true` — bật `false` khi đã deploy AI service)**:
  1. Chọn ảnh tổn thương → `POST /predict` trả `{ hives_count, local_auas, annotated_url }` trong `< 5s`; khi lỗi/timeout `> 5s` fallback nhập tay cả 2 chỉ số bình thường.
- **Cờ `lesion` (`IS_TEST_RUNTIME`)**:
  1. Tạo/sửa/xóa `Lesion Episode` (`lesion02/04/06`) → chọn Body Map tạo `Lesion Location` (`loc01`) → upload ảnh & lưu `Lesion Photo` (`lphoto01`) → xem qua `GET /api/v1/lesion-photos/location/:location_id` (`lphoto02`).

### 4.4. Cụm Bác sĩ & Cận lâm sàng (`doctor`, `doctorClinical`, `clinical`)

- **Cờ `doctor` (`IS_TEST_RUNTIME`)**:
  1. Mở tab **Bệnh nhân** (`DoctorPatientsListScreen`), lọc nâng cao (`DoctorPatientSearchScreen` → `DoctorPatientSearchResults`), tạo mới bệnh nhân (`docpat02`), **bấm vào 1 bệnh nhân** → mở **`DoctorPatientRecords`** (xem lịch sử hồ sơ, kiểm tra tự khóa nút `+ Tạo bệnh án mới` nếu đang có hồ sơ active, hoặc bấm **`+ Tạo bệnh án mới`** → `DoctorCreateMedicalRecord` → tự claim sang `DoctorClinicalRecordHub`).
  2. Mở tab **Lịch khám** (`DoctorScheduleScreen`) → kiểm tra `GET /api/v1/doctor/schedule` với 4 bộ lọc (`Hôm nay`, `Tuần này`, `Tái khám`, `Tất cả`).
  3. Lọc hàng đợi `pending` (`medrec04`), xem tóm tắt (`medrec06`), tiếp nhận ca (`medrec07` → `in_progress`, mở `DoctorPreExamSummary`), sửa section legacy nếu cần (`medrec10`), chốt ca (`medrec11` → `completed`); kiểm tra chặn `1009` / `1010`.
- **Cờ `doctorClinical` (`IS_TEST_RUNTIME`)**:
  1. Mở không gian khám V3 (`DoctorPreExamSummary` → `DoctorClinicalRecordHub`) → xác nhận Hub tự tạo lượt khám đầu tiên (`POST /api/v1/exams`) khi ca `in_progress`, tải danh mục `/api/v1/wheal-characteristics`, `/api/v1/test-types` và lịch sử `/api/v1/patients/:id/medical-records/history`.
  2. Lưu sinh hiệu/khám thực thể/sẩn phù & phù mạch (`/api/v1/lesion-details/:recordType/:id`)/tiền sử/chẩn đoán/test kích thích/**PROMs (`GET/PUT /api/v1/exams/:examId/proms`)**/đơn thuốc & chỉ dẫn ngừng thuốc (`stop-instructions`, kiểm tra fallback `is_local_draft: true` khi mất mạng)/ảnh bác sĩ (`POST /api/v1/attachments`, timeout `60s`).
  3. Kiểm tra **Offline Draft Sync**: tắt mạng, sửa mục lâm sàng trên Hub/9 nhóm → lưu `Nháp cục bộ` vào MMKV → bật mạng lại xác nhận tự đồng bộ (hoặc bấm `Đồng bộ ngay` trên `PatientStrip`), sau đó ký chốt ca 3 bước trên `DoctorRecordReviewSign` (`POST /api/v1/medical-records/:id/close`).
- **Cờ `clinical` (`IS_TEST_RUNTIME`)**:
  1. Tạo phiếu xét nghiệm (`lab01`), nhập kết quả (`PUT /api/v1/lab-requests/items/:id/result`) → Bệnh nhân thấy kết quả và nhận thông báo `lab_result`.
  2. Kê đơn thuốc (`rx01`) trên `PrescriptionScreen` và `DoctorDrugOrderSheet`: kiểm tra **gợi ý danh mục thuốc (`GET /api/v1/medicines`)** tối đa 5 gợi ý và fallback nhập tay khi mất mạng → Bệnh nhân xem qua `GET /api/v1/prescriptions/medical-record/:id` và nhận thông báo `rx:<medicalRecordId>`.

### 4.5. Cụm Thông báo & Cài đặt (`notifications`, `notificationSettings`)

- **Cờ `notifications` (`IS_TEST_RUNTIME`)**:
  1. Đăng nhập thành công → `POST /api/v1/device-tokens` (`token01`) đăng ký `fcm_token`.
  2. Mở Inbox (`notif01`), lọc theo 4 chip, phân trang, đánh dấu đã đọc (`notif02`), xóa thông báo (`notif04`).
  3. Khi app đang mở (foreground) nhận FCM push → `ForegroundNotificationBanner` tự trượt xuống, làm mới Inbox và bấm vào banner điều hướng chuẩn qua `deepLinkRouter` cho cả Patient (`appointment`, `lab_result`, `patient_lab:<id>`, `rx:<id>`, `prescription:<id>`, `uas7:<date>`, `uas7_history:<id>`) và Doctor V3 (`doctor_case:<id>`, `clinical_lab:<id>`, `clinical_rx:<id>`, `appointment`, `lab_result`).
- **Cờ `notificationSettings` (`IS_TEST_RUNTIME`)**:
  1. Mở màn Cài đặt thông báo → gọi `GET /api/v1/notification-settings` đồng bộ trạng thái từ server xuống UI & MMKV.
  2. Bật/tắt 4 công tắc hoặc `Khôi phục mặc định` → gọi `PUT /api/v1/notification-settings` (chặn khi offline, rollback khi API lỗi) và đồng bộ 2 chiều khi đăng nhập trên thiết bị khác.
