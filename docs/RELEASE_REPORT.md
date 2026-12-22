# Báo cáo Tổng kết Phát hành Kỹ thuật — `DrMayDayMobile` (`feat/sync-team-api-170`)

- **Phiên bản / Mốc đo hiện tại**: Nhánh tích hợp `feat/sync-team-api-170` (đồng bộ `origin/feat/sync-team-api-170`), **HEAD `e1bfcd1`** (`e1bfcd12611db15f816fd8a253c032641cf36178`, `fix(profile): preserve server date_of_birth when birth year is unchanged`, ngày **`2026-12-22`**). Nhánh `main` (`e107d69`) được bảo toàn nguyên vẹn kết nối Railway HTTPS.
- **Môi trường Backend trên nhánh tích hợp**: `TEAM_API_BASE_URL = http://160.191.46.107:8090` (**`14/15` module** nối API thật ở runtime qua `USE_MOCK` — `auth`/`profile`: `false`, `12` module dùng `IS_TEST_RUNTIME`; chỉ `aiPredict: true` còn mock fallback `5s`).
- **Quy mô mã nguồn thực đo (`e1bfcd1`)**: **`226` tệp** `.ts`/`.tsx` trong `src/` (**`90.325` LOC**, gồm **`54` tệp màn hình `*Screen.tsx`**), **`15` contracts**, **`39` tệp `src/core/`**, **`172` tệp `src/features/`** qua **`14` phân hệ**; **`112` tệp** kiểm thử trong `__tests__/` (**`44.610` LOC**).
- **Phạm vi phát hành**: Toàn bộ nền tảng **Wave 0 → Wave 4.5** (`EPIC-01` → `EPIC-12`), **Gap Remediation**, **Warm Paper & Ink V3 + Doctor Clinical V3** trên `main`, cộng **3 đợt nâng cấp lớn & Deep QA thực chiến 2 vai trò trên `160.191.46.107:8090`**:
  1. **Đợt 1 (`2026-12-20`)** — Đồng bộ 170 API chuẩn nhóm (`sync-team-api-170`, 13 briefs, Wave 1–4, chốt tại `25a5973`).
  2. **Đợt 2 (`2026-12-20`)** — Hoàn thiện 9 tính năng Sàng lọc Bệnh nhân (`patient-screening-phase2`, 10 briefs, Wave 1–4, chốt tại `5a7e3ea`).
  3. **Đợt 3 (`2026-12-21`)** — Đồng bộ 100% chi tiết Mockup 17 slides (`mockup-slide-parity`, 6 briefs, Wave 1–3, chốt tại `fec9317`).
  4. **Deep QA thực chiến 2 vai trò trên `160.191.46.107:8090` (`2026-12-21` → `2026-12-22`)** — Sửa hợp đồng live Bác sĩ & Bệnh nhân (`87b7784` → `b55e8a4`), sửa trọn bộ lỗi P0/P1/P2 từ Patient Deep QA 20 hạng mục (`1c80b6b` → `845b050`, 8 briefs Wave 1–3), căn chỉnh contract staging (`ea52ce0`) và giữ nguyên `date_of_birth` khi năm sinh không đổi (`e1bfcd1`).

---

## 1. Đối chiếu Phạm vi: Nền tảng V3 & 3 Đợt Nâng cấp trên `feat/sync-team-api-170`

### 1.1. Tổng kết Nền tảng Wave 0 → Wave 4.5, Gap Remediation & Warm Paper & Ink V3 (`main@e107d69`)

Toàn bộ **37 task Mobile** từ `Quan_ly_cong_viec_nhom-1.xlsx` được gom thành **12 tracer-bullet EPIC** (`EPIC-01` → `EPIC-12`), hoàn thành qua Wave 0 → Wave 4.5, mở rộng qua Gap Remediation (`2026-12-10`) và Warm Paper & Ink V3 (`2026-12-12`):

| EPIC / Mốc | Tên hạng mục | Wave | Trạng thái | Ghi chú triển khai hiện hành |
| --- | --- | --- | --- | --- |
| `EPIC-01` | Khung ứng dụng lõi, Nav, Theme, Network, Storage & Contracts | Wave 0.0 & 0 | **Hoàn thành** | `src/core/**` (39 tệp), `src/contracts/*.contract.ts` (15 tệp), `USE_MOCK` (15 cờ), Zod coercion, Warm Paper & Ink V3 |
| `EPIC-02` | A1: Xác thực, Lưu JWT, Quên MK/OTP & Đổi MK | Wave 1 | **Hoàn thành** | `auth` (`false`) & `signup` (`IS_TEST_RUNTIME`); Silent Refresh `/refresh-token` `single-flight`, Email/SĐT, `SuccessBanner` sau đổi MK |
| `EPIC-03` | A1: Hồ sơ cá nhân & Cấu hình thông báo | Wave 1 | **Hoàn thành** | `profileMapper` 2 chiều (`/person`, `/patient`, `/employee`, `/branches`), upload/xóa avatar thật, `DatePickerField`, đồng bộ 2 chiều `/notification-settings` |
| `EPIC-04` | D5: Pipeline Media Upload (tối đa 10 ảnh, song song 3) | Wave 1 | **Hoàn thành** | `MediaUploadQueue`, nén `1920px` JPG `0.8`, timeout `60s`, validate `1003`/`1006`/`1008`, tương thích iOS `PHPicker`/HEIC |
| `EPIC-05` | A2: Dynamic Form Engine (4 tầng, rẽ nhánh, `< 500ms`, MMKV) | Wave 2 | **Hoàn thành** | `visibilityEngine` (ẩn/hiện cấp câu hỏi + cấp Section `B.3`/`B.4`, cycle protection), `answerReducer`, `formValidator`, `matrix_cards`, `medication_list`, `organ_3tier` |
| `EPIC-06` | A2: Bệnh nhân — Phân loại, Tạo & Lịch sử Bệnh án, XN & Đơn thuốc | Wave 3 | **Hoàn thành** | `POST /api/v1/medical_records`, lịch sử `/patients/{id}/medical-records/history`, XN đủ mọi `exams`, Đơn thuốc + `/stop-instructions`, Báo cáo B.9/B.10 |
| `EPIC-07` | A4: Chấm & Sửa điểm UAS7 hằng ngày, Dải 7 ngày & Nhật ký AAS7 | Wave 1 / Đợt 1 | **Hoàn thành** | `/uas7-scores*`, `/patients/{id}/uas7-cycles`, `Uas7SevenDayStrip`, chặn `409`/`1005`, `Aas7DiaryScreen` 3 ca giờ (`0h–8h`, `8h–16h`, `16h–0h`) |
| `EPIC-08` | A3: Theo dõi tổn thương da 3 cấp & Body Map SVG | Wave 2 | **Hoàn thành** | `Episode → Location (BodyMapSvg 10 vùng) → Photo (start/peak/normal)`, `record_id` 3 cấp, giờ VN UTC+7, nhãn Việt |
| `EPIC-09` | A3: `AiPredictClient` độc lập (`5s` timeout, fallback) | Wave 2–3 | **Hoàn thành** | Instance Axios riêng (`POST /predict`), hard timeout `5s` + `AbortController`, fallback nhập tay `hives_count` & `local_auas` |
| `EPIC-10` | B: Luồng Bác sĩ V3 (4 tab, Bệnh nhân, Lịch khám, Pending, Hub) | Wave 1–3 / V3 | **Hoàn thành** | `DoctorHome`, `DoctorPatientsList`, `DoctorPatientRecords` (+ BHYT), `DoctorCreateMedicalRecord`, `DoctorSchedule`, 14 màn `doctor-clinical` (9 nhóm CSU/CIndU) |
| `EPIC-11` | B: Cận lâm sàng, Kê đơn & Ngừng thuốc | Wave 2 / V3 | **Hoàn thành** | `/lab-results`, `/prescriptions`, `/stop-instructions`, autocomplete danh mục thuốc `/medicines`, Offline Draft Sync `15` ops |
| `EPIC-12b0–b4b` | Kiểm thử tích hợp, Benchmark, Firebase SDK, UAT & Docs | Wave 3–4.5 | **Hoàn thành** | `coreFlowsAndBenchmark` (`6/6`), `patientFlow` (`7/7`), `doctorFlow` (`6/6`), Firebase guard an toàn, `coverageThreshold >= 80%`, tài liệu đầy đủ |

### 1.2. Đợt 1 (`2026-12-20`) — Đồng bộ 170 API chuẩn nhóm (`sync-team-api-170`, 13 briefs, chốt tại `25a5973`)

Đối chiếu đặc tả 170 API (Google Sheet) trực tiếp với live OpenAPI `http://160.191.46.107:8090/v3/api-docs` (168 operations):

- **Wave 1 (`cb78843`, `#01`)**: Chốt `api.contract.ts`, bảng **13 mã `1000–1012`** (`1000` thành công, `1001–1012` lỗi chuẩn) tại `errorCodes.ts`, Silent Refresh `/api/v1/auth/refresh-token` (`single-flight`) và cấu hình cleartext HTTP có phạm vi cho staging `160.191.46.107`.
- **Wave 2 (`5f975f5`, `#02`–`#06`)**: Đồng bộ toàn bộ repository/mapper của `auth` (`/register`, `/refresh-token`), `profile` (+ `PUT/DELETE /profile/avatar`), `notifications` (`/notifications/token`), `media` (`/attachments`), `lesion` (`/lesion-episodes`, query params locations/photos), `dynamic-form` (`/templates/all`, `/medical_records`, `/answers`), `medical-record` (`/patients/{id}/medical-records/history`), `uas7` (`/uas7-scores*`, `/uas7-cycles*`), `doctor` (`/doctor/patients/search`), `clinical` (`lab-results`, `prescriptions`, `stop-instructions`), `proms` và `activity-assessments`.
- **Wave 3 (`5812b37`, `#07`–`#11`, `#13`)**: Thêm module `triage` (`/api/v1/triage/red-alert*`, gọi `115`), Nhật ký `AAS7` (`/api/v1/aas7-scores*`) + dải 7 ngày `Uas7SevenDayStrip`, Báo cáo trước tái khám **B.9** (`/exams/{id}/pre-visit-report`) + hiển thị ngày hẹn tái khám & dặn dò, tự lưu nháp MMKV cho Dynamic Form BN (`formDraftStore`), hiển thị **Số thẻ & Hạn BHYT** phía Bác sĩ (`DoctorPatientRecords`, `DoctorPreExamSummary`), và sửa sạch 15 test suites cũ (từ 71/86 lên `93/93` suites xanh).
- **Wave 4 (`25a5973`, `#12`)**: Review diff, khắc phục phát hiện review (`1a76ce5`) và chốt nhánh tích hợp Đợt 1.

### 1.3. Đợt 2 (`2026-12-20`) — Hoàn thiện 9 tính năng Sàng lọc Bệnh nhân (`patient-screening-phase2`, 10 briefs, chốt tại `5a7e3ea`)

Triển khai trọn vẹn Mục `4, 5, 6, 7, 8, 9, 11, 12, 13` theo đối soát `Doi_soat_chuc_nang_DrMayDay.xlsx` và `Mobile_app_mockup_slide_deck-2.pptx` (slide p6–p15), đưa quy mô lên `106/106` suites:

- **Wave 1 (`41a64cd`, `#01`–`#04`)**:
  - Ẩn/hiện cấp **Section** (`B.3`/`B.4` theo `B.2`) trên `visibilityEngine.ts` + fallback 56 câu `B.1–B.10` (`chronicBTemplateFallback.ts`).
  - Module mới `patient-screening`: contract `patientScreening.contract.ts`, kho MMKV mã hóa `screeningDraftStore.ts`, màn `AllergyTriggerScreeningScreen` (4 nhóm dị nguyên, tái phản ứng, phản vệ, bệnh nền).
  - Màn `AcuteGuidanceScreen` tư vấn mức độ Nhánh A (`< 6 tuần`: theo dõi tại nhà vs đến viện, mốc quay lại viện).
  - Màn `ChronicSubgroupGuidanceScreen` định hướng 4 phân nhóm mạn (`CSU`, `CIndU`, `CSU+CIndU`, phù mạch đơn thuần) + giải thích thang điểm `UAS7`/`AAS7`.
- **Wave 2 (`6fdb1a1`, `#05`–`#07`)**:
  - Màn `PhotoComparisonScreeningScreen` chụp ảnh mới & so sánh ảnh lần trước.
  - Engine đánh giá nguy cơ + màn `RiskWarningScreeningScreen` nêu rõ căn cứ nhập viện + nút xem **cơ sở y tế gần nhất** (`/api/v1/branches` + mở bản đồ).
  - Kiểu câu hỏi `matrix_cards` (tách ma trận thành thẻ dọc) và `medication_list` (danh sách thuốc nhiều dòng `+ Thêm`/`Xóa` + chụp vỏ thuốc qua `MediaPickerStrip`).
- **Wave 3 (`3e7be61`, `#08`–`#09`)**: Thẻ **3 tầng theo cơ quan** (`OrganThreeTierSection`: da, hô hấp, tuần hoàn, tiêu hóa) + fallback 9 phần `A.1–A.9`, cùng `screeningPrefillMapper` truyền state prefill Bước 3 sang `B.3`/`B.4`/`B.7` và nối liền luồng `ClassifyStart → Bước 3 → Tư vấn → CreateMedicalRecord`.
- **Wave 4 (`5a7e3ea`, `#10`)**: Review diff, full gate `coverage >= 80%`, chốt Đợt 2.

### 1.4. Đợt 3 (`2026-12-21`) — Đồng bộ 100% chi tiết Mockup 17 Slides (`mockup-slide-parity`, 6 briefs, chốt tại `fec9317`)

- **Wave 1 (`b37ce0d`, `9c5d34d`, `0e486ae`, `e4de68b` — `#01`, `#02`, `#03`, `#05`)**:
  - **Slide 1 & 3**: Bước 0 Báo động đỏ **trước đăng nhập** (`LoginScreen` → `RedAlertScreeningScreen`), tự đính kèm (`auto-attach`) sau đăng nhập **chỉ áp dụng vai trò `PATIENT`** (`b6f7408`), và **Màn `0.3` hướng dẫn sơ cứu chờ 115**.
  - **Slide 10–14**: Đồng bộ `chronicBTemplateFallback.ts` (`matrix_cards` `B.3c`, `medication_list` `B.6`, 10 đề mục chuẩn, 7 mục `B.7` + *Viêm nhiễm mạn tính*) & `screeningPrefillMapper.ts`.
  - **Slide 15**: Hoàn thiện `PreVisitReportScreen` (câu trấn an `B.9a`, 5 chip tác dụng phụ `B.9b`, `PreVisitPhotoTimelineCard` `B.10`).
  - **Slide 16**: Đồng bộ 3 ca giờ trên `Aas7DiaryScreen` (`0h–8h`, `8h–16h`, `16h–0h`), disclaimer bản dịch AAS7 và hướng dẫn chọn `UAS7`/`AAS7`.
- **Wave 2 (`8d7fabc`, `#04`)**: Bổ sung `SectionMapSheet` (`A.map`/`B.map`) trên `DynamicFormWizard`, chip mốc nhanh `A.1` và thẻ trực quan Bước 2 trên `ClassifyStartScreen`.
- **Wave 3 (`fec9317`, `#06`)**: Full gate và chốt nhánh tích hợp Đợt 3 (giữ ngoài phạm vi 2 mục bị chặn bởi Backend/Bác sĩ: Slide 4 Mã HIS/Chiều cao/Cân nặng & Slide 16 câu hỏi chi tiết UCT/AECT/DLQI/CU-Q2oL).

### 1.5. Deep QA thực chiến 2 vai trò trên `160.191.46.107:8090` (`2026-12-21` → `2026-12-22`)

- **Vòng E2E QA 10 chặng Bác sĩ & Bệnh nhân (`87b7784` → `b55e8a4`)**:
  - Đồng bộ payload live cho `/attachments`, `prescriptions`, `stop-instructions`, `lab-results`, `red-alert` dương tính, `lesion-episodes`, `doctor/patients`, `doctor/schedule`, `notification-settings` và bổ sung `liveContractRegressions.test.ts`.
  - Bổ sung cơ chế fallback tự chủ an toàn khi server staging trả schema tối giản hoặc thiếu trường phụ.
- **Vòng Patient Deep QA 20 hạng mục (`1c80b6b` → `845b050`, 8 briefs Wave 1–3)**:
  - **Wave 1 (`3551669`, `#01`)**: Việt hóa tập trung thông báo lỗi tiếng Anh mặc định từ server & trích `field_errors` trong `errorCodes.ts`.
  - **Wave 2 (`236dd34`, `ed76af5`, `7b14f4e`, `db4a5ec`, `7b374df`, `4aea5ee` — `#02`–`#07`)**: Tạo bệnh án BN (`POST /api/v1/medical_records`), Đơn thuốc + `/stop-instructions`, gộp XN đủ mọi `exams`, `PreVisit` B.9/B.10; Bước 3 Ảnh (`active_record_id`/local fallback) & Lesion 3 cấp (giờ VN, nhãn Việt, thu hẹp `1005`); `QuestionItem` chưa có `record_id`, sửa trùng `B.3a`, cảnh báo đỏ hô hấp `A.3` (`CAP_TU_KHAI`); payload Quên MK/Đặt lại MK (`phone_number`, `reset_token`, `confirm_password`), chặn banner đỏ `401` sau đăng xuất, hoàn thiện Signup; Profile & Avatar thật (`avatarUrl`, upload/xóa, bỏ `variant="doctor"`), gửi `street_address`; deep-link Thông báo (`general`/Đơn thuốc, `appointment`, `lab_result`, chip lọc `Đơn thuốc`) & UAS7/AAS7 (`409`/`1005` EN/VI, UTC+7, nhãn ngắn).
  - **Wave 3 (`f2375e7`, `845b050` — `#08`)**: Sửa blocker review Wave 3, payload checkbox Form Builder, đồng bộ full gate `coverage >= 80%`.
- **Căn chỉnh cuối trên staging (`ea52ce0` → `e1bfcd1`)**:
  - `ea52ce0`: Đồng bộ contract cuối với `160.191.46.107:8090` trên `clinical`, `answerReducer`, `patientRecord`, `preVisitReport`, `profile`, `uas7`.
  - `e1bfcd1`: Giữ nguyên `date_of_birth` từ server khi người dùng không đổi năm sinh trên `ProfileScreen`.

---

## 2. Quy mô Mã nguồn & Kiến trúc hiện hành (`e1bfcd1`)

| Phân vùng | Số tệp (`.ts`/`.tsx`) | LOC | Chi tiết phân bổ |
| --- | :---: | :---: | --- |
| **`src/contracts/`** | **15** | `3.056` | `aas7`, `api`, `auth`, `clinical`, `doctorClinicalV3`, `lesion`, `media`, `medicalRecord`, `notification`, `patientScreening`, `preVisitReport`, `profile`, `template`, `triage`, `uas7` |
| **`src/core/`** | **39** | `7.009` | `api` (4), `config` (1 — **15 cờ `USE_MOCK`**), `navigation` (7), `session` (1), `storage` (3), `theme` (2), `ui` (21 tệp Warm Paper & Ink V3) |
| **`src/features/`** | **172** | `80.260` | **14 phân hệ**: `ai-predict=4, auth=13, clinical=7, doctor=19, doctor-clinical=30, dynamic-form=16, lesion=10, media=8, medical-record=17, notifications=10, patient-screening=14, profile=8, triage=5, uas7=11` |
| **Tổng `src/`** | **226** | **90.325** | Gồm **54 tệp màn hình (`*Screen.tsx`)**: Dùng chung (`8`), Bệnh nhân (`20`), Bác sĩ V3 (`26`) |
| **Tổng `__tests__/`** | **112** | **44.610** | **`112` test suites, `980` test cases** (`0` snapshots, `0` failures) |
| **Tầng Native** | **10** | `322` | Android (`7` tệp, `143` LOC) + iOS (`3` tệp, `179` LOC) → **Tái sử dụng mã nguồn `99,64%`** |

---

## 3. Kết quả Full Gate & Bảng Coverage Thực đo (`2026-12-22`, HEAD `e1bfcd1`)

### 3.1. Kết quả Cổng Chất lượng Tự động

- `npm run typecheck` (`tsc --noEmit`): **PASS** (`0` errors)
- `npm run lint` (`eslint .`): **PASS** (`0` errors, `0` warnings)
- `npm run test:ci -- --coverage`: **PASS** (`35.93 s`) — **`112/112` test suites, `980/980` tests** (`0` snapshots, `0` failures)
- Đạt **100% `coverageThreshold`** trong `jest.config.js` (`>= 80%` cả 4 chỉ số cho `./src/core/` và 9 pure engines/validators).

### 3.2. Bảng Coverage Tổng thể & `src/core/**`

| Phạm vi | % Stmts | % Branch | % Funcs | % Lines | Ghi chú |
| --- | :---: | :---: | :---: | :---: | --- |
| **All files** | **84.91** | **73.87** | **87.77** | **85.02** | Toàn bộ `226` tệp `src/` |
| `src/core/api` | **97.00** | **91.00** | **100.00** | **96.99** | **Đạt** |
| `src/core/config` | **100.00** | **50.00** | **100.00** | **100.00** | Branch `50%` do nhánh `Platform.OS === 'android'` |
| `src/core/navigation` | **98.64** | **90.19** | **100.00** | **98.59** | **Đạt** |
| `src/core/session` | **88.88** | **88.88** | **100.00** | **88.75** | **Đạt** |
| `src/core/storage` | **73.58** | **63.63** | **84.37** | **74.75** | Tổng `./src/core/` đạt `>= 80%` |
| `src/core/theme` | **100.00** | **100.00** | **100.00** | **100.00** | **Đạt** |
| `src/core/ui` | **89.01** | **87.01** | **85.00** | **90.29** | **Đạt** |

### 3.3. Bảng Coverage 9 Pure Engines & Validators (`coverageThreshold >= 80%`)

| Module / Tệp | % Stmts | % Branch | % Funcs | % Lines | Đánh giá |
| --- | :---: | :---: | :---: | :---: | :---: |
| `src/features/ai-predict/api/aiPredictClient.ts` | **100.00** | **96.15** | **100.00** | **100.00** | **Đạt** |
| `src/features/dynamic-form/engine/visibilityEngine.ts` | **99.13** | **93.68** | **100.00** | **99.08** | **Đạt** |
| `src/features/dynamic-form/engine/answerReducer.ts` | **100.00** | **98.48** | **100.00** | **100.00** | **Đạt** |
| `src/features/dynamic-form/engine/formValidator.ts` | **100.00** | **97.11** | **100.00** | **100.00** | **Đạt** |
| `src/features/notifications/services/deepLinkRouter.ts` | **97.29** | **94.57** | **100.00** | **97.16** | **Đạt** |
| `src/features/lesion/utils/lesionValidator.ts` | **99.26** | **98.38** | **100.00** | **99.26** | **Đạt** |
| `src/features/clinical/utils/clinicalValidators.ts` | **98.43** | **89.83** | **100.00** | **98.43** | **Đạt** |
| `src/features/media/services/mediaUploadQueue.ts` | **98.74** | **89.83** | **100.00** | **98.66** | **Đạt** |
| `src/features/uas7/utils/uas7Calculator.ts` | **100.00** | **93.75** | **100.00** | **100.00** | **Đạt** |

### 3.4. Integration / E2E Jest Suites

- [`__tests__/integration/coreFlowsAndBenchmark.test.tsx`](../__tests__/integration/coreFlowsAndBenchmark.test.tsx): **PASS `6/6` tests** (benchmark Dynamic Form 50 câu `< 500ms`).
- [`__tests__/integration/patientFlow.test.tsx`](../__tests__/integration/patientFlow.test.tsx): **PASS `7/7` tests** ([`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md)).
- [`__tests__/integration/doctorFlow.test.tsx`](../__tests__/integration/doctorFlow.test.tsx): **PASS `6/6` tests** ([`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md)).

---

## 4. Điểm Phụ thuộc Backend / Bác sĩ & Giới hạn Đã biết

1. **`[blocked][backend]` Endpoint `Quên mật khẩu` trên server staging `160.191.46.107:8090` đang trả HTTP `500`**: Client đã căn chỉnh đúng payload (`phone_number`, `reset_token`, `confirm_password`); không thao tác chức năng này trong demo trực tiếp cho tới khi Backend sửa lỗi `500`.
2. **`[blocked][backend]` Dịch vụ AI Predict chưa deploy (`USE_MOCK.aiPredict = true`)**: **`14/15` module** đã nối API thật ở runtime (`auth`/`profile`: `false`, 12 module: `IS_TEST_RUNTIME`); chỉ còn `aiPredict` chờ deploy Python service riêng và cấu hình `AI_PREDICT_BASE_URL` (vẫn có fallback nhập tay sau `5000ms`).
3. **`[constraint][backend]` Ràng buộc 5 enum nghề nghiệp trên server staging**: Backend staging chỉ chấp nhận chính xác 5 giá trị `'Cong nhan'`, `'Nong dan'`, `'Hoc sinh - Sinh vien'`, `'Can bo cong chuc'`, `'Khac'` (`profileMapper.ts`).
4. **`[blocked][infra]` Hạ tầng Production (FCM, Cloudinary, SMTP)**: Cần bổ sung `android/app/google-services.json`, `ios/DrMayDayMobile/GoogleService-Info.plist`, bật `FCM_ENABLED=true` + `FIREBASE_CREDENTIALS_JSON`, đặt `APP_STORAGE_PROVIDER=cloudinary` và cấu hình `spring.mail.*`.
5. **`[config][release]` Chuyển đổi `API_BASE_URL` khi merge `main`**: Nhánh `feat/sync-team-api-170` đang đặt `API_BASE_URL = TEAM_API_BASE_URL` (`http://160.191.46.107:8090`). **Bắt buộc** đổi về `PRODUCTION_API_BASE_URL` (`https://drmaydaybackend-production.up.railway.app`) và rà lại cấu hình cleartext HTTP trước khi merge vào `main` / build phát hành Store.
6. **`[blocked][medical/backend]` Hai mục ngoài phạm vi Đợt 3 (Mockup 17 slides)**:
   - *Slide 4*: Tra cứu Mã HIS và trường Chiều cao / Cân nặng trên `/api/v1/profile/patient` — chờ Backend mở schema/endpoint.
   - *Slide 16*: Bộ câu hỏi chi tiết tiếng Việt chuẩn hóa cho `UCT`, `AECT`, `DLQI`, `CU-Q2oL` — chờ đội ngũ y khoa cung cấp.
7. **`[triage][qa]` Kiểm thử trên iOS thật (Sideload) & thiết bị Android vật lý**: Quy trình xuất Unsigned IPA (`macos-15`, Xcode `26+`) đã sẵn sàng tại `.github/workflows/ios-unsigned-ipa.yml` và [`docs/IOS_SIDELOAD_TESTING.md`](./IOS_SIDELOAD_TESTING.md); kiểm chứng chạy thật trên iPhone giữ trạng thái `Pending manual device run`.
