---
id: '10'
title: 'Chốt nhánh tích hợp feat/sync-team-api-170: Review diff Đợt 2, Full Gate & combo-ship'
type: task-brief
wave: 4
size: S
status: pending
primary_skill: combo-ship
supporting_skill: none
suggested_branch: feat/sync-team-api-170
blocked_by:
  - ./08-acute-organ-3tier-wizard-a1-a9.md
  - ./09-screening-prefill-and-flow-wiring.md
blocks: []
files_owned: []
files_additive_hub: []
files_readonly:
  - docs/dispatch/2026-12-20-patient-screening-phase2/00-INDEX.md
  - src/contracts/patientScreening.contract.ts
  - src/contracts/template.contract.ts
  - src/core/navigation/routeTypes.ts
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
  - jest.config.js
---

# 10: Chốt nhánh tích hợp feat/sync-team-api-170: Review diff Đợt 2, Full Gate & combo-ship

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-ship`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc **trực tiếp trên nhánh `feat/sync-team-api-170`** (không tách nhánh mới), chỉ chạy sau khi toàn bộ Wave 3 (`08`, `09`) đã merge xanh vào `feat/sync-team-api-170` và dọn sạch worktree `.worktrees/08..09`.
> 3. **Ràng buộc phạm vi:** Ưu tiên chỉ review và kiểm chứng; nếu phát hiện lỗi/tồn đọng nhỏ khi review diff Đợt 2 (`25a5973..HEAD`), vá gọn trực tiếp trên `feat/sync-team-api-170` kèm test kiểm chứng và tuyệt đối không stage 4 mục báo cáo kỹ thuật untracked (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`).
> 4. Khi hoàn tất, đánh dấu `[x]` cho mục `10` trong [00-INDEX.md](./00-INDEX.md) và cập nhật trạng thái đợt hoàn tất trên `feat/sync-team-api-170`.

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn tất kiểm duyệt chất lượng, bảo mật và hồi quy cho toàn bộ **Đợt 2 — 9 tính năng Sàng lọc Bệnh nhân** (`git diff 25a5973..HEAD`), xác minh full gate xanh 100%, và bàn giao nhánh tích hợp `feat/sync-team-api-170` theo lựa chọn chốt của người dùng (Phương án C: push sao lưu nhánh riêng `feat/sync-team-api-170` giữ nguyên `main` nối Railway, hoặc mở PR tổng vào `main`).
- **Yêu cầu gốc từ backlog:** Chốt nhánh tích hợp `feat/sync-team-api-170` sau khi hoàn tất cả 9 hạng mục Đợt 2 (Mục 4, 5, 6, 7, 8, 9, 11, 12, 13) tương thích ngược 100% với server `http://160.191.46.107:8090` và giữ nguyên `main` nối Railway.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Toàn bộ 9 tính năng Đợt 2 (`#01`–`#09`) đã được tích hợp lần lượt qua Wave 1–3 vào `feat/sync-team-api-170` kể từ mốc chốt Đợt 1 (`25a5973`).
- **Mục tiêu (To-Be):**
  - Chạy review diff tập trung trên `git diff 25a5973..HEAD` (tránh review lặp lại phần Đợt 1 đã ship ở `25a5973`), kiểm tra kỹ:
    - Bảo mật & dữ liệu nhạy cảm: `screeningDraftStore.ts` chỉ dùng MMKV mã hóa `drmayday-medical-cache` (không dùng `drmayday-preferences`), tự dọn khi logout; `safeMapUrl.ts` chỉ cho phép `https:`/`geo:`/`maps:`.
    - Tương thích ngược: template server cũ không có `condition_rules` cấp Section, không có `layout_variant`, và luồng `DoctorCreateMedicalRecordScreen` không bị hồi quy.
    - Chất lượng UI & ESLint: chuẩn Warm Paper & Ink V3, `StyleSheet.create`, 0 lỗi ESLint và không tăng warning `no-inline-styles`.
  - Chạy sanity check `git diff --stat main..HEAD` để tổng hợp đủ phạm vi nếu mở PR vào `main`.
  - Chạy full gate: `npm run typecheck`, `npm run lint`, `npm run test:ci -- --coverage` (xác nhận 100% suites pass và đạt `coverageThreshold >= 80%`).
  - Trình bày báo cáo ship và chốt theo lựa chọn người dùng: **Phương án C** (push sao lưu nhánh `feat/sync-team-api-170`, bảo toàn `main` nối Railway) hoặc mở PR vào `main`.
- **Edge cases & Xử lý lỗi:**
  - Nếu review phát hiện bug hoặc thiếu coverage trên bất kỳ file Đợt 2 nào → vá ngay trên `feat/sync-team-api-170`, chạy lại đủ 3 lệnh full gate tới khi xanh 100% trước khi chốt.
  - Tuyệt đối không chạy `git add -A` làm cuốn 4 mục báo cáo kỹ thuật untracked vào commit.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                          | Vai trò / Symbol chính            | Quyền thao tác                          | Ghi chú                     |
| :--------------------------------------------------------------------------------- | :-------------------------------- | :-------------------------------------- | :-------------------------- |
| `docs/dispatch/2026-12-20-patient-screening-phase2/00-INDEX.md`                    | Chỉ mục tổng đợt 2                | Chỉ đọc _(tích `[x]` sau khi chốt)_     | Đối chiếu đủ 10/10 mục      |
| `src/contracts/patientScreening.contract.ts`, `src/contracts/template.contract.ts` | Contracts Đợt 2                   | Chỉ đọc _(vá nếu review phát hiện lỗi)_ | Kiểm tra tương thích ngược  |
| `src/core/navigation/routeTypes.ts`, `PatientRecordNavigator.tsx`                  | 5 route mới của Đợt 2             | Chỉ đọc                                 | Kiểm tra đủ 5 màn không sót |
| `jest.config.js`                                                                   | Ngưỡng `coverageThreshold >= 80%` | Chỉ đọc                                 | Cổng bắt buộc pass          |

- **State / Type / API / Event contract:** Không thay đổi contract mới trong phiên `combo-ship` (trừ vá bug phát hiện khi review).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (MMKV mã hóa), ADR-0005 (Dynamic Form 4 tầng), `jest.config.js`.
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-21`; đối chiếu `git diff 25a5973..HEAD` trực tiếp sau khi Wave 3 (`08`, `09`) merge.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./08-acute-organ-3tier-wizard-a1-a9.md](./08-acute-organ-3tier-wizard-a1-a9.md) và [./09-screening-prefill-and-flow-wiring.md](./09-screening-prefill-and-flow-wiring.md) — toàn bộ Đợt 2 (`#01`–`#09`) đã merge xanh vào `feat/sync-team-api-170`.
- **Bàn giao cho `blocks`:** Không có — đây là bước kết thúc đợt điều phối.
- **Lưu ý chồng lấn (Overlap):** Đứng một mình ở Wave 4, không chạy song song với bất kỳ task nào khác.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không phát triển thêm tính năng mới ngoài 9 hạng mục Đợt 2.
- Không tự ý merge vào `main` hay tác động cấu hình deploy Railway nếu người dùng chọn Phương án C.
- Không stage/commit 4 mục báo cáo kỹ thuật untracked.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Review diff `git diff 25a5973..HEAD` hoàn tất, mọi phát hiện Critical/High (nếu có) đã được vá và kiểm chứng lại.
- [ ] `npm run typecheck`, `npm run lint` đạt `0` errors; `npm run test:ci -- --coverage` pass 100% suites và đạt toàn bộ `coverageThreshold >= 80%`.
- [ ] Đủ 9/9 tính năng Đợt 2 (Mục 4, 5, 6, 7, 8, 9, 11, 12, 13) được kiểm đếm và xác nhận hoạt động nhất quán.
- [ ] Chốt nhánh theo lựa chọn người dùng (Phương án C: push sao lưu `feat/sync-team-api-170` giữ nguyên `main`, hoặc tạo PR tổng vào `main`) và tích `[x]` mục `10` trong `00-INDEX.md`.

```bash
# Kiểm tra phạm vi diff Đợt 2 và tổng nhánh
git diff --stat 25a5973..HEAD
git diff --stat main..HEAD

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lại trên `git status --short` xác nhận sạch hoàn toàn phần tracked và chỉ còn đúng 4 mục báo cáo kỹ thuật untracked.

## 7. Điểm mở đầu cho `combo-ship`

- Tập trung review theo 3 trục trên `git diff 25a5973..HEAD`: (1) `patient-screening` (MMKV mã hóa, `safeMapUrl`, `riskAssessmentEngine`, `screeningPrefillMapper` ưu tiên draft > prefill), (2) `dynamic-form` (section visibility, `matrix_cards`/`medication_list`, `OrganThreeTierSection` + `A.1–A.9`), và (3) `medical-record` (luồng điều hướng `ClassifyStart` → Bước 3 → Tư vấn → `CreateMedicalRecord`, không làm vỡ `DoctorCreateMedicalRecord`).
- Khuyến nghị kiểm tra nhanh `ponytail-debt` và `insecure-defaults` cho phần mã mới Đợt 2 (đặc biệt `safeMapUrl.ts` và `screeningDraftStore.ts`).
