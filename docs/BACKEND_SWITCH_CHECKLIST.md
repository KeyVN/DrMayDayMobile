# Checklist Tắt `USE_MOCK` & Đối Soát Hợp Đồng API Backend (`EPIC-12b4b`)

Tài liệu này hướng dẫn nhóm **Backend (`DrMayDayBackend`)** và **Mobile (`DrMayDayMobile`)** kiểm tra schema, hoàn thiện endpoint còn thiếu và thực hiện **Live-API Contract Smoke Test** khi chuyển từng cờ `USE_MOCK[module]` trong [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts) từ `true` sang `false` theo **ADR-0002**.

---

## 1. Cấu hình kết nối & Nguyên tắc chuyển đổi

### 1.1. Tham số mạng mặc định tại `src/core/config/mockConfig.ts`

| Hằng số | Giá trị mặc định (Dev) | Ghi chú |
| --- | --- | --- |
| `API_BASE_URL` | `http://10.0.2.2:8080` (Android) / `http://localhost:8080` (iOS) | API chính của `DrMayDayBackend` (release bắt buộc HTTPS/TLS). |
| `AI_PREDICT_BASE_URL` | `http://10.0.2.2:8000` (Android) / `http://localhost:8000` (iOS) | Dịch vụ AI Predict độc lập, không đi qua JWT interceptor của `apiClient`. |
| `API_TIMEOUT_MS` | `15000` (15 giây) | Timeout cho mọi request qua `apiClient`. |
| `AI_PREDICT_TIMEOUT_MS` | `5000` (5 giây) | Hard timeout cho `AiPredictClient` (ADR-0006); quá 5s sẽ fallback nhập tay. |

### 1.2. Chuẩn mã phản hồi & Chuẩn hóa Role (ADR-0002 / ADR-0005)

- **Mã thành công**: Mobile coi cả `1000` (OK) và `1001` (Created successfully trong bảng đặc tả ảnh Slide APIs) là thành công tại [`src/core/api/interceptors.ts`](../src/core/api/interceptors.ts).
- **Bảng ánh xạ mã lỗi `DrMayDayBackend` (`2xxx/3xxx`) → `Slide APIs` (`1002..9998`)** tại [`src/core/api/errorCodes.ts`](../src/core/api/errorCodes.ts):
  - `2001` → `1002` (Thiếu tham số / HTTP 400)
  - `2003` → `1003` (Sai định dạng dữ liệu hoặc tệp)
  - `2004` → `1004` (Lỗi validation / HTTP 422)
  - `2006` → `1006` (File vượt quá 10MB / HTTP 413)
  - `3003` → `9998` (Token hết hạn / `token_blacklist` / HTTP 401 → tự động xóa Keychain + MMKV và về Login)
  - `3006` → `1009` (Không có quyền / sai `assigned_doctor_id` / HTTP 403)
  - `3007` → `9994` (Không tìm thấy bản ghi / chưa có hồ sơ active / HTTP 404)
  - `3102` → `1010` (Xung đột / chấm trùng ngày UAS7 / hồ sơ đã `completed` / HTTP 409)
- **Chuẩn hóa Role** tại [`src/contracts/auth.contract.ts`](../src/contracts/auth.contract.ts) và [`src/features/auth/api/authMapper.ts`](../src/features/auth/api/authMapper.ts):
  - `DOCTOR`, `BAC_SI`, `BACSI`, hoặc `role_id = 2` → `'DOCTOR'`.
  - `PATIENT`, `BENH_NHAN`, `BENHNHAN`, hoặc `role_id = 4` → `'PATIENT'`.
  - Role khác (ví dụ `ADMIN`) bị từ chối rõ ràng để chống điều hướng nhầm màn hình.

---

## 2. Bảng đối chiếu đầy đủ 13 cờ `USE_MOCK`

| # | Cờ trong `USE_MOCK` | Giá trị hiện tại | Module / Repository sử dụng | Trạng thái `DrMayDayBackend` | Sai lệch / Khoảng trống cần chốt (ADR-0002) |
| --- | --- | --- | --- | --- | --- |
| 1 | `auth` | `false` | `authRepository` (`login`, `logout`, `forgotPassword`, `resetPassword`, `changePassword`) | **Đã nối API thật** | `login` (SLIDE 1 ghi SĐT/email, SLIDE 2 chỉ nhận `phone`); `reset-password` có ở Backend, chưa có trong SLIDE 2 (mapper gửi `reset_token`, `new_password`, `confirm_password`); `change-password` map `old_password` ↔ `current_password`; Role `BAC_SI`/`DOCTOR` & `BENH_NHAN`/`PATIENT`. |
| 2 | `signup` | `true` | `authRepository.signup` | **Chưa có Controller** | Chờ `POST /api/v1/auth/signup` trả envelope chuẩn chứa `token`, `role`/`role_id`, `user`. |
| 3 | `profile` | `false` | `profileRepository` (`getProfile`, `updateProfile`) | **Đã nối API thật** (2 endpoint) | SLIDE 2 dùng 1 endpoint `/api/v1/profile`; Backend thật tách 2 endpoint `/api/v1/profile/person` và `/api/v1/profile/patient`. `profileMapper.ts` đang map 2 chiều (`career` ↔ `occupation` enum không dấu, `hamlet/commune/city_address` ↔ `address_line/ward_commune/province_city`, `year_of_birth` ↔ `date_of_birth`, `gender: male/female` ↔ `Nam/Nu`, `next_of_kin_*` ↔ `emergency_contact_*`, `health_insurance_validate` ↔ `health_insurance_valid_until`). |
| 4 | `notificationSettings` | `true` | `notificationSettingsStore` (MMKV local) | **Chưa có API** | `user_notification_settings` có bảng ở SLIDE 1 nhưng chưa có API ở SLIDE 10. Khi Backend bổ sung `GET/PUT /api/v1/notification-settings`, cần tạo repository gọi `apiClient` thay vì chỉ lưu MMKV. |
| 5 | `media` | `true` | `mediaRepository` (`img01`, `img03`, `img05`) | **Chưa triển khai** | Chờ `POST /api/v1/image-attachments/upload` (`multipart/form-data` field `file`, trả `data.id` hoặc `data.attachment_id` + `file_url`), `GET` & `DELETE /api/v1/image-attachments/:id`. |
| 6 | `template` | `true` | `templateRepository` (`tmpl02`, `tmpl03`, `sec01`, `ques01`, `ansimg01/03/04`) | **Chưa triển khai** | Backend cần trả đúng cây 4 tầng `Template → Section → Question → Option` hoặc các endpoint con; giữ nguyên kiểu chuỗi `"0"|"1"`, `"true"|"false"` hoặc JSON chuẩn (Zod đã hỗ trợ coerce). |
| 7 | `medicalRecord` | `true` | `patientRecordRepository` (`medrec01–03`, `medrec05/06/08/10/13`) & `doctorCaseDetailRepository` | **Mới có bảng cứng** | `DrMayDayBackend` hiện mới có `MedicalRecord` bảng cứng, chưa hỗ trợ `classify-questions`, `classify`, `answers[]` động và `PUT /api/v1/medical-records/:id/answers`. Lưu ý: `doctorCaseDetailRepository` dùng mock nếu `USE_MOCK.doctor` **hoặc** `USE_MOCK.medicalRecord` đang `true`. |
| 8 | `uas7` | `true` | `uas7Repository` (`uas701`, `uas702`, `uas704`) | **Chưa triển khai** | Chờ 3 endpoint `/api/v1/uas7/eligibility`, `/api/v1/uas7/scores`, `/api/v1/uas7/history`; đảm bảo chặn trùng ngày local `YYYY-MM-DD` trả mã `1010` (hoặc `3102` / HTTP `409`). |
| 9 | `lesion` | `true` | `lesionRepository` (`lesion01–04/06`, `loc01/03–05`, `lphoto01–04`) | **Chưa triển khai** | **Lưu ý sai lệch SLIDE 9**: tài liệu `lphoto02` ghi nhầm endpoint của `loc03` (`/api/v1/lesion-locations/episode/:episode_id`); Mobile gọi `GET /api/v1/lesion-photos/location/:location_id`. Trường `context_tags` gửi dạng chuỗi JSON mảng (ví dụ `'["sau_an"]'`). |
| 10 | `aiPredict` | `true` | `aiPredictClient` (`POST /predict`) | **Dịch vụ AI riêng** | Chạy ở `AI_PREDICT_BASE_URL`, nhận `multipart/form-data` field `image`, trả `{ hives_count, local_auas, annotated_url }`. Timeout cứng 5000ms. |
| 11 | `doctor` | `true` | `doctorPatientRepository` (`docpat01/02`), `doctorPendingRepository` (`medrec04/06/07`), `doctorCaseDetailRepository` (`medrec05/08/10/11/13`) | **Chưa triển khai** | Chờ `/api/v1/doctor/patients`, `/api/v1/medical-records` (lọc `status`, `patient_id`, `assigned_doctor_id`), `/claim`, `/close`. Bắt buộc kiểm tra quyền `assigned_doctor_id` và trả `1009` nếu sai bác sĩ, `1010` nếu ca đã `completed`/`cancelled`. |
| 12 | `clinical` | `true` | `clinicalRepository` & `patientRecordRepository` (`lab01`, `lab02`, `rx01` + 2 contract nội bộ) | **Chưa triển khai** | **2 endpoint bổ sung ngoài SLIDE 7**: (1) `PUT /api/v1/lab-requests/items/:lab_request_item_id/result` để Bác sĩ nhập kết quả XN; (2) `GET /api/v1/prescriptions/medical-record/:id` để Bệnh nhân/Bác sĩ xem đơn thuốc đã kê. |
| 13 | `notifications` | `true` | `notificationRepository` (`token01`, `notif01`, `notif02`, `notif04`) | **Chưa triển khai** | Chờ `POST /api/v1/device-tokens` (`fcm_token`, `device_type`), `GET /api/v1/notifications`, `PUT /api/v1/notifications/:id/read`, `DELETE /api/v1/notifications/:id`. Cần kèm `type` (`appointment | lab_result | general`) & `reference_id` để `deepLinkRouter` hoạt động. |

---

## 3. Danh sách Endpoint & Sai lệch Schema cần Backend chốt theo ADR-0002

1. **`signup` (`POST /api/v1/auth/signup`)**:
   - Mobile gửi `SignupRequestDto`: `{ phone, email?, password, confirm_password?, full_name, role? }`.
   - Backend cần trả envelope `1000`/`1001` kèm `token`, `role` (hoặc `role_id`), và `user` (`id`, `full_name`, `phone`, `email`).
2. **`reset-password` (`POST /api/v1/auth/reset-password`)**:
   - Đã có trên `DrMayDayBackend` nhưng chưa có trong SLIDE 2. Mobile map `otp` → `reset_token` và gửi `{ phone?, email?, reset_token, new_password, confirm_password }`.
3. **`change-password` (`PUT /api/v1/auth/change-password`)**:
   - SLIDE 2 dùng `old_password`, `DrMayDayBackend` dùng `current_password`. Mobile đã map sang `current_password` + `new_password` + `confirm_password`.
4. **Đồng bộ Role (`BAC_SI`/`DOCTOR`, `BENH_NHAN`/`PATIENT`)**:
   - Backend có thể trả `role: "BAC_SI"` / `"DOCTOR"` / `role_id: 2` (cho Bác sĩ) hoặc `"BENH_NHAN"` / `"PATIENT"` / `role_id: 4` (cho Bệnh nhân). Cần tránh trả role lạ ở luồng Mobile.
5. **`profile` (`/api/v1/profile/person` & `/api/v1/profile/patient`)**:
   - Nếu Backend hợp nhất về 1 endpoint `/api/v1/profile` theo SLIDE 2 trong tương lai, cần cập nhật `profileRepository.ts` và `profileMapper.ts` trước khi đổi schema. Hiện tại `gender` phía Backend chỉ chấp nhận `"Nam"` hoặc `"Nu"` (không dấu) và `occupation` theo enum cố định (`Cong nhan`, `Nong dan`, `Hoc sinh - Sinh vien`, `Can bo cong chuc`, `Khac`).
6. **`user_notification_settings`**:
   - Chưa có API ở SLIDE 10. Cần thống nhất contract `GET/PUT /api/v1/notification-settings` với các trường boolean: `appointment_reminder_enabled`, `lab_result_enabled`, `uas7_reminder_enabled`, `sound_enabled`.
7. **`GET` Đơn thuốc & `POST/PUT` Kết quả Xét nghiệm (SLIDE 7)**:
   - SLIDE 7 chỉ có `rx01` (`POST /api/v1/prescriptions`), `lab01` (`POST /api/v1/lab-requests`), `lab02` (`GET /api/v1/lab-requests/medical-record/:id`).
   - Backend cần triển khai thêm:
     - `GET /api/v1/prescriptions/medical-record/:medical_record_id` (trả mảng `PrescriptionRecord[]` với `items[]`).
     - `PUT /api/v1/lab-requests/items/:lab_request_item_id/result` (nhận `{ result_value, result_note }`, trả `LabRequestItemResult`).
8. **`lphoto02` (SLIDE 9)**:
   - Backend phải mở đúng route `GET /api/v1/lesion-photos/location/:location_id` (không dùng nhầm route của `loc03` là `/api/v1/lesion-locations/episode/:episode_id`) và trả kèm object `attachment.file_url`.

---

## 4. Thứ tự tắt `USE_MOCK` khuyến nghị & Kịch bản Live-API Contract Smoke Test

Khuyến nghị tắt cờ theo thứ tự phụ thuộc dưới đây; sau mỗi lần đổi 1 cờ trong `src/core/config/mockConfig.ts` từ `true` → `false`, thực hiện đúng kịch bản smoke test tương ứng trước khi chuyển sang module tiếp theo.

### 4.1. Cụm nền tảng (`auth`, `signup`, `profile`)

- **Cờ `auth: false` (đã bật mặc định)**:
  1. Mở app, đăng nhập bằng tài khoản `PATIENT` và `DOCTOR` mẫu từ `DrMayDayBackend/api-requests.http` → kiểm tra điều hướng đúng `PatientTabs` vs `DoctorRootStack`.
  2. Gọi `PUT /api/v1/profile/person` qua màn Hồ sơ → tải lại app xác nhận dữ liệu giữ nguyên.
  3. Gọi `PUT /api/v1/auth/change-password` → đăng xuất và đăng nhập lại bằng mật khẩu mới.
  4. Dùng token đã thu hồi / hết hạn (hoặc ép server trả `401` / `3003`) → xác nhận app tự xóa Keychain + MMKV và điều hướng về Login.
- **Cờ `signup: false`**:
  1. Mở màn Đăng ký, nhập SĐT mới + họ tên + mật khẩu → `POST /api/v1/auth/signup` trả `1000`/`1001` kèm `token`, vào thẳng `PatientTabs`.
  2. Đăng ký trùng SĐT → xác nhận hiển thị lỗi chuẩn (`1010`/`1004`).
- **Cờ `profile: false` (đã bật mặc định)**:
  1. Cập nhật đầy đủ các trường SLIDE 2 (`fullName`, `gender`, `yearOfBirth`, địa chỉ 3 cấp, `career`, `healthInsuranceNumber`, `nextOfKinName`, `nextOfKinPhone`) → kiểm tra cả `/profile/person` và `/profile/patient` đều trả `200`, UI hiển thị đúng sau khi pull-to-refresh.

### 4.2. Cụm Media & Dynamic Form (`media` → `template` → `medicalRecord`)

- **Cờ `media: false`**:
  1. Chọn 3–5 ảnh từ thư viện/camera → `POST /api/v1/image-attachments/upload` (`img01`) trả `id` + `file_url` hợp lệ; thử ảnh > 10MB bị chặn tại client (`1006`).
  2. Gọi `GET /api/v1/image-attachments/:id` (`img03`) và `DELETE /api/v1/image-attachments/:id` (`img05`) trả `200`.
- **Cờ `template: false`**:
  1. Mở danh sách mẫu phiếu (`tmpl02`) và chi tiết (`tmpl03`) → render Wizard `< 500ms`, kiểm tra section `filled_by === 'doctor'` bị ẩn ở màn Bệnh nhân.
  2. Chọn option có `trigger_image_upload === '1'` → upload ảnh (`img01`) → `POST /api/v1/answer-images` (`ansimg01`) thành công; bấm gỡ ảnh gọi `DELETE /api/v1/answer-images/:id` (`ansimg04`) mà ảnh gốc vẫn còn ở `img03`.
- **Cờ `medicalRecord: false`**:
  1. Chạy phân loại (`medrec01` → `medrec02`) → tạo bệnh án (`medrec03`) với câu hỏi rẽ nhánh (đảm bảo câu hỏi bị ẩn đã được strip).
  2. Mở Lịch sử (`medrec13`), chi tiết (`medrec05/08`), sửa câu trả lời (`medrec10`) khi trạng thái khác `completed`.
  3. Tắt mạng trên thiết bị → mở lại Lịch sử & Chi tiết bệnh án vừa tải để xác nhận đọc được từ cache MMKV Read-only.

### 4.3. Cụm Theo dõi Bệnh nhân (`uas7`, `lesion`, `aiPredict`)

- **Cờ `uas7: false`**:
  1. Gọi `uas701` (`/api/v1/uas7/eligibility`) → nhận `eligible: true` + `medical_record_id`.
  2. Chấm điểm `HSS7` + `ISS7` + `note` (`uas702`) → `uas704` trả lịch sử và biểu đồ cập nhật ngay.
  3. Chấm lại lần 2 trong cùng ngày → bị chặn với mã `1010`.
- **Cờ `aiPredict: false`** (cần dịch vụ AI chạy tại `AI_PREDICT_BASE_URL`):
  1. Chọn ảnh tổn thương → `POST /predict` trả `{ hives_count, local_auas, annotated_url }` trong `< 5s`.
  2. Tắt server AI hoặc giả lập delay > 5s → xác nhận client timeout đúng 5s, hiện thông báo fallback và vẫn cho phép nhập tay số sẩn phù.
- **Cờ `lesion: false`**:
  1. Tạo `Lesion Episode` (`lesion02`) → chọn vị trí trên Body Map tạo `Lesion Location` (`loc01`) → upload ảnh + lưu `Lesion Photo` mốc `start` (`lphoto01`).
  2. Mở màn chi tiết vị trí (`lphoto02` → `/api/v1/lesion-photos/location/:location_id`) → xác nhận hiển thị ảnh từ `attachment.file_url` và các chỉ số `itch_score`/`pain_score`/`burn_score`/`hives_count`.

### 4.4. Cụm Bác sĩ & Cận lâm sàng (`doctor`, `clinical`)

> **Lưu ý**: Để kiểm thử API thật ở màn chi tiết ca khám Bác sĩ (`doctorCaseDetailRepository.ts`), cần tắt **đồng thời** `doctor: false` và `medicalRecord: false`.

- **Cờ `doctor: false`**:
  1. Tìm kiếm bệnh nhân theo từ khóa, giới tính và năm sinh (`docpat01`), tạo mới bệnh nhân (`docpat02`).
  2. Lọc danh sách `pending` (`medrec04`), tiếp nhận ca (`medrec07`) → trạng thái chuyển `in_progress`; thử tiếp nhận lại ca đã có bác sĩ khác nhận → trả `1010`.
  3. Sửa section `doctor`/`patdoc` (`medrec10`), nhập `instructions` và chốt `completed` (`medrec11`) → thử sửa lại sau `completed` bị chặn `1010`; thử chốt ca của bác sĩ khác bị chặn `1009`.
- **Cờ `clinical: false`**:
  1. Tạo phiếu xét nghiệm nhiều hạng mục (`lab01`), kiểm tra hiển thị ở `lab02`.
  2. Nhập kết quả xét nghiệm (`PUT /api/v1/lab-requests/items/:id/result`) → kiểm tra Bệnh nhân thấy ngay `result_value` & `result_note` ở `lab02`.
  3. Kê đơn thuốc (`rx01`) với nhiều thuốc trong `items[]` → kiểm tra Bệnh nhân xem được qua `GET /api/v1/prescriptions/medical-record/:id`.

### 4.5. Cụm Thông báo & Cài đặt (`notifications`, `notificationSettings`)

- **Cờ `notifications: false`**:
  1. Đăng nhập thành công (khi đã có `google-services.json` / `GoogleService-Info.plist`) → `POST /api/v1/device-tokens` (`token01`) gửi đúng `fcm_token` và `device_type`.
  2. Mở Inbox (`notif01`), đánh dấu đã đọc (`notif02`), xóa thông báo (`notif04`).
  3. Gửi push payload chứa `type` (`appointment` / `lab_result`) và `reference_id` → nhấn vào thông báo mở đúng màn UAS7 / Kết quả XN theo `deepLinkRouter`.
- **Cờ `notificationSettings: false`** _(sau khi Backend bổ sung API `user_notification_settings`)_:
  1. Bật/tắt 4 công tắc trong Cài đặt thông báo → kiểm tra `PUT` lưu lên server và đồng bộ lại qua `GET` khi đăng nhập trên thiết bị khác.
