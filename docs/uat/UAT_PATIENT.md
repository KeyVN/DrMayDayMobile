# Báo cáo Kiểm thử Tích hợp & UAT Luồng Bệnh nhân (`EPIC-12b2`)

- **Nhánh**: `test/w4-dev2-epic12b2-uat-patient-flow`
- **Phạm vi**: Toàn tuyến Bệnh nhân **A1–A4** + **Offline Read-only (ADR-0004)** + **Deep-link & Notification Inbox**
- **Suite tích hợp**: [`__tests__/integration/patientFlow.test.tsx`](file:///__tests__/integration/patientFlow.test.tsx)
- **Tài liệu benchmark tham chiếu**: [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](file:///docs/uat/BENCHMARK_DYNAMIC_FORM.md)

---

## A. Kết quả Kiểm thử Tự động (Jest Integration & Gate)

> Lưu ý: Tầng này chạy trên môi trường **Jest / ReactTestRenderer (JS thread với mock native & mock API)** để làm regression guard tự động. Các bài kiểm thử trên thiết bị thật được tách riêng ở **Mục B**.

### A.1. Kết quả Gate (`typecheck`, `lint`, `test`)

| Lệnh kiểm tra                                                                             | Phạm vi                                       | Kết quả thực đo                                                                                             | Trạng thái |
| ----------------------------------------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ---------- |
| `npm run typecheck`                                                                       | Toàn bộ TypeScript (`tsc --noEmit`)           | `0` errors                                                                                                  | **PASS**   |
| `npm run lint`                                                                            | Toàn bộ ESLint (`eslint .`)                   | `0` errors; `8` pre-existing inline-style warnings (`DoctorCaseDetailScreen.tsx`, `src/features/lesion/**`) | **PASS**   |
| `npx jest __tests__/integration/patientFlow.test.tsx --verbose --no-coverage --forceExit` | Suite tích hợp Luồng Bệnh nhân                | `1/1` suite, `7/7` tests pass (`9.057 s`)                                                                   | **PASS**   |
| `npm test`                                                                                | Toàn bộ unit + component + integration suites | `57/57` suites, `395/395` tests pass                                                                        | **PASS**   |

### A.2. Chi tiết 7 kịch bản đã kiểm chứng trong `patientFlow.test.tsx`

| #   | Kịch bản (Luồng)                                                              | Các bước & Assertion đã kiểm chứng                                                                                                                                                                                                                                                                                                                                              | Kết quả  |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 1   | **A1 — Auth, Keychain/MMKV, Profile & Logout**                                | Login `PATIENT` (`mockLogin`), lưu JWT vào Keychain & session meta vào MMKV mã hóa, `RootNavigator` chuyển sang `PatientTabs`, cập nhật `ProfileScreen`, đăng xuất xóa sạch Keychain + MMKV + `sessionStore` và quay về `AuthStack`.                                                                                                                                            | **PASS** |
| 2   | **A2 — Classify, Dynamic Form rẽ nhánh, `trigger_image_upload` & `medrec03`** | Chọn câu hỏi phân loại trên `ClassifyStartScreen` → chuyển sang `CreateMedicalRecordScreen` (`tmpl-urticaria-v1`), điền trường bắt buộc, kích hoạt nhánh `q-has-rash = yes` kèm đính kèm ảnh qua `MediaPickerStrip` (`getMockAnswerImageStore` & `mediaRepository.getMediaAttachment`), điền nhánh cấp 2 `q-rash-note`, nộp `medrec03` (`status: 'pending'`).                   | **PASS** |
| 3   | **Offline Read-only (ADR-0004)**                                              | Tải lịch sử `MedicalRecordHistoryScreen` khi online để ghi MMKV cache → chuyển `onlineManager.setOnline(false)` → render lại với `QueryClient` mới đọc dữ liệu từ MMKV (`history-record-card-mr-001`), hiển thị `OfflineBanner`, **không** gọi `getMyMedicalRecords`; xác nhận `Uas7DailyScoreScreen` hiển thị `uas7-offline-submit-notice` và khóa nút nộp (`disabled: true`). | **PASS** |
| 4   | **A4 — Chấm điểm UAS7 & chặn trùng `1010`**                                   | Chọn `HSS7`/`ISS7` và ghi chú trên `Uas7DailyScoreScreen`, nộp thành công (`uas7-submit-success`), hiển thị `uas7-duplicate-banner` + khóa nút nộp, và xác nhận gọi lại `submitUas7DailyScore` trong cùng ngày bị chặn với mã lỗi `1010`.                                                                                                                                       | **PASS** |
| 5   | **A3 — Lesion 3 cấp & AI Predict fallback**                                   | Tạo `LesionEpisode` (`LesionEpisodeFormScreen`) → chọn `left_arm` trên `BodyMapSvg` (`LesionLocationScreen`) → tải ảnh lên `LesionPhotoScreen`, mô phỏng `AiPredictPort` lỗi/timeout → hiển thị thông báo fallback nhẹ nhàng (`AI tạm thời không phản hồi`) không chặn nhập tay `hives_count` và lưu `lphoto01`.                                                                | **PASS** |
| 6   | **A2 Clinical Read — Kết quả XN (`lab02`) & Đơn thuốc**                       | Từ `MedicalRecordDetailScreen` (`mr-001`) điều hướng tới `PatientLabResultScreen` (phân biệt item `Đã có kết quả` vs `Đang chờ kết quả`) và `PatientPrescriptionScreen` (hiển thị ghi chú và danh sách thuốc `Cetirizine 10mg`).                                                                                                                                                | **PASS** |
| 7   | **Notification Inbox & Deep-link Role Isolation**                             | Render `RootNavigator` + `NotificationListScreen`, nhấn `notif-1` (`lab_result`) mở `PatientLabResultScreen`, nhấn `notif-3` (`uas7`) mở `Uas7DailyScoreScreen`, và xác nhận `deepLinkRouter.open` từ chối target của bác sĩ (`doctor_case:mr-001`) với `CROSS_ROLE_DENIED`.                                                                                                    | **PASS** |

> **Test Isolation**: `beforeEach`/`afterEach` dọn sạch `cleanup()`, `QueryClient`, `sharedQueryClient`, `onlineManager.setOnline(true)`, `useSessionStore`, Keychain (`__resetMockKeychain`), MMKV (`__resetMockMmkv`, `clearMedicalCache`, `clearPatientRecordMmkvCache`, `clearTemplateMmkvCache`), timers và toàn bộ mock stores.

---

## B. Tham chiếu Số liệu Benchmark Dynamic Form (`< 500ms`)

Theo [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](file:///docs/uat/BENCHMARK_DYNAMIC_FORM.md) (`EPIC-12b0`, fixture `tmpl-benchmark-50` — 50 câu hỏi, 5 sections, rẽ nhánh 2 cấp):

| Tầng đo                              | Hạng mục đo                                                                              | Ngưỡng            | Kết quả                                                                            | Trạng thái                    |
| ------------------------------------ | ---------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------- | ----------------------------- |
| **Lớp 1 (Jest / JS Thread)**         | `coreFlowsAndBenchmark.test.tsx` — Initial render + section switch (`tmpl-benchmark-50`) | `< 500ms` mỗi pha | **39 ms** (tổng render lần đầu + chọn option + chuyển `Bước 1 / 4` → `Bước 2 / 4`) | **PASS**                      |
| **Lớp 1 (Jest / JS Thread)**         | `DynamicFormWizard.test.tsx` — Unit regression benchmark                                 | `< 500ms` mỗi pha | **30 ms**                                                                          | **PASS**                      |
| **Lớp 2 (Thiết bị thật / Emulator)** | Đo thực tế trên Android/iOS với Performance Monitor                                      | `< 500ms` mỗi pha | Chưa có thiết bị kết nối tại thời điểm chạy                                        | **Pending manual device run** |

---

## C. Device Smoke / Manual E2E Checklist (Đa thiết bị Android & iOS)

### C.1. Kiểm tra môi trường thiết bị tại thời điểm lập báo cáo

| Thành phần                         | Lệnh kiểm tra                                 | Kết quả quan sát thực tế                        | Trạng thái                    |
| ---------------------------------- | --------------------------------------------- | ----------------------------------------------- | ----------------------------- |
| Android Emulator / Physical Device | `adb devices`                                 | `List of devices attached` trống (`0` thiết bị) | **Pending manual device run** |
| iOS Simulator / Physical iPhone    | _(Môi trường Windows — không có Xcode/macOS)_ | Không khả dụng trên Windows                     | **Pending manual device run** |

> **Cam kết trung thực**: Toàn bộ các hạng mục kiểm thử trên thiết bị thật dưới đây đang ở trạng thái **`Pending manual device run`**, chưa có kết quả chạy trên máy thật.

### C.2. Ma trận Thiết bị Mục tiêu

| ID Thiết bị   | Nền tảng & Phiên bản OS          | Loại     | Trạng thái thực thi           |
| ------------- | -------------------------------- | -------- | ----------------------------- |
| `AND-REAL-01` | Android 13+ (API 33+) — Máy thật | Physical | **Pending manual device run** |
| `AND-EMU-01`  | Android 14 (API 34) — Emulator   | Emulator | **Pending manual device run** |
| `IOS-REAL-01` | iOS 17+ — iPhone thật            | Physical | **Pending manual device run** |

### C.3. Checklist 4 Nhóm Kiểm tra Native Bắt buộc & Luồng A1–A4

| Mã TC      | Nhóm kiểm tra                                                            | Kịch bản chi tiết trên thiết bị thật                                                                                                                                                                                                                                 | Kết quả kỳ vọng                                                                                                                                                                           | Trạng thái                    |
| ---------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| **NAT-01** | **(1) Quyền Camera / Thư viện ảnh & nén ảnh thật**                       | Ở `CreateMedicalRecordScreen` (`trigger_image_upload`) và `LesionPhotoScreen`, bấm chụp ảnh mới & chọn ảnh độ phân giải cao (> 5MB) từ thư viện; từ chối quyền 1 lần rồi cấp lại trong Settings.                                                                     | Xin đúng quyền runtime Android/iOS; hiển thị hướng dẫn mở Settings khi bị từ chối; ảnh được nén xuống đạt ngưỡng trước khi upload 2 bước (`MediaUploadQueue` tối đa 10 ảnh, song song 3). | **Pending manual device run** |
| **NAT-02** | **(2) Kill-app & mở lại xác minh Keychain + MMKV mã hóa thật**           | Đăng nhập `PATIENT` → xem lịch sử bệnh án để nạp cache MMKV → vuốt tắt hoàn toàn ứng dụng (force-kill) → mở lại app. Sau đó đăng xuất → force-kill → mở lại.                                                                                                         | Lần 1: khôi phục session từ `Keychain` & hiển thị cache từ `MMKV` mã hóa, vào thẳng `PatientTabs`. Lần 2 (sau logout): không còn token/cache cũ, vào `AuthStack`.                         | **Pending manual device run** |
| **NAT-03** | **(3) Tắt Wi-Fi / 4G thật (Airplane Mode) kiểm chứng Offline Read-only** | Bật chế độ máy bay / tắt Wi-Fi & 4G thật → mở `MedicalRecordHistoryScreen`, `Uas7DailyScoreScreen`, `CreateMedicalRecordScreen`, `LesionEpisodeFormScreen`.                                                                                                          | Hiển thị `OfflineBanner`, đọc lại được lịch sử đã cache từ MMKV; toàn bộ nút nộp/ghi/xóa bị khóa và không crash khi thao tác.                                                             | **Pending manual device run** |
| **NAT-04** | **(4) Accessibility / System Font Scale `1.3x–1.5x` (ADR-0003)**         | Tăng cỡ chữ hệ thống lên `1.3x` và `1.5x` trên Android/iOS → duyệt qua `LoginScreen`, `ProfileScreen`, `ClassifyStartScreen`, `DynamicFormWizard`, `Uas7DailyScoreScreen`, `BodyMapSvg`, `LesionPhotoScreen`, `PatientLabResultScreen`, `PatientPrescriptionScreen`. | Không cắt chữ, không tràn/chồng lấp nút bấm, vùng chạm tối thiểu `>= 48dp`, giữ được độ tương phản rõ ràng cho bệnh nhân lớn tuổi.                                                        | **Pending manual device run** |
| **E2E-A1** | **Luồng A1 trên thiết bị thật**                                          | Đăng nhập `PATIENT`, quên mật khẩu/OTP, cập nhật `ProfileScreen` & bật/tắt cài đặt thông báo, đổi mật khẩu, đăng xuất.                                                                                                                                               | Toàn bộ luồng A1 hoạt động thông suốt với keyboard/scroll trên màn hình nhỏ.                                                                                                              | **Pending manual device run** |
| **E2E-A2** | **Luồng A2 & Benchmark `< 500ms` thực tế**                               | Phân loại → mở `tmpl-benchmark-50` bật Perf Monitor đo thời gian mở & chuyển bước → đính kèm ảnh → nộp `medrec03` → xem `lab02` & đơn thuốc.                                                                                                                         | Thời gian mở form & chuyển section `< 500ms`; hiển thị đúng kết quả XN & đơn thuốc.                                                                                                       | **Pending manual device run** |
| **E2E-A3** | **Luồng A3 Lesion 3 cấp & AI Predict thật**                              | Tạo `LesionEpisode` → chạm vùng cơ thể trên `BodyMapSvg` → chụp/chọn ảnh gọi `AiPredictService` (cả khi có mạng và khi timeout 5s).                                                                                                                                  | Chạm `BodyMapSvg` chính xác; khi AI timeout vẫn nhập tay và lưu `lphoto01` bình thường.                                                                                                   | **Pending manual device run** |
| **E2E-A4** | **Luồng A4 UAS7 & Deep-link cold-start**                                 | Chấm điểm `UAS7` hằng ngày, thử nộp lại cùng ngày xác nhận chặn `1010`; bấm thông báo push ở trạng thái killed/background để mở đúng màn đích.                                                                                                                       | Chặn trùng `1010`; deep-link cold-start/background mở đúng màn `PatientLabResult` / `Uas7DailyScore` / `PatientPrescription`.                                                             | **Pending manual device run** |

---

## D. Known Issues (Gắn nhãn theo `docs/TRIAGE.md`)

> Ghi chú: Trong quá trình viết và chạy `patientFlow.test.tsx`, không phát hiện bug chức năng mới trong `src/**` thuộc luồng Bệnh nhân A1–A4. Các ghi nhận kỹ thuật dưới đây dùng cho theo dõi chất lượng tổng thể:

1. **`[bug]` `[priority/low]` Jest open handle warning sau khi hoàn tất suite có `NavigationContainer` / `QueryClient`**:
   - **Repro**: Chạy `npx jest __tests__/integration/patientFlow.test.tsx` (không truyền `--forceExit`) báo `Jest did not exit one second after the test run has completed` (tương tự ghi nhận tại `docs/uat/BENCHMARK_DYNAMIC_FORM.md` mục 4 #2) do timer nội bộ từ `@tanstack/react-query` / `@react-navigation/native`.
2. **`[bug]` `[priority/low]` Cảnh báo ESLint `react-native/no-inline-styles` còn tồn đọng trong `src/features/lesion/**`và`DoctorCaseDetailScreen.tsx`\*\*:
   - **Repro**: Chạy `npm run lint` báo `0` errors nhưng còn `8` warnings (`BodyMapSvg.tsx`, `LesionEpisodeFormScreen.tsx`, `LesionEpisodeListScreen.tsx`, `LesionLocationScreen.tsx`, `LesionPhotoScreen.tsx`, `DoctorCaseDetailScreen.tsx`).
3. **`[triage]` `[priority/low]` Console `act(...)` warning tại `ClinicalScreens.test.tsx` khi chạy toàn bộ suite**:
   - **Repro**: Chạy `npm test` ghi nhận `console.error: An update to LabRequestScreen / PrescriptionScreen inside a test was not wrapped in act(...)` (thuộc scope `clinical`, không ảnh hưởng `patientFlow.test.tsx`).
