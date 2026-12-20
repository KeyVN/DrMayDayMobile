---
id: '04'
title: 'Chặng 1 — Sync Dynamic Form (/templates/all, /medical_records, /answers) & Patient Medical Records (/patients/{id}/medical-records/history)'
type: task-brief
wave: 2
size: M
status: done
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w2-form-patient-records
blocked_by:
  - ./01-core-error-codes-refresh-cleartext.md
blocks:
  - ./09-pre-visit-report-b9-followup-display.md
  - ./10-patient-dynamic-form-mmkv-autosave.md
  - ./12-ship-sync-team-api-170.md
  - ./13-fix-legacy-error-codes-and-flaky-ui-tests.md
files_owned:
  - src/contracts/template.contract.ts
  - src/contracts/medicalRecord.contract.ts
  - src/features/dynamic-form/api/templateMock.ts
  - src/features/dynamic-form/api/templateRepository.ts
  - src/features/medical-record/api/patientRecordMock.ts
  - src/features/medical-record/api/patientRecordRepository.ts
  - __tests__/features/dynamic-form/templateRepository.test.ts
  - __tests__/features/medical-record/patientRecordRepository.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/api.contract.ts
  - src/core/session/sessionStore.ts
  - src/features/medical-record/screens/MedicalRecordHistoryScreen.tsx
  - src/features/medical-record/screens/MedicalRecordDetailScreen.tsx
  - src/features/medical-record/screens/CreateMedicalRecordScreen.tsx
---

# 04: Chặng 1 — Sync Dynamic Form (`/templates/all`, `/medical_records`, `/answers`) & Patient Medical Records (`/patients/{id}/medical-records/history`)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `02`, `03`, `05`, `06` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w2-form-patient-records` tách từ `feat/sync-team-api-170`** _(chỉ chạy sau khi `#01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `04` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Đồng bộ hoàn toàn Dynamic Form Repository và Patient Medical Records Repository sang đúng hợp đồng backend nhóm, đồng thời chuẩn hóa các trường `follow_up_date`, `visit_number`, `instructions`, `exam_id` trong contract để Wave 3 (`#09`, `#10`) tiêu thụ trực tiếp.
- **Yêu cầu gốc từ backlog:** Chuyển Repository/Mapper của Dynamic Form (`/templates/all`, `/medical_records`, `/answers`) và Medical Records (`/patients/{id}/medical-records/history`) sang đúng hợp đồng mới.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - `templateRepository.ts` đang gọi `GET /api/v1/templates`.
  - `patientRecordRepository.ts` đang gọi `GET /api/v1/medical-records/my-records`, `POST /api/v1/medical-records`, `GET/PUT /api/v1/medical-records/${id}/answers`, `GET /api/v1/lab-requests/medical-record/${id}`, `GET /api/v1/prescriptions/medical-record/${id}`.
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - **Dynamic Form (`templateRepository.ts`):**
    - `GET /api/v1/templates/all` (query `is_active?`, `page?`, `limit?`) → `PageResponseTemplateResponse`.
    - `GET /api/v1/templates/{id}` → `TemplateTreeResponse`.
    - `POST /api/v1/medical_records` _(lưu ý dấu gạch dưới `medical_records`)_: `CreateFormRecordRequest { template_id, loai_benh_an, patient_id?, answers? }` → `FormRecordResponse`.
    - `GET /api/v1/medical_records/{id}/answers` → `AnswerResponse[]` & `PUT /api/v1/medical_records/{id}/answers` (`UpsertAnswersRequest { answers }`).
    - `POST /api/v1/answer-images`, `GET /api/v1/answer-images/{answer_id}`, `DELETE /api/v1/answer-images/{id}`.
  - **Patient Medical Records (`patientRecordRepository.ts`):**
    - `GET /api/v1/patients/{patient_id}/medical-records/history` (query `status?`) → `ExamHistoryResponse[] { record_id, record_type, exam_id, status, visit_number, exam_date, doctor_id, doctor, clinic, exam_session_type, follow_up_date }` (lấy `patient_id` từ tham số hoặc `getSessionState().user`).
    - `POST /api/v1/patients/{patient_id}/medical-records` → `MedicalRecordResponse`.
    - `GET /api/v1/medical-records/{id}` → `MedicalRecordDetailResponse` (kết hợp `GET /api/v1/exams?record_id=` khi cần chi tiết phiên khám gần nhất: `follow_up_date`, `instructions`, `next_visit_plan`, `visit_summary`).
    - Chuyển truy vấn cận lâm sàng & đơn thuốc phía bệnh nhân trong `patientRecordRepository.ts` sang `GET /api/v1/lab-results?exam_id=` và `GET /api/v1/prescriptions?record_id=`.
- **Edge cases & Xử lý lỗi:**
  - Phân biệt rõ hai tiền tố trên backend: `/api/v1/medical_records` (gạch dưới, Form Builder) vs `/api/v1/medical-records` (gạch ngang, Medical Record CRUD).
  - Xử lý mã lỗi mới: `1005` (`PATIENT_ALREADY_HAS_ACTIVE_RECORD`, `MEDICAL_RECORD_ALREADY_COMPLETED`), `1003` (`FORM_SECTION_NOT_FOR_PATIENT`), `1001` (`ANSWER_INVALID`, `RECORD_TYPE_MISMATCH`).
  - Giữ các trường optional mới (`exam_id`, `follow_up_date`, `visit_number`, `next_visit_plan`) trong `medicalRecord.contract.ts` để không làm vỡ các màn hình hiện tại và sẵn sàng cho `#09`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                           | Vai trò / Symbol chính                                                                       | Quyền thao tác | Ghi chú                                                                                |
| :------------------------------------------------------------------ | :------------------------------------------------------------------------------------------- | :------------- | :------------------------------------------------------------------------------------- |
| `src/contracts/template.contract.ts`                                | `TemplateResponse`, `CreateFormRecordRequest`, `UpsertAnswersRequest`                        | Sửa            | Khớp `/templates/all`, `/medical_records`                                              |
| `src/contracts/medicalRecord.contract.ts`                           | `ExamHistoryResponse`, `MedicalRecordDetailResponse`                                         | Sửa            | Bổ sung `exam_id`, `follow_up_date`, `visit_number`, `next_visit_plan`                 |
| `src/features/dynamic-form/api/templateRepository.ts`               | `getTemplates`, `getTemplateTree`, `createFormRecord`, `upsertAnswers`                       | Sửa            | Chuyển sang `/templates/all`, `/medical_records/{id}/answers`                          |
| `src/features/dynamic-form/api/templateMock.ts`                     | Mock template & form record                                                                  | Sửa            | Đồng bộ payload mới                                                                    |
| `src/features/medical-record/api/patientRecordRepository.ts`        | `getMyMedicalRecords`, `getMedicalRecordDetail`, `getPatientLabs`, `getPatientPrescriptions` | Sửa            | Chuyển sang `/patients/{id}/medical-records/history`, `/lab-results`, `/prescriptions` |
| `src/features/medical-record/api/patientRecordMock.ts`              | Mock patient records                                                                         | Sửa            | Thêm `follow_up_date`, `exam_id`, `next_visit_plan`                                    |
| `__tests__/features/dynamic-form/templateRepository.test.ts`        | Template repo tests                                                                          | Test (sửa)     | Verify `/templates/all` và `/medical_records`                                          |
| `__tests__/features/medical-record/patientRecordRepository.test.ts` | Patient record repo tests                                                                    | Test (sửa)     | Verify `/patients/{id}/medical-records/history`                                        |

- **State / Type / API / Event contract:** Export đầy đủ `follow_up_date?: string | null`, `exam_id?: string | null`, `visit_number?: number | null`, `next_visit_plan?: string | null` trên summary/detail record để `#09` dùng thẳng ở Wave 3.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20`; đối chiếu `git diff` sau khi `#01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md) — `isApiSuccessCode('1000')` và mã lỗi `1001`/`1003`/`1004`/`1005`.
- **Bàn giao cho `blocks`:** `09-pre-visit-report-b9-followup-display (planned)`, `10-patient-dynamic-form-mmkv-autosave (planned)`, `12-ship-sync-team-api-170 (planned)`.
- **Lưu ý chồng lấn (Overlap):** Không sửa `DynamicFormWizard.tsx` hay các màn hình `src/features/medical-record/screens/*` trong Wave 2 (dành cho `#09` và `#10` ở Wave 3).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không làm UI Báo cáo trước tái khám B.9 hoặc UI hiển thị ngày hẹn tái khám (`09-pre-visit-report-b9-followup-display (planned)`).
- Không làm MMKV autosave draft cho Dynamic Form (`10-patient-dynamic-form-mmkv-autosave (planned)`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `templateRepository` gọi `GET /api/v1/templates/all`, `POST /api/v1/medical_records` và `GET/PUT /api/v1/medical_records/{id}/answers`.
- [ ] `patientRecordRepository` gọi `GET /api/v1/patients/{patient_id}/medical-records/history`, `GET /api/v1/lab-results?exam_id=` và `GET /api/v1/prescriptions?record_id=`.
- [ ] Contract `medicalRecord.contract.ts` expose `exam_id`, `follow_up_date`, `visit_number`, `instructions`, `next_visit_plan`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/templateRepository.test.ts __tests__/features/medical-record/patientRecordRepository.test.ts

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng.

## 7. Điểm mở đầu cho `combo-adjust`

- Kiểm tra cách `patientRecordRepository` lấy `patient_id` hiện tại từ `sessionStore` (ưu tiên `user.patient_id ?? user.person_id ?? user.id`) để hàm `getMyMedicalRecords()` cũ không phải đổi chữ ký ở màn `MedicalRecordHistoryScreen`.
- Lưu ý đường dẫn gạch dưới `/api/v1/medical_records` cho Form Builder và gạch ngang `/api/v1/medical-records` cho hồ sơ bệnh án — viết unit test assert rõ từng URL.
