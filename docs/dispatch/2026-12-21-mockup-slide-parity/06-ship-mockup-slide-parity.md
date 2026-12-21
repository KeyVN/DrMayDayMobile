---
id: '06'
title: 'Chốt nhánh tích hợp feat/sync-team-api-170: Review diff Đợt 3, Full Gate & combo-ship (Phương án C)'
type: task-brief
wave: 3
size: S
status: pending
primary_skill: combo-ship
supporting_skill: none
suggested_branch: feat/sync-team-api-170
blocked_by:
  - ./01-prelogin-red-alert-and-first-aid.md
  - ./03-previsit-b9-side-effect-chips-and-b10-gallery.md
  - ./04-section-map-a1-chips-and-step2-visual-cards.md
  - ./05-aas7-three-shift-time-presets.md
blocks: []
files_owned: []
files_additive_hub: []
files_readonly:
  - docs/dispatch/2026-12-21-mockup-slide-parity/00-INDEX.md
  - src/core/navigation/routeTypes.ts
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/medical-record/screens/PreVisitReportScreen.tsx
  - src/features/uas7/screens/Aas7DiaryScreen.tsx
  - jest.config.js
---

# 06: Chốt nhánh tích hợp feat/sync-team-api-170: Review diff Đợt 3, Full Gate & combo-ship (Phương án C)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-ship`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc **trực tiếp trên nhánh `feat/sync-team-api-170`** (không tách nhánh mới), chỉ chạy sau khi toàn bộ Wave 1 (`01`, `02`, `03`, `05`) và Wave 2 (`04`) đã merge xanh vào `feat/sync-team-api-170` và dọn sạch toàn bộ worktree.
> 3. **Ràng buộc phạm vi:** Ưu tiên chỉ review và kiểm chứng; nếu phát hiện lỗi/tồn đọng khi review `git diff 5a7e3ea..HEAD`, vá gọn trực tiếp trên `feat/sync-team-api-170` kèm test kiểm chứng và tuyệt đối không stage 4 mục báo cáo kỹ thuật untracked (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`).
> 4. Khi hoàn tất, đánh dấu `[x]` mục `06` và đồng bộ `status: done` trong [00-INDEX.md](./00-INDEX.md) cùng các brief, chốt theo **Phương án C** (push sao lưu lên `origin/feat/sync-team-api-170`, **không mở PR và không chạm `main`**).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn tất review chất lượng, bảo mật và hồi quy cho toàn bộ **Đợt 3 — Mockup Slide Parity** (`git diff 5a7e3ea..HEAD`), xác minh Full Gate xanh 100% (`coverageThreshold >= 80%`) và chốt mốc trên `origin/feat/sync-team-api-170` theo Phương án C.
- **Yêu cầu gốc từ backlog:** Review sâu `git diff 5a7e3ea..HEAD`, kiểm tra 0 hồi quy `DoctorCreateMedicalRecord` & `patientFlow.test.tsx`, full gate `typecheck` + `lint` + `test:ci -- --coverage`, và chốt Phương án C giữ nguyên `main` nối Railway.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Toàn bộ 5 đầu việc parity (`#01`–`#05`) đã được tích hợp qua Wave 1–2 vào `feat/sync-team-api-170` kể từ mốc chốt Đợt 2 (`5a7e3ea`).
- **Mục tiêu (To-Be):**
  - Chạy review sâu trên `git diff 5a7e3ea..HEAD` (không lặp Đợt 1 & Đợt 2):
    - Kiểm tra `pendingRedAlertStore.ts` chỉ dùng `drmayday-medical-cache`, auto-attach best-effort không chặn login/signup, và mở bản đồ 0.3 qua `safeMapUrl.ts`.
    - Kiểm tra `chronicBTemplateFallback.ts` đủ 10 đề mục Slide 10–14 (`matrix_cards` B.3c, `medication_list` B.6, 7 mục B.7 + Viêm nhiễm mạn tính) và `screeningPrefillMapper.ts` giữ bất biến `initialDraft > prefillAnswers`.
    - Kiểm tra `PreVisitReportScreen` (B.9 + B.10 timeline ảnh), `SectionMapSheet` + A.1 chips + Bước 2 thẻ trực quan, và `Aas7DiaryScreen` 3 ca giờ.
    - Xác nhận 0 hồi quy `DoctorCreateMedicalRecordScreen` & `patientFlow.test.tsx`, 0 lỗi/warning mới ESLint `no-inline-styles`.
  - Chạy full gate: `npm run typecheck`, `npm run lint`, `npm run test:ci -- --coverage` (`>= 80%`).
  - Chốt theo **Phương án C**: tích `[x]` `#06`, đồng bộ `status: done`, commit chọn lọc (`git add -f docs/dispatch/2026-12-21-mockup-slide-parity/`) và push `origin/feat/sync-team-api-170`, không tạo PR và không chạm `main`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                  | Vai trò / Symbol chính            | Quyền thao tác                      | Ghi chú              |
| :--------------------------------------------------------- | :-------------------------------- | :---------------------------------- | :------------------- |
| `docs/dispatch/2026-12-21-mockup-slide-parity/00-INDEX.md` | Chỉ mục tổng đợt 3                | Chỉ đọc _(tích `[x]` sau khi chốt)_ | Đối chiếu đủ 6/6 mục |
| `jest.config.js`                                           | Ngưỡng `coverageThreshold >= 80%` | Chỉ đọc                             | Cổng bắt buộc pass   |

- **State / Type / API / Event contract:** Không thay đổi contract mới (trừ vá bug phát hiện khi review).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004, ADR-0005, `jest.config.js`.
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-21`; đối chiếu `git diff 5a7e3ea..HEAD` trực tiếp sau khi Wave 2 (`04`) merge.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-prelogin-red-alert-and-first-aid.md](./01-prelogin-red-alert-and-first-aid.md), [./03-previsit-b9-side-effect-chips-and-b10-gallery.md](./03-previsit-b9-side-effect-chips-and-b10-gallery.md), [./04-section-map-a1-chips-and-step2-visual-cards.md](./04-section-map-a1-chips-and-step2-visual-cards.md), [./05-aas7-three-shift-time-presets.md](./05-aas7-three-shift-time-presets.md) (và bắc cầu `02` qua `04`).
- **Bàn giao cho `blocks`:** Không có.
- **Lưu ý chồng lấn (Overlap):** Đứng một mình ở Wave 3.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không phát triển thêm tính năng ngoài 5 đầu việc Đợt 3.
- Không mở PR hay chạm `main` nối Railway; không stage 4 mục báo cáo kỹ thuật untracked.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Review diff `git diff 5a7e3ea..HEAD` hoàn tất, 0 Blocker / Important còn tồn đọng.
- [ ] `npm run typecheck`, `npm run lint` đạt `0` errors; `npm run test:ci -- --coverage` pass 100% suites và đạt toàn bộ `coverageThreshold >= 80%`.
- [ ] Chốt Phương án C (tích `[x]` `#06`, `status: done`, push `origin/feat/sync-team-api-170`), giữ nguyên 4 mục báo cáo kỹ thuật untracked.

```bash
# Kiểm tra phạm vi diff Đợt 3
git diff --stat 5a7e3ea..HEAD

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra `git status --short` sạch phần tracked sau khi chốt.

## 7. Điểm mở đầu cho `combo-ship`

- Tập trung rà bảo mật `pendingRedAlertStore.ts` + `useAuthActions.ts` (không chặn login khi attach fail, không rò rỉ dữ liệu vào `drmayday-preferences`) và tương thích ngược của `DynamicFormWizard.tsx` / `chronicBTemplateFallback.ts`.
