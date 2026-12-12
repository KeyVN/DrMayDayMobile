# Checklist Tắt `USE_MOCK` & Đối Soát Hợp Đồng API Backend (`EPIC-12b4b`)

Tài liệu này phản ánh trạng thái kết nối thực tế giữa **Backend (`DrMayDayBackend`)** và **Mobile (`DrMayDayMobile`)** sau khi hoàn tất **Wave 1–3 Gap Remediation** theo **ADR-0002** và **Doctor Clinical V3 (Warm Paper)**, cùng kịch bản **Live-API Contract Smoke Test** cho **13/14 module đang nối API thật** và điều kiện mở khóa `aiPredict`.

---

## 1. Cấu hình kết nối & Nguyên tắc chuyển đổi

### 1.1. Tham số mạng mặc định tại `src/core/config/mockConfig.ts`

| Hằng số                   | Giá trị hiện tại                                                 | Ghi chú                                                                     |
| ------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `PRODUCTION_API_BASE_URL` | `https://drmaydaybackend-production.up.railway.app`              | Endpoint Railway HTTPS dùng cho build/runtime mặc định.                     |
| `LOCAL_API_BASE_URL`      | `http://10.0.2.2:8080` (Android) / `http://localhost:8080` (iOS) | Dùng khi trỏ về Backend chạy Docker/local.                                  |
| `API_BASE_URL`            | `PRODUCTION_API_BASE_URL`                                        | Hằng số mà `apiClient` đang sử dụng mặc định.                               |
| `AI_PREDICT_BASE_URL`     | `http://10.0.2.2:8000` (Android) / `http://localhost:8000` (iOS) | Dịch vụ AI Predict độc lập, không đi qua JWT interceptor của `apiClient`.   |
| `API_TIMEOUT_MS`          | `15000` (15 giây)                                                | Timeout cho mọi request qua `apiClient`.                                    |
| `AI_PREDICT_TIMEOUT_MS`   | `5000` (5 giây)                                                  | Hard timeout cho `AiPredictClient` (ADR-0006); quá 5s sẽ fallback nhập tay. |

### 1.2. Chuẩn mã phản hồi & Chuẩn hóa Role (ADR-0002 / ADR-0005)

- **Mã thành công**: Mobile coi cả `1000` (OK) và `1001` (Created successfully trong bảng đặc tả ảnh Slide APIs) là thành công tại [`src/core/api/interceptors.ts`](../src/core/api/interceptors.ts).
- **Silent Refresh Token (Single-Flight)**: Khi gặp HTTP `401` hoặc mã hết hạn `3003`/`9998` (trừ `/auth/login`, `/auth/signup`, `/auth/refresh`, `/auth/logout`) và đang có `refreshToken` trong Keychain, `interceptors.ts` gọi `POST /api/v1/auth/refresh` một lần duy nhất (`single-flight`), cập nhật access/refresh token mới rồi retry request gốc; nếu refresh thất bại sẽ xóa Keychain + MMKV và điều hướng về Login.
- **Bảng ánh xạ mã lỗi `DrMayDayBackend` (`2xxx–8xxx`) → `Slide APIs` (`1002..9998`)** tại [`src/core/api/errorCodes.ts`](../src/core/api/errorCodes.ts):
  - `2001`, `2002`, `2005`, `6001`, `8001` → `1002` (Thiếu tham số / tham số không hợp lệ / HTTP 400)
  - `2003` → `1003` (Sai định dạng dữ liệu hoặc tệp)
  - `2004`, `3008`, `3021` → `1004` (Lỗi validation / thông tin xác thực không hợp lệ / HTTP 422)
  - `6003` → `1006` (File vượt quá 10MB / HTTP 413)
  - `3102`, `3103`, `3106` → `1009` (Không có quyền / sai `assigned_doctor_id` / HTTP 403)
  - `3006`, `4006`, `5002`, `6007` → `1010` (Xung đột / chấm trùng ngày UAS7 / hồ sơ đã `completed` / HTTP 409)
  - `3022` → `9995` (Thao tác quá nhanh / HTTP 429)
  - `2006`, `3007`, `3009`, `3010`, `3014`, `4001`, `6005`, `7001`, `8003` → `9994` (Không tìm thấy bản ghi / chưa có hồ sơ active / HTTP 404)
  - `3001`, `3002`, `3003` → `9998` (Token hết hạn / `token_blacklist` / HTTP 401 → silent refresh; nếu hết hạn refresh sẽ xóa Keychain + MMKV và về Login)
- **Chuẩn hóa Role** tại [`src/contracts/auth.contract.ts`](../src/contracts/auth.contract.ts) và [`src/features/auth/api/authMapper.ts`](../src/features/auth/api/authMapper.ts):
  - `DOCTOR`, `BAC_SI`, `BACSI`, hoặc `role_id = 2` → `'DOCTOR'`.
  - `PATIENT`, `BENH_NHAN`, `BENHNHAN`, hoặc `role_id = 4` → `'PATIENT'`.
  - Role khác (ví dụ `ADMIN`) bị từ chối rõ ràng để chống điều hướng nhầm màn hình.

---

## 2. Bảng đối chiếu đầy đủ 14 cờ `USE_MOCK` (`13/14` đã nối API thật)

> Lưu ý: Trong [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts), `IS_TEST_RUNTIME` tự động trả về `false` trên ứng dụng thật (Android/iOS) và `true` khi chạy unit/integration test Jest (`JEST_WORKER_ID`).

| #   | Cờ trong `USE_MOCK`    | Giá trị trong `mockConfig.ts`       | Module / Repository sử dụng                                                                                 | Trạng thái `DrMayDayBackend`       | Ghi chú hợp đồng & điểm mới sau Wave 1–3                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ---------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `auth`                 | `false`                             | `authRepository` (`login`, `refreshSession`, `logout`, `forgotPassword`, `resetPassword`, `changePassword`) | **Đã nối API thật**                | Hỗ trợ đăng nhập & khôi phục MK bằng SĐT **hoặc Email**; `POST /api/v1/auth/refresh` xoay vòng `refresh_token` (`single-flight`); `POST /api/v1/auth/logout` gửi `refresh_token` thu hồi phiên; `reset-password` map `otp` ↔ `reset_token`; `change-password` map `old_password` ↔ `current_password`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2   | `signup`               | `IS_TEST_RUNTIME` (`false` runtime) | `authRepository.signup`                                                                                     | **Đã nối API thật**                | `POST /api/v1/auth/signup` tạo tài khoản Bệnh nhân trong 1 transaction, hỗ trợ `email` tùy chọn và trả về `token` + `refresh_token` + `role` + `user_info`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 3   | `profile`              | `false`                             | `profileRepository` (`getProfile`, `updateProfile`, `listBranches`)                                         | **Đã nối API thật**                | Bệnh nhân gọi `/api/v1/profile/person` + `/api/v1/profile/patient`. **Bác sĩ** gọi `/api/v1/profile/person` + `/api/v1/profile/employee` (`GET/PUT`) + `/api/v1/branches` để xem/đổi cơ sở công tác. `profileMapper.ts` map 2 chiều (`gender: male/female` ↔ `Nam/Nu`, `occupation` enum không dấu, địa chỉ 3 cấp, BHYT).                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 4   | `notificationSettings` | `IS_TEST_RUNTIME` (`false` runtime) | `notificationSettingsRepository` + `notificationSettingsStore`                                              | **Đã nối API thật**                | Đồng bộ **2 chiều** qua `GET/PUT /api/v1/notification-settings` (bảng `user_notification_settings`) và lưu cache cục bộ MMKV.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 5   | `media`                | `IS_TEST_RUNTIME` (`false` runtime) | `mediaRepository` (`img01`, `img03`, `img05`)                                                               | **Đã nối API thật**                | `POST /api/v1/image-attachments/upload`, `GET/DELETE /api/v1/image-attachments/:id`. Backend hỗ trợ chuyển đổi `APP_STORAGE_PROVIDER=local` hoặc `cloudinary`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 6   | `template`             | `IS_TEST_RUNTIME` (`false` runtime) | `templateRepository` (`tmpl02`, `tmpl03`, `sec01`, `ques01`, `ansimg01/03/04`)                              | **Đã nối API thật**                | Trả cây 4 tầng `Template → Section → Question → Option`; Backend đã có thêm `GET /api/v1/templates/all` và 9 API Form Builder CRUD (Slide 11) cho Admin/Bác sĩ.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 7   | `medicalRecord`        | `IS_TEST_RUNTIME` (`false` runtime) | `patientRecordRepository` (`medrec01–03`, `medrec05/06/08/10/13`) & `doctorCaseDetailRepository`            | **Đã nối API thật**                | Đầy đủ `classify-questions`, `classify`, `answers[]` động, `PUT /api/v1/medical-records/:id/answers`, đọc cache MMKV Read-only khi offline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 8   | `uas7`                 | `IS_TEST_RUNTIME` (`false` runtime) | `uas7Repository` (`uas701`, `uas702`, `uas704` + cập nhật điểm)                                             | **Đã nối API thật**                | Hỗ trợ `GET /api/v1/uas7/eligibility`, `POST /api/v1/uas7/scores`, `PUT /api/v1/uas7-scores/:scoreId`, `GET /api/v1/uas7/history`; chặn trùng ngày trả `1010`; có `Uas7ReminderScheduler` nhắc lúc `20:00` hằng ngày.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 9   | `lesion`               | `IS_TEST_RUNTIME` (`false` runtime) | `lesionRepository` (`lesion01–04/06`, `loc01/03–05`, `lphoto01–04`)                                         | **Đã nối API thật**                | Backend mở đúng route `GET /api/v1/lesion-photos/location/:location_id` (tránh nhầm route của `loc03`) và trả kèm `attachment.file_url`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 10  | `aiPredict`            | `true`                              | `aiPredictClient` (`POST /predict`)                                                                         | **Dịch vụ AI riêng (Chưa deploy)** | Chạy ở `AI_PREDICT_BASE_URL`, nhận `multipart/form-data` field `image`, trả `{ hives_count, local_auas, annotated_url }`. Hard timeout `5000ms` và fallback nhập tay.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 11  | `doctor`               | `IS_TEST_RUNTIME` (`false` runtime) | `doctorPatientRepository`, `doctorPendingRepository`, `doctorCaseDetailRepository`                          | **Đã nối API thật**                | Đầy đủ `/api/v1/doctor/patients`, `/api/v1/medical-records` (lọc `status`, `patient_id`, `assigned_doctor_id`), `/claim`, `/close`. Màn `DoctorPatientsListScreen` (và `DoctorPatientSearchScreen`) bấm vào bệnh nhân sẽ mở `DoctorPendingQueue` lọc theo `initialPatientId` để xem lịch sử hồ sơ.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 12  | `doctorClinical`       | `IS_TEST_RUNTIME` (`false` runtime) | `examRepository`, `clinicalCatalogRepository` (`doctorSignAdapter` dùng `closeDoctorCase` của cờ `doctor`)  | **Đã nối API thật**                | Không gian khám Bác sĩ V3: `/api/v1/exams`, `/api/v1/patients/:id/medical-records/history`, `/api/v1/medical-records/:id`, `/api/v1/wheal-characteristics`, `/api/v1/test-types`, `GET/PUT /api/v1/medical-records/:recordId/exams/:examId/stimulation-test-session`, `POST .../stimulation-test-session/results`, `PUT/DELETE /api/v1/stimulation-test-results/:id`, `/api/v1/lab-results`, `/api/v1/prescriptions`, `/api/v1/prescriptions/stop-instructions`, `/api/v1/attachments`, `/api/v1/vital-signs`, `/api/v1/lesion-details`, `/api/v1/chronic-exam-findings`, `/api/v1/acute-exam-findings`, `/api/v1/chronic-diagnosis`, `/api/v1/acute-diagnosis`, `/api/v1/self-history`, `/api/v1/allergy-context`, `/api/v1/previous-episodes`, `/api/v1/infection-status`. |
| 13  | `clinical`             | `IS_TEST_RUNTIME` (`false` runtime) | `clinicalRepository` & `patientRecordRepository` (`lab01`, `lab02`, `rx01` + 2 contract nội bộ)             | **Đã nối API thật**                | Đầy đủ `GET/POST /api/v1/lab-requests*`, `PUT /api/v1/lab-requests/items/:id/result`, `GET /api/v1/medicines`, `GET /api/v1/prescriptions/medical-record/:id`, `POST /api/v1/prescriptions`; khi kê đơn Backend tự phát `PrescriptionCreatedEvent` gửi thông báo (`rx:<medicalRecordId>`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 14  | `notifications`        | `IS_TEST_RUNTIME` (`false` runtime) | `notificationRepository` (`token01`, `notif01`, `notif02`, `notif04`) + `usePushNotificationListener`       | **Đã nối API thật**                | Đầy đủ `POST /api/v1/device-tokens`, `GET /api/v1/notifications`, `PUT /api/v1/notifications/:id/read`, `DELETE /api/v1/notifications/:id` (Mobile không gọi `POST /api/v1/notifications`). Hiển thị `ForegroundNotificationBanner` khi app đang mở (`onForegroundMessage`) và hỗ trợ deep-link `lab_result` / `appointment` / `rx:<id>` / `uas7:<date>`.                                                                                                                                                                                                                                                                                                                                                                                                                    |

---

## 3. Trạng thái Đối soát Endpoint & Hạ tầng còn cần cấu hình

### 3.1. Các sai lệch Schema đã đồng bộ xong (Wave 1–3)

- **`auth` (`signup`, `refresh`, `login` email, `reset-password`, `change-password`)**: Backend đã triển khai đủ `POST /api/v1/auth/signup`, `POST /api/v1/auth/refresh` (rotation), hỗ trợ `login_identifier` (SĐT/email/username), `forgot-password` / `reset-password` bằng SĐT hoặc Email.
- **`profile` (`/api/v1/profile/person`, `/patient`, `/employee`)**: Mobile đã hỗ trợ đầy đủ luồng Bác sĩ qua `GET/PUT /api/v1/profile/employee` và `GET /api/v1/branches`; Patient giữ tương thích `gender: "Nam" | "Nu"` và `occupation` enum không dấu.
- **`notification-settings` (`GET/PUT /api/v1/notification-settings`) & `POST /api/v1/notifications`**: Backend đã mở API đồng bộ 2 chiều với bảng `user_notification_settings` và `POST /api/v1/notifications` tạo + đẩy thông báo.
- **`clinical` & `lesion`**: Đã đủ `PUT /api/v1/lab-requests/items/:id/result`, `GET /api/v1/prescriptions/medical-record/:id`, `GET /api/v1/lesion-photos/location/:location_id`.
- **Form Builder & Topology**: Backend đã mở 9 API Form Builder CRUD (`/api/v1/templates*`) và 5 API Department CRUD (`/api/v1/branches/{branch_id}/departments`, `/api/v1/departments/{department_id}`).
- **Doctor Clinical V3 (`doctorClinical`)**: Đã tích hợp đầy đủ các endpoint khám lâm sàng, tiền sử, sẩn phù/phù mạch, test kích thích (`CINDU`), kết quả cận lâm sàng, đơn thuốc/hướng dẫn ngưng thuốc, ảnh đính kèm (`/api/v1/attachments`) và ký chốt ca (`/api/v1/medical-records/:id/close`).

### 3.2. Các điểm còn phụ thuộc hạ tầng / dịch vụ ngoài

1. **`aiPredict` (`USE_MOCK.aiPredict = true`)**:
   - Chỉ chuyển sang `false` khi dịch vụ Python AI Predict được deploy và khai báo URL thực tế tại `AI_PREDICT_BASE_URL`.
2. **FCM Push Notification thật (Backend + Mobile)**:
   - Backend cần đặt `FCM_ENABLED=true` và cung cấp `FIREBASE_CREDENTIALS_JSON`.
   - Mobile cần có `android/app/google-services.json` (Android) / `GoogleService-Info.plist` (iOS) để `firebaseMessagingAdapter` nhận token/message thật (khi thiếu file config, adapter tự fallback an toàn sang `noopMessagingAdapter`).
3. **Cloudinary & Email OTP**:
   - Production Railway cần đặt `APP_STORAGE_PROVIDER=cloudinary` + `CLOUDINARY_*` để tránh mất file ảnh khi container restart; Email OTP cần cấu hình `spring.mail.*`.

---

## 4. Kịch bản Live-API Contract Smoke Test (`13/14` Module thật + `aiPredict`)

### 4.1. Cụm nền tảng (`auth: false`, `signup: IS_TEST_RUNTIME`, `profile: false`)

- **Xác thực, Email & Silent Refresh**:
  1. Đăng nhập bằng tài khoản `PATIENT` (`0912345678` / `Patient@123`) hoặc `DOCTOR` (`0987654321` / `Doctor@123`) bằng SĐT **hoặc Email** → điều hướng đúng `PatientTabs` / `DoctorRootStack`.
  2. Thử hết hạn `access_token` (giả lập `401`/`3003`) trong khi `refresh_token` còn hạn → `interceptors.ts` gọi `POST /api/v1/auth/refresh` **1 lần** (`single-flight`) và tự retry thành công request gốc; khi `refresh_token` hết hạn/bị thu hồi → xóa Keychain + MMKV và về Login.
  3. Bấm Đăng xuất → gọi `POST /api/v1/auth/logout` kèm `refresh_token` để thu hồi token phía Backend.
  4. Mở Đăng ký → `POST /api/v1/auth/signup` tạo tài khoản mới và vào thẳng `PatientTabs`; trùng SĐT trả `1010`/`1004`.
- **Hồ sơ Bệnh nhân & Hồ sơ Bác sĩ**:
  1. Bệnh nhân cập nhật thông tin trên `ProfileScreen` → `PUT /api/v1/profile/person` & `/profile/patient` trả `200`, dữ liệu giữ nguyên sau khi tải lại.
  2. Bác sĩ mở tab Hồ sơ → `GET /api/v1/profile/employee` & `GET /api/v1/branches` hiển thị đúng cơ sở công tác hiện tại, cho phép chọn cơ sở mới và lưu qua `PUT /api/v1/profile/employee`.

### 4.2. Cụm Media & Dynamic Form (`media`, `template`, `medicalRecord`)

- **Cờ `media` (`IS_TEST_RUNTIME`)**:
  1. Chọn ảnh từ thư viện/camera → `POST /api/v1/image-attachments/upload` (`img01`) trả `id` + `file_url` hợp lệ (local hoặc Cloudinary URL); ảnh > 10MB bị chặn tại client (`1006`).
  2. Gọi `GET /api/v1/image-attachments/:id` (`img03`) và `DELETE /api/v1/image-attachments/:id` (`img05`) trả `200`.
- **Cờ `template` (`IS_TEST_RUNTIME`)**:
  1. Mở danh sách mẫu phiếu (`tmpl02`) và chi tiết (`tmpl03`) → render Wizard `< 500ms`, section `filled_by === 'doctor'` ẩn ở màn Bệnh nhân.
  2. Option có `trigger_image_upload === '1'` → upload ảnh (`img01`) → `POST /api/v1/answer-images` (`ansimg01`) & `DELETE /api/v1/answer-images/:id` (`ansimg04`).
- **Cờ `medicalRecord` (`IS_TEST_RUNTIME`)**:
  1. Phân loại (`medrec01` → `medrec02`) → tạo bệnh án (`medrec03`) với rẽ nhánh và strip câu hỏi ẩn.
  2. Mở Lịch sử (`medrec13`), chi tiết (`medrec05/08`), sửa câu trả lời (`medrec10`), kiểm tra đọc offline từ MMKV Read-only.

### 4.3. Cụm Theo dõi Bệnh nhân (`uas7`, `lesion`, `aiPredict`)

- **Cờ `uas7` (`IS_TEST_RUNTIME`)**:
  1. Kiểm tra `GET /api/v1/uas7/eligibility` → chấm `HSS7` + `ISS7` + `note` (`POST /api/v1/uas7/scores`) → kiểm tra lịch sử/biểu đồ (`GET /api/v1/uas7/history`) và chặn chấm trùng ngày (`1010`).
- **Cờ `aiPredict` (`true` — bật `false` khi đã deploy AI service)**:
  1. Chọn ảnh tổn thương → `POST /predict` trả `{ hives_count, local_auas, annotated_url }` trong `< 5s`; khi lỗi/timeout > 5s fallback nhập tay bình thường.
- **Cờ `lesion` (`IS_TEST_RUNTIME`)**:
  1. Tạo `Lesion Episode` (`lesion02`) → chọn Body Map tạo `Lesion Location` (`loc01`) → upload ảnh & lưu `Lesion Photo` (`lphoto01`) → xem qua `GET /api/v1/lesion-photos/location/:location_id` (`lphoto02`).

### 4.4. Cụm Bác sĩ & Cận lâm sàng (`doctor`, `doctorClinical`, `clinical`)

- **Cờ `doctor` (`IS_TEST_RUNTIME`)**:
  1. Tìm kiếm bệnh nhân (`docpat01`), tạo mới bệnh nhân (`docpat02`), **bấm vào 1 bệnh nhân trên `DoctorPatientsListScreen` / `DoctorPatientSearchScreen`** → điều hướng sang `DoctorPendingQueue` đã lọc theo `initialPatientId` (tab `Tất cả`) để xem toàn bộ lịch sử hồ sơ của bệnh nhân đó.
  2. Lọc danh sách `pending` (`medrec04`), tiếp nhận ca (`medrec07` → `in_progress`), sửa section `doctor`/`patdoc` (`medrec10`), chốt ca (`medrec11` → `completed`); kiểm tra chặn `1009` / `1010`.
- **Cờ `doctorClinical` (`IS_TEST_RUNTIME`)**:
  1. Mở không gian khám V3 → tải danh mục `/api/v1/wheal-characteristics`, `/api/v1/test-types` và lịch sử hồ sơ `/api/v1/patients/:id/medical-records/history`.
  2. Tạo/cập nhật lượt khám (`/api/v1/exams`), lưu sinh hiệu/khám thực thể/sẩn phù/tiền sử/chẩn đoán/test kích thích/đơn thuốc/ảnh (`/api/v1/attachments`), sau đó ký chốt ca qua `POST /api/v1/medical-records/:id/close`.
- **Cờ `clinical` (`IS_TEST_RUNTIME`)**:
  1. Tạo phiếu xét nghiệm (`lab01`), nhập kết quả (`PUT /api/v1/lab-requests/items/:id/result`) → Bệnh nhân thấy kết quả và nhận thông báo `lab_result`.
  2. Kê đơn thuốc (`rx01`) → Bệnh nhân xem qua `GET /api/v1/prescriptions/medical-record/:id` và nhận thông báo `rx:<medicalRecordId>` tự động từ Backend.

### 4.5. Cụm Thông báo & Cài đặt (`notifications`, `notificationSettings`)

- **Cờ `notifications` (`IS_TEST_RUNTIME`)**:
  1. Đăng nhập thành công → `POST /api/v1/device-tokens` (`token01`) đăng ký `fcm_token`.
  2. Mở Inbox (`notif01`), đánh dấu đã đọc (`notif02`), xóa thông báo (`notif04`).
  3. Khi app đang mở (foreground) nhận FCM push → `ForegroundNotificationBanner` tự trượt xuống, làm mới Inbox và bấm vào banner điều hướng chuẩn qua `deepLinkRouter` (`appointment`, `lab_result`, `rx:<id>`, `uas7:<date>`).
- **Cờ `notificationSettings` (`IS_TEST_RUNTIME`)**:
  1. Mở màn Cài đặt thông báo → gọi `GET /api/v1/notification-settings` đồng bộ trạng thái từ server xuống UI & MMKV.
  2. Bật/tắt 4 công tắc hoặc `Khôi phục mặc định` → gọi `PUT /api/v1/notification-settings` (chặn khi offline, rollback khi API lỗi) và đồng bộ 2 chiều khi đăng nhập trên thiết bị khác.
