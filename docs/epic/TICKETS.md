# DrMayDayMobile — Danh sách Tracer-Bullet Tickets

> Kế hoạch triển khai toàn bộ 37 task Mobile trong `Quan_ly_cong_viec_nhom-1.xlsx` dựa trên `Slide APIs` (SLIDE 1–11), `DrMayDayBackend` và các ADR `0001`–`0006`.

## Biểu đồ phụ thuộc (Blocking Edges)

```mermaid
flowchart TD
  E01["EPIC-01: Core, Nav, Theme, Network & Mock"] --> E02["EPIC-02: A1 Auth, JWT & OTP"]
  E01 --> E04["EPIC-04: D5 Media Upload 2 bước"]
  E02 --> E03["EPIC-03: A1 Profile & Notification Config"]
  E01 --> E05["EPIC-05: A2 Dynamic Form Engine & Offline Cache"]
  E04 --> E05
  E02 --> E06["EPIC-06: A2 Medical Record, Lab & Rx (Patient)"]
  E05 --> E06
  E02 --> E07["EPIC-07: A4 UAS7 & Biểu đồ"]
  E02 --> E08["EPIC-08: A3 Lesion 3 cấp & Body Map"]
  E04 --> E08
  E08 --> E09["EPIC-09: A3 AI Predict Client & Fallback"]
  E02 --> E10["EPIC-10: B Doctor Search, Pending, Chốt & Theo dõi"]
  E05 --> E10
  E07 --> E10
  E08 --> E10
  E10 --> E11["EPIC-11: B Doctor Lab Request & Prescription"]
  E03 --> E12["EPIC-12: D FCM, Deep-link, UAT & Docs"]
  E06 --> E12
  E07 --> E12
  E11 --> E12
```

---

## Chi tiết từng Ticket

### EPIC-01 — Khung ứng dụng lõi, Theme, Network & Mock Switch

- **Blocked by**: _(không có)_
- **Phạm vi**:
  - Cài đặt thư viện nền (`@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`, `@tanstack/react-query`, `zustand`, `axios`, `react-hook-form`, `zod`, `react-native-keychain`, `react-native-mmkv`).
  - Dựng cấu trúc `src/core/` (`api`, `storage`, `theme`, `navigation`, `config`) và `src/features/`.
  - Thiết lập Design System nút bấm lớn, thông báo lỗi rõ ràng (`D`, ADR-0003).
  - Xây dựng Axios client, helper coerce Zod (`string -> boolean/number`, gồm `"true"/"false"` và `"0"/"1"`, ADR-0005), bộ ánh xạ đầy đủ mã phản hồi `Slide APIs` (coi cả `1000` và `1001` là thành công; chuẩn hóa lỗi `1002`, `1003`, `1004`, `1006`, `1008`, `1009`, `1010`, `9992`, `9994`, `9995`, `9996`, `9998` kèm mapper cho mã `2xxx/3xxx` của `DrMayDayBackend` thật), cấu hình cờ `USE_MOCK` theo từng module (ADR-0002), và MMKV encrypted persister (`Read-only`, ADR-0004).
- **Acceptance Criteria**:
  - `npm run typecheck`, `npm run lint`, `npm test` pass.
  - Root Navigator chuyển đổi được giữa `AuthStack`, `PatientTabs` và `DoctorTabs` theo trạng thái session.
  - Unit test chứng minh Zod coerce xử lý đúng `"true"`, `"false"`, `"0"`, `"1"`, `"5"`, coi cả `1000` và `1001` là thành công, và ánh xạ đủ bộ mã lỗi chuẩn (gồm `1002`, `1004`, `1009`, `1010`, `9998` và mã `2xxx/3xxx` từ Backend).

### EPIC-02 — A1: Xác thực, Lưu JWT & Quên mật khẩu/OTP

- **Blocked by**: `EPIC-01`
- **Slide APIs / Backend**: `SLIDE 2` (`login`, `logout`, `forgot-password`, `change-password` nối API thật `DrMayDayBackend`; `signup` chạy Mock adapter; `reset-password` theo `DrMayDayBackend` — chưa có trong SLIDE 2).
- **Phạm vi**:
  - Màn hình Đăng nhập (`phone` theo SLIDE 2, kiểm tra hỗ trợ `email` theo SLIDE 1/Backend), Đăng ký, Quên mật khẩu, Nhập OTP & Đặt lại mật khẩu, Đổi mật khẩu (Adapter tự map `old_password` của ảnh SLIDE 2 $\leftrightarrow$ `current_password` của `DrMayDayBackend` thật).
  - Lưu JWT vào `react-native-keychain`, tự gắn `Authorization: Bearer`, chuẩn hóa Role (`BAC_SI`/`DOCTOR`, `BENH_NHAN`/`PATIENT`).
  - Xử lý HTTP `401` và mã nghiệp vụ `9998` / `3003` (`Token is invalid` / `token_blacklist`): xóa token, xóa cache MMKV nhạy cảm, điều hướng về Login kèm thông báo.
- **Acceptance Criteria**:
  - Đăng nhập và đổi mật khẩu thành công trên `DrMayDayBackend` thật với tài khoản mẫu trong `api-requests.http`.
  - Unit/integration test xác nhận interceptor gắn Bearer token và tự dọn session + cache khi nhận `401`, `9998` hoặc `3003`.

### EPIC-03 — A1: Hồ sơ cá nhân & Cấu hình thông báo

- **Blocked by**: `EPIC-02`
- **Slide APIs / Backend**: `SLIDE 2` (`GET/PUT /api/v1/profile` nối API thật `DrMayDayBackend` qua mapper hai chiều), `user_notification_settings` (có bảng ở SLIDE 1, chưa có API ở SLIDE 10 → dùng mock/contract nội bộ).
- **Phạm vi**:
  - Màn hình xem & cập nhật hồ sơ cá nhân theo bảng đặc tả ảnh SLIDE 2 (`full_name`, `gender`: `"male" | "female" | "other"`, `year_of_birth`, `career`, `ethnic`, địa chỉ 3 cấp `hamlet_address` / `commune_address` / `city_address`, `work_place`, `health_insurance_number`, `health_insurance_validate`, `next_of_kin_name`, `next_of_kin_phone`), có Adapter mapper hai chiều sang schema hiện tại của `DrMayDayBackend` (`occupation`, `address`, `bhyt_code`, `gender: "Nam"`).
  - Màn hình cấu hình nhận thông báo (Push Notification lịch hẹn/xét nghiệm / Âm thanh).
- **Acceptance Criteria**:
  - Cập nhật profile thành công qua `PUT /api/v1/profile` (mapper hoạt động đúng với cả `DrMayDayBackend` thật và schema đầy đủ của SLIDE 2) và phản ánh ngay trên UI.
  - Cấu hình thông báo được lưu bền vững qua khởi động lại app.

### EPIC-04 — D5: Pipeline Media Upload 2 bước (tối đa 10 ảnh)

- **Blocked by**: `EPIC-01`
- **Slide APIs / Backend**: `SLIDE 8` (`img01` `/api/v1/image-attachments/upload`, `img03`, `img05` — Mock mặc định).
- **Phạm vi**:
  - Cài `react-native-image-picker` và thư viện nén ảnh client.
  - Xây dựng `MediaUploadQueue`: validate định dạng ảnh (`1003`) và giới hạn dung lượng `<= 10MB` (`1006`), chọn/chụp tối đa 10 ảnh, nén ảnh, upload song song tối đa 3 ảnh/lần qua `multipart/form-data` (`file`, tùy chọn `medical_record_id`, `question_id`, `media_type`, `category`, `description`) để lấy `attachment_id` (`data.id`) và `file_url`, hiển thị `%` tiến trình và retry từng ảnh lỗi (ADR-0006).
- **Acceptance Criteria**:
  - Unit test kiểm chứng validate loại file/kích thước `<= 10MB`, giới hạn tối đa 10 ảnh, độ song song tối đa 3, và retry thành công riêng ảnh lỗi mà không upload lại ảnh đã xong.

### EPIC-05 — A2: Dynamic Form Engine (4 tầng + Rẽ nhánh + `< 500ms`) & Offline Cache

- **Blocked by**: `EPIC-01`, `EPIC-04`
- **Slide APIs / Backend**: `SLIDE 11` (`tmpl02`, `tmpl03`, cấu trúc `sec01`/`ques01`), `SLIDE 8` (`ansimg01/03/04`) — Mock mặc định.
- **Phạm vi**:
  - Màn hình chọn `Template`, lưu cache vào MMKV để mở lại khi mất mạng (ADR-0004).
  - Bộ render multi-step theo `Section` (`order`, `is_required`), lọc/phân quyền hiển thị Section theo `filled_by` (`"patient" | "doctor" | "patdoc"`), hỗ trợ `Text`, `Number`, `Date`, `Radio`, `Checkbox`, `Image Upload` kèm `placeholder`, `help_text`, `is_required`.
  - Hỗ trợ đính kèm ảnh ở cả 2 cấp độ theo ảnh đặc tả SLIDE 11: câu hỏi có `allow_image === "1"` và lựa chọn (`Option`) có **`trigger_image_upload === "1"`** (khi chọn đáp án đó thì bật ngay vùng bắt buộc tải ảnh gắn với `option_value` qua `ansimg01`, xử lý lỗi `1008` quá số lượng ảnh và gỡ liên kết `ansimg04` không xóa ảnh vật lý).
  - Xử lý rẽ nhánh realtime `parent_question_id` + `show_if_answer` / `condition_rules`: giữ tạm giá trị câu hỏi con khi ẩn, strip trước khi validate & submit (ADR-0005).
- **Acceptance Criteria**:
  - Unit test kiểm chứng lọc Section theo `filled_by` (`patient/doctor/patdoc`), bật upload ảnh khi chọn option có `trigger_image_upload === "1"`, logic rẽ nhánh nhiều cấp, giữ-rồi-strip câu hỏi ẩn, và validate client (gồm `Date` và giới hạn ảnh `1008`).
  - Thời gian chuyển đổi/render section đạt `< 500ms` với template mẫu nhiều câu hỏi.

### EPIC-06 — A2: Khởi tạo Bệnh án, Lịch sử khám, Xét nghiệm & Đơn thuốc (Patient)

- **Blocked by**: `EPIC-02`, `EPIC-05`
- **Slide APIs / Backend**: `SLIDE 5` (`medrec01/02/03/05/06/08/10/13`), `SLIDE 7` (`lab02`; lưu ý SLIDE 7 chưa có API `GET` đơn thuốc → tự định nghĩa mock/contract tạm) — Mock mặc định.
- **Phạm vi**:
  - Luồng phân loại (`classifyquestions`/`classify`) → tạo `Medical Record` mới với `EPIC-05` (`medrec03` gửi kèm mảng `answers[]` ban đầu gồm `question_id`, `question_option_id`, `answer_text`, `answer_value`; hỗ trợ đủ 5 trạng thái `draft | pending | in_progress | completed | cancelled`).
  - Màn hình tra cứu lịch sử bệnh án (`medrec13`) & thẻ tóm tắt (`medrec06`), hỗ trợ sửa câu trả lời (upsert `medrec10`) khi chưa `completed` (chặn mã `1010`), và xem lại khi mất mạng từ cache MMKV kèm trạng thái offline.
  - Màn hình chi tiết kết quả xét nghiệm (`lab02` — hiển thị danh sách phiếu `lab_requests` kèm mảng `items[]` chứa `test_name`, `result_id` rỗng nếu đang chờ kết quả, `result_value`, `result_note`) và đơn thuốc điện tử (`items[]` gồm `medicine_name`, `dosage`, `frequency`, `duration`, `instruction` và `note` chung).
- **Acceptance Criteria**:
  - Bệnh nhân hoàn thành được luồng chọn template → điền form rẽ nhánh → nộp bệnh án → xem lại trong lịch sử ngay cả khi tắt mạng.

### EPIC-07 — A4: Chấm điểm UAS7 hằng ngày, Chặn nhập lặp & Biểu đồ

- **Blocked by**: `EPIC-02`
- **Slide APIs / Backend**: `SLIDE 6` (`uas701`, `uas702`, `uas704`) — Mock mặc định.
- **Phạm vi**:
  - Gọi `uas701` kiểm tra `eligible` và lấy `medical_record_id` đang active (hiển thị hướng dẫn nếu chưa có bệnh án active).
  - Giao diện nút bấm lớn chấm `HSS7` (ngứa, `"0"`–`"3"`), `ISS7` (mảng sẩn, `"0"`–`"3"`) và ô `note` (ghi chú tùy chọn) hằng ngày theo quy ước bảng đặc tả `SLIDE 6` (gửi kèm `medical_record_id` và `score_date` định dạng `"YYYY-MM-DD"`).
  - Chặn nhập lặp trong ngày theo `YYYY-MM-DD` local + xử lý lỗi trùng ngày `1010` từ server.
  - Cài `react-native-gifted-charts`, dựng màn lịch sử & biểu đồ UAS7 theo ngày/tuần (tái sử dụng cho luồng Bác sĩ ở `EPIC-10`).
- **Acceptance Criteria**:
  - Unit test kiểm chứng chặn submit lặp trong ngày (`1010`), truyền đúng `medical_record_id` + `note`, và xử lý response chuỗi `"true"`/`"false"`/`"5"`.
  - Biểu đồ hiển thị đúng tổng điểm ngày (`HSS7 + ISS7`) và tổng 7 ngày.

### EPIC-08 — A3: Theo dõi tổn thương da 3 cấp & Body Map

- **Blocked by**: `EPIC-02`, `EPIC-04`
- **Slide APIs / Backend**: `SLIDE 9` (`lesion01/02/03/04/06` — không có `lesion05`; `loc01/03/04/05`; `lphoto01–04`, lưu ý ảnh đặc tả `lphoto02` nhận path param `location_id` nên mock dùng `/api/v1/lesion-photos/location/:location_id`) — Mock mặc định.
- **Phạm vi**:
  - Màn ghi nhận `Lesion Episode` (`lesion02`: `medical_record_id`, `name`, `occurred_at`, `context_tags` chuỗi JSON mảng, `context_other`, `medication_name`, `medication_taken_ago`, `medication_unit`: `"hour" | "day"`, `description`), hỗ trợ lọc theo `medical_record_id` (`lesion01`), xử lý trạng thái chưa có bệnh án active (`9994`) và khóa chỉnh sửa khi bệnh án đã `completed` (`1010`).
  - Màn chọn `Lesion Location` (`loc01`: `episode_id`, `body_part`, kèm bối cảnh/thuốc tại vị trí nếu có) bằng sơ đồ SVG mặt trước/sau đơn giản đồng bộ với danh sách chip chọn nhanh.
  - Chụp/chọn ảnh theo 3 mốc `start / peak / normal` (`lphoto01`, dùng `EPIC-04` lấy `attachment_id`), nhập `taken_at`, điểm `itch_score / pain_score / burn_score` (`"0"`–`"10"`), `hives_count`, `local_auas` và hiển thị ảnh AI chú thích (`annotated_url` nếu có).
  - Màn xem lại lịch sử các đợt bùng phát và tiến triển ảnh theo mốc (`lphoto02` trả kèm object `attachment.file_url`).
- **Acceptance Criteria**:
  - Validate điểm `0–10` và giá trị milestone `start | peak | normal` ngay tại client.
  - Chạm vùng trên SVG hoặc chạm chip đều đồng bộ chọn đúng `Lesion Location`.

### EPIC-09 — A3: Tích hợp AI Predict Client & Fallback

- **Blocked by**: `EPIC-08`
- **Slide APIs / Backend**: Standalone AI Predict Service (Mock mặc định, ADR-0006).
- **Phạm vi**:
  - Xây dựng `AiPredictClient` tách riêng (base URL riêng, timeout 5 giây).
  - Gọi AI sau khi chọn/upload ảnh tổn thương để nhận và hiển thị `hives_count`, `local_auas` và ảnh khoanh vùng chú thích `annotated_url` (nếu có), sau đó đính kèm vào payload `lphoto01`.
  - Cơ chế fallback: nếu AI timeout hoặc lỗi, hiển thị thông báo nhẹ nhàng và cho phép bệnh nhân tự nhập/sửa số sẩn phù để lưu bình thường.
- **Acceptance Criteria**:
  - Unit test kiểm chứng cả 3 nhánh: AI thành công (điền `hives_count`, `local_auas`, `annotated_url`), AI timeout (> 5s), AI trả lỗi — luồng lưu `lphoto01` không bao giờ bị chặn.

### EPIC-10 — B: Luồng Bác sĩ — Tìm Bệnh nhân, Hồ sơ Pending, Chốt Bệnh án & Theo dõi

- **Blocked by**: `EPIC-02`, `EPIC-05`, `EPIC-07`, `EPIC-08`
- **Slide APIs / Backend**: `SLIDE 5` (`docpat01/02`, `medrec04/05/06/07/08/10/11/13`), `SLIDE 6` (`uas704`) — Mock mặc định.
- **Phạm vi**:
  - Màn tìm kiếm (`docpat01`: `keyword`, phân trang `page/limit` kèm `total_records`, bộ lọc nâng cao `gender`, `min_year`, `max_year` với quy ước nhập trùng hoặc 1 trong 2 giá trị bằng 0/bỏ trống = tìm chính xác năm đó) và tạo mới bệnh nhân (`docpat02` với đầy đủ trường nhân khẩu học & BHYT).
  - Danh sách hồ sơ (`medrec04`: lọc theo `status`, `patient_id`, `page`, `limit`), thẻ tóm tắt (`medrec06`), thao tác tiếp nhận ca (`medrec07`, xử lý lỗi nhận ca trùng `1010`), xem lịch sử khám của bệnh nhân (`medrec13`) và lịch sử/biểu đồ UAS7 (`uas704`).
  - Xem & cập nhật câu trả lời khai báo ở các section `doctor`/`patdoc` khi đang khám (`medrec08/10`), xem ảnh tổn thương của bệnh nhân, ghi chú chỉ dẫn y tế (`instructions`) và **chốt/hủy bệnh án** (`medrec11` cập nhật `status` sang `completed` hoặc `cancelled`, ghi `completed_at`, chỉ `assigned_doctor_id` được phép thực hiện).
- **Acceptance Criteria**:
  - Tài khoản vai trò `Doctor` vào đúng `DoctorTabs`, lọc/tìm được bệnh nhân, nhận hồ sơ `pending`, xem lịch sử bệnh án + UAS7, và chốt bệnh án thành công (khóa sửa sau khi `completed`).

### EPIC-11 — B: Luồng Bác sĩ — Chỉ định Xét nghiệm & Kê đơn thuốc

- **Blocked by**: `EPIC-10`
- **Slide APIs / Backend**: `SLIDE 7` (`lab01`, `lab02`, `rx01`; lưu ý SLIDE 7 chưa có API nhập kết quả xét nghiệm → tự định nghĩa mock/contract tạm cho thao tác nhập kết quả) — Mock mặc định.
- **Phạm vi**:
  - Màn tạo `Lab Request` nhiều hạng mục (`lab01`: `medical_record_id`, `note`, mảng `items[]` gồm `test_name`, `description`), xem danh sách yêu cầu & kết quả (`lab02`) và màn nhập kết quả xét nghiệm (`result_value`, `result_note` — mock/contract nội bộ).
  - Màn kê `Prescription` (`rx01`: `medical_record_id`, `note`, mảng **`items[]`** gồm `medicine_name`, `dosage`, `frequency`, `duration`, `instruction`; chặn nếu không phải `assigned_doctor_id` — `1009`).
- **Acceptance Criteria**:
  - Validate đầy đủ từng dòng thuốc (`items[]`) và hạng mục xét nghiệm (`items[]`) trước khi gửi; dữ liệu hiển thị lại đúng trên màn chi tiết bệnh án.

### EPIC-12 — D: Firebase Cloud Messaging (FCM), Deep-link, UAT & Tài liệu

- **Blocked by**: `EPIC-03`, `EPIC-06`, `EPIC-07`, `EPIC-11`
- **Slide APIs / Backend**: `SLIDE 10` (`token01`, `notif01`, `notif02`, `notif04`) — Mock mặc định.
- **Phạm vi**:
  - Tích hợp `@react-native-firebase/app` + `@react-native-firebase/messaging` với chế độ No-op/Mock an toàn khi chưa có `google-services.json` / `GoogleService-Info.plist`.
  - Đăng ký device token sau đăng nhập (`token01`: truyền `fcm_token` và `device_type`: `"android" | "ios"`), màn danh sách thông báo có phân trang (`notif01`: `page`, `limit`, trạng thái `is_read`: `"0" | "1"`, đánh dấu đã đọc `notif02`, xóa `notif04`), và deep-link dựa trên cặp `type` (`"appointment" | "lab_result" | "general"`) + `reference_id` để mở thẳng màn UAS7 / Đơn thuốc / Xét nghiệm tương ứng.
  - Chạy checklist kiểm thử đa thiết bị (UAT), kiểm tra HTTPS/TLS, viết hướng dẫn sử dụng và báo cáo.
- **Acceptance Criteria**:
  - App build sạch trên Android/iOS ngay cả khi chưa gắn file config Firebase thật.
  - Deep-link điều hướng đúng màn khi nhấn thông báo mẫu; tài liệu HDSD hoàn chỉnh.
