---
id: '06'
title: 'Chặng 1 — Sync Doctor Patients (/doctor/patients/search), Clinical (lab-results, prescriptions, stop-instructions), PROMs & Activity Assessments'
type: task-brief
wave: 2
size: M
status: done
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w2-doctor-clinical-proms
blocked_by:
  - ./01-core-error-codes-refresh-cleartext.md
blocks:
  - ./09-pre-visit-report-b9-followup-display.md
  - ./11-doctor-bhyt-display.md
  - ./12-ship-sync-team-api-170.md
  - ./13-fix-legacy-error-codes-and-flaky-ui-tests.md
files_owned:
  - src/contracts/clinical.contract.ts
  - src/contracts/doctorClinicalV3.contract.ts
  - src/features/clinical/api/clinicalMock.ts
  - src/features/clinical/api/clinicalRepository.ts
  - src/features/doctor/api/doctorPatientMock.ts
  - src/features/doctor/api/doctorPatientRepository.ts
  - src/features/doctor/api/doctorCaseDetailMock.ts
  - src/features/doctor/api/doctorCaseDetailRepository.ts
  - src/features/doctor/api/doctorPendingMock.ts
  - src/features/doctor/api/doctorPendingRepository.ts
  - src/features/doctor-clinical/api/clinicalCatalogRepository.ts
  - src/features/doctor-clinical/api/doctorClinicalMock.ts
  - src/features/doctor-clinical/api/examRepository.ts
  - src/features/doctor-clinical/adapters/promsLocalAdapter.ts
  - __tests__/features/clinical/clinicalRepository.test.ts
  - __tests__/features/doctor/patients/doctorPatientRepository.test.ts
  - __tests__/features/doctor/cases/doctorCaseDetailRepository.test.ts
  - __tests__/features/doctor-clinical/clinicalCatalogRepository.test.ts
  - __tests__/features/doctor-clinical/examRepository.test.ts
  - __tests__/features/doctor-clinical/clinicalAdapters.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/api.contract.ts
  - src/features/doctor-clinical/adapters/clinicalDraftStore.ts
  - src/features/doctor/patients/screens/DoctorPatientsListScreen.tsx
  - src/features/doctor/patients/screens/DoctorPatientRecordsScreen.tsx
---

# 06: Chặng 1 — Sync Doctor Patients (`/doctor/patients/search`), Clinical (`lab-results`, `prescriptions`, `stop-instructions`), PROMs & Activity Assessments

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `02`, `03`, `04`, `05` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w2-doctor-clinical-proms` tách từ `feat/sync-team-api-170`** _(chỉ chạy sau khi `#01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `06` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Đồng bộ toàn bộ tầng dữ liệu phía Bác sĩ (tra cứu/chi tiết bệnh nhân kèm BHYT, cận lâm sàng, đơn thuốc, chỉ dẫn ngừng thuốc, PROMs thật, đánh giá mức độ hoạt động bệnh và hồ sơ/phiên khám) sang đúng hợp đồng OpenAPI `160.191.46.107:8090`.
- **Yêu cầu gốc từ backlog:** Chuyển Repository/Mapper của Doctor Patients (`/doctor/patients/search`), Clinical (`lab-results`, `prescriptions`, `stop-instructions`), PROMs (`/proms`), Activity Assessments (`/activity-assessments`) sang đúng hợp đồng mới.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - `doctorPatientRepository.ts` đang gọi `GET /api/v1/doctor/patients` với query `keyword`/`limit` và đọc `total_records` + `health_insurance_validate`.
  - `clinicalRepository.ts` đang gọi `/api/v1/lab-requests/*` và `/api/v1/prescriptions/medical-record/${id}`.
  - `clinicalCatalogRepository.ts` đang gọi `/api/v1/prescriptions/stop-instructions` và parse field tiếng Việt (`phien_kham_id`, `ige_toan_phan`, `ngay_ke_don`...) trong khi OpenAPI trả snake_case tiếng Anh chuẩn (`exam_id`, `total_ige`, `prescribed_date`...).
  - `promsLocalAdapter.ts` mới cache local MMKV; `examRepository.ts` chưa gọi `GET/PUT /api/v1/proms` và `GET/PUT /api/v1/activity-assessments`.
  - `doctorCaseDetailRepository.ts` đang gọi `/api/v1/medical-records/${id}/answers` (gạch ngang thay vì `/api/v1/medical_records/${id}/answers`).
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - **Doctor Patients (`doctorPatientRepository.ts`):**
    - `GET /api/v1/doctor/patients/search` (query `q?`, `page?`, `page_size?`) → `DoctorPatientPageResponse { items, page, page_size, total_items, total_pages }` (map `total_items` về `total_records` trong `PaginatedResponse` để giữ tương thích UI).
    - `GET /api/v1/doctor/patients/{patient_id}` → `DoctorPatientDetailResponse` (bổ sung `getDoctorPatientDetail(patientId)` trả đầy đủ `health_insurance_number`, `health_insurance_valid_until`, `his_code`, `avatar_url`, `current_record` cho `#11`).
  - **Clinical (`clinicalRepository.ts` & `clinicalCatalogRepository.ts`):**
    - `GET /api/v1/lab-results?exam_id=` & `PUT /api/v1/lab-results` (`LabResultResponse` / `UpsertLabResultsRequest` hỗ trợ snake_case tiếng Anh chuẩn OpenAPI và tương thích alias cũ nếu cần).
    - `GET /api/v1/prescriptions` (`record_id`, `prescription_status`, `prescribed_from`, `prescribed_to`, `page`, `page_size`), `POST /api/v1/prescriptions`, `PUT /api/v1/prescriptions/{prescription_id}`.
    - `GET /api/v1/stop-instructions?prescription_id=` & `PUT /api/v1/stop-instructions` (bỏ tiền tố `/prescriptions/stop-instructions`).
  - **PROMs & Activity Assessments (`examRepository.ts` & `promsLocalAdapter.ts`):**
    - `GET /api/v1/proms?exam_id=` & `PUT /api/v1/proms` (`PromsResponse` / `UpsertPromsRequest`: `exam_id`, `uct_score`, `aect_score`, `act_legacy_score`, `dlqi_score`, `cu_q2ol_score`) đồng bộ qua `promsLocalAdapter.fromBackendResult()`.
    - `GET /api/v1/activity-assessments?exam_id=` & `PUT /api/v1/activity-assessments` (`ActivityAssessmentResponse` / `UpsertActivityAssessmentRequest`: `has_seven_days_data`, `hss7_*`, `iss7_*`, `uas7_total_*`, `notes`).
  - **Doctor Case Detail & Pending (`doctorCaseDetailRepository.ts` & `doctorPendingRepository.ts`):**
    - Chuyển answers sang `GET/PUT /api/v1/medical_records/{id}/answers`, đóng/cập nhật hồ sơ qua `PUT /api/v1/medical-records/{id}`, list hồ sơ theo `GET /api/v1/medical-records` (`patient_id`, `record_type`, `status`, `page`, `size`).
- **Edge cases & Xử lý lỗi:**
  - Validate đúng ràng buộc backend: `1001` (`ASST_REQUIRES_POSITIVE_SERUM_TEST`, `PRESCRIPTION_ITEM_MEDICATION_CONFLICT`, `STOP_PURPOSE_OTHER_DESCRIPTION_REQUIRED`), `1003` (`DOCTOR_NOT_ASSIGNED`).
  - Giữ chế độ offline-first cho `promsLocalAdapter` khi không có mạng (`source: 'local_adapter'`), ưu tiên backend khi online (`source: 'backend'`).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                                                                                                                                                                                                                                                      | Vai trò / Symbol chính                                                                                             | Quyền thao tác | Ghi chú                                                       |
| :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------- | :------------- | :------------------------------------------------------------ |
| `src/contracts/clinical.contract.ts`, `src/contracts/doctorClinicalV3.contract.ts`                                                                                                                                                                                                                             | `LabResultRecord`, `PrescriptionResponse`, `StopMedicationResponse`, `PromsResponse`, `ActivityAssessmentResponse` | Sửa            | Khớp DTO OpenAPI `160.191.46.107:8090`                        |
| `src/features/doctor/api/doctorPatientRepository.ts`, `doctorPatientMock.ts`                                                                                                                                                                                                                                   | `searchDoctorPatients`, `getDoctorPatientDetail`                                                                   | Sửa            | Đổi sang `/doctor/patients/search` & `/{patient_id}` kèm BHYT |
| `src/features/clinical/api/clinicalRepository.ts`, `clinicalMock.ts`                                                                                                                                                                                                                                           | Labs & Prescriptions API                                                                                           | Sửa            | Đổi sang `/lab-results`, `/prescriptions`                     |
| `src/features/doctor-clinical/api/clinicalCatalogRepository.ts`, `doctorClinicalMock.ts`                                                                                                                                                                                                                       | Labs, Prescriptions, Stop-instructions, Catalogs                                                                   | Sửa            | Đổi sang `/stop-instructions` & field tiếng Anh chuẩn         |
| `src/features/doctor-clinical/api/examRepository.ts`                                                                                                                                                                                                                                                           | `getProms`, `upsertProms`, `getActivityAssessment`, `upsertActivityAssessment`, Exams                              | Sửa            | Nối `/api/v1/proms` & `/api/v1/activity-assessments`          |
| `src/features/doctor-clinical/adapters/promsLocalAdapter.ts`                                                                                                                                                                                                                                                   | `promsLocalAdapter`                                                                                                | Sửa            | Đồng bộ field `act_legacy_score` & backend sync               |
| `src/features/doctor/api/doctorCaseDetailRepository.ts`, `doctorCaseDetailMock.ts`, `doctorPendingRepository.ts`, `doctorPendingMock.ts`                                                                                                                                                                       | Case detail & pending queue                                                                                        | Sửa            | Đổi `/medical_records/{id}/answers` & `size` pagination       |
| `__tests__/features/clinical/clinicalRepository.test.ts`, `__tests__/features/doctor/patients/doctorPatientRepository.test.ts`, `__tests__/features/doctor/cases/doctorCaseDetailRepository.test.ts`, `__tests__/features/doctor-clinical/{clinicalCatalogRepository,examRepository,clinicalAdapters}.test.ts` | Repository & adapter tests                                                                                         | Test (sửa)     | Verify toàn bộ endpoint & DTO mới                             |

- **State / Type / API / Event contract:** Export `getDoctorPatientDetail(patientId)` (chứa `healthInsuranceNumber`, `healthInsuranceValidUntil`) để `#11` dùng trực tiếp ở Wave 3; export `getProms`/`upsertProms` và `getActivityAssessment`/`upsertActivityAssessment` từ `examRepository.ts`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002, ADR-0004).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20`; đối chiếu `git diff` sau khi `#01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md) — `isApiSuccessCode('1000')` và bảng 13 mã lỗi `1000–1012`.
- **Bàn giao cho `blocks`:** `09-pre-visit-report-b9-followup-display (planned)`, `11-doctor-bhyt-display (planned)`, `12-ship-sync-team-api-170 (planned)`.
- **Lưu ý chồng lấn (Overlap):** Không sửa các màn hình UI Bác sĩ (`DoctorPatientsListScreen`, `DoctorPatientRecordsScreen`, `PatientStrip`, `DoctorPreExamSummaryScreen`) trong Wave 2 (dành cho `#11` ở Wave 3).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa UI hiển thị BHYT phía Bác sĩ (`11-doctor-bhyt-display (planned)`).
- Không sửa `patientRecordRepository.ts` hoặc `templateRepository.ts` (thuộc `#04`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `doctorPatientRepository` gọi `GET /api/v1/doctor/patients/search` (`q`, `page`, `page_size`) và `GET /api/v1/doctor/patients/{patient_id}` (expose BHYT).
- [ ] `clinicalRepository` và `clinicalCatalogRepository` gọi đúng `/api/v1/lab-results`, `/api/v1/prescriptions`, `/api/v1/stop-instructions`.
- [ ] `examRepository` gọi đúng `GET/PUT /api/v1/proms` và `GET/PUT /api/v1/activity-assessments`, tích hợp sạch với `promsLocalAdapter`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/clinical/clinicalRepository.test.ts __tests__/features/doctor/patients/doctorPatientRepository.test.ts __tests__/features/doctor/cases/doctorCaseDetailRepository.test.ts __tests__/features/doctor-clinical/clinicalCatalogRepository.test.ts __tests__/features/doctor-clinical/examRepository.test.ts __tests__/features/doctor-clinical/clinicalAdapters.test.ts

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng.

## 7. Điểm mở đầu cho `combo-adjust`

- Khi chuẩn hóa `LabResultResponse` và `PrescriptionResponse` sang snake_case tiếng Anh của OpenAPI, cân nhắc Zod `preprocess` hoặc fallback alias đọc được cả key tiếng Việt cũ nếu có màn hình `doctor-clinical` nào đang đọc trực tiếp key cũ, để tránh phá test màn hình ngoài `files_owned`.
- Kiểm tra `doctorPatientRepository.ts` đang dùng `code: '1002'` khi validate năm sinh cục bộ → đổi sang `'1001'` (`INVALID_REQUEST`) cho khớp bảng mã mới từ `#01`.
