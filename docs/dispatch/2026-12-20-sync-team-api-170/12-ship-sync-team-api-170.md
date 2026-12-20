---
id: '12'
title: 'Chốt nhánh tích hợp feat/sync-team-api-170: Review diff, Regression Suite & combo-ship'
type: task-brief
wave: 4
size: S
status: done
primary_skill: combo-ship
supporting_skill: none
suggested_branch: feat/sync-team-api-170
blocked_by:
  - ./02-sync-auth-profile-avatar-notifications.md
  - ./03-sync-media-attachments-lesion.md
  - ./04-sync-dynamic-form-patient-records.md
  - ./05-sync-uas7-scores-cycles.md
  - ./06-sync-doctor-patients-clinical-proms-activity.md
  - ./07-triage-red-alert-screening.md
  - ./08-aas7-diary-uas7-seven-day-strip.md
  - ./09-pre-visit-report-b9-followup-display.md
  - ./10-patient-dynamic-form-mmkv-autosave.md
  - ./11-doctor-bhyt-display.md
  - ./13-fix-legacy-error-codes-and-flaky-ui-tests.md
blocks: []
files_owned: []
files_additive_hub: []
files_readonly:
  - android/app/src/main/res/xml/network_security_config.xml
  - ios/DrMayDayMobile/Info.plist
  - src/core/config/mockConfig.ts
  - src/contracts/api.contract.ts
  - src/core/api/errorCodes.ts
  - src/core/api/interceptors.ts
---

# 12: Chốt nhánh tích hợp `feat/sync-team-api-170`: Review diff, Regression Suite & `combo-ship`

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-ship`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc **trực tiếp trên nhánh `feat/sync-team-api-170`** (không tách nhánh mới), đối chiếu `git diff main..HEAD` để rà soát và soạn 1 PR tổng vào `main`.
> 3. **Ràng buộc phạm vi:** Chế độ review-only (`files_owned: []`); chỉ sửa vá khi phát hiện lỗi review và có xác nhận của người dùng. Giữ nguyên 4 mục báo cáo kỹ thuật untracked ngoài commit.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `12` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170`**.

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xác nhận toàn bộ Chặng 1 (đồng bộ 170 API chuẩn nhóm) và Chặng 2 (5 tính năng Bệnh nhân/Bác sĩ + dọn 15 test suites) trên `feat/sync-team-api-170` đạt 100% xanh `typecheck`, `lint`, `test:ci`, an toàn bảo mật cleartext và sẵn sàng mở PR tổng vào `main`.
- **Yêu cầu gốc từ backlog:** Chốt nhánh tích hợp `feat/sync-team-api-170`: Review diff, Regression Suite & `combo-ship`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Wave 1–3 đã merge đầy đủ vào `feat/sync-team-api-170`.
- **Mục tiêu (To-Be):**
  - Chạy `git diff --stat main..HEAD` kiểm tra toàn bộ phạm vi thay đổi, không có file rác, secret hay console log debug.
  - Audit cấu hình cleartext HTTP (`network_security_config.xml`, `Info.plist`, `mockConfig.ts`): đảm bảo chỉ mở ngoại lệ hẹp đúng IP `160.191.46.107`, giữ base `cleartextTrafficPermitted="false"` và `NSAllowsArbitraryLoads = false`, giữ nguyên `PRODUCTION_API_BASE_URL` cho `main` nối Railway.
  - Chạy full regression suite: `npm run typecheck`, `npm run lint`, `npm run test:ci` → **100% PASS**.
  - Kiểm tra không còn sót endpoint cũ (`/auth/signup`, `/auth/refresh`, `/image-attachments/upload`, `/device-tokens`, `/uas7/eligibility`, `/uas7/history`, `/lesions/`, `/prescriptions/stop-instructions`).
  - Soạn mô tả PR tổng vào `main` (nêu rõ lưu ý chuyển đổi `API_BASE_URL` khi merge `main` để bảo toàn môi trường Railway).
- **Edge cases & Xử lý lỗi:**
  - Nếu có test fail hoặc lỗi review nghiêm trọng → dừng, liệt kê file/dòng và đề xuất vá gọn trước khi tạo PR.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                                     | Vai trò / Symbol chính                                         | Quyền thao tác | Ghi chú                       |
| :-------------------------------------------------------------------------------------------- | :------------------------------------------------------------- | :------------- | :---------------------------- |
| `android/app/src/main/res/xml/network_security_config.xml`                                    | Cleartext config Android                                       | Chỉ đọc        | Audit chỉ mở `160.191.46.107` |
| `ios/DrMayDayMobile/Info.plist`                                                               | ATS config iOS                                                 | Chỉ đọc        | Audit chỉ mở `160.191.46.107` |
| `src/core/config/mockConfig.ts`                                                               | `API_BASE_URL`, `TEAM_API_BASE_URL`, `PRODUCTION_API_BASE_URL` | Chỉ đọc        | Audit rõ env switching        |
| `src/contracts/api.contract.ts`, `src/core/api/errorCodes.ts`, `src/core/api/interceptors.ts` | 13 mã lỗi `1000–1012` & silent refresh                         | Chỉ đọc        | Audit cuối                    |

- **State / Type / API / Event contract:** Không thay đổi contract (chế độ review & ship).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002, ADR-0004).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trên `feat/sync-team-api-170` (`5f975f5`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Toàn bộ Wave 3 ([07](./07-triage-red-alert-screening.md), [08](./08-aas7-diary-uas7-seven-day-strip.md), [09](./09-pre-visit-report-b9-followup-display.md), [10](./10-patient-dynamic-form-mmkv-autosave.md), [11](./11-doctor-bhyt-display.md), [13](./13-fix-legacy-error-codes-and-flaky-ui-tests.md)).
- **Bàn giao cho `blocks`:** Không có — kết thúc đợt dispatch.
- **Lưu ý chồng lấn (Overlap):** Đứng một mình ở Wave 4.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không tự ý merge vào `main` hoặc push lên remote nếu người dùng chưa yêu cầu.
- Không commit 4 mục báo cáo kỹ thuật untracked (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `npm run typecheck`, `npm run lint` (`0` errors) và `npm run test:ci` (**100% suites pass**).
- [ ] Audit bảo mật cleartext (`160.191.46.107` only) và rà soát 0 endpoint cũ còn sót.
- [ ] Soạn xong nội dung PR tổng từ `feat/sync-team-api-170` → `main` kèm checklist chuyển môi trường Railway vs team server.

```bash
# Audit & full verification
git diff --stat main..HEAD
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra smoke test kết nối thực tới `http://160.191.46.107:8090` trên Android/iOS trước khi merge.

## 7. Điểm mở đầu cho `combo-ship`

- Nên kết hợp `insecure-defaults` (kiểm tra cleartext/ATS/hardcoded token) và `differential-review` trên `git diff main..HEAD` để chốt PR tổng an toàn.
