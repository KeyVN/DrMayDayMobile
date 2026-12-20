---
id: "10"
title: "Chặng 2 — Tự lưu nháp MMKV cho Dynamic Form Bệnh nhân"
type: task-brief
wave: 3
size: S
status: pending
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w3-form-mmkv-draft
blocked_by:
  - ./04-sync-dynamic-form-patient-records.md
blocks:
  - ./12-ship-sync-team-api-170.md
files_owned:
  - src/features/dynamic-form/storage/formDraftStore.ts
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/medical-record/screens/CreateMedicalRecordScreen.tsx
  - __tests__/features/dynamic-form/formDraftStore.test.ts
  - __tests__/features/dynamic-form/DynamicFormWizard.test.tsx
files_additive_hub: []
files_readonly:
  - src/core/storage/mmkvStorage.ts
  - src/core/session/sessionStore.ts
  - src/features/dynamic-form/hooks/useTemplateCache.ts
---

# 10: Chặng 2 — Tự lưu nháp MMKV cho Dynamic Form Bệnh nhân

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `07`, `08`, `09`, `11`, `13` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w3-form-mmkv-draft` tách từ `feat/sync-team-api-170`** *(chỉ chạy sau khi `#04` đã merge)*.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `10` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Bệnh nhân đang điền biểu mẫu bệnh án dài nếu thoát màn hoặc mất kết nối đột ngột vẫn tự động khôi phục được bản nháp đã lưu cục bộ trên MMKV, và tự động xóa nháp sau khi nộp thành công.
- **Yêu cầu gốc từ backlog:** Tự lưu nháp MMKV cho Dynamic Form Bệnh nhân.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `DynamicFormWizard.tsx` đã có callback `onDraftChange`, nhưng chưa lưu bền vững xuống `getMedicalMmkv()` và `CreateMedicalRecordScreen.tsx` chưa khôi phục hay xóa nháp khi submit xong.
- **Mục tiêu (To-Be):**
  - Tạo `src/features/dynamic-form/storage/formDraftStore.ts` sử dụng `getMedicalMmkv()` (nên được xóa sạch tự động khi logout theo ADR-0004):
    - Key theo `templateId` + `userId` (`patient-form-draft:{userId}:{templateId}`).
    - Hàm: `saveFormDraft`, `loadFormDraft`, `clearFormDraft`, `clearAllFormDrafts`.
    - Lưu `{ answers, currentStep, updatedAt }`, xử lý JSON hỏng an toàn (tự xóa key corrupt và trả `null`).
  - Trong `DynamicFormWizard.tsx`: hỗ trợ debounce autosave (mặc định 400ms) và hiển thị nhãn nhỏ "Đã lưu nháp HH:mm" khi có bản nháp; hỗ trợ prop `initialDraft` / `draftStorageKey` tùy chọn (giữ tương thích ngược 100% với caller Bác sĩ).
  - Trong `CreateMedicalRecordScreen.tsx`: nạp nháp từ `formDraftStore` khi mở màn (kèm nút "Xóa nháp làm lại"), tự lưu qua `formDraftStore` khi thay đổi, và gọi `clearFormDraft` ngay khi nộp hồ sơ thành công.
- **Edge cases & Xử lý lỗi:**
  - Nếu JSON trong MMKV bị hỏng/sai version → trả `null` và xóa key, không crash màn.
  - Cô lập key theo `userId` để tránh lộ dữ liệu giữa 2 tài khoản trên cùng thiết bị.
  - Không làm ảnh hưởng hành vi của `DoctorCreateMedicalRecordScreen` (chỉ bật autosave khi truyền prop hoặc tại `CreateMedicalRecordScreen`).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn | Vai trò / Symbol chính | Quyền thao tác | Ghi chú |
| :--- | :--- | :--- | :--- |
| `src/features/dynamic-form/storage/formDraftStore.ts` | `saveFormDraft`, `loadFormDraft`, `clearFormDraft`, `clearAllFormDrafts` | Tạo mới | Dùng `getMedicalMmkv()` |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx` | `DynamicFormWizard` | Sửa | Thêm indicator "Đã lưu nháp" & prop optional `draftUpdatedAt` / `onClearDraft` |
| `src/features/medical-record/screens/CreateMedicalRecordScreen.tsx` | `CreateMedicalRecordScreen` | Sửa | Nối autosave, restore và clear khi submit xong |
| `__tests__/features/dynamic-form/formDraftStore.test.ts` | Unit tests store MMKV | Tạo mới | Verify save/load/corrupt/clear |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx` | Component tests wizard | Test (sửa) | Verify indicator & tương thích ngược |

- **State / Type / API / Event contract:** `FormDraftRecord = { templateId: string; userId: string; answers: Record<string, AnswerDraftValue>; updatedAt: string }`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0004).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trên `feat/sync-team-api-170` (`5f975f5`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./04-sync-dynamic-form-patient-records.md](./04-sync-dynamic-form-patient-records.md) — cấu trúc payload answers của Dynamic Form.
- **Bàn giao cho `blocks`:** [./12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md).
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt hoàn toàn với toàn bộ Wave 3.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `templateRepository.ts` hoặc `patientRecordRepository.ts`.
- Không sửa `DoctorCreateMedicalRecordScreen.tsx`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Lưu, khôi phục, xóa nháp và cách ly theo `userId` + `templateId` hoạt động đúng trong `formDraftStore`.
- [ ] `CreateMedicalRecordScreen` tự lưu nháp khi điền, khôi phục khi mở lại và xóa nháp sau khi nộp thành công.
- [ ] Toàn bộ test mới/liên quan và `tsc --noEmit` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/formDraftStore.test.ts __tests__/features/dynamic-form/DynamicFormWizard.test.tsx --forceExit

# Typecheck
npm run typecheck
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Điền dở form, kill/back màn, mở lại xác nhận dữ liệu khôi phục.

## 7. Điểm mở đầu cho `combo-adjust`

- Tham khảo pattern lưu/đọc/cleanup JSON của `src/features/dynamic-form/hooks/useTemplateCache.ts` để giữ cùng quy ước MMKV.
