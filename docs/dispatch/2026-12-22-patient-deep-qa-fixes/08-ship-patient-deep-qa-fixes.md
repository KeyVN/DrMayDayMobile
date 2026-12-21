---
id: '08'
title: 'Chốt tích hợp combo-ship & Re-verify 20/20 Android Emulator (cụm #06)'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-ship
supporting_skill: verification-before-completion
suggested_branch: feat/sync-team-api-170
blocked_by:
  - ./02-medical-record-prescription-lab-previsit.md
  - ./03-photo-screening-and-lesion-3tier.md
  - ./04-form-safety-a3-and-screening-ui.md
  - ./05-auth-recovery-logout-login-signup.md
  - ./06-profile-avatar-and-address-mapper.md
  - ./07-notifications-deeplink-and-uas7-aas7.md
blocks: []
files_owned: []
files_additive_hub: []
files_readonly:
  - __tests__/integration/patientFlow.test.tsx
  - src/contracts/api.contract.ts
  - src/contracts/auth.contract.ts
  - src/contracts/medicalRecord.contract.ts
  - src/contracts/profile.contract.ts
---

# 08: Chốt tích hợp combo-ship & Re-verify 20/20 Android Emulator (cụm #06)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-ship` kết hợp `verification-before-completion`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 3 chạy `combo-ship` trên `integration-branch` — làm việc **trực tiếp trên nhánh `feat/sync-team-api-170`** (không tách nhánh mới), đối chiếu `git diff b55e8a4..HEAD` (và tham chiếu `main` chỉ đọc để chuẩn bị PR tổng vào `main`, tuyệt đối không merge/push `main`).
> 3. **Ràng buộc phạm vi:** `files_owned` rỗng cho pha review tổng; chỉ khi phát hiện assertion lệch copy/UI trong `__tests__/integration/patientFlow.test.tsx` (hoặc vá lỗi nhỏ phát sinh từ review) thì xác nhận với người dùng và sửa trực tiếp trên `feat/sync-team-api-170` lúc nhánh đứng 1 mình. Giữ nguyên 5 mục untracked nền (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`, `qa-screenshots/`).
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `08` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170`**.

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xác nhận toàn bộ 7 nhánh sửa lỗi (`01` Wave 1 + `02`–`07` Wave 2) tích hợp sạch trên `feat/sync-team-api-170`, đạt full gate (`typecheck`, `lint`, `test:ci -- --coverage >= 80%`) và re-verify xanh 20/20 hạng mục phía Bệnh nhân trên Android Emulator trước khi chốt nhánh/mở PR vào `main`.
- **Yêu cầu gốc từ backlog:** Cụm `#06` — Wave cuối: `combo-ship` + Full gate `typecheck` + `lint` + `test:ci -- --coverage` (`>= 80%`) và re-verify toàn bộ các hạng mục từng FAIL trên Android Emulator (Bệnh nhân tạo bệnh án mới qua `POST /api/v1/medical_records`, mở Đơn thuốc điện tử, mở Kết quả XN đủ 2 phiên khám, Upload ảnh 3 nơi, Đổi Avatar + Lưu hồ sơ, Bấm 3 loại Thông báo deep-link, Xóa đợt tổn thương còn con).

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng sau Wave 2:** 7 nhánh (`01`–`07`) đã merge `--no-ff` vào `feat/sync-team-api-170` và toàn bộ worktree `.worktrees/*` đã được dọn sạch.
- **Mục tiêu (`To-Be`):**
  - Review toàn bộ `git diff b55e8a4..HEAD` không còn lỗi regression, lộ raw JSON Zod, mã `(Mã 1005)` hay thông báo tiếng Anh mặc định trên luồng Bệnh nhân.
  - Xác nhận luồng Bác sĩ (`DoctorCreateMedicalRecordScreen`) vẫn gọi `/patients/{id}/medical-records` bình thường.
  - Chạy xanh `npm run typecheck`, `npm run lint`, `npm run test:ci -- --coverage` đạt `>= 80%` (kể cả `patientFlow.test.tsx`).
  - Re-verify 20/20 hạng mục phía Bệnh nhân trên Android Emulator, lưu bằng chứng ảnh mới nếu cần (không commit đè thư mục untracked nền).
  - Bảo toàn `main` nối Railway (chỉ mở PR / push nhánh `feat/sync-team-api-170` khi người dùng xác nhận).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                    | Vai trò / Symbol chính        | Quyền thao tác | Ghi chú                                                                   |
| :------------------------------------------- | :---------------------------- | :------------- | :------------------------------------------------------------------------ |
| `__tests__/integration/patientFlow.test.tsx` | Test tích hợp luồng Bệnh nhân | Chỉ đọc        | Đồng bộ assertion lệch copy/UI chỉ khi xác nhận phát sinh lúc chạy Wave 3 |
| `src/contracts/api.contract.ts`              | Hợp đồng API                  | Chỉ đọc        | Xác minh `git diff` không đổi                                             |
| `src/contracts/auth.contract.ts`             | Hợp đồng Auth                 | Chỉ đọc        | Xác minh `git diff` không đổi                                             |
| `src/contracts/medicalRecord.contract.ts`    | Hợp đồng Medical Record       | Chỉ đọc        | Xác minh `git diff` không đổi                                             |
| `src/contracts/profile.contract.ts`          | Hợp đồng Profile              | Chỉ đọc        | Xác minh `git diff` không đổi                                             |

- **State / Type / API / Event contract:** Không thay đổi contract ngoài; xác nhận `git diff b55e8a4..HEAD -- src/contracts/` rỗng.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/`, `jest.config.js` (`coverageThreshold >= 80%`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-22`; đối chiếu `git diff b55e8a4..HEAD` sau khi toàn bộ `01`–`07` đã merge.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [02](./02-medical-record-prescription-lab-previsit.md), [03](./03-photo-screening-and-lesion-3tier.md), [04](./04-form-safety-a3-and-screening-ui.md), [05](./05-auth-recovery-logout-login-signup.md), [06](./06-profile-avatar-and-address-mapper.md), [07](./07-notifications-deeplink-and-uas7-aas7.md) — chỉ bắt đầu khi cả 6 nhánh Wave 2 đã merge và dọn worktree.
- **Bàn giao cho `blocks`:** Không có (Wave cuối).
- **Lưu ý chồng lấn (Overlap):** Đứng một mình ở Wave 3, không chạy song song với bất kỳ worker sửa repo nào.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không merge hoặc push trực tiếp lên `main` (bảo toàn triển khai Railway).
- Không xóa hoặc commit 5 mục untracked nền (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`, `qa-screenshots/`).
- Không mở rộng refactor ngoài các lỗi review cụ thể phát sinh từ `git diff b55e8a4..HEAD`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `git diff b55e8a4..HEAD -- src/contracts/` rỗng và không có `console.log` / raw Zod JSON / `(Mã 1005)` sót lại trên luồng Bệnh nhân.
- [ ] `npm run typecheck`, `npm run lint`, và `npm run test:ci -- --coverage` (`>= 80%`) đều pass xanh.
- [ ] Re-verify Android Emulator đạt 20/20, đặc biệt 7 luồng từng FAIL:
  1. Bệnh nhân mới tạo & nộp bệnh án qua `POST /api/v1/medical_records` (`201`).
  2. Mở Đơn thuốc điện tử & xem `/stop-instructions`.
  3. Mở Kết quả XN đủ cả `exam_id=1` lẫn `exam_id=2`.
  4. Upload ảnh ở 3 nơi (Bước 3, B.10 PreVisit, LesionPhotoScreen).
  5. Đổi/xóa Avatar + Lưu nghề tự do & `street_address` trên `ProfileScreen`.
  6. Bấm 3 loại Thông báo deep-link (`general`/Đơn thuốc, `appointment`, `lab_result`).
  7. Xóa đợt tổn thương còn vị trí/ảnh con không bị khóa nhầm tab Lesion.
- [ ] Soạn mô tả PR tổng nhắm vào `main` (hoặc lưu nhánh tích hợp theo quyết định người dùng) mà không chạm `main`.

```bash
# Kiểm tra diff & phạm vi contract
git diff --stat b55e8a4..HEAD
git diff b55e8a4..HEAD -- src/contracts/

# Full gate repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage

# Re-verify Android Emulator
npm run test:e2e:android
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm chứng trực quan đủ 7 luồng FAIL cũ + toàn bộ 20 hạng mục Patient Deep QA trên Android Emulator, đối chiếu screenshot không còn cắt chữ, trùng banner hay chuỗi lỗi tiếng Anh thô.

## 7. Điểm mở đầu cho `combo-ship`

- Rà xem `ponytail-debt` hoặc `differential-review` có cần chạy nhanh cho diff `b55e8a4..HEAD` hay không (đặc biệt vùng `interceptors.ts`, `errorCodes.ts`, `patientRecordRepository.ts`, `deepLinkRouter.ts`).
- Kiểm tra `git status` trước khi kết thúc để chắc chắn cả 5 mục untracked nền đều còn nguyên vẹn và không có `.worktrees/*` tồn dư.
