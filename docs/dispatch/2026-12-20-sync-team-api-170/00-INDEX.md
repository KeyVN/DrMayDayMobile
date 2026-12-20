---
type: dispatch-index
batch: sync-team-api-170
created: 2026-12-20
repo_base_branch: feat/sync-team-api-170
pr_target_branch: main
branch_strategy: integration-branch
export_mode: incremental
backlog_items: 12
total_briefs: 12
exported_briefs: 6
planned_briefs: 6
waves: 4
status: ready
---

# Dispatch Index: Đồng bộ 170 API chuẩn nhóm & Hoàn thiện tính năng Bệnh nhân/Bác sĩ

## 1. Bối cảnh & Quy chuẩn Repo

Đồng bộ toàn bộ tầng Core API, bảng 13 mã lỗi chuẩn `1000–1012` và toàn bộ Repository/Mapper của `DrMayDayMobile` theo đặc tả 170 API (Google Sheet `1BEOfuJ68i6QYppHT7INlS7kCK1WsqC3BZE0cn5dDFkg`) đối chiếu trực tiếp với live OpenAPI `http://160.191.46.107:8090/v3/api-docs` (168 operations), sau đó hoàn thiện các tính năng Bệnh nhân & BHYT phía Bác sĩ còn thiếu ngay trên chuẩn API mới. Toàn bộ quá trình chạy trên nhánh tích hợp `feat/sync-team-api-170` để bảo toàn `main` đang nối Railway.

- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002 envelope/error code, ADR-0004 offline-first MMKV)
- **Trạng thái Git lúc khảo sát:** Nhánh `main` tại commit `e107d69`; 14 file modified do lệch LF/CRLF (dọn bằng `git checkout -- .` trước khi tách nhánh `feat/sync-team-api-170`), 36 file báo cáo kỹ thuật untracked giữ ngoài commit; `.worktrees/` và `worktrees/` đã có sẵn trong `.gitignore` (dòng 112–113).
- **Chiến lược nhánh (`branch_strategy`):** `integration-branch` — tách nhánh `feat/sync-team-api-170` từ `main` (`e107d69`) trước Wave 1; mọi nhánh Wave 1–3 merge vào `feat/sync-team-api-170`; Wave 4 chạy `combo-ship` trực tiếp trên `feat/sync-team-api-170` để đối chiếu `git diff main..HEAD` và chuẩn bị PR tổng vào `main` khi duyệt chuyển môi trường.
- **Lệnh kiểm chứng chuẩn:**
  - **Test:** `npm run test:ci`
  - **Typecheck:** `npm run typecheck`
  - **Lint:** `npm run lint`
  - **Build:** Không áp dụng (kiểm chứng qua TypeScript + Jest CI; native Android/iOS build kiểm chứng riêng khi chạy thiết bị thật)

## 2. Bảng Điều phối & Theo dõi Tiến độ

| Trạng thái | File                                                                                                       | Đầu việc                                                                                                                                                 | Ưu tiên | Skill / Combo (+ Bổ trợ)          | Cỡ  | Phụ thuộc                                                                                                   | Wave | Nhánh Git gợi ý                      |
| :--------- | :--------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :-------------------------------- | :-: | :---------------------------------------------------------------------------------------------------------- | :--: | :----------------------------------- |
| [x]        | [01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md)                     | Core API Contract, 13 mã lỗi 1000–1012, Silent Refresh `/refresh-token` & Cleartext `160.191.46.107`                                                     |   P0    | `combo-adjust`                    |  M  | Không có                                                                                                    |  1   | `feat/sync-w1-core-errors-cleartext` |
| [ ]        | [02-sync-auth-profile-avatar-notifications.md](./02-sync-auth-profile-avatar-notifications.md)             | Chặng 1 — Sync Auth (`/register`, `/refresh-token`), Profile (+ Avatar) & Notifications (`/notifications/token`)                                         |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                            |  2   | `feat/sync-w2-auth-profile-notif`    |
| [ ]        | [03-sync-media-attachments-lesion.md](./03-sync-media-attachments-lesion.md)                               | Chặng 1 — Sync Media (`/attachments`) & Lesion (`/lesion-episodes`, query params locations/photos)                                                       |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                            |  2   | `feat/sync-w2-media-lesion`          |
| [ ]        | [04-sync-dynamic-form-patient-records.md](./04-sync-dynamic-form-patient-records.md)                       | Chặng 1 — Sync Dynamic Form (`/templates/all`, `/medical_records`, `/answers`) & Patient Medical Records (`/patients/{id}/medical-records/history`)      |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                            |  2   | `feat/sync-w2-form-patient-records`  |
| [ ]        | [05-sync-uas7-scores-cycles.md](./05-sync-uas7-scores-cycles.md)                                           | Chặng 1 — Sync UAS7 (`/uas7-scores/*`, `/patients/{id}/uas7-cycles`, `/uas7-cycles/{id}`)                                                                |   P0    | `combo-adjust`                    |  S  | [01](./01-core-error-codes-refresh-cleartext.md)                                                            |  2   | `feat/sync-w2-uas7`                  |
| [ ]        | [06-sync-doctor-patients-clinical-proms-activity.md](./06-sync-doctor-patients-clinical-proms-activity.md) | Chặng 1 — Sync Doctor Patients (`/doctor/patients/search`), Clinical (`lab-results`, `prescriptions`, `stop-instructions`), PROMs & Activity Assessments |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                            |  2   | `feat/sync-w2-doctor-clinical-proms` |
| [ ]        | `07-triage-red-alert-screening.md` _(planned)_                                                             | Chặng 2 — Màn Sàng lọc Báo động đỏ (`/api/v1/triage/red-alert*`)                                                                                         |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                            |  3   | `feat/sync-w3-triage-red-alert`      |
| [ ]        | `08-aas7-diary-uas7-seven-day-strip.md` _(planned)_                                                        | Chặng 2 — Nhật ký AAS7 (`/api/v1/aas7-scores*`) & Dải 7 ngày UAS7                                                                                        |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [05](./05-sync-uas7-scores-cycles.md)                                                                       |  3   | `feat/sync-w3-aas7-uas7-strip`       |
| [ ]        | `09-pre-visit-report-b9-followup-display.md` _(planned)_                                                   | Chặng 2 — Báo cáo trước tái khám B.9 (`/exams/{id}/pre-visit-report`) & Hiển thị ngày hẹn tái khám + dặn dò                                              |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [04](./04-sync-dynamic-form-patient-records.md), [06](./06-sync-doctor-patients-clinical-proms-activity.md) |  3   | `feat/sync-w3-previsit-b9-followup`  |
| [ ]        | `10-patient-dynamic-form-mmkv-autosave.md` _(planned)_                                                     | Chặng 2 — Tự lưu nháp MMKV cho Dynamic Form Bệnh nhân                                                                                                    |   P1    | `combo-adjust`                    |  S  | [04](./04-sync-dynamic-form-patient-records.md)                                                             |  3   | `feat/sync-w3-form-mmkv-draft`       |
| [ ]        | `11-doctor-bhyt-display.md` _(planned)_                                                                    | Chặng 2 — Hiển thị BHYT phía Bác sĩ                                                                                                                      |   P1    | `combo-adjust`                    |  S  | [06](./06-sync-doctor-patients-clinical-proms-activity.md)                                                  |  3   | `feat/sync-w3-doctor-bhyt`           |
| [ ]        | `12-ship-sync-team-api-170.md` _(planned)_                                                                 | Chốt nhánh tích hợp `feat/sync-team-api-170`: Review diff, Regression Suite & `combo-ship`                                                               |   P0    | `combo-ship`                      |  S  | 02–11                                                                                                       |  4   | `feat/sync-team-api-170`             |

## 3. Sơ đồ Phụ thuộc

```mermaid
flowchart LR
  T01["01: Core 1000-1012 + Refresh + Cleartext"]
  T02["02: Auth + Profile/Avatar + Notif"]
  T03["03: Media + Lesion"]
  T04["04: Dynamic Form + Patient Records"]
  T05["05: UAS7 Scores & Cycles"]
  T06["06: Doctor Patients + Clinical + PROMs + Activity"]
  T07["07: Triage Red-Alert (planned)"]
  T08["08: AAS7 + 7-day UAS7 Strip (planned)"]
  T09["09: Pre-visit B.9 + Follow-up (planned)"]
  T10["10: Form MMKV Draft (planned)"]
  T11["11: Doctor BHYT UI (planned)"]
  T12["12: combo-ship (planned)"]

  T01 --> T02
  T01 --> T03
  T01 --> T04
  T01 --> T05
  T01 --> T06
  T01 --> T07
  T05 --> T08
  T04 --> T09
  T06 --> T09
  T04 --> T10
  T06 --> T11
  T02 --> T12
  T03 --> T12
  T07 --> T12
  T08 --> T12
  T09 --> T12
  T10 --> T12
  T11 --> T12
```

## 4. Lộ trình Thực thi theo Wave

- **Chuẩn bị trước Wave 1:**
  - Dọn 14 file lệch LF/CRLF trên `main` bằng `git checkout -- .` (giữ nguyên 36 file báo cáo kỹ thuật untracked ngoài commit).
  - Tách nhánh tích hợp `feat/sync-team-api-170` từ `main` (`e107d69`): `git checkout -b feat/sync-team-api-170`.
  - Commit thư mục `docs/dispatch/2026-12-20-sync-team-api-170/` lên `feat/sync-team-api-170` trước khi mở worktree song song (`.worktrees/` đã có trong `.gitignore`).
  - Chỉ đánh dấu `[x]` trên `00-INDEX.md` tại `feat/sync-team-api-170` sau khi merge từng nhánh và dọn worktree; YAML `status` sẽ được đồng bộ khi chạy Resume Dispatch.
- **Wave 1 (Tuần tự — 1 worker nền tảng):**
  - [01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md) (`combo-adjust`): chốt 13 mã lỗi `1000–1012` (đổi `1001` từ success thành validation error), silent refresh `/api/v1/auth/refresh-token`, `API_BASE_URL` sang `http://160.191.46.107:8090` và cleartext HTTP Android/iOS.
  - **Cổng qua Wave 2:** Merge `#01` vào `feat/sync-team-api-170`, tích `[x]` và chạy `npm run typecheck && npm run test:ci` xanh.
- **Wave 2 (Chặng 1 — 5 workers song song an toàn qua `using-git-worktrees` / `/swarm`):**
  - [02-sync-auth-profile-avatar-notifications.md](./02-sync-auth-profile-avatar-notifications.md), [03-sync-media-attachments-lesion.md](./03-sync-media-attachments-lesion.md), [04-sync-dynamic-form-patient-records.md](./04-sync-dynamic-form-patient-records.md), [05-sync-uas7-scores-cycles.md](./05-sync-uas7-scores-cycles.md), [06-sync-doctor-patients-clinical-proms-activity.md](./06-sync-doctor-patients-clinical-proms-activity.md): `files_owned` tách biệt hoàn toàn 100%, mỗi nhánh tách từ `feat/sync-team-api-170` trên worktree riêng.
  - **Cổng qua Wave 3:** Merge toàn bộ 5 nhánh Wave 2 vào `feat/sync-team-api-170`, dọn worktree bằng `git worktree remove`, tích `[x]` và chạy `npm run typecheck && npm run lint && npm run test:ci` xanh.
- **Wave 3 & Wave 4 (Resume Dispatch — Chặng 2 & Chốt nhánh):**
  - Gọi lại `combo-dispatch` trỏ vào `docs/dispatch/2026-12-20-sync-team-api-170/00-INDEX.md` để đồng bộ YAML `status` theo `[x]`, đối chiếu contract mới sau Wave 2 và xuất tiếp 6 brief `#07`–`#12` (bao gồm điểm vào màn Báo động đỏ `#07` trên `MedicalRecordHistoryScreen` + trước `ClassifyStart`).

## 5. Bản đồ Vùng File / State Dùng Chung (Overlap Map)

| File / Vùng State                                                                                                         |        Loại         | Các Task chạm tới (theo Wave)                                                                                                                                                                         | Rủi ro & Cách giải quyết xung đột                                                       |
| :------------------------------------------------------------------------------------------------------------------------ | :-----------------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------- |
| `src/contracts/api.contract.ts`, `src/core/api/errorCodes.ts`, `src/core/api/interceptors.ts`                             |      **Hard**       | [01](./01-core-error-codes-refresh-cleartext.md) (Wave 1) → [02](./02-sync-auth-profile-avatar-notifications.md)–[06](./06-sync-doctor-patients-clinical-proms-activity.md) (Wave 2, chỉ đọc)         | Tách riêng `#01` ở Wave 1; toàn bộ Wave 2 chỉ tiêu thụ contract mới sau khi `#01` merge |
| `src/contracts/medicalRecord.contract.ts`, `src/contracts/uas7.contract.ts`, `src/contracts/doctorClinicalV3.contract.ts` |      **Hard**       | Wave 2 ([04](./04-sync-dynamic-form-patient-records.md), [05](./05-sync-uas7-scores-cycles.md), [06](./06-sync-doctor-patients-clinical-proms-activity.md)) → Wave 3 (`08`, `09`, `10`, `11` planned) | Chốt toàn bộ DTO/Repository ở Wave 2 rồi mới Resume Dispatch xuất Wave 3                |
| `src/core/navigation/routeTypes.ts`, `src/features/medical-record/navigation/PatientRecordNavigator.tsx`                  | **Soft (Additive)** | Wave 3 (`07`, `08`, `09` planned)                                                                                                                                                                     | Khai báo `files_additive_hub` ở Wave 3; mỗi nhánh chỉ thêm route/screen độc lập         |

## 6. Cách kích hoạt nhanh cho phiên chat mới

Mở phiên chat mới sạch context tại repo (đúng nhánh nền `feat/sync-team-api-170`), rồi gửi 1 dòng:

> `Đọc và thực thi theo docs/dispatch/2026-12-20-sync-team-api-170/01-core-error-codes-refresh-cleartext.md`
