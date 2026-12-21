---
type: dispatch-index
batch: patient-deep-qa-fixes
created: 2026-12-22
repo_base_branch: feat/sync-team-api-170
pr_target_branch: main
branch_strategy: integration-branch
export_mode: full
backlog_items: 8
total_briefs: 8
exported_briefs: 8
planned_briefs: 0
waves: 3
status: ready
---

# Dispatch Index: Sửa toàn bộ lỗi P0 + P1 + P2 phía Bệnh nhân (Patient Deep QA 20 hạng mục)

## 1. Bối cảnh & Quy chuẩn Repo

Sửa toàn bộ lỗi P0, P1 và P2 phía Bệnh nhân phát hiện sau đợt Patient Deep QA 20 hạng mục trên `DrMayDayMobile` (tích hợp trên `feat/sync-team-api-170`, bảo toàn `main` nối Railway), tách Wave 1 nền tảng Việt hóa lỗi API và 6 worker Wave 2 có `files_owned` rời nhau tuyệt đối để chạy song song bằng `/swarm` + Helium.

- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0002-slide-apis-contract-with-per-module-mock.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `jest.config.js` (`coverageThreshold >= 80%`), Warm Paper & Ink V3 (`src/core/theme/tokens.ts`, `src/core/ui/*`, chỉ dùng `StyleSheet.create`, không sửa `src/contracts/`).
- **Trạng thái Git lúc khảo sát:** Nhánh nền `feat/sync-team-api-170` (HEAD `b55e8a4`). Có 5 mục untracked nền (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`, `qa-screenshots/`) cần bảo toàn ngoài mọi commit. `.worktrees/` và `worktrees/` đã có trong `.gitignore` (dòng 112–113). `docs/dispatch/` đang nằm trong `.gitignore` (dòng 95).
- **Chiến lược nhánh (`branch_strategy`):** `integration-branch` — nhánh tích hợp `feat/sync-team-api-170` tách biệt khỏi `main` (`pr_target_branch: main`, không merge/push `main`). Wave 1 và Wave 2 tách nhánh từ `feat/sync-team-api-170` rồi merge `--no-ff` trở lại; Wave 3 chạy `combo-ship` trực tiếp trên `feat/sync-team-api-170`.
- **Lệnh kiểm chứng chuẩn:**
  - **Test:** `npm run test:ci -- --coverage`
  - **Typecheck:** `npm run typecheck`
  - **Lint:** `npm run lint`
  - **Build:** `npm run test:e2e:android` (re-verify trực quan trên Android Emulator tại Wave 3)

## 2. Bảng Điều phối & Theo dõi Tiến độ

| Trạng thái | File                                                                                               | Đầu việc                                                                                                                                                                 | Ưu tiên | Skill / Combo (+ Bổ trợ)                          | Cỡ  | Phụ thuộc                                                                                                                                                                                                                                                                                                   | Wave | Nhánh Git gợi ý                   |
| :--------- | :------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :------------------------------------------------ | :-: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :-------------------------------- |
| [x]        | [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md)                   | _(cụm #05)_ Việt hóa thông báo lỗi tiếng Anh mặc định từ server & trích `field_errors` trong `errorCodes.ts` (bảo toàn thông báo tiếng Việt chi tiết & `code`/`rawCode`) |   P0    | `combo-adjust` + `verification-before-completion` |  S  | Không có                                                                                                                                                                                                                                                                                                    |  1   | `fix/qa-w1-error-codes-vi`        |
| [x]        | [02-medical-record-prescription-lab-previsit.md](./02-medical-record-prescription-lab-previsit.md) | _(cụm #01)_ Tạo bệnh án Bệnh nhân (`POST /api/v1/medical_records`), Đơn thuốc + `/stop-instructions`, XN đủ mọi `exams`, History/Detail & PreVisit B.9/B.10              |   P0    | `combo-bugfix` + `ui-ux-pro-max`                  |  M  | [01](./01-centralize-api-error-vietnamese.md)                                                                                                                                                                                                                                                               |  2   | `fix/qa-w2-medical-record-rx-lab` |
| [x]        | [03-photo-screening-and-lesion-3tier.md](./03-photo-screening-and-lesion-3tier.md)                 | _(cụm #02a)_ Bước 3 Ảnh (`active_record_id` / local fallback) & Lesion 3 cấp (`record_id`, thu hẹp `isCompletedMedicalRecordError`, giờ VN & nhãn Việt)                  |   P0    | `combo-bugfix` + `ui-ux-pro-max`                  |  M  | [01](./01-centralize-api-error-vietnamese.md)                                                                                                                                                                                                                                                               |  2   | `fix/qa-w2-photo-and-lesion`      |
| [x]        | [04-form-safety-a3-and-screening-ui.md](./04-form-safety-a3-and-screening-ui.md)                   | _(cụm #02b)_ `QuestionItem` chưa có `record_id`, sửa trùng `B.3a`, header `DynamicFormWizard`, cảnh báo đỏ hô hấp A.3 (`CAP_TU_KHAI`) & UI 4 màn screening               |   P0    | `combo-bugfix` + `ui-ux-pro-max`                  |  M  | [01](./01-centralize-api-error-vietnamese.md)                                                                                                                                                                                                                                                               |  2   | `fix/qa-w2-form-safety-ui`        |
| [x]        | [05-auth-recovery-logout-login-signup.md](./05-auth-recovery-logout-login-signup.md)               | _(cụm #03a)_ Quên MK / Đặt lại MK (`phone_number`, `reset_token`, `confirm_password`), chặn banner đỏ 401 sau Đăng xuất, padding Login & Signup đủ trường                |   P0    | `combo-bugfix` + `ui-ux-pro-max`                  |  M  | [01](./01-centralize-api-error-vietnamese.md)                                                                                                                                                                                                                                                               |  2   | `fix/qa-w2-auth-logout-signup`    |
| [x]        | [06-profile-avatar-and-address-mapper.md](./06-profile-avatar-and-address-mapper.md)               | _(cụm #03b)_ Profile & Avatar thật (`avatarUrl`, upload/xóa, bỏ `variant="doctor"`), giữ nghề tự do, gửi `street_address` & banner offline gọn                           |   P1    | `combo-adjust` + `ui-ux-pro-max`                  |  S  | [01](./01-centralize-api-error-vietnamese.md)                                                                                                                                                                                                                                                               |  2   | `fix/qa-w2-profile-avatar`        |
| [x]        | [07-notifications-deeplink-and-uas7-aas7.md](./07-notifications-deeplink-and-uas7-aas7.md)         | _(cụm #04)_ Deep-link Thông báo (`general`/Đơn thuốc, `appointment`, `lab_result`, chip lọc `Đơn thuốc`) & UAS7/AAS7 (409/1005, invalidate lịch sử, UTC+7, nhãn ngắn)    |   P0    | `combo-bugfix` + `ui-ux-pro-max`                  |  M  | [01](./01-centralize-api-error-vietnamese.md)                                                                                                                                                                                                                                                               |  2   | `fix/qa-w2-notif-uas7-aas7`       |
| [ ]        | [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md)                             | _(cụm #06)_ Review `git diff b55e8a4..HEAD`, đồng bộ `patientFlow.test.tsx` nếu lệch copy, full gate `coverage >= 80%` & re-verify 20/20 Android Emulator                |   P0    | `combo-ship` + `verification-before-completion`   |  M  | [02](./02-medical-record-prescription-lab-previsit.md), [03](./03-photo-screening-and-lesion-3tier.md), [04](./04-form-safety-a3-and-screening-ui.md), [05](./05-auth-recovery-logout-login-signup.md), [06](./06-profile-avatar-and-address-mapper.md), [07](./07-notifications-deeplink-and-uas7-aas7.md) |  3   | `feat/sync-team-api-170`          |

## 3. Sơ đồ Phụ thuộc

```mermaid
flowchart LR
  T01["01 (#05): errorCodes.ts Việt hóa lỗi API"]
  T02["02 (#01): Medical Record, Đơn thuốc, XN & B.9/B.10"]
  T03["03 (#02a): Bước 3 Ảnh & Lesion 3 cấp"]
  T04["04 (#02b): QuestionItem, B.3a, A.3 & UI Form"]
  T05["05 (#03a): Auth, Quên MK, Logout, Login & Signup"]
  T06["06 (#03b): Profile, Avatar thật & street_address"]
  T07["07 (#04): Thông báo Deep-link & UAS7/AAS7"]
  T08["08 (#06): combo-ship + Re-verify 20/20 Emulator"]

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
  - `docs/dispatch/` đang nằm trong `.gitignore` (dòng 95). Nếu mở worktree cho Wave 2 từ git commit, chạy `git add -f docs/dispatch/2026-12-22-patient-deep-qa-fixes/` và commit riêng lên `feat/sync-team-api-170` (giữ nguyên 5 mục untracked nền ngoài commit). Hoặc truyền đường dẫn tuyệt đối `D:\DrMayDay\DrMayDayMobile\docs\dispatch\2026-12-22-patient-deep-qa-fixes\<brief>.md` khi khởi chạy worker.
  - `.worktrees/` và `worktrees/` đã có trong `.gitignore` (dòng 112–113); trên Windows có thể gắn Junction `node_modules` cho từng worktree Wave 2.
  - Chỉ đánh dấu `[x]` trên `00-INDEX.md` tại `feat/sync-team-api-170` sau khi merge từng nhánh và dọn worktree; nhánh thực thi không sửa `00-INDEX.md` hay YAML `status`.
- **Wave 1 (Chạy được ngay — 1 worker nền tảng):**
  - [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md) (`combo-adjust` + `verification-before-completion`): chốt lớp Việt hóa lỗi HTTP/API tập trung trước khi 6 worker Wave 2 bắt đầu.
  - **Cổng qua Wave 2:** Merge `fix/qa-w1-error-codes-vi` (`--no-ff`) vào `feat/sync-team-api-170`, tích `[x]` mục `01`, xác nhận `npm run typecheck`, `npm run lint` và `npx jest __tests__/core/api/errorCodes.test.ts` xanh.
- **Wave 2 (Chờ Wave 1 — 6 worker song song an toàn qua `using-git-worktrees` / `/swarm` + Helium):**
  - [02](./02-medical-record-prescription-lab-previsit.md), [03](./03-photo-screening-and-lesion-3tier.md), [04](./04-form-safety-a3-and-screening-ui.md), [05](./05-auth-recovery-logout-login-signup.md), [06](./06-profile-avatar-and-address-mapper.md), [07](./07-notifications-deeplink-and-uas7-aas7.md): `files_owned` rời nhau 100%, `files_additive_hub: []`; mỗi worker chạy trong worktree riêng tách từ `feat/sync-team-api-170` sau khi `01` đã merge.
  - **Cổng qua Wave 3:** Merge `--no-ff` cả 6 nhánh Wave 2 vào `feat/sync-team-api-170`, dọn toàn bộ worktree bằng `git worktree remove`, tích `[x]` mục `02`–`07`.
- **Wave 3 (Chốt nhánh tích hợp — đứng 1 mình):**
  - [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md) (`combo-ship`): chạy trực tiếp trên `feat/sync-team-api-170`, review `git diff b55e8a4..HEAD`, đồng bộ `patientFlow.test.tsx` nếu lệch copy, pass full gate `coverage >= 80%` và re-verify 20/20 hạng mục trên Android Emulator (giữ nguyên `main` nối Railway).

## 5. Bản đồ Vùng File / State Dùng Chung (Overlap Map)

| File / Vùng State                                                                                                                           |         Loại          | Các Task chạm tới (theo Wave)                                                                                                                                                       | Rủi ro & Cách giải quyết xung đột                                                                                                                  |
| :------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/api/errorCodes.ts`                                                                                                                |  **Hard (Semantic)**  | [01](./01-centralize-api-error-vietnamese.md) (Wave 1) → đọc bởi [02](./02-medical-record-prescription-lab-previsit.md)–[07](./07-notifications-deeplink-and-uas7-aas7.md) (Wave 2) | Tách riêng `01` ở Wave 1; giữ nguyên thông báo tiếng Việt chi tiết từ server và `code`/`rawCode` để classifier `1005` ở Wave 2 phân biệt chính xác |
| `src/features/media/components/MediaPickerStrip.tsx`                                                                                        |     **Read-only**     | Dùng bởi [02](./02-medical-record-prescription-lab-previsit.md), [03](./03-photo-screening-and-lesion-3tier.md), [04](./04-form-safety-a3-and-screening-ui.md)                      | Không sửa component gốc; chỉ truyền prop đúng từ từng màn hình/component                                                                           |
| `src/features/dynamic-form/api/templateRepository.ts`                                                                                       |     **Read-only**     | Dùng bởi [02](./02-medical-record-prescription-lab-previsit.md) & [04](./04-form-safety-a3-and-screening-ui.md)                                                                     | Chỉ đọc (`createFormRecord` / `POST /api/v1/medical_records` đã có sẵn)                                                                            |
| `src/features/doctor/patients/screens/DoctorCreateMedicalRecordScreen.tsx`                                                                  |     **Read-only**     | Tham chiếu bởi [02](./02-medical-record-prescription-lab-previsit.md)                                                                                                               | Giữ nguyên `/patients/{id}/medical-records` cho luồng Bác sĩ tạo hộ                                                                                |
| `src/features/notifications/components/ForegroundNotificationBanner.tsx`, `src/features/notifications/hooks/usePushNotificationListener.ts` |     **Read-only**     | Gọi `openDeepLink()` từ [07](./07-notifications-deeplink-and-uas7-aas7.md)                                                                                                          | Giữ chữ ký đồng bộ `openDeepLink()`; xử lý async resolve tại tầng `NotificationListScreen`                                                         |
| `src/core/ui/DatePickerField.tsx`                                                                                                           |     **Read-only**     | Dùng bởi [05](./05-auth-recovery-logout-login-signup.md) & [06](./06-profile-avatar-and-address-mapper.md)                                                                          | Không sửa component gốc                                                                                                                            |
| `src/contracts/*.ts`                                                                                                                        |     **Read-only**     | Toàn bộ Wave 1–3                                                                                                                                                                    | Không thay đổi chữ ký/contract dùng chung; mọi căn chỉnh schema đặt trong repository/mapper                                                        |
| `__tests__/integration/patientFlow.test.tsx`                                                                                                | **Read-only (W1–W2)** | Gián tiếp bởi Wave 2 → xử lý tập trung tại [08](./08-ship-patient-deep-qa-fixes.md) (Wave 3)                                                                                        | Giữ nguyên `testID` cũ ở Wave 2; nếu cần đồng bộ copy/assertion mới thì chỉ sửa tại Wave 3 khi đứng 1 mình                                         |

## 6. Cách kích hoạt nhanh cho phiên chat mới

Mở phiên chat mới sạch context tại repo (đúng nhánh nền `feat/sync-team-api-170`), rồi chạy tuần tự Wave 1 → Wave 2 (`/swarm` + Helium với 6 worker song song) → Wave 3:

> `Đọc và thực thi theo docs/dispatch/2026-12-22-patient-deep-qa-fixes/01-centralize-api-error-vietnamese.md`
