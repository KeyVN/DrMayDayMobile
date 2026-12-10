---
id: '13'
title: 'Review Diff Tổng, Audit Security/Regression & Mở PR Tích hợp lên main'
type: task-brief
wave: 5
size: S
status: pending
primary_skill: combo-ship
supporting_skill: differential-review
suggested_branch: integration/v3-warm-paper-doctor-workspace
blocked_by:
  - ./12-doctor-v3-navigation-integration-regression.md
blocks: []
files_owned: []
files_additive_hub: []
files_readonly:
  - docs/dispatch/2026-12-10-v3-warm-paper-doctor-workspace/00-INDEX.md
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - docs/adr/0006-two-step-media-upload-and-ai-fallback.md
  - package.json
---

# 13: Review Diff Tổng, Audit Security/Regression & Mở PR Tích hợp lên main

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-ship` kết hợp `differential-review`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc **trực tiếp trên nhánh `integration/v3-warm-paper-doctor-workspace`** (không tách nhánh mới), đối chiếu diff với `main` để mở 1 PR tổng.
> 3. **Ràng buộc phạm vi:** Phiên này mặc định chỉ review diff tổng, chạy kiểm chứng toàn repo và soạn PR (`files_owned: []`). Nếu `combo-ship` / `differential-review` phát hiện lỗi nhỏ cần vá trước khi ship, chỉ sửa đúng file liên quan sau khi báo người dùng và chạy lại toàn bộ cổng kiểm chứng.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `13` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** (không tự ý sửa `00-INDEX.md` nếu chưa được duyệt).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Kiểm toán toàn diện bản diff tích hợp `main..HEAD` sau 4 Wave (12 task), xác minh an ninh/hồi quy toàn ứng dụng trên cả hai vai trò Bệnh nhân & Bác sĩ, và mở 1 Pull Request chuẩn sạch vào `main`.
- **Yêu cầu gốc từ backlog:** Review diff tổng của đợt Warm Paper & Ink V3 + Doctor Clinical Workspace, chạy đầy đủ test/typecheck/lint và mở PR tích hợp lên `main`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Toàn bộ 12 task (`01`–`12`) đã hoàn tất và merge tuần tự vào nhánh `integration/v3-warm-paper-doctor-workspace`.
- **Mục tiêu (To-Be):**
  1. Đối chiếu toàn bộ thay đổi qua `git diff --stat main..HEAD` và `git diff main..HEAD` trên các vùng nhạy cảm (auth, session/role isolation, offline MMKV guard, API clients, deep-link, navigators, upload ảnh).
  2. Chạy audit bổ sung bằng `differential-review` (kết hợp kiểm tra `insecure-defaults` và `ponytail-debt` nếu phát hiện dấu hiệu rủi ro):
     - Role isolation `PATIENT ↔ DOCTOR` (ADR-0003) giữ nguyên 100%, không có đường dẫn nào cho phép `PATIENT` mở màn Doctor hoặc ngược lại.
     - Offline read-only guard (ADR-0004) hoạt động nhất quán trên mọi màn Wave 2–3, bản nháp MMKV không rò dữ liệu giữa các bệnh nhân/hồ sơ khác nhau.
     - Không lộ mã PIN ký xác nhận, token JWT hay dữ liệu PII ra console log; `mockConfig.ts` chỉ bật mock khi `IS_TEST_RUNTIME`.
     - Toàn bộ tính năng và bộ test phía Bệnh nhân (`patientFlow.test.tsx`, `coreFlowsAndBenchmark.test.tsx`) giữ nguyên 100% không suy giảm.
     - Xác nhận trạng thái đồng bộ với backend `D:\DrMayDay\DrMayDayBackend` (đặc biệt nhánh chứa `@PreAuthorize` của 11 Controller lâm sàng).
  3. Chạy đầy đủ cổng kiểm chứng cuối (`npm run typecheck`, `npm run lint`, `npm run test:ci`, kiểm tra build Android/iOS nếu cần) và mở PR tích hợp lên `main`.
- **Edge cases & Xử lý lỗi:**
  - Nếu phát hiện xung đột merge tiềm ẩn với `main` hoặc test không ổn định (flaky), dừng vá sạch và chạy lại toàn bộ cổng kiểm chứng trước khi tạo PR.
  - Nếu thiếu GitHub CLI (`gh`) hoặc chưa push nhánh lên remote, xuất sẵn nội dung PR body chuẩn Markdown kèm hướng dẫn lệnh push/tạo PR để người dùng duyệt.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                             | Vai trò / Symbol chính        | Quyền thao tác | Ghi chú                                          |
| :-------------------------------------------------------------------- | :---------------------------- | :------------- | :----------------------------------------------- |
| `docs/dispatch/2026-12-10-v3-warm-paper-doctor-workspace/00-INDEX.md` | Bảng điều phối đợt V3         | Chỉ đọc        | Đối chiếu toàn bộ 12 task trước khi ship         |
| `GLOSSARY.md`                                                         | Thuật ngữ & quy ước tên miền  | Chỉ đọc        | Kiểm tra tính nhất quán domain                   |
| `docs/adr/0003-single-multi-role-app-and-core-stack.md`               | Quy chuẩn cô lập vai trò      | Chỉ đọc        | Mốc đối chiếu audit ADR-0003                     |
| `docs/adr/0004-mmkv-read-only-offline-cache.md`                       | Quy chuẩn offline cache       | Chỉ đọc        | Mốc đối chiếu audit ADR-0004                     |
| `docs/adr/0006-two-step-media-upload-and-ai-fallback.md`              | Quy chuẩn upload media 2 bước | Chỉ đọc        | Mốc đối chiếu audit upload ảnh                   |
| `package.json`                                                        | Scripts kiểm chứng chính thức | Chỉ đọc        | Nguồn chân lý cho lệnh test/typecheck/lint/build |

- **State / Type / API / Event contract:** Không thay đổi contract ở bước ship trừ khi phải vá lỗi hồi quy phát hiện khi audit.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `docs/adr/0006-two-step-media-upload-and-ai-fallback.md`.
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; chạy trực tiếp trên diff thực tế `git diff main..HEAD` sau khi [12](./12-doctor-v3-navigation-integration-regression.md) merge vào `integration/v3-warm-paper-doctor-workspace`.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — toàn bộ 16 màn hình Doctor V3 đã gắn vào Navigator và hồi quy toàn app xanh 100%.
- **Bàn giao cho `blocks`:** Không có — đây là bước cuối cùng của đợt dispatch.
- **Lưu ý chồng lấn (Overlap):** Đứng một mình ở Wave 5 trên nhánh tích hợp `integration/v3-warm-paper-doctor-workspace`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không phát triển thêm tính năng mới ngoài phạm vi 12 brief đã thống nhất.
- Không tự ý đẩy lên `main` nếu chưa có xác nhận PR từ người dùng.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `git diff main..HEAD` đã được review & audit sạch qua `combo-ship` + `differential-review`, không còn blocker an ninh/hồi quy hay mã tạm sót lại.
- [ ] `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100% trên trạng thái HEAD cuối cùng.
- [ ] Nội dung PR tổng nhắm vào `main` đầy đủ phạm vi, rủi ro, hướng dẫn kiểm thử thủ công & trạng thái đồng bộ Backend.

```bash
# Kiểm tra diff tổng và lịch sử commit
git log --oneline main..HEAD
git diff --stat main..HEAD

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Tổng hợp checklist smoke test thủ công trên Android/iOS (Login V3, luồng Bệnh nhân, luồng Bác sĩ 9 nhóm + ký PIN) vào phần Test Plan của PR.

## 7. Điểm mở đầu cho `combo-ship`

- Chạy `git diff --stat main..HEAD` và `npm run test:ci` trước khi đi sâu review từng vùng có blast radius cao (`src/core/navigation/`, `src/core/config/mockConfig.ts`, `src/features/doctor-clinical/`, `src/features/notifications/services/deepLinkRouter.ts`).
- Dùng `differential-review` kiểm tra kỹ các thay đổi ở `DoctorSignAdapter`, `DoctorTabs`, `ClinicalNavigator`, và `mockConfig.ts`.
