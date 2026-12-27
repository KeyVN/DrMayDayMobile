---
id: '08'
title: 'Full Gate, Visual Diff QA 1:1 Android Emulator & Ship PR tổng vào feat/sync-team-api-170'
type: task-brief
wave: 4
size: M
status: pending
primary_skill: combo-ship
supporting_skill: verification-before-completion
suggested_branch: feat/patient-ui-slide-exact
blocked_by:
  - ./02-slide1-3-welcome-red-alert-step0.md
  - ./03-slide4-5-identity-his-step1-classify-step2.md
  - ./04-slide6-photo-compare-allergy-risk-step3.md
  - ./05-slide15-16-previsit-b9-b10-uas7-aas7.md
  - ./06-slide7-8-acute-branch-a0-amap-a1-a9.md
  - ./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md
blocks: []
files_owned: []
files_additive_hub: []
files_readonly:
  - src/features/patient-screening/ui/index.ts
  - src/core/navigation/PatientTabs.tsx
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
  - src/features/auth/navigation/AuthNavigator.tsx
  - scripts/e2e-android-emulator.mjs
  - jest.config.js
---

# 08: Full Gate, Visual Diff QA 1:1 Android Emulator & Ship PR tổng vào `feat/sync-team-api-170`

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-ship` kết hợp `verification-before-completion`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc **trực tiếp trên nhánh `feat/patient-ui-slide-exact`** (không tách nhánh mới), đối chiếu `git diff feat/sync-team-api-170..HEAD` để mở 1 PR tổng vào `feat/sync-team-api-170`.
> 3. **Ràng buộc phạm vi:** Bắt buộc xác nhận `0` file thay đổi trong `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`, `0` commit chứa `qa-screenshots/`. Nếu Visual Diff QA 1:1 phát hiện sai lệch giao diện phía Bệnh nhân, vá triệt để ngay trên nhánh tích hợp và tái chạy toàn bộ full gate.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `08` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact`** trước khi chốt PR tổng.

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xác minh toàn bộ đợt tái thiết kế 1:1 phía Bệnh nhân đạt 100% chất lượng kỹ thuật (`typecheck`, `lint`, `test:ci -- --coverage >= 80%`) và độ khớp trực quan 1:1 trên Android Emulator so với toàn bộ 17 slides trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx`, sau đó soạn và mở PR tổng vào `feat/sync-team-api-170`.
- **Yêu cầu gốc từ backlog:** Wave 4 `#08` — `combo-ship` + Visual Diff QA 1:1 trên Android Emulator.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Toàn bộ nhánh `#01`..`#07` đã được merge `--no-ff` vào `feat/patient-ui-slide-exact`.
- **Mục tiêu (To-Be):**
  - Review toàn bộ `git diff feat/sync-team-api-170..HEAD` theo đúng quy trình `combo-ship` (kèm `differential-review` nếu chạm logic nhạy cảm như Bước 0, `his_code`, MMKV).
  - Xác nhận **0 file** thay đổi trong `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`; không có warning `no-inline-styles` mới; `qa-screenshots/` nằm ngoài git.
  - Chụp lại toàn bộ màn hình Bệnh nhân trên Android Emulator (lưu vào `qa-screenshots/2026-12-27-patient-ui-slide-exact/` ngoài git): Welcome, `0.1`, `0.2`, `0.3`, `1.1–1.2` (Signup + Profile PATIENT), `2.1`, `2.2`, `2.3`, `3.1`, `3.2`, `3.3`, `A.0`, `A.map`, `A.1`, `A.2`, `A.3`, `A.6`, `B.1` phân nhóm, `B.map`, `B.1–B.8`, `B.9a`, `B.9b`, `B.10`, `PL-A UAS7`, `PL-B AAS7`.
  - **Visual Diff QA 1:1 qua subagent (tuân thủ vệ sinh context):** Giao subagent mở đối chiếu từng ảnh chụp với đúng slide tương ứng trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` (`ContentLayers: ["page_image"], MediaResolution: "high"`) và **trả về báo cáo dạng text** liệt kê mọi sai lệch về màu sắc, bố cục, typography (`Be Vietnam Pro`), bo góc, icon thừa, shadow thừa, clipping/overflow.
  - Vá mọi sai lệch thực chất, chụp lại màn bị sửa xác nhận sạch, chạy lại Full Gate rồi chuẩn bị PR tổng nhắm vào `feat/sync-team-api-170`.
- **Edge cases & Xử lý lỗi:**
  - Nếu Emulator chưa chạy hoặc gặp lỗi mạng tới API thật `http://160.191.46.107:8090`, báo rõ nguyên nhân và sử dụng kịch bản E2E sẵn có (`scripts/e2e-android-emulator.mjs`) hoặc mock mode chỉ để chụp UI (không commit bật mock vào code).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                           | Vai trò / Symbol chính      | Quyền thao tác | Ghi chú                                     |
| :------------------------------------------------------------------ | :-------------------------- | :------------- | :------------------------------------------ |
| `src/features/patient-screening/ui/index.ts`                        | Public API Slide 17         | Chỉ đọc        | Kiểm tra export sạch                        |
| `src/core/navigation/PatientTabs.tsx`                               | Minimal Chrome tabs         | Chỉ đọc        | Kiểm chứng ẩn tab bar trong luồng từng bước |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx` | Stack Bệnh án               | Chỉ đọc        | Kiểm chứng ẩn header nặng                   |
| `src/features/auth/navigation/AuthNavigator.tsx`                    | Stack Auth                  | Chỉ đọc        | Kiểm chứng điểm vào `Welcome`               |
| `scripts/e2e-android-emulator.mjs`                                  | Script E2E Android Emulator | Chỉ đọc        | Tham khảo tự động hóa chụp màn              |
| `jest.config.js`                                                    | Ngưỡng coverage             | Chỉ đọc        | Kiểm chứng `>= 80%`                         |

- **State / Type / API / Event contract:** Không đổi contract ngoài; xác nhận `git diff` không phá hợp đồng `http://160.191.46.107:8090`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `jest.config.js`, ADR-0004, ADR-0005.
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-27; đối chiếu `git diff feat/sync-team-api-170..HEAD` sau khi Wave 1–3 đã merge đầy đủ.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./02-slide1-3-welcome-red-alert-step0.md](./02-slide1-3-welcome-red-alert-step0.md)
  - [./03-slide4-5-identity-his-step1-classify-step2.md](./03-slide4-5-identity-his-step1-classify-step2.md)
  - [./04-slide6-photo-compare-allergy-risk-step3.md](./04-slide6-photo-compare-allergy-risk-step3.md)
  - [./05-slide15-16-previsit-b9-b10-uas7-aas7.md](./05-slide15-16-previsit-b9-b10-uas7-aas7.md)
  - [./06-slide7-8-acute-branch-a0-amap-a1-a9.md](./06-slide7-8-acute-branch-a0-amap-a1-a9.md)
  - [./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md](./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md)
- **Bàn giao cho `blocks`:** Không có (Wave cuối).
- **Lưu ý chồng lấn (Overlap):** Đứng một mình ở Wave 4.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không merge vào `main` (PR tổng nhắm vào `feat/sync-team-api-170`).
- Không commit `qa-screenshots/` hay `docs/dispatch/`.
- Không refactor phía Bác sĩ.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `git diff --name-only feat/sync-team-api-170..HEAD` có **0** file trong `src/features/doctor/`, `src/features/doctor-clinical/`, `src/features/clinical/` và **0** file trong `qa-screenshots/`.
- [ ] `npm run typecheck`, `npm run lint` (`0` errors, `0` new `no-inline-styles` warnings), `npm run test:ci -- --coverage` (`>= 80%` toàn bộ chỉ số) pass xanh 100%.
- [ ] Subagent Visual Diff QA 1:1 xác nhận toàn bộ màn hình Bệnh nhân khớp Slide 1–17 (nền `#FFFFFF`, 3 tông Đỏ / Teal / Đen mực `#16211F`, 0 shadow thẻ nội bộ, 0 icon trang trí trong thẻ chọn, không overflow/clipping).
- [ ] Đã soạn sẵn nội dung PR tổng nhắm vào `feat/sync-team-api-170` kèm bảng tóm tắt diff & bằng chứng test/QA.

```bash
# Kiểm tra vùng cấm và diff tổng
git diff --stat feat/sync-team-api-170..HEAD
git diff --name-only feat/sync-team-api-170..HEAD

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage

# Chụp & kiểm tra E2E trên Android Emulator (lưu ảnh ngoài git trong qa-screenshots/)
npm run test:e2e:android
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Visual Diff QA 1:1 bằng subagent đối chiếu ảnh chụp Android Emulator với 17 trang slide trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx`.

## 7. Điểm mở đầu cho `combo-ship`

- Khởi chạy kiểm tra vùng cấm (`doctor`, `doctor-clinical`, `clinical`) và `git status` trước khi vào review sâu.
- Chú ý kiểm tra đặc biệt 2 màn dùng chung vai trò (`DynamicFormWizard` ở `DOCTOR` và `ProfileScreen` ở `DOCTOR`) còn nguyên vẹn 100%.
