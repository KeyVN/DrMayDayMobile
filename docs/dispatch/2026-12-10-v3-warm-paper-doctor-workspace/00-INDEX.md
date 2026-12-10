---
type: dispatch-index
batch: v3-warm-paper-doctor-workspace
created: 2026-12-10
repo_base_branch: integration/v3-warm-paper-doctor-workspace
pr_target_branch: main
branch_strategy: integration-branch
export_mode: incremental
backlog_items: 13
total_briefs: 13
exported_briefs: 6
planned_briefs: 7
waves: 5
status: ready
---

# Dispatch Index: Warm Paper & Ink V3 Design System & Doctor Clinical Workspace

## 1. Bối cảnh & Quy chuẩn Repo

Chuyển toàn bộ hệ thống giao diện của `DrMayDayMobile` sang chuẩn **Warm Paper & Ink V3** theo thiết kế gốc `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (áp đồng nhất cho cả vai trò Bác sĩ lẫn Bệnh nhân, bảo toàn 100% tính năng và test phía Bệnh nhân). Đồng thời xây dựng trọn vẹn không gian làm việc Bác sĩ (Home Hero + Metrics, Danh sách BN, Lịch khám, Tóm tắt trước khám + cảnh báo dị ứng, Nguồn dữ liệu HIS/BN/Hệ thống, `PatientStrip` + 9 nhóm bệnh án chuyên sâu CSU/CIndU), nối API thật trên `D:\DrMayDay\DrMayDayBackend` và bọc adapter/local draft cho các phần chưa có API (PROMS, HIS sync, lịch khám tổng hợp, thuốc tiền sử, chữ ký PIN).

- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0001-react-native-cli-typescript.md`, `docs/adr/0002-slide-apis-contract-with-per-module-mock.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `docs/adr/0005-dynamic-form-engine-and-zod-coercion.md`, `docs/adr/0006-two-step-media-upload-and-ai-fallback.md`.
- **Trạng thái Git lúc khảo sát:** Nhánh nền `main`. Đã hoàn tất bước dọn rủi ro trước Wave 1: chuẩn hóa `@PreAuthorize` trên 11 Controller tại `D:\DrMayDay\DrMayDayBackend` (59 tests pass), đóng gói & liên kết 5 font `BeVietnamPro-*.ttf` trong `DrMayDayMobile` (`react-native.config.js`, Android assets, iOS `Info.plist`/`project.pbxproj`), và bổ sung `.worktrees/` + `worktrees/` vào `.gitignore`.
- **Chiến lược nhánh (`branch_strategy`):** `integration-branch` — tạo nhánh tích hợp `integration/v3-warm-paper-doctor-workspace` từ `main` trước Wave 1; toàn bộ Wave 1–4 merge lần lượt vào `integration/v3-warm-paper-doctor-workspace`, rồi Wave 5 chạy `combo-ship` để review diff tổng và mở 1 PR lên `main`.
- **Lệnh kiểm chứng chuẩn** _(theo `package.json`)_:
  - **Test:** `npm run test:ci` (`jest --maxWorkers=2 --forceExit`)
  - **Typecheck:** `npm run typecheck` (`tsc --noEmit`)
  - **Lint:** `npm run lint` (`eslint .`)
  - **Build:** `npm run android` / `npm run ios` (xác thực native bundling nếu đổi config)

## 2. Bảng Điều phối & Theo dõi Tiến độ

| Trạng thái | File                                                                                                             | Đầu việc                                                                                                                                              | Ưu tiên | Skill / Combo (+ Bổ trợ)                          | Cỡ  | Phụ thuộc                                                                                                                                                                                                                            | Wave | Nhánh Git gợi ý                              |
| :--------- | :--------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :------------------------------------------------ | :-: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :------------------------------------------- |
| [x]        | [01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md)                                         | Design System Warm Paper & Ink V3 Foundation (Tokens, Theme, Core UI Primitives & Header Options)                                                     |   P0    | `combo-adjust` + `ui-ux-pro-max`                  |  M  | Không có                                                                                                                                                                                                                             |  1   | `feat/v3-design-system-foundation`           |
| [x]        | [02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md)         | Clinical V3 Data Layer: Contracts, Route Types, Repositories cho 13 Controller lâm sàng & 4 Local Adapters                                            |   P0    | `combo-feature`                                   |  M  | Không có                                                                                                                                                                                                                             |  1   | `feat/clinical-v3-data-layer`                |
| [x]        | [03-patient-v3-warm-paper-alignment.md](./03-patient-v3-warm-paper-alignment.md)                                 | Áp chuẩn Warm Paper & Ink V3 cho toàn bộ vai trò Bệnh nhân (bảo toàn 100% tính năng & test)                                                           |   P0    | `combo-adjust` + `unslop`                         |  M  | [01](./01-v3-design-system-foundation.md)                                                                                                                                                                                            |  2   | `feat/patient-v3-warm-paper`                 |
| [x]        | [04-shared-auth-profile-notifications-v3.md](./04-shared-auth-profile-notifications-v3.md)                       | Áp chuẩn Warm Paper & Ink V3 cho Auth (`#login` logo MĐ), Profile & Notifications (dùng chung 2 vai trò)                                              |   P1    | `combo-adjust` + `ui-ux-pro-max`                  |  S  | [01](./01-v3-design-system-foundation.md)                                                                                                                                                                                            |  2   | `feat/shared-auth-profile-notif-v3`          |
| [x]        | [05-doctor-home-patients-schedule-v3.md](./05-doctor-home-patients-schedule-v3.md)                               | Doctor Entry Workspace: Home Hero + Metrics (`#home`), Danh sách BN V3 (`#patients`/`#empty`), Lịch khám (`#schedule`/`#error`) & Quick Sheet         |   P0    | `combo-feature` + `ui-ux-pro-max`                 |  M  | [01](./01-v3-design-system-foundation.md), [02](./02-clinical-v3-contracts-repositories-adapters.md)                                                                                                                                 |  2   | `feat/doctor-entry-workspace-v3`             |
| [x]        | [06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) | Doctor Pre-Exam Summary (`#patient` + cảnh báo dị ứng), Nguồn dữ liệu (`#source`), `PatientStrip` & Hub Bệnh án (`#record`)                           |   P0    | `combo-feature` + `ui-ux-pro-max`                 |  M  | [01](./01-v3-design-system-foundation.md), [02](./02-clinical-v3-contracts-repositories-adapters.md)                                                                                                                                 |  2   | `feat/doctor-pre-exam-record-hub`            |
| [ ]        | `07-doctor-clinical-wheal-angioedema.md` _(planned)_                                                             | Bệnh án chuyên sâu CSU/CIndU — Sẩn phù (`#wheal`) & Phù mạch (`#angio`)                                                                               |   P0    | `combo-feature` + `ui-ux-pro-max`                 |  M  | [01](./01-v3-design-system-foundation.md), [02](./02-clinical-v3-contracts-repositories-adapters.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)                                                                  |  3   | `feat/doctor-wheal-angio-v3`                 |
| [ ]        | `08-doctor-clinical-history-physical-exam.md` _(planned)_                                                        | Bệnh án chuyên sâu — Bệnh sử & Tiền sử (`#history` + `drugHistorySheet`) & Khám thực thể (`#exam`)                                                    |   P0    | `combo-feature` + `ui-ux-pro-max`                 |  M  | [01](./01-v3-design-system-foundation.md), [02](./02-clinical-v3-contracts-repositories-adapters.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)                                                                  |  3   | `feat/doctor-history-exam-v3`                |
| [ ]        | `09-doctor-clinical-labs-cindu-tests.md` _(planned)_                                                             | Bệnh án chuyên sâu — Cận lâm sàng (`#labs` + `labSheet`) & Test kích thích CIndU (`#cindu` + `testSheet`)                                             |   P0    | `combo-feature` + `ui-ux-pro-max`                 |  M  | [01](./01-v3-design-system-foundation.md), [02](./02-clinical-v3-contracts-repositories-adapters.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)                                                                  |  3   | `feat/doctor-labs-cindu-v3`                  |
| [ ]        | `10-doctor-clinical-diagnosis-treatment.md` _(planned)_                                                          | Bệnh án chuyên sâu — Chẩn đoán xác định (`#diagnosis`) & Điều trị bậc thang + Ngừng thuốc (`#treatment` + sheets)                                     |   P0    | `combo-feature` + `ui-ux-pro-max`                 |  M  | [01](./01-v3-design-system-foundation.md), [02](./02-clinical-v3-contracts-repositories-adapters.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)                                                                  |  3   | `feat/doctor-diagnosis-treatment-v3`         |
| [ ]        | `11-doctor-clinical-photos-followup-sign.md` _(planned)_                                                         | Bệnh án chuyên sâu — Ảnh tổn thương (`#photos` + `photoSheet`), Hẹn khám (`#followup`) & Review/Ký PIN/Hoàn tất (`#summary`, `#sign`, `#done`)        |   P0    | `combo-feature` + `ui-ux-pro-max`                 |  M  | [01](./01-v3-design-system-foundation.md), [02](./02-clinical-v3-contracts-repositories-adapters.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)                                                                  |  3   | `feat/doctor-photos-followup-sign-v3`        |
| [ ]        | `12-doctor-v3-navigation-integration-regression.md` _(planned)_                                                  | Tích hợp Điều hướng Doctor V3 (`DoctorTabs`, `DoctorWorkspaceNavigator`, `DoctorRootStack`, `ClinicalNavigator`, `deepLinkRouter`) & Hồi quy Toàn app |   P0    | `combo-adjust` + `verification-before-completion` |  M  | [03](./03-patient-v3-warm-paper-alignment.md), [04](./04-shared-auth-profile-notifications-v3.md), [05](./05-doctor-home-patients-schedule-v3.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md), 07..11 _(planned)_ |  4   | `feat/doctor-v3-navigation-integration`      |
| [ ]        | `13-ship-v3-warm-paper-integration-pr.md` _(planned)_                                                            | Review Diff Tổng, Audit Security/Regression & Mở PR Tích hợp lên `main`                                                                               |   P0    | `combo-ship` + `differential-review`              |  S  | 12 _(planned)_                                                                                                                                                                                                                       |  5   | `integration/v3-warm-paper-doctor-workspace` |

## 3. Sơ đồ Phụ thuộc

```mermaid
flowchart LR
  T01["01: Design System V3"] --> T03["03: Patient V3"]
  T01 --> T04["04: Shared Auth/Profile/Notif V3"]
  T01 --> T05["05: Doctor Home/Patients/Schedule"]
  T01 --> T06["06: Pre-Exam/Source/Strip/RecordHub"]
  T02["02: Clinical V3 Data Layer"] --> T05
  T02 --> T06
  T06 --> T07["07: Wheal & Angioedema (planned)"]
  T06 --> T08["08: History & Exam (planned)"]
  T06 --> T09["09: Labs & CIndU (planned)"]
  T06 --> T10["10: Diagnosis & Treatment (planned)"]
  T06 --> T11["11: Photos/FollowUp/Sign (planned)"]
  T03 --> T12["12: Navigation & Regression (planned)"]
  T04 --> T12
  T05 --> T12
  T07 --> T12
  T08 --> T12
  T09 --> T12
  T10 --> T12
  T11 --> T12
  T12 --> T13["13: Combo Ship PR (planned)"]
```

## 4. Lộ trình Thực thi theo Wave

- **Chuẩn bị trước Wave 1:**
  - Commit toàn bộ thay đổi dọn rủi ro Mục 5 (`.gitignore`, `react-native.config.js`, `assets/fonts/`, Android/iOS font links) cùng thư mục `docs/dispatch/2026-12-10-v3-warm-paper-doctor-workspace/` lên `main` (và commit thay đổi `@PreAuthorize` bên `D:\DrMayDay\DrMayDayBackend`).
  - Tạo nhánh tích hợp `integration/v3-warm-paper-doctor-workspace` từ `main` trước khi chạy `/swarm`.
  - Chỉ đánh dấu `[x]` trên `00-INDEX.md` tại `integration/v3-warm-paper-doctor-workspace` sau khi merge từng nhánh và dọn worktree; nhánh thực thi không tự sửa `00-INDEX.md` hay YAML `status`.
- **Wave 1 (Chạy được ngay — 2 luồng song song an toàn):**
  - [01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) (`combo-adjust`) ∥ [02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) (`combo-feature`): `files_owned` tách biệt hoàn toàn; mỗi luồng kích hoạt `using-git-worktrees` trên worktree riêng tách từ `integration/v3-warm-paper-doctor-workspace`.
  - **Cổng qua Wave 2:** Merge cả `#01` và `#02` vào `integration/v3-warm-paper-doctor-workspace`, dọn worktree (`git worktree remove`), tích `[x]` và xác nhận `npm run typecheck && npm run lint && npm run test:ci` pass.
- **Wave 2 (Chờ Wave 1 — 4 luồng song song an toàn):**
  - [03-patient-v3-warm-paper-alignment.md](./03-patient-v3-warm-paper-alignment.md), [04-shared-auth-profile-notifications-v3.md](./04-shared-auth-profile-notifications-v3.md), [05-doctor-home-patients-schedule-v3.md](./05-doctor-home-patients-schedule-v3.md), [06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md): tách rạch ròi theo feature folder, không ai sửa Navigator hay `routeTypes.ts`.
- **Wave 3–5 (Resume Dispatch):**
  - Sau khi Wave 1 (và/hoặc Wave 2) merge vào `integration/v3-warm-paper-doctor-workspace`, gọi lại `combo-dispatch` trỏ vào `00-INDEX.md` này để đối chiếu `git diff` mới nhất, đồng bộ YAML `status` và xuất tiếp các brief Wave 3 (`07`–`11`), Wave 4 (`12`) và Wave 5 (`13`).

## 5. Bản đồ Vùng File / State Dùng Chung (Overlap Map)

| File / Vùng State                                                                                                                                                                                                       |   Loại   | Các Task chạm tới (theo Wave)                                                                                                                                                                                                                                                  | Rủi ro & Cách giải quyết xung đột                                                                                        |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- |
| `src/core/theme/tokens.ts`, `src/core/ui/*`                                                                                                                                                                             | **Hard** | [01](./01-v3-design-system-foundation.md) (Wave 1) → [03](./03-patient-v3-warm-paper-alignment.md), [04](./04-shared-auth-profile-notifications-v3.md), [05](./05-doctor-home-patients-schedule-v3.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md) (Wave 2) | Tách Wave nối tiếp; `#01` chốt sẵn token & V3 primitives trước khi Wave 2 dùng ở chế độ chỉ đọc                          |
| `src/core/navigation/routeTypes.ts`, `src/features/doctor-clinical/{api,adapters}/*`                                                                                                                                    | **Hard** | [02](./02-clinical-v3-contracts-repositories-adapters.md) (Wave 1) → [05](./05-doctor-home-patients-schedule-v3.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md) (Wave 2)                                                                                    | `#02` định nghĩa sẵn toàn bộ route param & repository/adapter contracts trong Wave 1; Wave 2–3 không sửa `routeTypes.ts` |
| `src/features/doctor-clinical/components/{PatientStrip,ClinicalStepNavBar}.tsx`                                                                                                                                         | **Hard** | [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md) (Wave 2) → `07..11` _(planned)_ (Wave 3)                                                                                                                                                                         | `#06` hoàn thiện component dùng chung ở Wave 2; Wave 3 chỉ import ở chế độ chỉ đọc                                       |
| `src/core/navigation/{DoctorTabs,DoctorRootStack}.tsx`, `DoctorWorkspaceNavigator.tsx`, `ClinicalNavigator.tsx`, `deepLinkRouter.ts`, `__tests__/features/clinical/ClinicalScreens.test.tsx`, `__tests__/integration/*` | **Hard** | `12-doctor-v3-navigation-integration-regression.md` _(planned)_ (Wave 4)                                                                                                                                                                                                       | Cô lập toàn bộ việc nối navigator & cập nhật integration test vào duy nhất `#12` tại Wave 4                              |

## 6. Cách kích hoạt nhanh cho phiên chat mới

Mở phiên chat mới sạch context tại repo (đúng nhánh tích hợp `integration/v3-warm-paper-doctor-workspace`), rồi gửi 1 dòng:

> `Đọc và thực thi theo docs/dispatch/2026-12-10-v3-warm-paper-doctor-workspace/01-v3-design-system-foundation.md`
