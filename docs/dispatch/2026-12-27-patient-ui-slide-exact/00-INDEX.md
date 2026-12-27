---
type: dispatch-index
batch: patient-ui-slide-exact
created: 2026-12-27
repo_base_branch: feat/patient-ui-slide-exact
pr_target_branch: feat/sync-team-api-170
branch_strategy: integration-branch
export_mode: full
backlog_items: 8
total_briefs: 8
exported_briefs: 8
planned_briefs: 0
waves: 4
status: ready
---

# Dispatch Index: Tái thiết kế 1:1 Giao diện phía Bệnh nhân theo 17 Slides (`Mobile_app_mockup_slide_deck-2.pptx`)

## 1. Bối cảnh & Quy chuẩn Repo

Tái thiết kế toàn bộ luồng giao diện phía Bệnh nhân giống hệt 1:1 từng màn hình điện thoại trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` (17 slides), tách trên nhánh tích hợp riêng `feat/patient-ui-slide-exact` (từ `feat/sync-team-api-170` @ `a86cb06`) để bảo toàn cả `main` nối Railway lẫn mốc `feat/sync-team-api-170`. Toàn bộ nghiệp vụ, hợp đồng API thật (`http://160.191.46.107:8090`) và giao diện phía Bác sĩ được bảo toàn 100%.

- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0004 MMKV mã hóa `drmayday-medical-cache`, ADR-0005 Dynamic Form 4 tầng), `jest.config.js` (`coverageThreshold >= 80%`), chuẩn trực quan Slide 1–17 (`Be Vietnam Pro`, nền `#FFFFFF`, 0 đổ bóng thẻ nội bộ, 0 icon trang trí trong thẻ lựa chọn, `StyleSheet.create`, 0 warning `no-inline-styles`, câu hỏi `22–24px`, thân bài `>= 15px` line-height `1.45`, vùng bấm `>= 52px`).
- **3 tông màu chuẩn theo luồng:**
  - **Bước 0 (Báo động đỏ):** Đỏ `#C8402F` / nền nhạt `#FDF2F0`.
  - **Bước 1–3, Nhánh A & Phụ lục PL-A UAS7:** Teal `#1F7D86` / nền nhạt `#EEF6F7`.
  - **Nhánh B, Pre-visit B.9–B.10 & Phụ lục PL-B AAS7:** Đen mực `#16211F` (`#1B2422`) + cát ấm `#EAE7E1` / `#F1EEE8`.
- **Vùng cấm tuyệt đối:** Không sửa bất kỳ file nào trong `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`. Không đổi hợp đồng API server (`http://160.191.46.107:8090`).
- **Trạng thái Git lúc khảo sát:** Nhánh hiện tại `feat/sync-team-api-170` (HEAD `a86cb06`), working tree có 15 file modified nền (3 file docs + 12 file code/test lệch line-ending) và `qa-screenshots/` untracked. Cả `.worktrees/`, `worktrees/` lẫn `docs/dispatch/` đã nằm trong `.gitignore`.
- **Chiến lược nhánh (`branch_strategy`):** `integration-branch` — tạo nhánh tích hợp mới `feat/patient-ui-slide-exact` từ `feat/sync-team-api-170` (`a86cb06`) trước Wave 1; mọi nhánh Wave 1–3 tách từ và merge `--no-ff` vào `feat/patient-ui-slide-exact`; Wave 4 chạy `combo-ship` trực tiếp trên `feat/patient-ui-slide-exact` và nhắm PR tổng vào `feat/sync-team-api-170`.
- **Lệnh kiểm chứng chuẩn:**
  - **Test:** `npm run test:ci -- --coverage`
  - **Typecheck:** `npm run typecheck`
  - **Lint:** `npm run lint`
  - **Build:** Không áp dụng (kiểm chứng qua TypeScript + ESLint + Jest CI; Android Emulator E2E & Visual Diff QA 1:1 thực hiện ở `#08`)

## 2. Bảng Điều phối & Theo dõi Tiến độ

| Trạng thái | File                                                                                                               | Đầu việc                                                                                                       | Ưu tiên | Skill / Combo (+ Bổ trợ)                        | Cỡ  | Phụ thuộc                                                                                                                                                                                                                                                                                                                     | Wave | Nhánh Git gợi ý                          |
| :--------- | :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------- | :-----: | :---------------------------------------------- | :-: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :--------------------------------------- |
| [ ]        | [01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) | Slide 17 Primitives + Minimal Chrome + Wizard Slide Seam + Tách `SignupScreen.test.tsx` _(Slide 2, 7, 10, 17)_ |   P0    | `combo-feature` + `ui-ux-pro-max`               |  M  | Không có                                                                                                                                                                                                                                                                                                                      |  1   | `feat/slide-exact-w1-design-system`      |
| [ ]        | [02-slide1-3-welcome-red-alert-step0.md](./02-slide1-3-welcome-red-alert-step0.md)                                 | Welcome + Bước 0 Báo động đỏ `0.1`, `0.2`, `0.3` _(Slide 1, 3)_                                                |   P0    | `combo-adjust` + `ui-ux-pro-max`                |  M  | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md)                                                                                                                                                                                                                                                                |  2   | `feat/slide-exact-w2-welcome-step0`      |
| [ ]        | [03-slide4-5-identity-his-step1-classify-step2.md](./03-slide4-5-identity-his-step1-classify-step2.md)             | Bước 1 Định danh (`1.1–1.2`) + Bước 2 Phân nhánh (`2.1–2.3`) _(Slide 4, 5)_                                    |   P0    | `combo-adjust` + `ui-ux-pro-max`                |  M  | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md)                                                                                                                                                                                                                                                                |  2   | `feat/slide-exact-w2-step1-step2`        |
| [ ]        | [04-slide6-photo-compare-allergy-risk-step3.md](./04-slide6-photo-compare-allergy-risk-step3.md)                   | Bước 3 Đối chiếu ảnh + Dị nguyên + Cảnh báo nguy cơ (`3.1–3.3`) _(Slide 6)_                                    |   P0    | `combo-adjust` + `ui-ux-pro-max`                |  M  | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md)                                                                                                                                                                                                                                                                |  2   | `feat/slide-exact-w2-step3-screening`    |
| [ ]        | [05-slide15-16-previsit-b9-b10-uas7-aas7.md](./05-slide15-16-previsit-b9-b10-uas7-aas7.md)                         | Pre-visit (`B.9a`, `B.9b`, `B.10`) + Phụ lục 7 ngày (`PL-A UAS7`, `PL-B AAS7`) _(Slide 9, 15, 16)_             |   P1    | `combo-adjust` + `ui-ux-pro-max`                |  M  | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md)                                                                                                                                                                                                                                                                |  2   | `feat/slide-exact-w2-previsit-uas7-aas7` |
| [ ]        | [06-slide7-8-acute-branch-a0-amap-a1-a9.md](./06-slide7-8-acute-branch-a0-amap-a1-a9.md)                           | Nhánh A Mày đay cấp (`A.0`, `A.map`, `A.1–A.9`) tông Teal _(Slide 7, 8)_                                       |   P1    | `combo-adjust` + `ui-ux-pro-max`                |  M  | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md)                                                                                                                                                                                                                                                                |  3   | `feat/slide-exact-w3-acute-branch`       |
| [ ]        | [07-slide9-14-chronic-branch-ink-bmap-b1-b8.md](./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md)                   | Nhánh B Mày đay mạn (`B.1` phân nhóm, `B.map`, `B.1–B.8`) tông Đen mực _(Slide 9–14)_                          |   P1    | `combo-adjust` + `ui-ux-pro-max`                |  M  | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md)                                                                                                                                                                                                                                                                |  3   | `feat/slide-exact-w3-chronic-branch`     |
| [ ]        | [08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md)                       | Full Gate + Visual Diff QA 1:1 Android Emulator + PR tổng vào `feat/sync-team-api-170` _(Slide 1–17)_          |   P0    | `combo-ship` + `verification-before-completion` |  M  | [02](./02-slide1-3-welcome-red-alert-step0.md), [03](./03-slide4-5-identity-his-step1-classify-step2.md), [04](./04-slide6-photo-compare-allergy-risk-step3.md), [05](./05-slide15-16-previsit-b9-b10-uas7-aas7.md), [06](./06-slide7-8-acute-branch-a0-amap-a1-a9.md), [07](./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md) |  4   | `feat/patient-ui-slide-exact`            |

### Các hạng mục ngoài phạm vi repo (Giữ nguyên giả định đã chốt)

- **Backend schema `height` / `weight` (Slide 4):** Server chưa có field tương ứng trên `/api/v1/profile` → lưu cục bộ vào MMKV mã hóa `drmayday-medical-cache` (ADR-0004, tự dọn qua `clearMedicalCache()` khi đăng xuất). Riêng `his_code` gửi thẳng vào field `his_code` sẵn có của `POST /api/v1/auth/register`.
- **Thang điểm UCT, AECT, DLQI, CU-Q2oL (Slide 16):** Chờ đội ngũ y khoa cung cấp bản dịch tiếng Việt từng câu chuẩn hóa — chỉ hiển thị danh sách tóm tắt ở màn phân nhóm Nhánh B.

## 3. Sơ đồ Phụ thuộc

```mermaid
flowchart LR
  T01["01: Slide 17 Primitives + Chrome + Seam"]
  T02["02: Welcome + Bước 0 (Slide 1, 3)"]
  T03["03: Bước 1 & 2 (Slide 4, 5)"]
  T04["04: Bước 3 (Slide 6)"]
  T05["05: Pre-visit + UAS7/AAS7 (Slide 15, 16)"]
  T06["06: Nhánh A Teal (Slide 7, 8)"]
  T07["07: Nhánh B Đen mực (Slide 9-14)"]
  T08["08: combo-ship + Visual Diff QA 1:1"]

  T01 --> T02
  T01 --> T03
  T01 --> T04
  T01 --> T05
  T01 --> T06
  T01 --> T07
  T02 --> T08
  T03 --> T08
  T04 --> T08
  T05 --> T08
  T06 --> T08
  T07 --> T08
```

## 4. Lộ trình Thực thi theo Wave

- **Chuẩn bị trước Wave 1:**
  - Tạo nhánh tích hợp sạch `feat/patient-ui-slide-exact` từ commit `a86cb06` (`feat/sync-team-api-170`); giữ nguyên `qa-screenshots/` ngoài git.
  - `.worktrees/`, `worktrees/` và `docs/dispatch/` đều đã nằm trong `.gitignore`. Vì `docs/dispatch/` là thư mục cục bộ không tracked, **khi mở worktree song song ở Wave 2 và Wave 3, bắt buộc gọi brief bằng đường dẫn tuyệt đối** `D:/DrMayDay/DrMayDayMobile/docs/dispatch/2026-12-27-patient-ui-slide-exact/01-slide17-design-system-minimal-chrome-wizard-seam.md` (tương tự cho `02`–`08`).
  - Chỉ đánh dấu `[x]` trên `00-INDEX.md` tại `feat/patient-ui-slide-exact` sau khi merge từng nhánh và dọn worktree; nhánh thực thi không sửa `00-INDEX.md` hay YAML `status`.
- **Wave 1 (Tuần tự — 1 worker, chạy ngay):**
  - [01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) (`combo-feature` + `ui-ux-pro-max`).
  - **Cổng qua Wave 2:** Merge nhánh Wave 1 vào `feat/patient-ui-slide-exact`, tích `[x]`, xác nhận `npm run typecheck`, `npm run lint`, `npm run test:ci -- --coverage` (`>= 80%`) xanh 100% và Bác sĩ (`DoctorCreateMedicalRecordScreen`) không đổi giao diện.
- **Wave 2 (Song song 4 workers qua `using-git-worktrees` / `/swarm` — `files_owned` rời nhau 100%):**
  - [02-slide1-3-welcome-red-alert-step0.md](./02-slide1-3-welcome-red-alert-step0.md)
  - [03-slide4-5-identity-his-step1-classify-step2.md](./03-slide4-5-identity-his-step1-classify-step2.md)
  - [04-slide6-photo-compare-allergy-risk-step3.md](./04-slide6-photo-compare-allergy-risk-step3.md)
  - [05-slide15-16-previsit-b9-b10-uas7-aas7.md](./05-slide15-16-previsit-b9-b10-uas7-aas7.md)
  - **Cổng qua Wave 3:** Merge `--no-ff` cả 4 nhánh Wave 2 vào `feat/patient-ui-slide-exact`, dọn worktree, tích `[x]` và chạy lại full gate xanh.
- **Wave 3 (Song song 2 workers qua `using-git-worktrees` / `/swarm` — `files_owned` rời nhau 100%):**
  - [06-slide7-8-acute-branch-a0-amap-a1-a9.md](./06-slide7-8-acute-branch-a0-amap-a1-a9.md)
  - [07-slide9-14-chronic-branch-ink-bmap-b1-b8.md](./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md)
  - **Cổng qua Wave 4:** Merge `--no-ff` cả 2 nhánh Wave 3 vào `feat/patient-ui-slide-exact`, dọn worktree, tích `[x]` và chạy lại full gate xanh.
- **Wave 4 (Chốt nhánh tích hợp — 1 worker đứng một mình):**
  - [08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md) (`combo-ship` + `verification-before-completion`): chạy trực tiếp trên `feat/patient-ui-slide-exact`, full gate + chụp toàn bộ màn Bệnh nhân trên Android Emulator + subagent đối chiếu trực quan 1:1 với 17 slide PPTX trước khi tạo PR tổng vào `feat/sync-team-api-170`.

## 5. Bản đồ Vùng File / State Dùng Chung (Overlap Map)

| File / Vùng State                                                    |         Loại          | Các Task chạm tới (theo Wave)                                                                                                                                                                     | Rủi ro & Cách giải quyết xung đột                                                                                                                                                                                    |
| :------------------------------------------------------------------- | :-------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PatientTabs.tsx`, `PatientRecordNavigator.tsx`, `Uas7Navigator.tsx` |       **Hard**        | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md) (Wave 1)                                                                                                                           | Gom toàn bộ cấu hình ẩn bottom tab bar & header nặng của luồng từng bước vào `#01`; Wave 2–3 không chạm navigator                                                                                                    |
| `DynamicFormWizard.tsx`, `SectionMapSheet.tsx`                       | **Hard (Role-gated)** | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md) (Wave 1)                                                                                                                           | Chỉ bật Slide Mode khi `role === 'patient'`; giữ nguyên 100% Warm Paper V3 khi `role === 'doctor'`. Tạo 2 seam `AcuteSlideSectionRenderer` & `ChronicSlideSectionRenderer` để `#06` và `#07` sở hữu độc lập ở Wave 3 |
| `AcuteSlideSectionRenderer.tsx`                                      |   **Seam → Owned**    | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md) (Wave 1 tạo seam) → [06](./06-slide7-8-acute-branch-a0-amap-a1-a9.md) (Wave 3)                                                     | Không giao cắt cùng Wave                                                                                                                                                                                             |
| `ChronicSlideSectionRenderer.tsx`                                    |   **Seam → Owned**    | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md) (Wave 1 tạo seam) → [07](./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md) (Wave 3)                                                 | Không giao cắt cùng Wave                                                                                                                                                                                             |
| `authCoreScreens.test.tsx` / `SignupScreen.test.tsx`                 |   **Hard → Split**    | [01](./01-slide17-design-system-minimal-chrome-wizard-seam.md) (Wave 1 tách) → [02](./02-slide1-3-welcome-red-alert-step0.md) & [03](./03-slide4-5-identity-his-step1-classify-step2.md) (Wave 2) | `#01` tách thuần 2 test `SignupScreen` sang `SignupScreen.test.tsx` → Wave 2 `#02` sở hữu `authCoreScreens.test.tsx`, `#03` sở hữu `SignupScreen.test.tsx`                                                           |
| `ProfileScreen.tsx`                                                  |    **Role-gated**     | Chỉ [03](./03-slide4-5-identity-his-step1-classify-step2.md) (Wave 2)                                                                                                                             | Gate nghiêm ngặt phần trường Slide 4 theo `role === 'PATIENT'`, bảo toàn 100% UI Bác sĩ                                                                                                                              |

## 6. Cách kích hoạt nhanh cho phiên chat mới

Mở phiên chat mới sạch context tại repo (đứng trên nhánh tích hợp `feat/patient-ui-slide-exact`), rồi gửi 1 dòng (dùng đường dẫn tuyệt đối khi chạy trong `.worktrees/`):

> `Đọc và thực thi theo D:/DrMayDay/DrMayDayMobile/docs/dispatch/2026-12-27-patient-ui-slide-exact/01-slide17-design-system-minimal-chrome-wizard-seam.md`
