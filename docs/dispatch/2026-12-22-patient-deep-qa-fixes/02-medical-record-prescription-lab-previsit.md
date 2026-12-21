---
id: '02'
title: 'Medical Record, Đơn thuốc, Xét nghiệm & PreVisit B.9/B.10 (cụm #01)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-bugfix
supporting_skill: ui-ux-pro-max
suggested_branch: fix/qa-w2-medical-record-rx-lab
blocked_by:
  - ./01-centralize-api-error-vietnamese.md
blocks:
  - ./08-ship-patient-deep-qa-fixes.md
files_owned:
  - src/features/medical-record/api/patientRecordRepository.ts
  - src/features/medical-record/api/preVisitReportRepository.ts
  - src/features/medical-record/screens/CreateMedicalRecordScreen.tsx
  - src/features/medical-record/screens/PatientPrescriptionScreen.tsx
  - src/features/medical-record/screens/MedicalRecordHistoryScreen.tsx
  - src/features/medical-record/screens/MedicalRecordDetailScreen.tsx
  - src/features/medical-record/screens/PreVisitReportScreen.tsx
  - src/features/medical-record/components/PreVisitPhotoTimelineCard.tsx
  - __tests__/features/medical-record/patientRecordRepository.test.ts
  - __tests__/features/medical-record/preVisitReportRepository.test.ts
  - __tests__/features/medical-record/PatientRecordScreens.test.tsx
  - __tests__/features/medical-record/PreVisitReportScreen.test.tsx
  - __tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/doctor/patients/screens/DoctorCreateMedicalRecordScreen.tsx
  - src/features/dynamic-form/api/templateRepository.ts
  - src/features/doctor-clinical/api/clinicalCatalogRepository.ts
  - src/features/media/components/MediaPickerStrip.tsx
  - src/features/medical-record/api/patientRecordMock.ts
  - src/contracts/medicalRecord.contract.ts
  - src/contracts/clinical.contract.ts
  - src/core/api/errorCodes.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 02: Medical Record, Đơn thuốc, Xét nghiệm & PreVisit B.9/B.10 (cụm #01)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-bugfix` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `03`, `04`, `05`, `06`, `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `fix/qa-w2-medical-record-rx-lab` tách từ `feat/sync-team-api-170` _(chỉ chạy sau khi `01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test trong `files_owned`. Tuyệt đối không sửa `DoctorCreateMedicalRecordScreen.tsx`, `templateRepository.ts`, `MediaPickerStrip.tsx`, `src/contracts/*.ts`, hay `patientFlow.test.tsx`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `02` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Khôi phục toàn bộ luồng bệnh án phía Bệnh nhân (tạo/nộp hồ sơ mới `201`, xem Đơn thuốc điện tử & lưu ý ngừng thuốc, xem đủ kết quả XN qua mọi phiên khám, xem/sửa History & Detail khi `template_id` null, và gửi báo cáo/ảnh PreVisit B.9/B.10 sạch lỗi trùng banner).
- **Yêu cầu gốc từ backlog:** Cụm `#01` (`P0 + P1`):
  1. Tạo bệnh án Bệnh nhân: đổi từ `POST /api/v1/patients/{id}/medical-records` sang `POST /api/v1/medical_records` gửi `CreateFormRecordRequest { template_id, loai_benh_an: 'CAP' | 'MAN', patient_id, answers }`, chỉ giữ `/patients/{id}/medical-records` cho luồng Bác sĩ tạo hộ. Làm rõ banner `"Đã điền sẵn ... từ Bước 3"` trong `CreateMedicalRecordScreen.tsx`.
  2. Crash Đơn thuốc điện tử: chuẩn hóa `patientPrescriptionRecordSchema` khớp payload server thật (`prescription_id`, `record_id`, `prescription_item_id`, `medicine_name ?? custom_medicine_name`, `frequency` optional, `treatment_notes`, `stop_medication_next_time`, `medications_to_stop_before_follow_up`), gọi `/stop-instructions` theo `prescription_id` (không gửi `record_id`); không in raw JSON Zod ra UI.
  3. Mất kết quả XN cũ: `getLabRequestsByMedicalRecord` truy vấn `GET /api/v1/lab-results?exam_id=` qua **tất cả `exams`** của hồ sơ (bỏ qua êm phiên trả 404).
  4. History & Detail: `examDoctorSchema` đọc `doctor_name ?? full_name`; đồng bộ trạng thái giữa History và Detail, map `MAN` → `Mày đay mạn tính`, `CAP` → `Mày đay cấp tính`, hydrate bác sĩ/ngày tạo; khi `template_id` là `null` fallback sang template `CAP`/`MAN` tương ứng để xem/sửa được (bỏ lặp `"mẫu biểu mẫu"` và `"3 • —"`).
  5. PreVisit B.9 & B.10: truyền đủ `record_id` khi upload ảnh ở B.10; khi gặp `409/1005` chỉ hiển thị 1 banner tiếng Việt thân thiện duy nhất (bỏ trùng 2 banner và bỏ `(Mã 1005)`), tránh cắt tiêu đề ảnh/chip ở mép dưới.

## 2. Hiện trạng & Hành vi mục tiêu

- **Triệu chứng & Nguyên nhân gốc khả nghi:**
  - `CreateMedicalRecordScreen.tsx` (L181) gọi `patientRecordRepository.createMedicalRecord()` → gọi `/api/v1/patients/{id}/medical-records` (endpoint Bác sĩ CRUD, không khớp OpenAPI Form Builder `POST /api/v1/medical_records`). Đồng thời dòng 264 hiện `"Đã điền sẵn ... từ Bước 3"` cần làm rõ ngữ cảnh nguồn dữ liệu.
  - `patientRecordRepository.ts` L386–L402 (`patientPrescriptionRecordSchema`) bắt buộc `id`, `medical_record_id`, `medicine_name`, `dosage`, `frequency`, `duration` khiến Zod ném raw JSON lỗi khi server trả `prescription_id`, `record_id`, `custom_medicine_name`, hoặc thiếu `frequency`. `PatientPrescriptionScreen.tsx` chưa gọi `/stop-instructions` theo `prescription_id`.
  - `patientRecordRepository.ts` L788–L803 (`getLabRequestsByMedicalRecord`) chỉ lấy `exams[exams.length - 1]?.exam_id`, làm mất toàn bộ kết quả XN của `exam_id=1` (`WBC 7.4`, `CRP 2.1`, `IgE 115`) khi có `exam_id=2`.
  - `patientRecordRepository.ts` L152–L159 (`examDoctorSchema`) chỉ đọc `full_name` (thiếu `doctor_name`); `MedicalRecordDetailScreen.tsx` L96, L117 còn `(Mã 1005)` và L437 `"Chưa tải được mẫu biểu mẫu"`; thiếu fallback template `CAP`/`MAN` khi `template_id` null.
  - `preVisitReportRepository.ts` L100, L102 còn hardcode `(Mã 1005)`; `PreVisitPhotoTimelineCard.tsx` L75 đang gửi `medical_record_id` thay vì xác nhận/bổ sung `record_id` đúng hợp đồng upload ảnh B.10; `PreVisitReportScreen.tsx` dễ lặp 2 banner lỗi khi `409/1005` và cắt mép dưới chip/tiêu đề ảnh.
- **Hành vi đúng thiết kế:**
  - Bệnh nhân mới tạo & nộp bệnh án thành công (`201`) qua `POST /api/v1/medical_records`; Bác sĩ (`DoctorCreateMedicalRecordScreen.tsx`) vẫn gọi `POST /api/v1/patients/{id}/medical-records` như cũ.
  - `PatientPrescriptionScreen` render mượt mọi đơn thuốc thật & hướng dẫn ngừng thuốc từ `/stop-instructions?prescription_id=`; lỗi schema nếu có phải chuyển thành thông điệp tiếng Việt thân thiện, tuyệt đối không in raw JSON Zod.
  - `PatientLabResult` hiển thị hợp nhất đầy đủ kết quả XN từ mọi phiên khám (`exam_id=1` lẫn `exam_id=2`), bỏ qua êm phiên 404.
  - History & Detail đồng bộ trạng thái, tên bác sĩ (`doctor_name ?? full_name`), ngày tạo, nhãn loại bệnh án (`Mày đay cấp tính` / `Mày đay mạn tính`), không hiện `"3 • —"` hay `"mẫu biểu mẫu"`, và xem/sửa được câu trả lời khi `template_id` null nhờ fallback `CAP`/`MAN`.
  - PreVisit B.9/B.10 upload ảnh mang đủ `record_id`; lỗi `409/1005` hiện đúng 1 banner tiếng Việt không có `(Mã 1005)`; chip/tiêu đề ảnh không bị cắt mép dưới.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                  | Vai trò / Symbol chính                                                                                                                                                          | Quyền thao tác | Ghi chú                                                                                                                                                                                           |
| :------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/features/medical-record/api/patientRecordRepository.ts`               | `createMedicalRecord()`, `patientPrescriptionRecordSchema`, `getLabRequestsByMedicalRecord()`, `examDoctorSchema`, `getMedicalRecordDetail()`, `getPatientRecordErrorMessage()` | Sửa            | Bổ sung method/nhánh `POST /api/v1/medical_records` cho Bệnh nhân (bảo toàn nhánh Bác sĩ), nới schema đơn thuốc & `/stop-instructions`, gom XN qua mọi `exams`, đọc `doctor_name`, bỏ `(Mã 1005)` |
| `src/features/medical-record/api/preVisitReportRepository.ts`              | Formatter lỗi PreVisit                                                                                                                                                          | Sửa            | Bỏ `(Mã 1005)` ở dòng 100 & 102                                                                                                                                                                   |
| `src/features/medical-record/screens/CreateMedicalRecordScreen.tsx`        | `CreateMedicalRecordScreen`                                                                                                                                                     | Sửa            | Chuyển sang gọi endpoint Bệnh nhân `POST /api/v1/medical_records` với `loai_benh_an: 'CAP' \| 'MAN'`; làm rõ banner `"Đã điền sẵn ... từ Bước 3"`                                                 |
| `src/features/medical-record/screens/PatientPrescriptionScreen.tsx`        | `PatientPrescriptionScreen`                                                                                                                                                     | Sửa            | Hiển thị `treatment_notes` & hướng dẫn ngừng thuốc từ `/stop-instructions` theo `prescription_id`, không in raw JSON Zod                                                                          |
| `src/features/medical-record/screens/MedicalRecordHistoryScreen.tsx`       | `MedicalRecordHistoryScreen`                                                                                                                                                    | Sửa            | Đồng bộ status, map `CAP`/`MAN`, tên bác sĩ, ngày tạo, bỏ `"3 • —"`                                                                                                                               |
| `src/features/medical-record/screens/MedicalRecordDetailScreen.tsx`        | `MedicalRecordDetailScreen`                                                                                                                                                     | Sửa            | Hydrate bác sĩ/ngày tạo, fallback template `CAP`/`MAN` khi `template_id` null, bỏ lặp `"mẫu biểu mẫu"` và `(Mã 1005)`                                                                             |
| `src/features/medical-record/screens/PreVisitReportScreen.tsx`             | `PreVisitReportScreen`                                                                                                                                                          | Sửa            | Chống trùng 2 banner khi `409/1005`, bỏ `(Mã 1005)`, đảm bảo truyền `record_id` xuống B.10                                                                                                        |
| `src/features/medical-record/components/PreVisitPhotoTimelineCard.tsx`     | `PreVisitPhotoTimelineCard`                                                                                                                                                     | Sửa            | Truyền `record_id` khi upload ảnh B.10, tránh cắt tiêu đề ảnh/chip ở mép dưới                                                                                                                     |
| `__tests__/features/medical-record/patientRecordRepository.test.ts`        | Unit test repo                                                                                                                                                                  | Test (sửa)     | Test `POST /api/v1/medical_records`, đơn thuốc thật, XN nhiều `exams` có 404, `doctor_name`                                                                                                       |
| `__tests__/features/medical-record/preVisitReportRepository.test.ts`       | Unit test PreVisit repo                                                                                                                                                         | Test (sửa)     | Verify thông điệp lỗi không còn `(Mã 1005)`                                                                                                                                                       |
| `__tests__/features/medical-record/PatientRecordScreens.test.tsx`          | Screen test History/Detail/Create/Rx                                                                                                                                            | Test (sửa)     | Test fallback template, bỏ `"mẫu biểu mẫu"`/`"3 • —"`, không in raw Zod                                                                                                                           |
| `__tests__/features/medical-record/PreVisitReportScreen.test.tsx`          | Screen test PreVisit                                                                                                                                                            | Test (sửa)     | Verify chỉ 1 banner khi `409/1005`                                                                                                                                                                |
| `__tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx`     | Component test B.10                                                                                                                                                             | Test (sửa)     | Verify `record_id` trong `uploadParams`                                                                                                                                                           |
| `src/features/doctor/patients/screens/DoctorCreateMedicalRecordScreen.tsx` | Caller Bác sĩ của `createMedicalRecord`                                                                                                                                         | Chỉ đọc        | Phải giữ nguyên `/patients/{id}/medical-records`                                                                                                                                                  |
| `src/features/dynamic-form/api/templateRepository.ts`                      | `createFormRecord()` (`POST /api/v1/medical_records`)                                                                                                                           | Chỉ đọc        | Tham khảo/tái sử dụng                                                                                                                                                                             |
| `src/features/doctor-clinical/api/clinicalCatalogRepository.ts`            | Mẫu mapping `/stop-instructions` (L615–L645)                                                                                                                                    | Chỉ đọc        | Tham khảo payload chuẩn                                                                                                                                                                           |
| `src/features/media/components/MediaPickerStrip.tsx`                       | Strip upload ảnh                                                                                                                                                                | Chỉ đọc        | Không sửa gốc                                                                                                                                                                                     |
| `src/core/api/errorCodes.ts`                                               | Lớp lỗi Việt hóa từ Wave 1                                                                                                                                                      | Chỉ đọc        | Nhận từ `01`                                                                                                                                                                                      |

- **State / Type / API / Event contract:** Không đổi chữ ký `src/contracts/*.ts`. Giữ nguyên `createMedicalRecord()` tương thích với `DoctorCreateMedicalRecordScreen.tsx` (chỉ tách method riêng hoặc param opt-in cho luồng Bệnh nhân gọi `POST /api/v1/medical_records`).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0002-slide-apis-contract-with-per-module-mock.md`, Warm Paper & Ink V3.
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-22`; đối chiếu `git diff` sau khi [01](./01-centralize-api-error-vietnamese.md) merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md) — sử dụng thông điệp lỗi tiếng Việt chuẩn hóa từ `errorCodes.ts` (không tự dịch lại chuỗi tiếng Anh chung).
- **Bàn giao cho `blocks`:** [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md) — giữ nguyên `testID` chính trên `CreateMedicalRecordScreen`, `MedicalRecordHistoryScreen`, `PreVisitReportScreen` để `patientFlow.test.tsx` ổn định.
- **Lưu ý chồng lấn (Overlap):** `ClassifyStartScreen.tsx` thuộc [04](./04-form-safety-a3-and-screening-ui.md); `MediaPickerStrip.tsx` giữ read-only; không chạm `src/features/lesion/` hay `src/features/patient-screening/`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `DoctorCreateMedicalRecordScreen.tsx` hay các file `src/features/doctor-clinical/`.
- Không sửa `ClassifyStartScreen.tsx`, `QuestionItem.tsx`, `DynamicFormWizard.tsx` (thuộc [04](./04-form-safety-a3-and-screening-ui.md)).
- Không sửa `PhotoComparisonScreeningScreen.tsx` hay `LesionPhotoScreen.tsx` (thuộc [03](./03-photo-screening-and-lesion-3tier.md)).
- Không sửa `patientFlow.test.tsx` và không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Bệnh nhân tạo & nộp bệnh án mới gửi đúng `POST /api/v1/medical_records` kèm `CreateFormRecordRequest`; Bác sĩ vẫn gửi `POST /api/v1/patients/{id}/medical-records`.
- [ ] `PatientPrescriptionScreen` parse được payload server thật (`prescription_id`, `custom_medicine_name`, thiếu `frequency`, `treatment_notes`, ngừng thuốc từ `/stop-instructions?prescription_id=`), không bao giờ render raw JSON Zod.
- [ ] `getLabRequestsByMedicalRecord` gom kết quả XN từ mọi phiên `exams`, bỏ qua êm phiên 404.
- [ ] History & Detail đồng bộ trạng thái, tên bác sĩ (`doctor_name ?? full_name`), ngày tạo, nhãn `Mày đay cấp tính` / `Mày đay mạn tính`, fallback template khi `template_id` null, sạch `"mẫu biểu mẫu"` và `"3 • —"`.
- [ ] PreVisit B.10 truyền `record_id` khi upload; B.9 khi `409/1005` chỉ hiện 1 banner tiếng Việt không có `(Mã 1005)`; không cắt chip/tiêu đề ảnh.
- [ ] Toàn bộ test targeted, `typecheck`, `lint` và test luồng Bác sĩ (`DoctorCreateMedicalRecordScreen.test.tsx`) đều pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/medical-record/ __tests__/features/doctor/patients/DoctorCreateMedicalRecordScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lại trên Android Emulator tại [08](./08-ship-patient-deep-qa-fixes.md): tạo bệnh án Bệnh nhân mới (`201`), mở Đơn thuốc điện tử, mở Kết quả XN đủ `exam_id=1` + `exam_id=2`, upload ảnh B.10 & gửi B.9 khi gặp `409`.

## 7. Điểm mở đầu cho `combo-bugfix`

- Đọc `src/features/medical-record/api/patientRecordRepository.ts` L145–L190, L325–L405, L535–L615, L680–L891 và `src/features/medical-record/screens/PatientPrescriptionScreen.tsx` để tái hiện chính xác mismatch payload trước khi sửa.
- Kiểm tra xem `PreVisitPhotoTimelineCard.tsx` cần `record_id` hay cả `medical_record_id` theo `MediaUploadParams` (read-only) trong `src/contracts/media.contract.ts`.
- Xác nhận cách `patientRecordRepository.ts` lấy `loai_benh_an: 'CAP' | 'MAN'` từ `template_id` / `template_name` / `branch`.
