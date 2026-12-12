# Báo cáo Benchmark Dynamic Form `< 500ms` & Kiểm thử Tích hợp (`EPIC-12b0`)

- **Nhánh**: `main` (đồng bộ `2026-12-12`)
- **Phạm vi**: Dynamic Form Engine (`src/features/dynamic-form/` — phục vụ 4 màn hình `CreateMedicalRecordScreen`, `MedicalRecordDetailScreen`, `DoctorCreateMedicalRecordScreen` với `allowEditPatientSections`, `DoctorCaseDetailScreen`) & cụm kiểm thử tích hợp nền tảng (`auth`, `profile`, `uas7`, `media`, `dynamic-form`, `notifications`, `doctor`, `clinical`)
- **Suite tích hợp**: [`__tests__/integration/coreFlowsAndBenchmark.test.tsx`](../../__tests__/integration/coreFlowsAndBenchmark.test.tsx)

---

## 1. Lớp 1 — Jest Benchmark Regression Guard (`< 500ms`)

### 1.1. Kết quả đo thực tế (Jest / Node.js — `2026-12-12`)

- **Fixture**: `tmpl-benchmark-50` (_Phiếu khám chuyên sâu 50 câu hỏi_, 5 sections × 10 câu = 50 câu: 4 sections `patient` + 1 section `doctor`, có rẽ nhánh 2 cấp `q1 → q2 → q3`).
- **Lệnh đo khuyến nghị**:
  ```bash
  npx jest __tests__/integration/coreFlowsAndBenchmark.test.tsx --verbose --no-coverage --forceExit
  npx jest __tests__/features/dynamic-form/ --verbose --no-coverage --forceExit
  ```

| Hạng mục đo                                                                                                                                                                      | Ngưỡng yêu cầu    | Kết quả đo thực tế (`2026-12-12`)                                            | Trạng thái |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------- | ---------- |
| `coreFlowsAndBenchmark.test.tsx` — Initial render + section switch (50 câu hỏi)                                                                                                  | `< 500ms` mỗi pha | **8 ms** (render lần đầu + chọn option + chuyển `Bước 1 / 4` → `Bước 2 / 4`) | **PASS**   |
| `DynamicFormWizard.test.tsx` (`8/8` tests — AC5 benchmark)                                                                                                                       | `< 500ms` mỗi pha | **17 ms**                                                                    | **PASS**   |
| Toàn bộ cụm `__tests__/features/dynamic-form/` (`6` suites: `DynamicFormWizard`, `answerReducer`, `formValidator`, `templateRepository`, `useTemplateCache`, `visibilityEngine`) | `100%` PASS       | **`6/6` suites, `21/21` tests**                                              | **PASS**   |

> Lưu ý: Số liệu Lớp 1 là thời gian đo trên môi trường Jest/ReactTestRenderer (JS thread), dùng làm regression guard tự động trong CI.

### 1.2. Kiến trúc & Cơ chế Tối ưu Hiệu năng Thực tế (`src/features/dynamic-form/` — 9 files)

- **Cấu trúc 9 tệp**:
  - `api/templateRepository.ts`, `api/templateMock.ts` (**3** mock templates: `tmpl-urticaria-v1` 3 sections / 8 câu có rẽ nhánh 2 cấp & `trigger_image_upload`, `tmpl-benchmark-50` 5 sections / 50 câu, `tmpl-legacy-inactive` `is_active: '0'` 0 sections dùng kiểm chứng lọc mẫu active).
  - `components/DynamicFormWizard.tsx`, `components/QuestionItem.tsx`, `components/TemplatePickerView.tsx`.
  - `engine/answerReducer.ts`, `engine/formValidator.ts`, `engine/visibilityEngine.ts`.
  - `hooks/useTemplateCache.ts`.
- **5 cơ chế tối ưu hiệu năng thực tế trong mã nguồn**:
  1. **Phân trang theo từng Section (`DynamicFormWizard.tsx`)**: Dùng `ScrollView` (không dùng `FlatList`/`SectionList`), chỉ mount **1 section (`<= 10` câu) tại một thời điểm** kèm `useMemo` (`visibleSections`, `questionsById`, `visibleQuestions`), `useCallback` và keyboard avoidance (`useKeyboardHeight`, `useAutoScrollFocusedInput`, `KeyboardScrollContext`).
  2. **Memoization từng câu hỏi (`QuestionItem.tsx`)**: Bọc `React.memo(QuestionItemComponent)`, dùng `useMemo`/`useCallback` cho option/checkbox, tích hợp `DatePickerField` (`question_type === 'date'`), `sanitizeExampleHint()`, và hàng đợi tuần tự `syncRef` chống race khi đồng bộ ảnh (`ansimg01`/`ansimg04`).
  3. **Quản lý State cục bộ bằng `useReducer` (`answerReducer.ts`)**: Không dùng `react-hook-form`/`useController` bên trong Wizard (tránh overhead đăng ký hàng chục field); giữ tạm giá trị câu hỏi con khi ẩn và lọc sạch trước submit (`stripHiddenAnswers`).
  4. **Đệ quy điều kiện an toàn (`visibilityEngine.ts`)**: Rẽ nhánh đa cấp có **cycle protection** (`visited: Set<string>`), lọc section theo role (`filterSectionsByRole`) và hỗ trợ `allowEditPatientSections` cho `DoctorCreateMedicalRecordScreen`.
  5. **Cache MMKV tức thì & Zod Coercion tại Adapter (`useTemplateCache.ts`, `templateRepository.ts`, `zodCoercion.ts`)**: Đọc/ghi trực tiếp kho MMKV mã hóa làm `initialData` cho React Query để mở form tức thì `< 500ms`; toàn bộ chuỗi `"0"`/`"1"`/số được ép kiểu ngay tại biên Adapter.

---

## 2. Lớp 2 — Đo thực tế trên Android Emulator/Device & Live Smoke Check

### 2.1. Kiểm tra môi trường tại thời điểm lập báo cáo

| Thành phần                                                       | Lệnh / Đường dẫn kiểm tra                                                                                                      | Kết quả quan sát                                       | Trạng thái                         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ---------------------------------- |
| Android Emulator / Physical Device                               | `adb devices`                                                                                                                  | Không có thiết bị gắn trong phiên kiểm toán tự động    | **Pending manual device/live run** |
| `DrMayDayBackend` (Mặc định Railway HTTPS — `13/14` module live) | `https://drmaydaybackend-production.up.railway.app` (hoặc `LOCAL_API_BASE_URL` `http://localhost:8080` khi chạy Docker cục bộ) | Chờ chạy trực tiếp trên thiết bị/emulator với luồng V3 | **Pending manual device/live run** |

### 2.2. Checklist & Lệnh đo thủ công trên Android Emulator/Device

> **Lưu ý quan trọng về `tmpl-benchmark-50`**: Ở cấu hình mặc định trong [`src/core/config/mockConfig.ts`](../../src/core/config/mockConfig.ts), `USE_MOCK.template = IS_TEST_RUNTIME` (tức là **`false` — nối Railway Live** trên ứng dụng thật). Vì `tmpl-benchmark-50` là mock fixture trong `src/features/dynamic-form/api/templateMock.ts`, khi đo Lớp 2 trực tiếp trên fixture 50 câu này hãy **bật tạm `USE_MOCK.template = true`** (và hoàn nguyên sau khi đo), hoặc đo trên một `Template` quy mô tương đương đã seed trên Railway Backend.

1. Khởi động Android Emulator (API 35+) hoặc kết nối điện thoại thật và kiểm tra `adb devices`.
2. Build & chạy app:
   ```powershell
   npm run android
   ```
3. Mở màn hình tạo bệnh án (`CreateMedicalRecordScreen` hoặc `DoctorCreateMedicalRecordScreen`) với `tmpl-benchmark-50` (hoặc template tương đương), bật **Performance Monitor** (Dev Menu → Show Perf Monitor):
   - Đo thời gian từ lúc mở `DynamicFormWizard` đến khi `Bước 1 / 4` hiển thị hoàn chỉnh (`< 500ms`).
   - Đo thời gian từ lúc bấm `Tiếp theo` đến khi `Bước 2 / 4` hiển thị hoàn chỉnh (`< 500ms`).
   - Kiểm tra độ mượt khung hình khi bật/tắt câu hỏi rẽ nhánh 2 cấp và mở `DatePickerField`.
4. **Live Smoke Check (`13/14` module nối Railway HTTPS mặc định)**:
   - Đăng nhập `Patient` (`0912345678` / `Patient@123`) hoặc `Doctor` (`0987654321` / `Doctor@123`) → kiểm tra `GET/PUT /api/v1/profile/person`, `/patient` hoặc `/employee`, tải `Template` thật (`tmpl02`/`tmpl03`), nộp bệnh án (`medrec03`) và kiểm tra đăng xuất xóa Keychain + MMKV.

---

## 3. Tổng hợp Kết quả Kiểm thử Tích hợp (`coreFlowsAndBenchmark.test.tsx`)

### 3.1. Các luồng đã kiểm chứng (`6/6` PASS)

1. **Auth + Keychain/MMKV + RootNavigator + Profile + Logout**: Đăng nhập `Patient`, lưu JWT vào Keychain & session meta vào MMKV mã hóa, `RootNavigator` chuyển sang `PatientTabs`, cập nhật hồ sơ `ProfileScreen`, đăng xuất xóa sạch Keychain + MMKV + `sessionStore` và quay về `AuthStack`.
2. **UAS7 Daily Score**: Chấm điểm `HSS7`/`ISS7`, xác nhận chặn nộp trùng trong ngày (`uas7-duplicate-banner`) và khóa nút nộp khi offline (`ADR-0004`).
3. **Media Queue + Dynamic Form 2-level Branching**: Tải ảnh qua `MediaPickerStrip` gắn `option_value` (`img01` → `ansimg01`), rẽ nhánh 2 cấp (`q-has-rash` → `q-rash-severity` → `q-rash-note`), giữ giá trị khi ẩn/hiện lại và strip câu hỏi ẩn khi submit (`ADR-0005`).
4. **Dynamic Form Benchmark `< 500ms`**: Khẳng định `renderDurationMs < 500` và `switchDurationMs < 500` trên `tmpl-benchmark-50` (**8 ms**).
5. **Notifications & Deep-link Role Isolation**: Danh sách thông báo `NotificationListScreen`; `deepLinkRouter` cho phép đúng vai trò (`patient_lab:mr-200` cho `PATIENT`, `doctor_case:mr-200` cho `DOCTOR`) và từ chối điều hướng chéo vai trò (`CROSS_ROLE_DENIED`).
6. **Doctor Home, Patients & Clinical**: `DoctorRootStack` mount `DoctorHomeScreen` (`doctor-home-screen`), danh sách/tìm kiếm/tạo mới bệnh nhân (`DoctorPatientsListScreen`, `DoctorPatientSearchScreen`, `DoctorPatientSearchResults`, `DoctorPatientCreateScreen`), chỉ định XN (`LabRequestScreen`), nhập kết quả (`LabResultEntryScreen`), kê đơn (`PrescriptionScreen`), và chặn bác sĩ không phụ trách (`mr-002` thuộc `doc-2`).

### 3.2. Kết quả Gate (`2026-12-12`)

- `npm run typecheck`: **PASS** (`0` errors).
- `npm run lint`: **PASS** (`0` errors; `1` warning duy nhất tại `App.tsx:22:5` `no-void` — toàn bộ cảnh báo `react-native/no-inline-styles` cũ đã được xử lý).
- `npx jest __tests__/integration/coreFlowsAndBenchmark.test.tsx --verbose --no-coverage --forceExit`: **PASS** (`1/1` suite, `6/6` tests).
- `npm run test:ci` / `npm test`: **PASS** (**`86/86` suites, `665/665` tests**). _(Script E2E máy ảo Android hiện có tại `npm run test:e2e:android` — lưu ý đang ở chế độ legacy/mock pre-V3.)_

---

## 4. Known Issues

1. **`[Resolved]` Flaky test trên `ProfileNavigator.test.tsx`**:
   - Đã khắc phục hoàn toàn bằng `waitFor(...)` trong `__tests__/features/profile/ProfileNavigator.test.tsx` (không còn `flushMicrotasks` / `setTimeout(0)`), chạy ổn định trong toàn bộ suite `npm run test:ci`.
2. **`[bug]` `[priority/low]` Jest open handle warning sau khi hoàn tất suite có `NavigationContainer` / `QueryClient`**:
   - **Repro**: Chạy `npx jest __tests__/integration/coreFlowsAndBenchmark.test.tsx` (không có `--forceExit`) có thể hiện `Jest did not exit one second after the test run has completed` do timer nội bộ từ `@tanstack/react-query` / `@react-navigation/native`. Dùng `npm run test:ci` (có sẵn `--forceExit`) trên CI.
