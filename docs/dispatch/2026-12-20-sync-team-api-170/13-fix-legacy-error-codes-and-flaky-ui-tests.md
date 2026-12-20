---
id: "13"
title: "Chặng 2 — Sửa 13 suite test fail còn lại sau Chặng 1 (3 mã lỗi cũ + 10 UI timeout/hydration)"
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: fix/sync-w3-legacy-tests-and-timeouts
blocked_by:
  - ./01-core-error-codes-refresh-cleartext.md
  - ./02-sync-auth-profile-avatar-notifications.md
  - ./03-sync-media-attachments-lesion.md
  - ./04-sync-dynamic-form-patient-records.md
  - ./05-sync-uas7-scores-cycles.md
  - ./06-sync-doctor-patients-clinical-proms-activity.md
blocks:
  - ./12-ship-sync-team-api-170.md
files_owned:
  - __tests__/core/ui/DatePickerField.test.tsx
  - __tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx
  - __tests__/features/doctor/cases/DoctorPendingQueueScreen.test.tsx
  - __tests__/features/doctor-clinical/clinicalDraftSyncEngine.test.ts
  - __tests__/features/doctor-clinical/DoctorAngioedemaScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorClinicalRecordHubScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorDiagnosisScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorHistoryScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorPhysicalExamScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorTreatmentScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorWhealScreen.test.tsx
  - __tests__/integration/doctorFlow.test.tsx
  - __tests__/integration/patientFlow.test.tsx
files_additive_hub: []
files_readonly:
  - src/contracts/api.contract.ts
  - src/core/api/errorCodes.ts
  - src/features/doctor-clinical/api/examRepository.ts
  - src/features/uas7/api/uas7Repository.ts
---

# 13: Chặng 2 — Sửa 13 suite test fail còn lại sau Chặng 1 (3 mã lỗi cũ + 10 UI timeout/hydration)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `07`, `08`, `09`, `10`, `11` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `fix/sync-w3-legacy-tests-and-timeouts` tách từ `feat/sync-team-api-170`** *(chỉ chạy sau khi `#01`–`#06` đã merge)*.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng 13 file test đã liệt kê trong `files_owned`. Tuyệt đối không sửa mã nguồn sản phẩm trong `src/` hoặc 2 file test thuộc `#11` (`DoctorPatientRecordsScreen.test.tsx`, `DoctorPreExamSummaryScreen.test.tsx`). Nếu phát hiện bug thật trong `src/`, dừng báo người dùng.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `13` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Đưa toàn bộ 13 suite test còn fail ngoài `files_owned` của Wave 1–2 về **PASS 100% ổn định**, để `#12 combo-ship` ở Wave 4 chỉ tập trung review diff và chạy cổng regression cuối.
- **Yêu cầu gốc từ backlog:** Xử lý 15 suite test đang fail sau Chặng 1 (đã tách 2 suite của `#11` sang `#11`, giữ 13 suite rời nhau hoàn toàn tại `#13`).

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is) — Kết quả cổng kiểm chứng Wave 2 (`feat/sync-team-api-170` @ `5f975f5`):**
  - **3 suite assertion mã lỗi cũ:**
    - `__tests__/features/doctor-clinical/clinicalDraftSyncEngine.test.ts`: expect `'1002'` nhưng nhận `'1001'` (validation error theo bảng 13 mã mới).
    - `__tests__/integration/patientFlow.test.tsx`: expect `'1010'` nhưng nhận `'1005'` (conflict trùng điểm UAS7).
    - `__tests__/integration/doctorFlow.test.tsx`: expect `'9998'` nhưng nhận `'1002'` (401 token hết hạn).
  - **10 suite UI screen bị timeout 5000ms khi chạy song song hoặc lệch hydration mock `getExamProms`:**
    - `__tests__/core/ui/DatePickerField.test.tsx`
    - `__tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx`
    - `__tests__/features/doctor/cases/DoctorPendingQueueScreen.test.tsx`
    - `__tests__/features/doctor-clinical/DoctorAngioedemaScreen.test.tsx`
    - `__tests__/features/doctor-clinical/DoctorClinicalRecordHubScreen.test.tsx`
    - `__tests__/features/doctor-clinical/DoctorDiagnosisScreen.test.tsx`
    - `__tests__/features/doctor-clinical/DoctorHistoryScreen.test.tsx`
    - `__tests__/features/doctor-clinical/DoctorPhysicalExamScreen.test.tsx`
    - `__tests__/features/doctor-clinical/DoctorTreatmentScreen.test.tsx`
    - `__tests__/features/doctor-clinical/DoctorWhealScreen.test.tsx`
- **Mục tiêu (To-Be):**
  - Cập nhật đúng 3 assertion mã lỗi sang chuẩn `1000–1012` mới.
  - Bổ sung `waitFor`/flush `act()`/mock `getExamProms` sạch (hoặc tăng timeout cục bộ cho đúng test render nặng nếu cần sau khi đã kiểm nguyên nhân) để cả 13/13 suite PASS ổn định khi chạy chung.
- **Edge cases & Xử lý lỗi:**
  - Tuyệt đối không xóa test, không dùng `.skip`, không nới lỏng assertion chức năng.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn | Vai trò / Symbol chính | Quyền thao tác | Ghi chú |
| :--- | :--- | :--- | :--- |
| `__tests__/features/doctor-clinical/clinicalDraftSyncEngine.test.ts` | PROMs validation test | Test (sửa) | `1002` → `1001` |
| `__tests__/integration/patientFlow.test.tsx` | Patient E2E integration | Test (sửa) | `1010` → `1005` |
| `__tests__/integration/doctorFlow.test.tsx` | Doctor E2E integration | Test (sửa) | `9998` → `1002` |
| `__tests__/core/ui/DatePickerField.test.tsx` | DatePickerField UI test | Test (sửa) | Ổn định timeout/act |
| `__tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx`, `DoctorPendingQueueScreen.test.tsx` | Doctor cases UI tests | Test (sửa) | Ổn định mock/timeout |
| `__tests__/features/doctor-clinical/{DoctorAngioedema,DoctorClinicalRecordHub,DoctorDiagnosis,DoctorHistory,DoctorPhysicalExam,DoctorTreatment,DoctorWheal}Screen.test.tsx` | 7 Doctor Clinical V3 UI tests | Test (sửa) | Đồng bộ mock `getExamProms` & ổn định `waitFor`/`act()` |

- **State / Type / API / Event contract:** Không thay đổi contract sản phẩm.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trên `feat/sync-team-api-170` (`5f975f5`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md)–[./06-sync-doctor-patients-clinical-proms-activity.md](./06-sync-doctor-patients-clinical-proms-activity.md) (đã merge).
- **Bàn giao cho `blocks`:** [./12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md).
- **Lưu ý chồng lấn (Overlap):** Không chạm `DoctorPatientRecordsScreen.test.tsx` hay `DoctorPreExamSummaryScreen.test.tsx` (thuộc `#11`). Không chạm bất kỳ file nào trong `src/`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa mã nguồn trong `src/` (nếu lộ bug thật ở `src/`, dừng và báo `@coordinator` / người dùng).
- Không sửa 2 test file của `#11`.
- Không dùng `.skip` hay xóa test case.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] 13/13 file test trong `files_owned` PASS ổn định khi chạy cùng nhau bằng Jest.
- [ ] Không có `.skip`, `.only` hay nới lỏng assertion vô lý trong diff.
- [ ] `git diff --name-only` chỉ gồm đúng các file test trong `files_owned`.

```bash
# Test targeted cả 13 suites
npx jest __tests__/core/ui/DatePickerField.test.tsx __tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx __tests__/features/doctor/cases/DoctorPendingQueueScreen.test.tsx __tests__/features/doctor-clinical/clinicalDraftSyncEngine.test.ts __tests__/features/doctor-clinical/DoctorAngioedemaScreen.test.tsx __tests__/features/doctor-clinical/DoctorClinicalRecordHubScreen.test.tsx __tests__/features/doctor-clinical/DoctorDiagnosisScreen.test.tsx __tests__/features/doctor-clinical/DoctorHistoryScreen.test.tsx __tests__/features/doctor-clinical/DoctorPhysicalExamScreen.test.tsx __tests__/features/doctor-clinical/DoctorTreatmentScreen.test.tsx __tests__/features/doctor-clinical/DoctorWhealScreen.test.tsx __tests__/integration/doctorFlow.test.tsx __tests__/integration/patientFlow.test.tsx --forceExit
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng.

## 7. Điểm mở đầu cho `combo-adjust`

- Chạy trước 3 suite assertion mã lỗi (`clinicalDraftSyncEngine`, `patientFlow`, `doctorFlow`) để sửa nhanh, sau đó chạy 10 suite UI với `--runInBand` để phân biệt rõ lỗi thật (mock hydration) vs. lỗi CPU timeout 5000ms khi chạy song song.
