# 0002. Lấy `Slide APIs` làm chuẩn Contract kèm cờ `USE_MOCK` theo từng module

- **Status**: accepted (updated with OpenAPI 170 team backend sync & Clinical V3 contracts)

`DrMayDayMobile` lấy bộ tài liệu `Slide APIs` (SLIDE 2–11) làm hợp đồng API khởi điểm thay vì chỉ bám theo các controller ban đầu của `DrMayDayBackend`. Mỗi feature truy cập dữ liệu qua tầng `Repository` có cờ `USE_MOCK` độc lập, đồng thời chuẩn hóa các biến thể tên Role từ Backend (`BAC_SI`/`DOCTOR`, `BENH_NHAN`/`PATIENT`, `role_id`) về một enum thống nhất tại tầng Auth adapter.

## Considered Options

- **Bám sát `DrMayDayBackend` giai đoạn đầu**: Chạy được API thật sớm hơn cho phần bảng cứng nhưng không đáp ứng yêu cầu Dynamic Form, UAS7, Lesion 3 cấp và phải viết lại toàn bộ tầng dữ liệu khi Backend cập nhật theo spec.
- **Lấy `Slide APIs` làm chuẩn + Mock theo module**: Cho phép nhóm Mobile phát triển song song không bị chặn, chỉ cần tắt cờ mock hoặc đổi adapter khi Backend hoàn thiện từng endpoint.

## Consequences

- Mỗi module đều có bộ mock fixture theo đúng schema chuẩn (kèm các mã lỗi tiêu chuẩn) để test và demo độc lập.
- Khi `DrMayDayBackend` bổ sung endpoint mới, cần đối chiếu schema thực tế và cập nhật adapter/mapper tương ứng trước khi tắt `USE_MOCK`.
- Tầng Adapter duy trì **mapper hai chiều** để hòa giải độ lệch schema và mã phản hồi:
  - Mã phản hồi thành công chuẩn duy nhất: `1000` (`isApiSuccessCode` tại `src/contracts/api.contract.ts`); 12 mã lỗi chuẩn `1001–1012` (`src/core/api/errorCodes.ts`).
  - `PUT /api/v1/auth/change-password`: map `old_password` / `oldPassword` $\leftrightarrow$ `current_password`; `POST /api/v1/auth/reset-password`: map `otp` $\leftrightarrow$ `reset_token` (`src/features/auth/api/authMapper.ts`).
- Các khoảng trống lịch sử trong `Slide APIs` đã được chốt và đồng bộ toàn diện theo đặc tả OpenAPI 170 (`http://160.191.46.107:8090/v3/api-docs`, xem mục Evolution bên dưới).

## Evolution & Current Integration Status

1. **Hợp đồng Đồng bộ OpenAPI 170 (`14` file trong `src/contracts/`)**:
   - Bên cạnh 10 contract nền (`api`, `auth`, `clinical`, `lesion`, `media`, `medicalRecord`, `notification`, `profile`, `template`, `uas7`), dự án bổ sung `doctorClinicalV3.contract.ts`, `triage.contract.ts`, `aas7.contract.ts` và `preVisitReport.contract.ts`.
2. **Trạng thái 15 cờ `USE_MOCK` tại `src/core/config/mockConfig.ts` (`14/15` nối API thật ở runtime)**:
   - `PRODUCTION_API_BASE_URL = 'https://drmaydaybackend-production.up.railway.app'` (HTTPS bắt buộc trên `main` / build production); `TEAM_API_BASE_URL = 'http://160.191.46.107:8090'` dùng tạm cho smoke-test trên nhánh tích hợp `feat/sync-team-api-170` (chỉ mở ngoại lệ cleartext hẹp cho đúng IP `160.191.46.107`, giữ base `cleartextTrafficPermitted="false"` và `NSAllowsArbitraryLoads = false`).
   - **Luôn `false` (2 cờ):** `auth`, `profile`.
   - **`IS_TEST_RUNTIME` (12 cờ — `false` ở runtime, `true` trong Jest):** `signup`, `notificationSettings`, `media`, `template`, `medicalRecord`, `triage`, `uas7`, `lesion`, `doctor`, `doctorClinical`, `clinical`, `notifications`.
   - **Luôn `true` (1 cờ):** `aiPredict` (chờ deploy dịch vụ Python AI tại `AI_PREDICT_BASE_URL`).
3. **Single-Flight Silent Refresh Token & Bảng 13 mã chuẩn (`1000–1012`)**:
   - `src/core/api/interceptors.ts` triển khai **Single-Flight Silent Refresh Token**: khi gặp HTTP `401` hoặc mã hết phiên `1002` (loại trừ `/auth/login`, `/auth/register`, `/auth/refresh-token`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password` và loại trừ mã `1007`/`1008`/`3008`/`3021`), interceptor gom đồng thời 1 lời gọi `POST /api/v1/auth/refresh-token`, bảo toàn `user`/Keychain token khi response refresh tối giản, và chỉ xóa phiên + cache MMKV khi refresh thất bại vì lỗi xác thực (không xóa nháp offline khi `NETWORK_ERROR`/`TIMEOUT`/`1011`).
   - `src/core/api/errorCodes.ts` ánh xạ bảng mã backend `2xxx–8xxx` & HTTP Status sang 12 mã chuẩn `1001–1012` (`1001`=400/422, `1002`=401 hết phiên, `1003`=403 không có quyền, `1004`=404 không tìm thấy, `1005`=409 xung đột/khóa, `1006`=429 rate limit, `1007`=sai thông tin đăng nhập, `1008`=OTP/refresh không hợp lệ, `1009`=413 file quá lớn, `1010`=415 sai định dạng, `1011`=502/503/504, `1012`=500) kèm helper dùng chung `isNotFoundApiError()`.
4. **Đồng bộ Endpoint OpenAPI 170**:
   - Auth: `POST /api/v1/auth/register`, `POST /api/v1/auth/refresh-token`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`.
   - Profile & Avatar: `/api/v1/profile/person`, `/profile/patient` (`emergency_contact_name_and_address`, `emergency_contact_phone_number`, `health_insurance_valid_until`), `/profile/employee`, `PUT/DELETE /api/v1/profile/avatar` (kèm validate MIME/URI).
   - Media & Lesion: `POST/GET/DELETE /api/v1/attachments`, `/api/v1/lesion-episodes*`, `/api/v1/lesion-locations?episode_id=`, `/api/v1/lesion-photos?location_id=`.
   - Dynamic Form, Medical Record & B.9: `/api/v1/templates/all`, `/api/v1/medical_records/{id}/answers`, `/api/v1/patients/{id}/medical-records/history`, `PUT /api/v1/medical-records/{id}`, `GET/PUT /api/v1/exams/{id}/pre-visit-report`.
   - UAS7, AAS7 & Triage: `/api/v1/uas7-scores*`, `/api/v1/patients/{id}/uas7-cycles`, `/api/v1/uas7-cycles/{id}`, `/api/v1/aas7-scores*`, `/api/v1/triage/red-alert*`.
   - Doctor Clinical & Notifications: `GET /api/v1/doctor/patients/search`, `GET /api/v1/doctor/patients/{id}`, `GET/PUT /api/v1/lab-results`, `/api/v1/prescriptions`, `GET/PUT /api/v1/stop-instructions`, `GET/PUT /api/v1/proms`, `GET/PUT /api/v1/activity-assessments`, `POST /api/v1/notifications/token`.
