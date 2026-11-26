# Báo cáo Tổng kết Phát hành Kỹ thuật — `DrMayDayMobile` (`EPIC-12b4b`)

- **Phiên bản / Mốc đo hiện tại**: `main` tại commit `9fb6b18` (đo trên nhánh `docs/w4-dev5-epic12b4b-release-backend-checklist`, ngày `2026-11-27`).
- **Lưu ý đồng bộ**: Số liệu coverage và tổng hợp dưới đây phản ánh trạng thái `main` sau **Wave 0 → Wave 3** (cùng bản vá flaky `ProfileNavigator.test.tsx` đã có ở `9fb6b18`). Báo cáo sẽ được đồng bộ lại tại **Release Gate** sau khi đủ 5 PR **Wave 4** và các nhánh **Wave 4.5** merge vào `main`.

---

## 1. Đối chiếu Phạm vi: 37 Task nguồn & 12 EPIC Tickets

Toàn bộ **37 task Mobile** từ `Quan_ly_cong_viec_nhom-1.xlsx` đã được gom thành **12 tracer-bullet EPIC** (`EPIC-01` → `EPIC-12` trong [`docs/epic/TICKETS.md`](./epic/TICKETS.md)) và triển khai qua **5 Wave** (Wave 0 → Wave 4):

| EPIC | Tên hạng mục | Wave | Trạng thái tại `9fb6b18` | Ghi chú triển khai |
| --- | --- | --- | --- | --- |
| `EPIC-01` | Khung ứng dụng lõi, Nav, Theme, Network, Storage & Contracts | Wave 0.0 & 0 | **Hoàn thành** | `src/core/**`, `src/contracts/*.contract.ts`, `USE_MOCK`, Zod coercion, mã `1000/1001` & `2xxx/3xxx` |
| `EPIC-02` | A1: Xác thực, Lưu JWT, Quên MK/OTP & Đổi MK | Wave 1 | **Hoàn thành** | `auth` nối `DrMayDayBackend` thật (`login`, `logout`, `forgot/reset/change-password`), `signup` mock |
| `EPIC-03` | A1: Hồ sơ cá nhân & Cấu hình thông báo | Wave 1 | **Hoàn thành** | `profileMapper` 2 chiều (`/profile/person` & `/profile/patient`); `notificationSettings` lưu MMKV |
| `EPIC-04` | D5: Pipeline Media Upload 2 bước (tối đa 10 ảnh, song song 3) | Wave 1 | **Hoàn thành** | `MediaUploadQueue`, nén ảnh, validate `<= 10MB` (`1006`) & định dạng (`1003`), retry từng ảnh |
| `EPIC-05` | A2: Dynamic Form Engine (4 tầng, rẽ nhánh, `< 500ms`, MMKV) | Wave 2 | **Hoàn thành** | `visibilityEngine`, `answerReducer`, `formValidator`, `filled_by`, `trigger_image_upload`, giữ-rồi-strip |
| `EPIC-06` | A2: Bệnh nhân — Phân loại, Tạo & Lịch sử Bệnh án, XN & Đơn thuốc | Wave 3 | **Hoàn thành** | `medrec01–03/05/06/08/10/13`, `lab02`, đọc cache MMKV Read-only khi offline |
| `EPIC-07` | A4: Chấm điểm UAS7 hằng ngày (`HSS7`/`ISS7`/`note`), chặn `1010` & Biểu đồ | Wave 1 | **Hoàn thành** | `uas701/02/04`, `uas7Calculator`, `Uas7ChartCard` (`react-native-gifted-charts`) |
| `EPIC-08` | A3: Theo dõi tổn thương da 3 cấp & Body Map SVG | Wave 2 | **Hoàn thành** | `Episode → Location (BodyMapSvg) → Photo (start/peak/normal)`, `lesionValidator` |
| `EPIC-09` | A3: `AiPredictClient` độc lập (5s timeout, fallback) & Nối `LesionPhotoScreen` | Wave 2 (`09a`) & Wave 3 (`09b`) | **Hoàn thành** | `aiPredictClient` tách khỏi `apiClient`, fallback nhập tay khi timeout/lỗi |
| `EPIC-10` | B: Luồng Bác sĩ — Tìm/Tạo BN, Pending Queue, Chi tiết & Chốt ca | Wave 1 (`10a`), Wave 3 (`10b1`, `10b2`) | **Hoàn thành** | `docpat01/02`, `medrec04/06/07/08/10/11/13`, chặn `1009`/`1010`, xem UAS7 & ảnh Lesion |
| `EPIC-11` | B: Luồng Bác sĩ — Chỉ định Xét nghiệm, Nhập kết quả & Kê đơn | Wave 2 | **Hoàn thành** | `lab01/02`, `rx01`, `clinicalValidators`, kèm 2 contract nội bộ nhập KQ XN & GET đơn thuốc |
| `EPIC-12b0` | D: Kiểm thử tích hợp sớm Wave 1–2 & Benchmark Dynamic Form | Wave 3 | **Hoàn thành** | `coreFlowsAndBenchmark.test.tsx` (6/6 PASS) & `BENCHMARK_DYNAMIC_FORM.md` |
| `EPIC-12b1..12b4b` | D: Firebase Native/TLS, UAT Patient/Doctor, HDSD/README & Release Docs | Wave 4 | **Đang hoàn thiện** | `EPIC-12b4b` (Checklist Backend & Release Report) thực hiện trên nhánh này; 4 EPIC còn lại chạy song song ở Wave 4 |

---

## 2. Tổng kết Kiến trúc theo 6 ADR (`0001` → `0006`)

| ADR | Quyết định kiến trúc | Hiện thực trong mã nguồn |
| --- | --- | --- |
| **ADR-0001** | React Native Community CLI thuần + TypeScript | Repo độc lập với `DrMayDayBackend`, quản lý trực tiếp `android/` & `ios/` |
| **ADR-0002** | `Slide APIs` làm chuẩn Contract + `USE_MOCK` theo từng module | 13 cờ tại [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts); `auth`/`profile` nối API thật qua mapper 2 chiều (`2xxx/3xxx` ↔ `1002..9998`) |
| **ADR-0003** | 1 ứng dụng đa Role (`PATIENT`/`DOCTOR`), Feature-First, Core Stack | `RootNavigator` tách `AuthStack`, `PatientTabs`, `DoctorRootStack`; dọn Keychain + MMKV khi `401`/`9998`/`3003`; Design System nút lớn |
| **ADR-0004** | Offline Read-Only bằng `react-native-mmkv` mã hóa | `QueryPersistProvider` + `mmkvStorage`; mọi mutation (tạo bệnh án, UAS7, upload ảnh, kê đơn, chốt ca) đều chặn khi offline |
| **ADR-0005** | Dynamic Form Engine: Zod coercion, Multi-step Section, giữ-rồi-strip | `zodStringBoolean`/`zodStringNumber`; Wizard theo `filled_by`; giữ giá trị câu hỏi con khi ẩn và strip trước submit |
| **ADR-0006** | Upload ảnh 2 bước (song song 3, tối đa 10) & `AiPredictClient` fallback | `MediaUploadQueue` (`img01` → `ansimg01`/`lphoto01`); `aiPredictClient` timeout cứng `5000ms` không chặn lưu tổn thương |

---

## 3. Kết quả Kiểm thử & Bảng Coverage Thực đo

### 3.1. Kết quả chạy Gate tại `9fb6b18`

- **Lệnh**: `npm run typecheck`, `npm run lint`, `npx jest --coverage --maxWorkers=2`
- `npm run typecheck`: **PASS** (`0` errors)
- `npm run lint`: **PASS** (`0` errors, `8` pre-existing `react-native/no-inline-styles` warnings tại `DoctorCaseDetailScreen.tsx` và `src/features/lesion/**`)
- `npx jest --coverage --maxWorkers=2`: **PASS** — **56/56** test suites, **388/388** tests (`19.308 s`)

### 3.2. Bảng Coverage Tổng thể & `src/core/**` (Mục tiêu `>= 80%`)

| Phạm vi | % Stmts | % Branch | % Funcs | % Lines | Đánh giá mục tiêu `>= 80%` |
| --- | --- | --- | --- | --- | --- |
| **All files** | **82.43** | **72.78** | **84.24** | **82.40** | Stmts/Funcs/Lines đạt `> 80%` |
| `src/core/api` (`apiClient`, `errorCodes`, `interceptors`, `zodCoercion`) | **94.96** | **90.24** | **100.00** | **94.96** | **Đạt** |
| `src/core/config/mockConfig.ts` | **100.00** | **50.00** | **100.00** | **100.00** | Stmts đạt; Branch `50%` (nhánh `Platform.OS === 'android'` dòng 30) |
| `src/core/navigation` (5 files) | **100.00** | **100.00** | **100.00** | **100.00** | **Đạt** |
| `src/core/session/sessionStore.ts` | **74.19** | **71.42** | **100.00** | **73.33** | **Chưa đạt 80%** (dòng 41, 55-57, 70-76, 81-88) |
| `src/core/storage` (`QueryPersistProvider`, `keychainTokenStore`, `mmkvStorage`) | **85.41** | **85.71** | **93.75** | **85.41** | **Đạt** (riêng `mmkvStorage.ts`: `79.31%` Stmts / `80.00%` Branch) |
| `src/core/theme` (`ThemeProvider`, `tokens`) | **100.00** | **100.00** | **100.00** | **100.00** | **Đạt** |
| `src/core/ui` (6 primitives) | **100.00** | **90.41** | **100.00** | **100.00** | **Đạt** |

### 3.3. Bảng Coverage Pure Engines & Validators (Mục tiêu `>= 80%`)

| Module / File | % Stmts | % Branch | % Funcs | % Lines | Đánh giá mục tiêu `>= 80%` |
| --- | --- | --- | --- | --- | --- |
| `src/features/ai-predict/api/aiPredictClient.ts` | **100.00** | **96.15** | **100.00** | **100.00** | **Đạt** |
| `src/features/dynamic-form/engine/visibilityEngine.ts` | **97.59** | **93.24** | **100.00** | **97.40** | **Đạt** |
| `src/features/dynamic-form/engine/answerReducer.ts` | **100.00** | **95.00** | **100.00** | **100.00** | **Đạt** |
| `src/features/dynamic-form/engine/formValidator.ts` | **98.70** | **94.93** | **100.00** | **98.70** | **Đạt** |
| `src/features/notifications/services/deepLinkRouter.ts` | **96.82** | **94.20** | **100.00** | **96.72** | **Đạt** |
| `src/features/lesion/utils/lesionValidator.ts` | **99.26** | **97.58** | **100.00** | **99.26** | **Đạt** |
| `src/features/clinical/utils/clinicalValidators.ts` | **98.43** | **89.83** | **100.00** | **98.43** | **Đạt** |
| `src/features/media/services/mediaUploadQueue.ts` | **84.09** | **71.62** | **94.28** | **82.92** | Stmts **Đạt**; Branch `71.62%` (cần bổ sung branch test nếu siết per-file) |
| `src/features/uas7/utils/uas7Calculator.ts` | **100.00** | **93.75** | **100.00** | **100.00** | **Đạt** |

---

## 4. Tách biệt Kết quả: Jest Integration vs Device UAT & Benchmark

### 4.1. Jest Integration & Benchmark (Môi trường JS / Mock)

- **Suite [`__tests__/integration/coreFlowsAndBenchmark.test.tsx`](../__tests__/integration/coreFlowsAndBenchmark.test.tsx)** (`EPIC-12b0`): **PASS 6/6 tests**:
  1. Auth + Keychain/MMKV + `RootNavigator` + Profile + Logout.
  2. UAS7 Daily Score (`HSS7`/`ISS7`, chặn `1010`, khóa offline ADR-0004).
  3. Media Queue + Dynamic Form rẽ nhánh 2 cấp + giữ-rồi-strip.
  4. **Dynamic Form Benchmark `< 500ms`** trên fixture `tmpl-benchmark-50` (50 câu hỏi, 5 sections): **39 ms** (initial render + section switch), `DynamicFormWizard.test.tsx` riêng lẻ: **30 ms** (theo [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](./uat/BENCHMARK_DYNAMIC_FORM.md)).
  5. Notifications & Deep-link Role Isolation (`CROSS_ROLE_DENIED`).
  6. Doctor Patients & Clinical (`docpat01/02`, `lab01`, kết quả XN, `rx01`, chặn `1009`).
- **Wave 4 Integration Suites** (`patientFlow.test.tsx` của `EPIC-12b2` và `doctorFlow.test.tsx` của `EPIC-12b3`): đang hoàn thiện trên các nhánh Wave 4 song song và sẽ được gộp số liệu tại Release Gate.

### 4.2. Device Smoke / Manual E2E & Live-API Check (Thiết bị thật / Emulator)

Theo [`docs/uat/BENCHMARK_DYNAMIC_FORM.md`](./uat/BENCHMARK_DYNAMIC_FORM.md):
- **Android Emulator / Device** (`adb devices` trống — `0` thiết bị kết nối): **`Pending manual device/live run`**.
- **`DrMayDayBackend` Live Health Check** (`http://localhost:8080/api/v1/health` timeout): **`Pending manual device/live run`**.
- Các kịch bản native thật (Camera/Thư viện ảnh & nén ảnh thật, Keychain/MMKV kill-app, Offline Wi-Fi/4G thật, System Font Scale `1.3x–1.5x`, Push cold-start FCM) được theo dõi riêng trong `docs/uat/UAT_PATIENT.md` và `docs/uat/UAT_DOCTOR.md` (Wave 4).

---

## 5. Giới hạn Đã biết (Known Issues theo [`docs/TRIAGE.md`](./TRIAGE.md))

1. **`[bug]` `[priority/medium]` Flaky test trên `ProfileNavigator.test.tsx`**:
   - Ghi nhận tại `BENCHMARK_DYNAMIC_FORM.md` khi chạy song song tải cao; trên `main` (`9fb6b18`) đã được xử lý và pass ổn định.
2. **`[bug]` `[priority/low]` Jest open handle / worker force-exit warning**:
   - Khi chạy full suite với `NavigationContainer` / `QueryClient`, Jest báo `A worker process has failed to exit gracefully and has been force exited` do timer nội bộ của `@tanstack/react-query` / `@react-navigation/native`.
3. **`[blocked]` 11/13 module mặc định đang bật `USE_MOCK: true` (ADR-0002)**:
   - Chờ `DrMayDayBackend` hoàn thiện controller & đồng bộ schema theo [`docs/BACKEND_SWITCH_CHECKLIST.md`](./BACKEND_SWITCH_CHECKLIST.md).
4. **`[triage]` Kiểm thử trên thiết bị thật & Live-API Smoke Check**:
   - Đang ở trạng thái `Pending manual device/live run` cho tới khi có Android/iOS device và instance `DrMayDayBackend` + `AiPredictService` chạy thật.
5. **Coverage dưới 80% cục bộ**:
   - `sessionStore.ts` (`74.19%` Stmts / `71.42%` Branch) và `mediaUploadQueue.ts` (`71.62%` Branch) cần bổ sung unit test nếu bật `coverageThreshold >= 80%` theo từng file trong Wave 4 (`EPIC-12b1`).

---

## 6. Khung Mô tả PR Release Tổng hợp (Wave 0 → Wave 4.5)

```markdown
## Summary
Tổng hợp phát hành `DrMayDayMobile` (React Native CLI + TypeScript) hoàn chỉnh luồng Bệnh nhân (A1–A4) và Bác sĩ (B) qua 5 Wave (Wave 0 → Wave 4) + Wave 4.5 Bugfix Gate:
- **Wave 0 (`EPIC-01`)**: Core architecture (`api`, `storage` MMKV Read-only + Keychain, `session`, `theme`, `ui`, `navigation`, `config/USE_MOCK`), contracts & Zod coercion.
- **Wave 1 (`EPIC-02, 03, 04, 07, 10a`)**: Auth (nối `DrMayDayBackend`), Profile mapper 2 chiều, MediaUploadQueue 2 bước, UAS7 & biểu đồ, Doctor Patient Search/Create.
- **Wave 2 (`EPIC-05, 08, 09a, 11, 12a`)**: Dynamic Form Engine 4 tầng (`< 500ms`), Lesion 3 cấp + BodyMap SVG, Standalone `AiPredictClient` (5s fallback), Lab & Prescription, Notification Inbox & Deep-link Router.
- **Wave 3 (`EPIC-06, 09b, 10b1, 10b2, 12b0`)**: Patient Medical Record & Offline Read-only, Wire AI vào `LesionPhotoScreen`, Doctor Pending Queue & Case Detail/Close, Integration & Benchmark Wave 1–2.
- **Wave 4 (`EPIC-12b1..12b4b`)**: Firebase Native SDK + HTTPS/TLS guard, Integration & UAT Bệnh nhân/Bác sĩ, `USER_GUIDE.md` & `README.md`, `BACKEND_SWITCH_CHECKLIST.md` & `RELEASE_REPORT.md`.
- **Wave 4.5**: Vá các lỗi `priority/high` / flaky ghi nhận từ UAT & Benchmark trước Release Gate.

## Verification
- `npm run typecheck`: PASS (`0` errors)
- `npm run lint`: PASS (`0` errors)
- `npx jest --coverage --maxWorkers=2`: PASS (`56/56` suites, `388/388` tests tại `9fb6b18`; cập nhật lại sau Release Gate)
- Device UAT & Live-API Check: tham chiếu `docs/uat/UAT_PATIENT.md`, `docs/uat/UAT_DOCTOR.md`, `docs/BACKEND_SWITCH_CHECKLIST.md`
```
