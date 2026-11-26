# Báo cáo Benchmark Dynamic Form `< 500ms` & Kiểm thử Tích hợp Wave 1–2 (`EPIC-12b0`)

- **Nhánh**: `test/w3-dev2-epic12b0-core-flows-benchmark`
- **Phạm vi**: Cụm module Wave 1–2 (`auth`, `profile`, `uas7`, `media`, `dynamic-form`, `notifications`, `doctor/patients`, `clinical`)
- **Suite tích hợp**: [`__tests__/integration/coreFlowsAndBenchmark.test.tsx`](file:///__tests__/integration/coreFlowsAndBenchmark.test.tsx)

---

## 1. Lớp 1 — Jest Benchmark Regression Guard (`< 500ms`)

- **Fixture**: `tmpl-benchmark-50` (*Phiếu khám chuyên sâu 50 câu hỏi*, 5 sections: 4 sections `patient` + 1 section `doctor`, có câu hỏi rẽ nhánh 2 cấp).
- **Lệnh đo**: `npx jest __tests__/integration/coreFlowsAndBenchmark.test.tsx --verbose --no-coverage`
- **Kết quả đo thực tế (Jest / Node.js)**:

| Hạng mục đo | Ngưỡng yêu cầu | Kết quả đo thực tế | Trạng thái |
| --- | --- | --- | --- |
| `coreFlowsAndBenchmark.test.tsx` — Initial render + section switch (50 câu hỏi) | `< 500ms` mỗi pha | **39 ms** (tổng cả render lần đầu + chọn option + chuyển `Bước 1 / 4` → `Bước 2 / 4`) | **PASS** |
| `DynamicFormWizard.test.tsx` (unit regression benchmark, chạy riêng) | `< 500ms` mỗi pha | **30 ms** | **PASS** |

> Lưu ý: Số liệu Lớp 1 là thời gian đo trên môi trường Jest/ReactTestRenderer (JS thread), dùng làm regression guard tự động trong CI.

---

## 2. Lớp 2 — Đo thực tế trên Android Emulator/Device & Live Smoke Check

### 2.1. Kiểm tra môi trường tại thời điểm chạy

| Thành phần | Lệnh kiểm tra | Kết quả quan sát | Trạng thái |
| --- | --- | --- | --- |
| Android Emulator / Device | `adb devices` | `List of devices attached` trống (0 thiết bị) | **Pending manual device/live run** |
| `DrMayDayBackend` (Auth/Profile live) | `Invoke-WebRequest http://localhost:8080/api/v1/health` | Timeout (`The operation has timed out`) | **Pending manual device/live run** |

### 2.2. Checklist & Lệnh đo thủ công trên Android Emulator/Device (khi có thiết bị)

1. Khởi động Android Emulator (API 33+) và kiểm tra `adb devices` thấy `emulator-5554 device`.
2. Build & chạy app:
   ```powershell
   npx react-native run-android
   ```
3. Mở màn hình tạo bệnh án với `tmpl-benchmark-50`, bật **Performance Monitor** (Dev Menu → Show Perf Monitor) hoặc ghi `adb logcat`:
   - Đo thời gian từ lúc bấm mở `DynamicFormWizard` đến khi `Bước 1 / 4` hiển thị hoàn chỉnh (`< 500ms`).
   - Đo thời gian từ lúc bấm `Tiếp theo` đến khi `Bước 2 / 4` hiển thị hoàn chỉnh (`< 500ms`).
   - Kiểm tra frame drop trên UI/JS thread khi bật/tắt câu hỏi rẽ nhánh 2 cấp.
4. **Live Smoke Check (`Auth` & `Profile`)** khi `DrMayDayBackend` chạy tại `http://10.0.2.2:8080`:
   - Đăng nhập tài khoản `Patient` thật → kiểm tra `GET /api/v1/profile` & `PUT /api/v1/profile` trả mã `1000`/`1001`.
   - Đăng xuất → xác nhận xóa token Keychain và cache MMKV.

---

## 3. Tổng hợp Kết quả Kiểm thử Tích hợp Wave 1–2

### 3.1. Các luồng đã kiểm chứng trong `coreFlowsAndBenchmark.test.tsx` (6/6 PASS)

1. **Auth + Keychain/MMKV + RootNavigator + Profile + Logout**: Đăng nhập `Patient` (`mockLogin`), lưu JWT vào Keychain & session meta vào MMKV mã hóa, `RootNavigator` chuyển sang `PatientTabs`, cập nhật hồ sơ `ProfileScreen`, đăng xuất xóa sạch Keychain + MMKV + `sessionStore` và quay về `AuthStack`.
2. **UAS7 Daily Score**: Chấm điểm `HSS7`/`ISS7`, xác nhận chặn nộp trùng trong ngày (`uas7-duplicate-banner`) và khóa nút nộp khi offline (`ADR-0004`).
3. **Media Queue + Dynamic Form 2-level Branching**: Tải ảnh qua `MediaPickerStrip` gắn `option_value` (`img01` → `ansimg01`), rẽ nhánh 2 cấp (`q-has-rash` → `q-rash-severity` → `q-rash-note`), giữ giá trị khi ẩn/hiện lại và strip câu hỏi ẩn khi submit (`ADR-0005`).
4. **Dynamic Form Benchmark `< 500ms`**: Khẳng định `renderDurationMs < 500` và `switchDurationMs < 500` trên `tmpl-benchmark-50`.
5. **Notifications & Deep-link Role Isolation**: Danh sách thông báo `NotificationListScreen`; `deepLinkRouter` cho phép đúng vai trò (`patient_lab:mr-200` cho `PATIENT`, `doctor_case:mr-200` cho `DOCTOR`) và từ chối điều hướng chéo vai trò (`CROSS_ROLE_DENIED`).
6. **Doctor Patients & Clinical**: Tìm kiếm/tạo mới bệnh nhân (`DoctorPatientSearchScreen`, `DoctorPatientCreateScreen`), tạo chỉ định xét nghiệm (`LabRequestScreen`), nhập kết quả (`LabResultEntryScreen`), kê đơn (`PrescriptionScreen`), và chặn bác sĩ không phụ trách (`mr-002` thuộc `doc-2`).

### 3.2. Kết quả Gate (`typecheck`, `lint`, `test`)

- `npm run typecheck`: PASS (`0` errors).
- `npm run lint`: PASS (`0` errors; 7 pre-existing inline-style warnings tại `src/features/lesion/**`).
- `npx jest __tests__/integration/coreFlowsAndBenchmark.test.tsx --verbose --no-coverage`: PASS (`1/1` suite, `6/6` tests).

---

## 4. Known Issues (Gắn nhãn theo `docs/TRIAGE.md`)

1. **`[bug]` `[priority/medium]` Flaky test trên `ProfileNavigator.test.tsx` khi chạy song song tải cao**:
   - **Repro**: Chạy toàn bộ suite với `npx jest --maxWorkers=2 --no-coverage` dưới tải CPU song song có thể gặp lỗi `No instances found with props: {"testID":"profile-notification-settings-button"}` tại `__tests__/features/profile/ProfileNavigator.test.tsx:69` (do `flushMicrotasks` dùng `setTimeout(0)` cố định thay vì `waitFor`). Khi chạy độc lập (`npx jest __tests__/features/profile/ProfileNavigator.test.tsx`), test PASS (552 ms).
2. **`[bug]` `[priority/low]` Jest open handle warning sau khi hoàn tất suite có `NavigationContainer` / `QueryClient`**:
   - **Repro**: Chạy `npx jest __tests__/integration/coreFlowsAndBenchmark.test.tsx` báo `Jest did not exit one second after the test run has completed` do timer nội bộ từ `@tanstack/react-query` / `@react-navigation/native` chưa giải phóng hết ngay lập tức.
