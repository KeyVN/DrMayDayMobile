---
id: "09"
title: "Chặng 2 — Báo cáo trước tái khám B.9 (/exams/{id}/pre-visit-report) & Hiển thị ngày hẹn tái khám + dặn dò"
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/sync-w3-previsit-b9-followup
blocked_by:
  - ./04-sync-dynamic-form-patient-records.md
  - ./06-sync-doctor-patients-clinical-proms-activity.md
blocks:
  - ./12-ship-sync-team-api-170.md
files_owned:
  - src/features/medical-record/api/preVisitReportMock.ts
  - src/features/medical-record/api/preVisitReportRepository.ts
  - src/features/medical-record/screens/PreVisitReportScreen.tsx
  - src/features/medical-record/components/MedicalRecordSummaryCard.tsx
  - src/features/medical-record/screens/MedicalRecordDetailScreen.tsx
  - __tests__/features/medical-record/preVisitReportRepository.test.ts
  - __tests__/features/medical-record/PreVisitReportScreen.test.tsx
  - __tests__/features/medical-record/PatientRecordScreens.test.tsx
files_additive_hub:
  - src/core/navigation/routeTypes.ts
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
files_readonly:
  - src/contracts/medicalRecord.contract.ts
  - src/features/medical-record/api/patientRecordRepository.ts
  - src/features/medical-record/screens/MedicalRecordHistoryScreen.tsx
  - src/core/ui/index.ts
---

# 09: Chặng 2 — Báo cáo trước tái khám B.9 (`/exams/{id}/pre-visit-report`) & Hiển thị ngày hẹn tái khám + dặn dò

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` (kết hợp `ui-ux-pro-max`); dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `07`, `08`, `10`, `11`, `13` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w3-previsit-b9-followup` tách từ `feat/sync-team-api-170`** *(chỉ chạy sau khi `#04` và `#06` đã merge)*.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `09` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Bệnh nhân xem ngay **ngày hẹn tái khám + dặn dò bác sĩ** trên cả thẻ lịch sử bệnh án và màn chi tiết bệnh án, đồng thời điền/cập nhật **Báo cáo trước tái khám B.9** gắn theo `exam_id` (tôn trọng trạng thái khóa `locked`).
- **Yêu cầu gốc từ backlog:** Báo cáo trước tái khám B.9 (`/exams/{id}/pre-visit-report`) & Hiển thị ngày hẹn tái khám + dặn dò.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `medicalRecord.contract.ts` (đã cập nhật ở `#04`) đã expose `exam_id`, `follow_up_date`, `visit_number`, `next_visit_plan`, `instructions`. Tuy nhiên `MedicalRecordSummaryCard` chỉ hiện `instructions` (chưa hiện `follow_up_date`), `MedicalRecordDetailScreen` chưa có khung lịch hẹn tái khám + CTA mở Báo cáo B.9, và chưa có repository/screen B.9.
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - **Pre-Visit Report B.9 APIs (`preVisitReportRepository.ts`):**
    - `GET /api/v1/exams/{exam_id}/pre-visit-report` → `PreVisitReportResponse { report_id, exam_id, record_id, follow_up_date, medication_adherence, non_adherence_reasons[], non_adherence_other_reason, has_side_effects, side_effects_description, treatment_response, question_for_doctor, locked, created_at, updated_at }`.
    - `PUT /api/v1/exams/{exam_id}/pre-visit-report`: `UpsertPreVisitReportRequest { medication_adherence, non_adherence_reasons?, non_adherence_other_reason?, has_side_effects, side_effects_description?, treatment_response, question_for_doctor? }` → `PreVisitReportResponse`.
  - **UI `PreVisitReportScreen.tsx`:**
    - Chọn mức độ tuân thủ thuốc (`medication_adherence`); nếu không đều hiển thị chọn lý do (`non_adherence_reasons[]`) + ô ghi chú khác (`non_adherence_other_reason`).
    - Toggle tác dụng phụ (`has_side_effects`) + mô tả (`side_effects_description`).
    - Chọn đáp ứng điều trị (`treatment_response`) và ô câu hỏi cho bác sĩ (`question_for_doctor`).
    - Nếu `locked === true` (bác sĩ đã mở phiên tái khám) → chế độ chỉ đọc kèm banner giải thích rõ.
  - **UI hiển thị ngày hẹn tái khám + dặn dò:**
    - `MedicalRecordSummaryCard.tsx`: hiển thị badge/dòng **Ngày hẹn tái khám** (format `DD/MM/YYYY`) khi có `record.follow_up_date`, song song `instructions` (nhờ vậy `MedicalRecordHistoryScreen` hiển thị ngay mà không cần chạm file màn lịch sử).
    - `MedicalRecordDetailScreen.tsx`: thêm card nổi bật "Lịch hẹn tái khám & Dặn dò" (`follow_up_date`, `visit_number`, `next_visit_plan`, `instructions`) + nút "Gửi báo cáo trước tái khám (B.9)" khi có `exam_id`.
- **Edge cases & Xử lý lỗi:**
  - `1004` (`PRE_VISIT_REPORT_NOT_FOUND`): chưa có báo cáo → hiển thị form trống để bệnh nhân tạo mới (không coi là màn lỗi).
  - `1005` (`EXAM_FOLLOW_UP_NOT_SCHEDULED`, `PRE_VISIT_REPORT_LOCKED`): hiển thị thông báo tiếng Việt rõ ràng và khóa nút gửi khi `locked`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn | Vai trò / Symbol chính | Quyền thao tác | Ghi chú |
| :--- | :--- | :--- | :--- |
| `src/features/medical-record/api/preVisitReportMock.ts` | Mock GET/PUT B.9 | Tạo mới | Bao gồm case `1004` (chưa tạo) và `locked: true` |
| `src/features/medical-record/api/preVisitReportRepository.ts` | `getPreVisitReport`, `upsertPreVisitReport` | Tạo mới | Export DTO types `PreVisitReportResponse`, `UpsertPreVisitReportRequest` |
| `src/features/medical-record/screens/PreVisitReportScreen.tsx` | `PreVisitReportScreen` | Tạo mới | Form B.9 + trạng thái chỉ đọc khi `locked` |
| `src/features/medical-record/components/MedicalRecordSummaryCard.tsx` | `MedicalRecordSummaryCard` | Sửa | Thêm hiển thị `follow_up_date` |
| `src/features/medical-record/screens/MedicalRecordDetailScreen.tsx` | `MedicalRecordDetailScreen` | Sửa | Card hẹn tái khám + dặn dò + nút B.9 |
| `__tests__/features/medical-record/preVisitReportRepository.test.ts` | Repo tests B.9 | Tạo mới | Verify GET/PUT + lỗi `1004`/`1005` |
| `__tests__/features/medical-record/PreVisitReportScreen.test.tsx` | Screen tests B.9 | Tạo mới | Verify submit & `locked` state |
| `__tests__/features/medical-record/PatientRecordScreens.test.tsx` | Patient record UI tests | Test (sửa) | Verify hiển thị `follow_up_date` & CTA B.9 |
| `src/core/navigation/routeTypes.ts` | `PatientRecordStackParamList.PreVisitReport` | Additive hub | Chỉ thêm dòng route mới |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx` | `<Stack.Screen name="PreVisitReport" />` | Additive hub | Chỉ thêm đăng ký màn mới |

- **State / Type / API / Event contract:** `PreVisitReport: { examId: string; medicalRecordId?: string; followUpDate?: string | null }`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trên `feat/sync-team-api-170` (`5f975f5`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./04-sync-dynamic-form-patient-records.md](./04-sync-dynamic-form-patient-records.md) và [./06-sync-doctor-patients-clinical-proms-activity.md](./06-sync-doctor-patients-clinical-proms-activity.md) — `exam_id`, `follow_up_date`, `visit_number`, `next_visit_plan`, `instructions`.
- **Bàn giao cho `blocks`:** [./12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md).
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` và `PatientRecordNavigator.tsx` là `files_additive_hub` dùng chung với `#07` / `#08` — chỉ thêm dòng độc lập. Không sửa `MedicalRecordHistoryScreen.tsx` (thuộc `#07`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `MedicalRecordHistoryScreen.tsx` hay `ClassifyStartScreen.tsx` (thuộc `#07`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `preVisitReportRepository` gọi đúng `GET/PUT /api/v1/exams/{exam_id}/pre-visit-report` và xử lý sạch `1004` / `1005`.
- [ ] `MedicalRecordSummaryCard` và `MedicalRecordDetailScreen` hiển thị `follow_up_date` (`DD/MM/YYYY`) + `instructions` + nút mở `PreVisitReport` khi có `exam_id`.
- [ ] Khi `locked === true`, `PreVisitReportScreen` khóa chỉnh sửa và hiển thị cảnh báo.
- [ ] Toàn bộ test mới/liên quan và `tsc --noEmit` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/medical-record/preVisitReportRepository.test.ts __tests__/features/medical-record/PreVisitReportScreen.test.tsx __tests__/features/medical-record/PatientRecordScreens.test.tsx --forceExit

# Typecheck
npm run typecheck
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra hiển thị ngày hẹn tái khám trên card lịch sử và màn chi tiết bệnh án, mở form B.9 tạo mới và trạng thái `locked`.

## 7. Điểm mở đầu cho `combo-feature`

- Tái sử dụng hàm format ngày trong `src/core/ui/dateUtils.ts` (nếu có) để hiển thị `DD/MM/YYYY` thống nhất với phần còn lại của app.
- Không cần đụng `src/contracts/medicalRecord.contract.ts` — định nghĩa interface `PreVisitReport*` ngay trong `preVisitReportRepository.ts` để giữ 0 overlap.
