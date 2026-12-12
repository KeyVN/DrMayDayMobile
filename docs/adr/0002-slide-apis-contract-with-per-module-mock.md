# 0002. Lấy `Slide APIs` làm chuẩn Contract kèm cờ `USE_MOCK` theo từng module

- **Status**: accepted (updated with Railway live integration & Clinical V3 contracts)

`DrMayDayMobile` lấy bộ tài liệu `Slide APIs` (SLIDE 2–11) làm hợp đồng API khởi điểm thay vì chỉ bám theo các controller ban đầu của `DrMayDayBackend`. Mỗi feature truy cập dữ liệu qua tầng `Repository` có cờ `USE_MOCK` độc lập, đồng thời chuẩn hóa các biến thể tên Role từ Backend (`BAC_SI`/`DOCTOR`, `BENH_NHAN`/`PATIENT`, `role_id`) về một enum thống nhất tại tầng Auth adapter.

## Considered Options

- **Bám sát `DrMayDayBackend` giai đoạn đầu**: Chạy được API thật sớm hơn cho phần bảng cứng nhưng không đáp ứng yêu cầu Dynamic Form, UAS7, Lesion 3 cấp và phải viết lại toàn bộ tầng dữ liệu khi Backend cập nhật theo spec.
- **Lấy `Slide APIs` làm chuẩn + Mock theo module**: Cho phép nhóm Mobile phát triển song song không bị chặn, chỉ cần tắt cờ mock hoặc đổi adapter khi Backend hoàn thiện từng endpoint.

## Consequences

- Mỗi module đều có bộ mock fixture theo đúng schema chuẩn (kèm các mã lỗi tiêu chuẩn) để test và demo độc lập.
- Khi `DrMayDayBackend` bổ sung endpoint mới, cần đối chiếu schema thực tế và cập nhật adapter/mapper tương ứng trước khi tắt `USE_MOCK`.
- Tầng Adapter duy trì **mapper hai chiều** để hòa giải độ lệch schema và mã phản hồi:
  - Mã phản hồi thành công: coi cả `1000` (OK) và `1001` (Created successfully) là thành công (`src/contracts/api.contract.ts`).
  - `PUT /api/v1/auth/change-password`: map `old_password` / `oldPassword` $\leftrightarrow$ `current_password`; `POST /api/v1/auth/reset-password`: map `otp` $\leftrightarrow$ `reset_token` (`src/features/auth/api/authMapper.ts`).
- Các khoảng trống lịch sử trong `Slide APIs` (`reset-password`, `user_notification_settings`, `GET` đơn thuốc, `PUT` nhập kết quả xét nghiệm, route `lphoto02`) đã được chốt và đồng bộ trên cả Backend lẫn Mobile (xem mục Evolution bên dưới).

## Evolution & Current Integration Status

1. **Hợp đồng Song chuẩn (11 file trong `src/contracts/`)**:
   - Bên cạnh 10 contract bám `Slide APIs` (`api`, `auth`, `clinical`, `lesion`, `media`, `medicalRecord`, `notification`, `profile`, `template`, `uas7`), dự án bổ sung **`src/contracts/doctorClinicalV3.contract.ts`** để đặc tả trực tiếp các endpoint lâm sàng Bác sĩ V3 (9 nhóm CSU/CIndU, lượt khám `exams`, test kích thích, cận lâm sàng đặc hiệu, PROMs và hàng đợi nháp ngoại tuyến).
2. **Trạng thái 14 cờ `USE_MOCK` tại `src/core/config/mockConfig.ts` (`13/14` nối Railway thật ở runtime)**:
   - `API_BASE_URL` mặc định trỏ `PRODUCTION_API_BASE_URL = 'https://drmaydaybackend-production.up.railway.app'` (`API_TIMEOUT_MS = 15000`; có sẵn `LOCAL_API_BASE_URL` cho dev cục bộ).
   - **Luôn `false` (2 cờ — nối API thật ở cả runtime lẫn Jest)**: `auth`, `profile`.
   - **`IS_TEST_RUNTIME` (11 cờ — `false` nối Railway ở app runtime, `true` dùng mock trong Jest qua `JEST_WORKER_ID`)**: `signup`, `notificationSettings`, `media`, `template`, `medicalRecord`, `uas7`, `lesion`, `doctor`, `doctorClinical`, `clinical`, `notifications`.
   - **Luôn `true` (1 cờ — vẫn mock ở runtime)**: `aiPredict` (chờ deploy dịch vụ Python AI tại `AI_PREDICT_BASE_URL`).
3. **Single-Flight Silent Refresh Token & Chuẩn hóa mã lỗi (`2xxx–8xxx`)**:
   - `src/core/api/interceptors.ts` triển khai **Single-Flight Silent Refresh Token**: khi gặp HTTP `401` hoặc mã hết phiên `9998` (`3001`/`3002`/`3003`), trừ các endpoint `/auth/login`, `/auth/signup`, `/auth/refresh`, `/auth/logout` và trừ mã lỗi xác thực không phải hết phiên `3008`/`3021`, interceptor gom đồng thời 1 lời gọi `POST /api/v1/auth/refresh`, cập nhật xoay vòng access + refresh token trong Keychain rồi retry request gốc; chỉ xóa phiên khi refresh thất bại.
   - `src/core/api/errorCodes.ts` ánh xạ **30 mã lỗi `2xxx–8xxx`** của `DrMayDayBackend` sang bộ mã chuẩn `1002..9998`, có `NON_SESSION_401_RAW_CODES = {'3008', '3021'}` (map sang `1004`), fallback theo HTTP status và nhóm `NETWORK_ERROR`/`TIMEOUT`/`UNKNOWN`.
4. **Cập nhật Mapper Auth/Profile & Khép khoảng trống API**:
   - **Role Normalization** (`src/contracts/auth.contract.ts`, `authMapper.ts`): hỗ trợ chuỗi (`BAC_SI`/`BACSI`/`DOCTOR`, `BENH_NHAN`/`BENHNHAN`/`PATIENT`), `role_id` (`2` → `DOCTOR`, `4` → `PATIENT`), fallback giải mã JWT claim và chủ động từ chối role ngoài phạm vi Mobile (như `ADMIN`).
   - **Profile tách endpoint theo thực thể** (`src/features/profile/api/profileRepository.ts`): thay cho `/api/v1/profile` đơn lẻ, Mobile gọi `GET/PUT /api/v1/profile/person` (chung), `GET/PUT /api/v1/profile/patient` (`PATIENT`, hỗ trợ `gender: 'Nam' | 'Nu'` & `occupation` enum không dấu) và `GET/PUT /api/v1/profile/employee` + `GET /api/v1/branches` (`DOCTOR`).
   - **Các API bổ sung đã nối thật**: `GET/PUT /api/v1/notification-settings`, `GET /api/v1/prescriptions/medical-record/:id`, `PUT /api/v1/lab-requests/items/:id/result`, `GET /api/v1/medicines`, `PUT /api/v1/uas7-scores/:scoreId`, `GET /api/v1/lesion-photos/location/:location_id`, `GET /api/v1/doctor/schedule`, `GET/PUT /api/v1/exams/:examId/proms`.
