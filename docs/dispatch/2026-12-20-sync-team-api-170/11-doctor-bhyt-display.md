---
id: "11"
title: "Chặng 2 — Hiển thị BHYT phía Bác sĩ (+ sửa 2 test fail thuộc màn hình này)"
type: task-brief
wave: 3
size: S
status: pending
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w3-doctor-bhyt
blocked_by:
  - ./06-sync-doctor-patients-clinical-proms-activity.md
blocks:
  - ./12-ship-sync-team-api-170.md
files_owned:
  - src/features/doctor/patients/screens/DoctorPatientsListScreen.tsx
  - src/features/doctor/patients/screens/DoctorPatientRecordsScreen.tsx
  - src/features/doctor-clinical/components/PatientStrip.tsx
  - src/features/doctor-clinical/screens/DoctorPreExamSummaryScreen.tsx
  - __tests__/features/doctor/patients/DoctorPatientRecordsScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorPreExamSummaryScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/doctor/api/doctorPatientRepository.ts
  - src/contracts/doctorClinicalV3.contract.ts
  - src/core/ui/index.ts
---

# 11: Chặng 2 — Hiển thị BHYT phía Bác sĩ (+ sửa 2 test fail thuộc màn hình này)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `07`, `08`, `09`, `10`, `13` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w3-doctor-bhyt` tách từ `feat/sync-team-api-170`** *(chỉ chạy sau khi `#06` đã merge)*.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `11` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hiển thị rõ **số thẻ BHYT và hạn sử dụng BHYT** (từ `healthInsuranceNumber`, `healthInsuranceValidUntil` của `doctorPatientRepository`) trên toàn bộ điểm chạm hành chính của Bác sĩ, đồng thời xử lý dứt điểm 2 test suites đang fail thuộc đúng 2 màn hình này sau Wave 2.
- **Yêu cầu gốc từ backlog:** Hiển thị BHYT phía Bác sĩ + dọn 2 suite test fail chồng lấn với `#13` (`DoctorPatientRecordsScreen.test.tsx`, `DoctorPreExamSummaryScreen.test.tsx`).

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - `doctorPatientRepository.ts` (đã cập nhật ở `#06`) đã expose `getDoctorPatientDetail(patientId)` kèm `healthInsuranceNumber`, `healthInsuranceValidUntil` (alias `healthInsuranceValidate`).
  - `DoctorPatientsListScreen`, `DoctorPatientRecordsScreen`, `PatientStrip` và `DoctorPreExamSummaryScreen` chưa hiển thị badge/thông tin BHYT.
  - `DoctorPatientRecordsScreen.test.tsx` (timeout 5000ms khi chạy song song) và `DoctorPreExamSummaryScreen.test.tsx` (không tìm thấy `pre-exam-metric-uct` sau khi `examRepository` nối `/api/v1/proms`) đang fail sau cổng kiểm chứng Wave 2.
- **Mục tiêu (To-Be):**
  - `DoctorPatientsListScreen`: hiển thị tag gọn `BHYT: <số>` nếu bệnh nhân có `healthInsuranceNumber`.
  - `DoctorPatientRecordsScreen`: hiển thị dòng/card **Số thẻ BHYT** + **Hạn BHYT** (`DD/MM/YYYY`), cảnh báo nhẹ nếu thẻ đã hết hạn hoặc thiếu (`Chưa cập nhật BHYT`).
  - `PatientStrip`: hỗ trợ prop tùy chọn `healthInsuranceNumber?: string | null` và `healthInsuranceValidUntil?: string | null` để các màn lâm sàng hiển thị gọn khi truyền vào (không phá caller cũ).
  - `DoctorPreExamSummaryScreen`: hiển thị tóm tắt BHYT ở phần thông tin bệnh nhân (lấy từ `getDoctorPatientDetail` nếu có `patientId`).
  - Sửa dứt điểm nguyên nhân fail của `DoctorPatientRecordsScreen.test.tsx` và `DoctorPreExamSummaryScreen.test.tsx`.
- **Edge cases & Xử lý lỗi:**
  - Nếu `healthInsuranceNumber` rỗng/null → hiển thị "Chưa có BHYT", không render chuỗi `null`/`undefined`.
  - Nếu `healthInsuranceValidUntil` < ngày hiện tại → hiển thị nhãn trạng thái "Hết hạn".

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn | Vai trò / Symbol chính | Quyền thao tác | Ghi chú |
| :--- | :--- | :--- | :--- |
| `src/features/doctor/patients/screens/DoctorPatientsListScreen.tsx` | `DoctorPatientsListScreen` | Sửa | Thêm tag gọn BHYT trên item bệnh nhân |
| `src/features/doctor/patients/screens/DoctorPatientRecordsScreen.tsx` | `DoctorPatientRecordsScreen` | Sửa | Card hành chính gồm BHYT & hạn dùng |
| `src/features/doctor-clinical/components/PatientStrip.tsx` | `PatientStrip`, `PatientStripProps` | Sửa | Prop optional `healthInsuranceNumber` / `healthInsuranceValidUntil` |
| `src/features/doctor-clinical/screens/DoctorPreExamSummaryScreen.tsx` | `DoctorPreExamSummaryScreen` | Sửa | Hiển thị BHYT trong summary |
| `__tests__/features/doctor/patients/DoctorPatientRecordsScreen.test.tsx` | Test màn hồ sơ bệnh nhân | Test (sửa) | Fix fail sau W2 + assert hiển thị BHYT |
| `__tests__/features/doctor-clinical/DoctorPreExamSummaryScreen.test.tsx` | Test màn tổng hợp trước khám | Test (sửa) | Fix `pre-exam-metric-uct` + assert BHYT |

- **State / Type / API / Event contract:** Prop mới trên `PatientStripProps` đều là optional để không ảnh hưởng caller ngoài `files_owned`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trên `feat/sync-team-api-170` (`5f975f5`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./06-sync-doctor-patients-clinical-proms-activity.md](./06-sync-doctor-patients-clinical-proms-activity.md) — `getDoctorPatientDetail(patientId)` với `healthInsuranceNumber`, `healthInsuranceValidUntil`.
- **Bàn giao cho `blocks`:** [./12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md).
- **Lưu ý chồng lấn (Overlap):** Độc quyền 2 test file `DoctorPatientRecordsScreen.test.tsx` và `DoctorPreExamSummaryScreen.test.tsx`; `#13` giữ 13 test suite còn lại (0 overlap).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `doctorPatientRepository.ts` (đã chốt ở `#06`).
- Không chạm 13 test suite thuộc `#13`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorPatientsListScreen`, `DoctorPatientRecordsScreen`, `PatientStrip` và `DoctorPreExamSummaryScreen` hiển thị đúng BHYT (kèm fallback khi trống / hết hạn).
- [ ] Cả 2 suite `DoctorPatientRecordsScreen.test.tsx` và `DoctorPreExamSummaryScreen.test.tsx` PASS ổn định.
- [ ] `npm run typecheck` pass (`0` errors).

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor/patients/DoctorPatientRecordsScreen.test.tsx __tests__/features/doctor-clinical/DoctorPreExamSummaryScreen.test.tsx --forceExit

# Typecheck
npm run typecheck
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra card bệnh nhân có BHYT còn hạn, hết hạn và chưa có BHYT.

## 7. Điểm mở đầu cho `combo-adjust`

- Xem log fail của `DoctorPreExamSummaryScreen.test.tsx` (`pre-exam-metric-uct` không tìm thấy do hydration `getExamProms` trong test mock) để sửa đúng gốc.
