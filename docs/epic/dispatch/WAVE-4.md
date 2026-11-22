# Wave 4 — Firebase Native (`EPIC-12b1`), E2E/UAT (`EPIC-12b2`, `EPIC-12b3`) & Tài liệu Release (`EPIC-12b4`)

> **Điều kiện mở Wave 4**: Toàn bộ **Wave 3 (`#13`–`#16`)** đã merge vào `main` và `main` pass `npm run typecheck && npm run lint && npm test`.
>
> **Chống xung đột Wave 4**:
>
> - **Dev 1** là người duy nhất chỉnh `package.json`, `android/**`, `ios/**`, adapter Firebase native và hook post-login.
> - **Dev 2** chỉ tạo file test tích hợp & báo cáo UAT cho **Luồng Bệnh nhân** (`__tests__/integration/patientFlow.test.tsx`, `docs/uat/UAT_PATIENT.md`).
> - **Dev 3** chỉ tạo file test tích hợp & báo cáo UAT cho **Luồng Bác sĩ** (`__tests__/integration/doctorFlow.test.tsx`, `docs/uat/UAT_DOCTOR.md`).
> - **Dev 4** chỉ viết tài liệu người dùng, báo cáo kỹ thuật & checklist phát hành (`docs/USER_GUIDE.md`, `docs/RELEASE_REPORT.md`, `docs/BACKEND_SWITCH_CHECKLIST.md`, `README.md`).
>
> **Release Gate (Sau khi cả 4 PR Wave 4 merge)**: Chạy lại toàn bộ `npm run typecheck && npm run lint && npm test` và build kiểm chứng trên Android/iOS trước khi tag release.

---

## Wave 4 — Dev 1 (`#17` / `EPIC-12b1`): D — Firebase Native SDK, Post-Login `token01`, Build & HTTPS/TLS

- **Người phụ trách**: **Dev 1**
- **Nhánh Git**: `feat/w4-dev1-epic12b1-firebase-native-tls` (tạo từ `main` sau Wave 3)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 3 (`#13–#16`), Wave 2 (`#11` — `EPIC-12a`)

### Phạm vi file sở hữu (0% trùng với Dev 2, 3, 4)

- **Được phép sửa/tạo**:
  - `package.json`, `package-lock.json`, `jest.setup.js` (mock `@react-native-firebase/*` cho Jest)
  - `android/**` (cấu hình Gradle có guard an toàn khi chưa tồn tại `google-services.json`, kiểm tra `network_security_config` yêu cầu HTTPS/TLS ở bản release)
  - `ios/**` (cấu hình Podfile/AppDelegate an toàn khi chưa có `GoogleService-Info.plist`, kiểm tra `NSAppTransportSecurity` không mở cleartext bừa bãi ở bản release)
  - `src/features/notifications/adapters/firebaseMessagingAdapter.ts` (triển khai `PushMessagingAdapter` dùng `@react-native-firebase/app` + `@react-native-firebase/messaging`, tự động fallback về `noopMessagingAdapter` nếu app chưa có config native)
  - `src/features/notifications/adapters/messagingAdapter.ts` (chuyển export sang `firebaseMessagingAdapter` với fallback an toàn về `noopMessagingAdapter`)
  - `App.tsx` (chỉ bổ sung gắn `usePushNotificationListener()` tại App Root để bắt thông báo mở app cả khi cold-start/background mà không phụ thuộc `LoginScreen`)
  - `src/features/auth/hooks/usePostLoginDeviceToken.ts` & `src/features/auth/screens/LoginScreen.tsx` (chỉ bổ sung lời gọi tự động đăng ký `token01` sau đăng nhập thành công mà không làm lỗi luồng login nếu thiếu Firebase config)
  - `__tests__/features/notifications/firebaseMessagingAdapter.test.ts`
- **CẤM sửa**: `__tests__/integration/**`, `docs/uat/**`, `docs/USER_GUIDE.md`, `docs/RELEASE_REPORT.md`, `docs/BACKEND_SWITCH_CHECKLIST.md`, `README.md`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- App build sạch (và `npm run typecheck && npm run lint && npm test` pass) **ngay cả khi chưa có** `google-services.json` và `GoogleService-Info.plist`.
- Khi có config Firebase, tự xin quyền thông báo, lấy FCM token và gọi `token01` (`fcm_token`, `device_type: 'android' | 'ios'`), đồng thời nối listener mở thông báo vào `deepLinkRouter`.
- Kiểm tra cấu hình HTTPS/TLS trên Android (`network_security_config`) và iOS (`Info.plist`) bảo đảm an toàn dữ liệu y tế ở môi trường production (chỉ mở localhost ở debug nếu cần).

---

## Wave 4 — Dev 2 (`#18` / `EPIC-12b2`): D — Kiểm thử Tích hợp & UAT Luồng Bệnh nhân

- **Người phụ trách**: **Dev 2**
- **Nhánh Git**: `test/w4-dev2-epic12b2-uat-patient-flow` (tạo từ `main` sau Wave 3)
- **Cỡ**: **S**
- **Phụ thuộc (Blocked by)**: Wave 3 (`#14` `EPIC-06`, `#16` `EPIC-09`), Wave 2 (`#11` `EPIC-12a`), Wave 1 (`#7` `EPIC-07`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 3, 4)

- **Được phép sửa/tạo**:
  - `__tests__/integration/patientFlow.test.tsx` (kiểm thử tích hợp toàn tuyến Bệnh nhân: Login `PATIENT` → Cập nhật Profile → Phân loại & điền Dynamic Form rẽ nhánh + đính kèm ảnh `trigger_image_upload` → Nộp `medrec03` → Tắt mạng & đọc lại lịch sử từ cache MMKV Read-only → Chấm điểm UAS7 & chặn trùng `1010` → Ghi nhận Lesion 3 cấp + AI Predict fallback → Nhấn thông báo Deep-link mở đúng màn đích + đo thời gian chuyển section `< 500ms`)
  - `docs/uat/UAT_PATIENT.md` (bảng checklist UAT đa thiết bị Android/iOS cho toàn bộ luồng A1–A4, kèm bằng chứng kết quả chạy test & benchmark)
- **CẤM sửa**: `package.json`, `android/**`, `ios/**`, `src/**` (nếu phát hiện lỗi thực sự trong `src/**`, ghi rõ cách tái hiện vào mục Known Issues trong `docs/uat/UAT_PATIENT.md` để tạo issue sửa lỗi riêng sau Wave 4 nhằm không xung đột file).

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Suite `__tests__/integration/patientFlow.test.tsx` pass 100% và có assertion benchmark thời gian render/chuyển section `< 500ms`.
- `docs/uat/UAT_PATIENT.md` ghi đầy đủ test case UAT đa thiết bị, kết quả thực thi và danh sách điểm cần kiểm tra trên thiết bị thật.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 4 — Dev 3 (`#19` / `EPIC-12b3`): D — Kiểm thử Tích hợp, Cô lập Role & UAT Luồng Bác sĩ

- **Người phụ trách**: **Dev 3**
- **Nhánh Git**: `test/w4-dev3-epic12b3-uat-doctor-flow` (tạo từ `main` sau Wave 3)
- **Cỡ**: **S**
- **Phụ thuộc (Blocked by)**: Wave 3 (`#13` `EPIC-10b`, `#15` `EPIC-11`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 4)

- **Được phép sửa/tạo**:
  - `__tests__/integration/doctorFlow.test.tsx` (kiểm thử tích hợp toàn tuyến Bác sĩ: Login `DOCTOR`/`BAC_SI` → vào đúng `DoctorRootStack`, không lộ `PatientTabs` → Tìm & tạo Bệnh nhân `docpat01/02` → Lọc & tiếp nhận hồ sơ `pending` `medrec04/07` → Xem lịch sử + UAS7 + ảnh Lesion → Sửa section `doctor`/`patdoc` → Chỉ định Xét nghiệm `lab01`, nhập kết quả, kê đơn `rx01` → Chốt bệnh án `medrec11` → Khóa sửa sau `completed` → Xác minh xử lý lỗi bảo mật `401`/`9998`/`3003` xóa sạch Keychain + MMKV và chặn sai bác sĩ `1009`)
  - `docs/uat/UAT_DOCTOR.md` (bảng checklist UAT đa thiết bị Android/iOS cho toàn bộ luồng B + kiểm tra bảo mật/cô lập vai trò)
- **CẤM sửa**: `package.json`, `android/**`, `ios/**`, `src/**`, và file của Dev 1, 2, 4.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Suite `__tests__/integration/doctorFlow.test.tsx` pass 100%, xác minh đầy đủ cô lập vai trò (`Doctor` ↔ `Patient`) và các mã lỗi bảo mật/nghiệp vụ `401`, `9998`, `3003`, `1009`, `1010`.
- `docs/uat/UAT_DOCTOR.md` đầy đủ kịch bản UAT, kết quả chạy test và danh sách rà soát bảo mật.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 4 — Dev 4 (`#20` / `EPIC-12b4`): D — Tài liệu HDSD, Báo cáo Tổng kết, Checklist Backend & PR Release

- **Người phụ trách**: **Dev 4**
- **Nhánh Git**: `docs/w4-dev4-epic12b4-guides-release-pr` (tạo từ `main` sau Wave 3)
- **Cỡ**: **S**
- **Phụ thuộc (Blocked by)**: Wave 3 (`#13–#16`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3)

- **Được phép sửa/tạo**:
  - `docs/USER_GUIDE.md` (Hướng dẫn sử dụng chi tiết cho **Bệnh nhân** A1–A4 và **Bác sĩ** B, kèm hướng dẫn xử lý khi mất mạng Read-only và khi AI Predict fallback)
  - `docs/RELEASE_REPORT.md` (Báo cáo tổng kết kỹ thuật: đối chiếu 37 task nguồn + 12 EPIC tickets, kiến trúc 6 ADR, kết quả coverage/test và giới hạn đã biết)
  - `docs/BACKEND_SWITCH_CHECKLIST.md` (Bảng đối chiếu từng cờ `USE_MOCK` trong `src/core/config/mockConfig.ts`, liệt kê chính xác các endpoint & sai lệch schema còn chờ `DrMayDayBackend` hoàn thiện theo ADR-0002: `signup`, `reset-password`, `user_notification_settings`, `GET` đơn thuốc, `POST/PUT` kết quả XN, `lphoto02`, đồng bộ Role `BAC_SI`/`DOCTOR`)
  - `README.md` (cập nhật hướng dẫn cài đặt, chạy Android/iOS, cấu hình biến môi trường `API_BASE_URL` / `AI_PREDICT_BASE_URL` / `USE_MOCK`, cách gắn `google-services.json` & `GoogleService-Info.plist`)
- **CẤM sửa**: `src/**`, `__tests__/**`, `package.json`, `android/**`, `ios/**`, `docs/uat/**`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Tài liệu chính xác theo mã nguồn thực tế sau Wave 3, dùng nhất quán thuật ngữ trong `GLOSSARY.md`.
- `docs/BACKEND_SWITCH_CHECKLIST.md` đủ rõ để nhóm Backend & Mobile có thể tắt từng cờ `USE_MOCK` mà không phải đọc lại toàn bộ code.
- `npm run typecheck && npm run lint && npm test` pass sạch.
