---
id: '02'
title: 'Clinical V3 Data Layer: Contracts, Route Types, Repositories & Local Adapters'
type: task-brief
wave: 1
size: M
status: done
primary_skill: combo-feature
supporting_skill: none
suggested_branch: feat/clinical-v3-data-layer
blocked_by: []
blocks:
  - ./05-doctor-home-patients-schedule-v3.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
  - ./07-doctor-clinical-wheal-angioedema.md
  - ./08-doctor-clinical-history-physical-exam.md
  - ./09-doctor-clinical-labs-cindu-tests.md
  - ./10-doctor-clinical-diagnosis-treatment.md
  - ./11-doctor-clinical-photos-followup-sign.md
files_owned:
  - src/contracts/doctorClinicalV3.contract.ts
  - src/core/navigation/routeTypes.ts
  - src/core/config/mockConfig.ts
  - src/features/doctor-clinical/api/*
  - src/features/doctor-clinical/adapters/*
  - __tests__/features/doctor-clinical/examRepository.test.ts
  - __tests__/features/doctor-clinical/clinicalCatalogRepository.test.ts
  - __tests__/features/doctor-clinical/clinicalAdapters.test.ts
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0002-slide-apis-contract-with-per-module-mock.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - src/contracts/api.contract.ts
  - src/contracts/clinical.contract.ts
  - src/contracts/medicalRecord.contract.ts
  - src/core/api/apiClient.ts
  - src/core/api/zodCoercion.ts
  - src/core/storage/mmkvStorage.ts
  - src/core/storage/QueryPersistProvider.tsx
  - src/features/clinical/api/clinicalRepository.ts
  - src/features/doctor/api/doctorCaseDetailRepository.ts
  - src/features/doctor/api/doctorPendingRepository.ts
  - src/features/doctor/api/doctorPatientRepository.ts
---

# 02: Clinical V3 Data Layer: Contracts, Route Types, Repositories & Local Adapters

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 1 chạy song song với `./01-v3-design-system-foundation.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/clinical-v3-data-layer` tách từ `integration/v3-warm-paper-doctor-workspace`.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với task Wave 1 còn lại.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `02` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện toàn bộ tầng hợp đồng TypeScript/Zod, định nghĩa `routeTypes.ts` cho các màn hình Bác sĩ V3, bộ Repository nối vào toàn bộ Controller lâm sàng thật của `DrMayDayBackend`, và 4 Local Adapters có kiểm thử đầy đủ cho các phần mockup ghi là Assumption hoặc chưa có API.
- **Yêu cầu gốc từ backlog:** Nối không gian làm việc Bác sĩ vào API thật đã có trên `DrMayDayBackend` (bao gồm `testtype`, `stimulation`, `medicine`, `whealcharacteristic`, `exam`, `vital-signs`, `chronic-diagnosis`, `acute-diagnosis`, `lab-results`, `lesion-details`, `stop-instructions`, `self-history`, `previous-episodes`, `allergy-context`), chỗ nào mockup ghi rõ là Assumption/minh họa UX như chữ ký PIN hoặc nguồn HIS chưa có API thì bọc adapter/local draft hợp lý.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - Mobile hiện chỉ có `doctorPendingRepository`, `doctorPatientRepository`, `doctorCaseDetailRepository` (Slide dynamic form) và `clinicalRepository` (`lab-requests`, `prescriptions`, `medicines`). Chưa có tầng gọi các Controller lâm sàng chuyên sâu vừa merge trên `DrMayDayBackend`.
  - Backend `DrMayDayBackend` đã có đủ 13 Controller lâm sàng (và đã được chuẩn hóa `@PreAuthorize` cho `DOCTOR`/`BAC_SI`), nhưng **chưa có Controller** cho: PROMS (`UCT/AECT/DLQI/CU-Q2oL`), đồng bộ HIS (`HIS sync`), lịch hẹn khám độc lập (`Schedule/Appointment`), danh sách thuốc đã dùng trước khám (`drugHistorySheet`), và chữ ký điện tử / PIN xác nhận (`#sign`).
- **Mục tiêu (To-Be):**
  1. Tạo `src/contracts/doctorClinicalV3.contract.ts`: định nghĩa đầy đủ kiểu dữ liệu cho Exam, VitalSigns, ChronicExamFindings (sẩn phù + toàn bộ trường phù mạch + `aas7_score`), AcuteExamFindings, LesionDetail (`CAP`/`MAN`), WhealCharacteristic, TestType, StimulationTestSession/Result, LabResult (`CAP`/`MAN` — WBC/EOS/CRP/TSH/Anti-TPO/ASST/BAT/IgE anti-TPO/IgE anti-IL-24/ANA), ChronicDiagnosis (`CSU|CIndU|CSU + CIndU|Phu mach don thuan`, `CSU Type I|CSU Type IIb|Chong lap Type I + Type IIb|Khong xac dinh`, 7 cờ CIndU), AcuteDiagnosis, SelfHistory, AllergyContext, PreviousEpisodes, InfectionStatus, StopMedicationInstruction, MedicalRecordAdministrativeUpdate (`onset_duration_weeks`, `family_history`, `treated_before_first_visit`), và các model của 4 Adapter.
  2. Cập nhật bổ sung (`additive`) trong `src/core/navigation/routeTypes.ts`: thêm route params cho toàn bộ màn hình Doctor V3 (`DoctorHome`, `DoctorSchedule`, `DoctorPreExamSummary`, `DoctorDataSource`, `DoctorClinicalRecordHub`, `DoctorWheal`, `DoctorAngioedema`, `DoctorHistory`, `DoctorPhysicalExam`, `DoctorLabs`, `DoctorCinduTest`, `DoctorDiagnosis`, `DoctorTreatment`, `DoctorPhotos`, `DoctorFollowUp`, `DoctorRecordReviewSign`) nhưng **bắt buộc giữ nguyên 100%** các route name hiện có (`DoctorPendingQueue`, `DoctorPatientsList`, `DoctorPatientCreate`, `DoctorCaseDetail`, `LabRequest`, `LabResultEntry`, `Prescription`, `PatientTabs`, `DoctorTabs`, `DoctorRootStack`) để không làm gãy Navigator hiện tại và `deepLinkRouter` trước Wave 4.
  3. Tạo `src/features/doctor-clinical/api/`:
     - `examRepository.ts`: nối `POST/GET/PUT /api/v1/exams`, `GET /api/v1/exams/{exam_id}`, `GET /api/v1/patients/{patient_id}/medical-records/history`, `PUT /api/v1/medical-records/{id}`, `PUT /api/v1/chronic-exam-findings`, `PUT /api/v1/acute-exam-findings`, `POST/GET /api/v1/vital-signs`, `POST/GET/PUT/DELETE /api/v1/lesion-details`, `PUT /api/v1/chronic-diagnosis`, `PUT /api/v1/acute-diagnosis`, `PUT /api/v1/self-history`, `PUT /api/v1/allergy-context`, `PUT /api/v1/previous-episodes`, `PUT /api/v1/infection-status`, kèm `doctorClinicalMock.ts` tuân thủ cờ `isMockEnabled('doctorClinical')` (mặc định `IS_TEST_RUNTIME` trong `mockConfig.ts`).
     - `clinicalCatalogRepository.ts`: nối `GET /api/v1/wheal-characteristics`, `GET /api/v1/test-types`, `PUT/GET /api/v1/medical-records/{record_id}/exams/{exam_id}/stimulation-test-session`, `POST .../results`, `PUT/DELETE /api/v1/stimulation-test-results/{id}`, `PUT/GET /api/v1/lab-results`, `GET /api/v1/prescriptions`, `PUT/GET /api/v1/prescriptions/stop-instructions`, `GET/POST/DELETE /api/v1/attachments`.
  4. Tạo `src/features/doctor-clinical/adapters/`:
     - `clinicalDraftStore.ts`: lưu nháp autosave MMKV theo `medicalRecordId` (timestamp `lastSavedAt`, `syncState: 'synced' | 'local_draft' | 'sync_error'`), danh sách thuốc tiền sử (`priorMedications` cho `drugHistorySheet`), và `doctorScheduleAdapter` dựng danh sách lịch khám từ hồ sơ đang mở + `follow_up_date` trên Exam.
     - `promsLocalAdapter.ts`: lưu/đọc cục bộ MMKV cho `UCT` (0..16), `AECT` (0..16), `DLQI` (0..30), `CU-Q2oL` (0..100) kèm metadata `source: 'local_adapter'` chờ API Backend `PromsResult`.
     - `hisSourceAdapter.ts`: chuẩn hóa nhãn provenance (`HIS` / `BN nhập` / `Hệ thống`), cung cấp trạng thái HIS (`linked` khi có `his_code`, `unlinked` / `sync_error` cho màn hình `#source` và `#error`).
     - `doctorSignAdapter.ts`: xác nhận PIN 4 chữ số + chữ ký tay/tên hành nghề cục bộ (lưu biên nhận audit vào MMKV) rồi gọi API thật `POST /api/v1/medical-records/{id}/close` (`status: 'completed'`, `instructions`).
- **Edge cases & Xử lý lỗi:**
  - Chặn mọi thao tác ghi khi ngoại tuyến theo ADR-0004 (`isOfflineReadOnlyMode()`), nhưng vẫn cho phép lưu bản nháp cục bộ vào `clinicalDraftStore` kèm trạng thái `local_draft` để bác sĩ không mất dữ liệu đang nhập (khớp màn hình `#error` trong mockup V3).
  - Bắt `ApiError` (`1009`, `1010`, `403`, `NETWORK_ERROR`) rõ ràng bằng tiếng Việt; riêng `stop-instructions` có fallback lưu nháp cục bộ nếu gặp lỗi mạng/server tạm thời.
  - Chuẩn hóa Zod coercion (`zodStringNumber`, `optionalNullableString`, id number→string) vì Backend trả `Long` ID và `BigDecimal` ở một số DTO mới.
  - Hỗ trợ đầy đủ cả `record_type: 'CAP'` và `'MAN'` để Wave 2–3 rẽ nhánh chính xác.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                              | Vai trò / Symbol chính                                                                                                                                                                                                                            | Quyền thao tác | Ghi chú                                                             |
| :--------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------- | :------------------------------------------------------------------ |
| `src/contracts/doctorClinicalV3.contract.ts`                           | Contracts V3 (`ExamRecord`, `VitalSignsEntry`, `ChronicExamFindings`, `AcuteExamFindings`, `ChronicDiagnosis`, `AcuteDiagnosis`, `StimulationTestSession`, `LabResultRecord`, `StopMedicationPlan`, `PromsLocalScores`, `DoctorSignAuditReceipt`) | Tạo mới        | Bám sát DTO thật trong `D:\DrMayDay\DrMayDayBackend`                |
| `src/core/navigation/routeTypes.ts`                                    | `DoctorWorkspaceStackParamList`, `DoctorTabsParamList`, `ClinicalFlowParamList`                                                                                                                                                                   | Sửa            | Bổ sung type route V3 mới, bảo toàn 100% route key hiện có          |
| `src/core/config/mockConfig.ts`                                        | `USE_MOCK`                                                                                                                                                                                                                                        | Sửa            | Thêm cờ `doctorClinical: IS_TEST_RUNTIME`                           |
| `src/features/doctor-clinical/api/examRepository.ts`                   | CRUD Exam, Findings (`CAP`/`MAN`), VitalSigns, LesionDetails, Diagnosis, SelfHistory, AllergyContext, PreviousEpisodes, InfectionStatus                                                                                                           | Tạo mới        | Nối API thật + mock switch theo `isMockEnabled('doctorClinical')`   |
| `src/features/doctor-clinical/api/clinicalCatalogRepository.ts`        | `wheal-characteristics`, `test-types`, `stimulation-test`, `lab-results`, `prescriptions` (legacy + `stop-instructions`), `attachments`                                                                                                           | Tạo mới        | Nối API thật + Zod parser + query keys                              |
| `src/features/doctor-clinical/api/doctorClinicalMock.ts`               | Mock store & reset helper                                                                                                                                                                                                                         | Tạo mới        | Fixture chuẩn hóa phục vụ Jest & demo offline                       |
| `src/features/doctor-clinical/adapters/clinicalDraftStore.ts`          | `clinicalDraftStore`, `doctorScheduleAdapter`                                                                                                                                                                                                     | Tạo mới        | MMKV draft autosave + danh sách thuốc đã dùng + timeline lịch khám  |
| `src/features/doctor-clinical/adapters/promsLocalAdapter.ts`           | `promsLocalAdapter`                                                                                                                                                                                                                               | Tạo mới        | Lưu/đọc UCT/AECT/DLQI/CU-Q2oL cục bộ trong MMKV                     |
| `src/features/doctor-clinical/adapters/hisSourceAdapter.ts`            | `hisSourceAdapter`                                                                                                                                                                                                                                | Tạo mới        | Provenance badges (`HIS`/`BN nhập`/`Hệ thống`) & lỗi đồng bộ HIS    |
| `src/features/doctor-clinical/adapters/doctorSignAdapter.ts`           | `doctorSignAdapter`                                                                                                                                                                                                                               | Tạo mới        | Xác nhận PIN/chữ ký cục bộ + gọi `closeDoctorCase` thật             |
| `__tests__/features/doctor-clinical/examRepository.test.ts`            | Test Exam & Findings/Diagnosis repo                                                                                                                                                                                                               | Tạo mới        | Test parse DTO, CAP/MAN, offline guard, mock & Axios adapter        |
| `__tests__/features/doctor-clinical/clinicalCatalogRepository.test.ts` | Test Catalog, Stimulation, LabResult, StopInstructions                                                                                                                                                                                            | Tạo mới        | Test schema & fallback                                              |
| `__tests__/features/doctor-clinical/clinicalAdapters.test.ts`          | Test 4 Adapters MMKV                                                                                                                                                                                                                              | Tạo mới        | Test autosave draft, PROMS bounds, HIS provenance, PIN sign + close |

- **State / Type / API / Event contract:** Export đầy đủ query keys (`DOCTOR_CLINICAL_QUERY_KEYS`) và typed functions/adapters để các Wave 2–3 chỉ import trực tiếp mà không gọi `apiClient` thô.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0002-slide-apis-contract-with-per-module-mock.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, các Controller/DTO trong `D:\DrMayDay\DrMayDayBackend\src\main\java\com\example\drmayday\features\`.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:**
  - [./05-doctor-home-patients-schedule-v3.md](./05-doctor-home-patients-schedule-v3.md), [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) và Wave 3 ([07](./07-doctor-clinical-wheal-angioedema.md), [08](./08-doctor-clinical-history-physical-exam.md), [09](./09-doctor-clinical-labs-cindu-tests.md), [10](./10-doctor-clinical-diagnosis-treatment.md), [11](./11-doctor-clinical-photos-followup-sign.md)) — cung cấp toàn bộ contracts, `routeTypes.ts`, repositories và 4 local adapters.
- **Lưu ý chồng lấn (Overlap):** Chỉ thêm route params vào `routeTypes.ts` và 1 key vào `mockConfig.ts`; tuyệt đối không sửa `src/core/theme/*`, `src/core/ui/*`, hay các Navigator `.tsx` hiện tại.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không xây UI screen/component trong phiên này (thuộc Wave 2–3).
- Không sửa `DoctorTabs.tsx`, `DoctorWorkspaceNavigator.tsx`, `DoctorRootStack.tsx`, `ClinicalNavigator.tsx` (thuộc Wave 4).
- Không sửa code phía `DrMayDayBackend` (đã hoàn tất chuẩn hóa `@PreAuthorize` trước Wave 1).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Toàn bộ contracts & Zod schemas khớp chính xác tên trường Request/Response của 13 Controller lâm sàng trong `DrMayDayBackend` (hỗ trợ cả `CAP` và `MAN`).
- [ ] Cả 4 adapter (`clinicalDraftStore`/`doctorScheduleAdapter`, `promsLocalAdapter`, `hisSourceAdapter`, `doctorSignAdapter`) chạy sạch trên MMKV và có unit test bao phủ case biên (offline, lỗi PIN, vượt ngưỡng điểm PROMS, HIS error).
- [ ] `routeTypes.ts` giữ nguyên toàn bộ route hiện có (không gãy bất kỳ file test nào đang chạy trên `main`).
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor-clinical/ __tests__/core/config/mockConfig.test.ts __tests__/core/navigation/RootNavigator.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng (task thuần tầng dữ liệu, contract & adapter).

## 7. Điểm mở đầu cho `combo-feature`

- Đọc các file Backend Controller/DTO liên quan trong `D:\DrMayDay\DrMayDayBackend\src\main\java\com\example\drmayday\features\{medicalrecord,stimulation,testtype,whealcharacteristic,lab,prescription,medicine,media}\` để chốt chính xác kiểu trường (`Long` vs `String`, `BigDecimal`, tập giá trị hợp lệ).
- Rà soát `src/core/storage/mmkvStorage.ts` và `src/core/api/zodCoercion.ts` để tái sử dụng helper chuẩn của repo.
