# Wave 1 — Auth (`EPIC-02`), Media Upload (`EPIC-04`), UAS7 (`EPIC-07`), Profile (`EPIC-03`) & Doctor Patients (`EPIC-10a`)

> **Điều kiện mở Wave 1**: Toàn bộ **Wave 0 (`#1`–`#4`)** đã merge vào `main` và `main` pass `npm run typecheck && npm run lint && npm test`.
>
> **Chống xung đột Wave 1**: 5 Dev làm việc trên 5 thư mục feature hoàn toàn tách biệt (`auth`, `media`, `uas7`, `profile`, `doctor`). Nhờ Wave 0 đã chuẩn bị sẵn `sessionStore`, Bearer interceptor, `USE_MOCK`, `routeTypes.ts` và `dev-token` (`api-requests.http`), `EPIC-03`, `EPIC-07` và `EPIC-10a` phát triển độc lập ở cấp mã nguồn mà không phải chờ `EPIC-02` merge.
>
> **Wave 1 Gate**: Cả 5 PR (`#5`–`#9`) merge vào `main`, sau đó chạy smoke-test nhanh đăng nhập thật (`EPIC-02`) → cập nhật Profile (`EPIC-03`) → vào UAS7 (`EPIC-07`) / Doctor Patients (`EPIC-10a`) trước khi mở **Wave 2**.

---

## Wave 1 — Dev 1 (`#5` / `EPIC-02`): A1 — Xác thực, Lưu JWT & Quên mật khẩu/OTP

- **Người phụ trách**: **Dev 1**
- **Nhánh Git**: `feat/w1-dev1-epic02-auth-jwt-otp` (tạo từ `main` sau Wave 0)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 0 (`#1–#4`)

### Phạm vi file sở hữu (0% trùng với Dev 2, 3, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/auth/**` (gồm thay thế stub Wave 0 `src/features/auth/navigation/AuthNavigator.tsx` & `src/features/auth/screens/ChangePasswordScreen.tsx`, cùng `api/authRepository.ts`, `api/authMapper.ts`, `api/authMock.ts`, `hooks/**`, `screens/LoginScreen.tsx`, `screens/SignupScreen.tsx`, `screens/ForgotPasswordScreen.tsx`, `screens/OtpResetPasswordScreen.tsx`)
  - `__tests__/features/auth/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{media,uas7,profile,doctor}/**`, `package.json`.

### Yêu cầu nghiệp vụ & kỹ thuật trọng tâm

1. **Kết nối API thật + Mock theo ADR-0002**:
   - Nối `DrMayDayBackend` thật khi `USE_MOCK.auth === false`: `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/forgot-password`, `PUT /api/v1/auth/change-password`, `POST /api/v1/auth/reset-password`.
   - `signup` chạy Mock adapter (`USE_MOCK.signup === true` vì Backend chưa có endpoint `signup`).
   - Đăng nhập ưu tiên `phone` theo SLIDE 2 và hỗ trợ kiểm tra `email` theo SLIDE 1 / Backend.
2. **Mapper hai chiều bắt buộc**:
   - `change-password`: tự map `old_password` (SLIDE 2) ↔ `current_password` (`DrMayDayBackend` thật).
   - Chuẩn hóa Role từ mọi biến thể (`BAC_SI`/`DOCTOR`/`doctor` → `'DOCTOR'`, `BENH_NHAN`/`PATIENT`/`patient` → `'PATIENT'`) qua `src/contracts/auth.contract.ts`.
3. **Bảo mật JWT & Thu hồi phiên**:
   - Lưu JWT vào `keychainTokenStore` và cập nhật `useSessionStore`.
   - Khi đăng xuất hoặc gặp HTTP `401` / mã `9998` / `3003` (`token_blacklist`), xác nhận luồng dọn sạch token + cache MMKV nhạy cảm và điều hướng về `LoginScreen` kèm thông báo rõ ràng.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Đăng nhập và đổi mật khẩu hoạt động đúng theo contract của `DrMayDayBackend` (`api-requests.http`) và Mock mode.
- Unit/integration test xác nhận mapper `old_password` ↔ `current_password`, chuẩn hóa Role, gắn Bearer token và tự dọn session + cache khi nhận `401`, `9998`, `3003`.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 1 — Dev 2 (`#6` / `EPIC-04`): D5 — Pipeline Media Upload 2 bước (tối đa 10 ảnh)

- **Người phụ trách**: **Dev 2**
- **Nhánh Git**: `feat/w1-dev2-epic04-media-upload-queue` (tạo từ `main` sau Wave 0)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 0 (`#1–#4`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 3, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/media/**`:
    - `api/mediaRepository.ts` (`img01` `POST /api/v1/image-attachments/upload`, `img03`, `img05`) & `api/mediaMock.ts`
    - `services/imageValidator.ts` (validate định dạng ảnh → mã `1003`, kích thước `<= 10MB` → mã `1006`, giới hạn tối đa 10 ảnh)
    - `services/imageCompressor.ts` (nén ảnh client bằng `react-native-compressor`)
    - `services/mediaUploadQueue.ts` (hàng đợi upload song song tối đa 3 ảnh/lần, quản lý trạng thái từng ảnh `pending | uploading | uploaded | failed`, callback `%` tiến trình, `retryFailedItem(localId)` không upload lại ảnh đã `uploaded`)
    - `hooks/useMediaUploadQueue.ts`
    - `components/MediaPickerStrip.tsx` (component tái sử dụng cho `EPIC-05` và `EPIC-08`: chọn thư viện/chụp ảnh, hiển thị thumbnail, thanh `%`, nút Retry riêng từng ảnh lỗi và nút Xóa)
  - `__tests__/features/media/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{auth,uas7,profile,doctor}/**`, `package.json`.

### Yêu cầu nghiệp vụ & kỹ thuật trọng tâm

1. Tuân thủ hoàn toàn **ADR-0006** & **SLIDE 8**:
   - Upload `multipart/form-data` với trường `file` + tùy chọn `medical_record_id`, `question_id`, `media_type`, `category`, `description`.
   - Phản hồi chuẩn hóa về `MediaAttachment` (`id` dùng làm `attachment_id`, `file_url`).
2. Tránh ràng buộc cứng UI: tách rời engine `MediaUploadQueue` thuần TypeScript (dễ unit test không cần native) khỏi wrapper React `useMediaUploadQueue` & `MediaPickerStrip`.
3. Chặn gọi upload khi offline (kiểm tra trạng thái mạng từ `src/core/storage/QueryPersistProvider.tsx` theo ADR-0004).

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng đầy đủ:
  1. Từ chối định dạng file không hợp lệ (mã `1003`) và file `> 10MB` (mã `1006`).
  2. Giới hạn tối đa 10 ảnh trong queue.
  3. Độ song song không bao giờ vượt quá 3 request cùng lúc (kiểm chứng bằng fake timers / controlled promises).
  4. Retry thành công **riêng ảnh lỗi** mà không upload lại các ảnh đã `uploaded`.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 1 — Dev 3 (`#7` / `EPIC-07`): A4 — Chấm điểm UAS7 hằng ngày, Chặn nhập lặp & Biểu đồ

- **Người phụ trách**: **Dev 3**
- **Nhánh Git**: `feat/w1-dev3-epic07-uas7-charts` (tạo từ `main` sau Wave 0)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 0 (`#1–#4`) _(soft dependency với `#5` chỉ khi chạy E2E login thật; phát triển độc lập bằng `USE_MOCK.uas7 = true`)_

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/uas7/**`:
    - `navigation/Uas7Navigator.tsx` (thay thế stub Wave 0)
    - `api/uas7Repository.ts` (`uas701` check eligible, `uas702` submit daily score, `uas704` history) & `api/uas7Mock.ts`
    - `utils/uas7Calculator.ts` (format `YYYY-MM-DD` theo giờ local, tính tổng điểm ngày `HSS7 + ISS7` từ `0..6`, tổng chu kỳ 7 ngày `0..42`, hàm kiểm tra đã chấm trong ngày)
    - `components/Uas7ChartCard.tsx` (biểu đồ ngày/tuần dùng `react-native-gifted-charts` — **thiết kế nhận prop `patientId` / `history` để Bác sĩ ở `EPIC-10b2` tái sử dụng trực tiếp**)
    - `screens/Uas7DailyScoreScreen.tsx` (nút bấm lớn chọn `HSS7` `0..3` và `ISS7` `0..3`, ô `note` tùy chọn, chặn nhập lặp trong ngày + xử lý lỗi `1010`, hiển thị hướng dẫn thân thiện nếu `eligible === false`)
    - `screens/Uas7HistoryScreen.tsx`
  - `__tests__/features/uas7/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{auth,media,profile,doctor}/**`, `package.json`.

### Yêu cầu nghiệp vụ & kỹ thuật trọng tâm

1. Chuẩn `SLIDE 6` + ADR-0005:
   - Mọi response dạng chuỗi (`"true"`, `"false"`, `"0"`, `"3"`, `"5"`) phải được coerce qua Zod tại `uas7Repository.ts` trước khi vào UI.
   - `uas702` bắt buộc truyền `medical_record_id` (lấy từ `uas701`), `score_date` (`YYYY-MM-DD` local), `hss7`, `iss7`, và `note` (tùy chọn).
2. Chặn nhập lặp 2 lớp: khóa nút/cảnh báo ngay tại client nếu ngày `YYYY-MM-DD` local đã có bản ghi + xử lý rõ ràng mã lỗi server `1010`.
3. Chế độ Offline Read-only (ADR-0004): cho xem biểu đồ/lịch sử cache, nhưng vô hiệu hóa nút nộp điểm mới khi mất mạng.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng:
  1. Coerce response chuỗi `"true"`/`"false"`/`"5"` chính xác.
  2. Truyền đúng `medical_record_id`, `score_date` (`YYYY-MM-DD` local) và `note`.
  3. Chặn submit lặp trong ngày ở cả client và mã lỗi server `1010`.
  4. Tính đúng tổng điểm ngày (`HSS7 + ISS7`) và tổng 7 ngày cho biểu đồ.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 1 — Dev 4 (`#8` / `EPIC-03`): A1 — Hồ sơ cá nhân & Cấu hình thông báo

- **Người phụ trách**: **Dev 4**
- **Nhánh Git**: `feat/w1-dev4-epic03-profile-notif-config` (tạo từ `main` sau Wave 0)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 0 (`#1–#4`) _(soft dependency với `#5` khi E2E; có thể test thẳng API thật bằng `dev-token` trong `api-requests.http` hoặc `USE_MOCK`)_

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3, 5)

- **Được phép sửa/tạo**:
  - `src/features/profile/**`:
    - `navigation/ProfileNavigator.tsx` (thay thế stub Wave 0; đăng ký `ProfileHome`, `NotificationSettings` và route `ChangePassword` import `ChangePasswordScreen` từ stub Wave 0 `src/features/auth/screens/ChangePasswordScreen.tsx` để không phụ thuộc chéo Dev 1)
    - `api/profileMapper.ts` (**mapper 2 chiều SLIDE 2 ↔ `DrMayDayBackend`**: `career` ↔ `occupation`, 3 cấp địa chỉ `hamlet_address / commune_address / city_address` ↔ `address`, `health_insurance_number` ↔ `bhyt_code`, `gender: 'male'|'female'|'other'` ↔ `'Nam'|'Nữ'|'Khác'`, bảo toàn `work_place`, `health_insurance_validate`, `next_of_kin_name`, `next_of_kin_phone`, `first_visit`)
    - `api/profileRepository.ts` (`GET/PUT /api/v1/profile` nối API thật khi `USE_MOCK.profile === false`) & `api/profileMock.ts`
    - `storage/notificationSettingsStore.ts` (lưu bền vững cấu hình `user_notification_settings` vào MMKV qua khởi động lại app — mock/contract nội bộ theo ADR-0002)
    - `screens/ProfileScreen.tsx` (xem & sửa hồ sơ cá nhân với React Hook Form + Zod, nút đi tới Đổi mật khẩu / Đăng xuất / Cấu hình thông báo)
    - `screens/NotificationSettingsScreen.tsx` (bật/tắt Push lịch hẹn, kết quả xét nghiệm, nhắc UAS7, âm thanh)
  - `__tests__/features/profile/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{auth,media,uas7,doctor}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng mapper 2 chiều hoạt động chuẩn với **cả** payload thực tế của `DrMayDayBackend` (`api-requests.http` dòng 78–100) lẫn payload đầy đủ 12 trường của ảnh SLIDE 2 (kèm kiểm tra validation `year_of_birth` ứng với mã lỗi `2003`).
- Cập nhật hồ sơ qua `PUT /api/v1/profile` phản ánh ngay lên UI (invalidate React Query cache).
- Cấu hình thông báo lưu bền vững qua khởi động lại app (kiểm chứng bằng unit test với MMKV).
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 1 — Dev 5 (`#9` / `EPIC-10a`): B — Luồng Bác sĩ (Phần 1): Tìm kiếm, Tạo mới Bệnh nhân & 2 Case Stubs

- **Người phụ trách**: **Dev 5**
- **Nhánh Git**: `feat/w1-dev5-epic10a-doctor-patients` (tạo từ `main` sau Wave 0)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 0 (`#1–#4`) _(soft dependency với `#5` chỉ khi E2E login thật; phát triển độc lập bằng `USE_MOCK.doctor = true`)_

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3, 4)

- **Được phép sửa/tạo**:
  - `src/features/doctor/navigation/DoctorWorkspaceNavigator.tsx` (thay thế stub Wave 0, gắn thật `DoctorPatientsList`, `DoctorPatientCreate`, và **gắn sẵn 2 file stub `DoctorPendingQueueScreen` & `DoctorCaseDetailScreen`** để Wave 3 `#13a` và `#13b` phát triển song song mà **không phải sửa `DoctorWorkspaceNavigator.tsx`**)
  - `src/features/doctor/cases/screens/DoctorPendingQueueScreen.tsx` (stub mỏng khớp `DoctorWorkspaceStackParamList`)
  - `src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx` (stub mỏng khớp `DoctorWorkspaceStackParamList`)
  - `src/features/doctor/api/doctorPatientRepository.ts` (`docpat01` tìm kiếm + phân trang + lọc nâng cao, `docpat02` tạo mới bệnh nhân) & `src/features/doctor/api/doctorPatientMock.ts`
  - `src/features/doctor/patients/utils/birthYearFilter.ts` (chuẩn hóa quy ước lọc `min_year`, `max_year`: nhập trùng hoặc 1 trong 2 giá trị bằng `0`/bỏ trống → tìm chính xác năm sinh còn lại)
  - `src/features/doctor/patients/screens/DoctorPatientSearchScreen.tsx` (`keyword`, phân trang `page/limit` kèm `total_records`, bộ lọc `gender`, `min_year`, `max_year`)
  - `src/features/doctor/patients/screens/DoctorPatientCreateScreen.tsx` (đầy đủ nhân khẩu học & BHYT theo `docpat02`, validate bằng React Hook Form + Zod)
  - `__tests__/features/doctor/patients/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{auth,media,uas7,profile}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng `birthYearFilter.ts` với đủ 4 trường hợp (`min == max`, `min > 0 & max = 0/empty`, `min = 0/empty & max > 0`, khoảng `min < max` và chặn `min > max`).
- Tìm kiếm phân trang (`page`, `limit`, `total_records`) và tạo mới bệnh nhân (`docpat02`) hoạt động trọn vẹn ở chế độ `USE_MOCK.doctor = true`.
- `DoctorWorkspaceNavigator.tsx` đã nối sẵn 2 stub `DoctorPendingQueueScreen` và `DoctorCaseDetailScreen` đúng kiểu `DoctorWorkspaceStackParamList`.
- Chặn thao tác ghi khi offline (ADR-0004).
- `npm run typecheck && npm run lint && npm test` pass.
