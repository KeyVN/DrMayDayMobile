---
type: dispatch-index
batch: sync-team-api-170
created: 2026-12-20
repo_base_branch: feat/sync-team-api-170
pr_target_branch: main
branch_strategy: integration-branch
export_mode: full
backlog_items: 13
total_briefs: 13
exported_briefs: 13
planned_briefs: 0
waves: 4
status: in-progress
---

# Dispatch Index: Đồng bộ 170 API chuẩn nhóm & Hoàn thiện tính năng Bệnh nhân/Bác sĩ

## 1. Bối cảnh & Quy chuẩn Repo

Đồng bộ toàn bộ tầng Core API, bảng 13 mã lỗi chuẩn `1000–1012` và toàn bộ Repository/Mapper của `DrMayDayMobile` theo đặc tả 170 API (Google Sheet `1BEOfuJ68i6QYppHT7INlS7kCK1WsqC3BZE0cn5dDFkg`) đối chiếu trực tiếp với live OpenAPI `http://160.191.46.107:8090/v3/api-docs` (168 operations), sau đó hoàn thiện các tính năng Bệnh nhân, BHYT phía Bác sĩ và dọn sạch 15 suite test fail sau Chặng 1. Toàn bộ quá trình chạy trên nhánh tích hợp `feat/sync-team-api-170` để bảo toàn `main` đang nối Railway.

- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002 envelope/error code, ADR-0004 offline-first MMKV)
- **Trạng thái Git lúc Resume (HEAD `5f975f5`):** Đã merge xanh 6/6 brief Wave 1–2 (`#01`–`#06`, 0 conflict), dọn sạch `.worktrees/01..06`; `npm run typecheck` và `npm run lint` PASS (`0` errors); `npm test -- --forceExit` pass 71/86 suites (15 suite còn lại được chia gọn vào `#11` [2 suite] và `#13` [13 suite]); 4 mục báo cáo kỹ thuật untracked giữ ngoài commit; `.worktrees/` và `worktrees/` đã có sẵn trong `.gitignore` (dòng 112–113).
- **Chiến lược nhánh (`branch_strategy`):** `integration-branch` — mọi nhánh Wave 3 merge vào `feat/sync-team-api-170`; Wave 4 chạy `combo-ship` trực tiếp trên `feat/sync-team-api-170` để đối chiếu `git diff main..HEAD` và chuẩn bị PR tổng vào `main` khi duyệt chuyển môi trường.
- **Lệnh kiểm chứng chuẩn:**
  - **Test:** `npm run test:ci`
  - **Typecheck:** `npm run typecheck`
  - **Lint:** `npm run lint`
  - **Build:** Không áp dụng (kiểm chứng qua TypeScript + Jest CI; native Android/iOS build kiểm chứng riêng khi chạy thiết bị thật)

## 2. Bảng Điều phối & Theo dõi Tiến độ

| Trạng thái | File                                                                                                       | Đầu việc                                                                                                                                                 | Ưu tiên | Skill / Combo (+ Bổ trợ)          | Cỡ  | Phụ thuộc                                                                                                                                                                                                                                                                                 | Wave | Nhánh Git gợi ý                         |
| :--------- | :--------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :-------------------------------- | :-: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :-------------------------------------- |
| [x]        | [01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md)                     | Core API Contract, 13 mã lỗi 1000–1012, Silent Refresh `/refresh-token` & Cleartext `160.191.46.107`                                                     |   P0    | `combo-adjust`                    |  M  | Không có                                                                                                                                                                                                                                                                                  |  1   | `feat/sync-w1-core-errors-cleartext`    |
| [x]        | [02-sync-auth-profile-avatar-notifications.md](./02-sync-auth-profile-avatar-notifications.md)             | Chặng 1 — Sync Auth (`/register`, `/refresh-token`), Profile (+ Avatar) & Notifications (`/notifications/token`)                                         |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                                                                                                                                                                                                          |  2   | `feat/sync-w2-auth-profile-notif`       |
| [x]        | [03-sync-media-attachments-lesion.md](./03-sync-media-attachments-lesion.md)                               | Chặng 1 — Sync Media (`/attachments`) & Lesion (`/lesion-episodes`, query params locations/photos)                                                       |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                                                                                                                                                                                                          |  2   | `feat/sync-w2-media-lesion`             |
| [x]        | [04-sync-dynamic-form-patient-records.md](./04-sync-dynamic-form-patient-records.md)                       | Chặng 1 — Sync Dynamic Form (`/templates/all`, `/medical_records`, `/answers`) & Patient Medical Records (`/patients/{id}/medical-records/history`)      |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                                                                                                                                                                                                          |  2   | `feat/sync-w2-form-patient-records`     |
| [x]        | [05-sync-uas7-scores-cycles.md](./05-sync-uas7-scores-cycles.md)                                           | Chặng 1 — Sync UAS7 (`/uas7-scores/*`, `/patients/{id}/uas7-cycles`, `/uas7-cycles/{id}`)                                                                |   P0    | `combo-adjust`                    |  S  | [01](./01-core-error-codes-refresh-cleartext.md)                                                                                                                                                                                                                                          |  2   | `feat/sync-w2-uas7`                     |
| [x]        | [06-sync-doctor-patients-clinical-proms-activity.md](./06-sync-doctor-patients-clinical-proms-activity.md) | Chặng 1 — Sync Doctor Patients (`/doctor/patients/search`), Clinical (`lab-results`, `prescriptions`, `stop-instructions`), PROMs & Activity Assessments |   P0    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                                                                                                                                                                                                          |  2   | `feat/sync-w2-doctor-clinical-proms`    |
| [ ]        | [07-triage-red-alert-screening.md](./07-triage-red-alert-screening.md)                                     | Chặng 2 — Màn Sàng lọc Báo động đỏ (`/api/v1/triage/red-alert*`) + điểm vào `MedicalRecordHistoryScreen` & `ClassifyStartScreen`                         |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [01](./01-core-error-codes-refresh-cleartext.md)                                                                                                                                                                                                                                          |  3   | `feat/sync-w3-triage-red-alert`         |
| [ ]        | [08-aas7-diary-uas7-seven-day-strip.md](./08-aas7-diary-uas7-seven-day-strip.md)                           | Chặng 2 — Nhật ký AAS7 (`/api/v1/aas7-scores*`) & Dải 7 ngày UAS7                                                                                        |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [05](./05-sync-uas7-scores-cycles.md)                                                                                                                                                                                                                                                     |  3   | `feat/sync-w3-aas7-uas7-strip`          |
| [ ]        | [09-pre-visit-report-b9-followup-display.md](./09-pre-visit-report-b9-followup-display.md)                 | Chặng 2 — Báo cáo trước tái khám B.9 (`/exams/{id}/pre-visit-report`) & Hiển thị ngày hẹn tái khám + dặn dò                                              |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [04](./04-sync-dynamic-form-patient-records.md), [06](./06-sync-doctor-patients-clinical-proms-activity.md)                                                                                                                                                                               |  3   | `feat/sync-w3-previsit-b9-followup`     |
| [ ]        | [10-patient-dynamic-form-mmkv-autosave.md](./10-patient-dynamic-form-mmkv-autosave.md)                     | Chặng 2 — Tự lưu nháp MMKV cho Dynamic Form Bệnh nhân                                                                                                    |   P1    | `combo-adjust`                    |  S  | [04](./04-sync-dynamic-form-patient-records.md)                                                                                                                                                                                                                                           |  3   | `feat/sync-w3-form-mmkv-draft`          |
| [ ]        | [11-doctor-bhyt-display.md](./11-doctor-bhyt-display.md)                                                   | Chặng 2 — Hiển thị BHYT phía Bác sĩ (+ sửa 2 test fail thuộc màn hình này)                                                                               |   P1    | `combo-adjust`                    |  S  | [06](./06-sync-doctor-patients-clinical-proms-activity.md)                                                                                                                                                                                                                                |  3   | `feat/sync-w3-doctor-bhyt`              |
| [ ]        | [13-fix-legacy-error-codes-and-flaky-ui-tests.md](./13-fix-legacy-error-codes-and-flaky-ui-tests.md)       | Chặng 2 — Sửa 13 suite test fail còn lại sau Chặng 1 (3 mã lỗi cũ + 10 UI timeout/hydration)                                                             |   P1    | `combo-adjust`                    |  M  | [01](./01-core-error-codes-refresh-cleartext.md)–[06](./06-sync-doctor-patients-clinical-proms-activity.md)                                                                                                                                                                               |  3   | `fix/sync-w3-legacy-tests-and-timeouts` |
| [ ]        | [12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md)                                             | Chốt nhánh tích hợp `feat/sync-team-api-170`: Review diff, Regression Suite & `combo-ship`                                                               |   P0    | `combo-ship`                      |  S  | [07](./07-triage-red-alert-screening.md), [08](./08-aas7-diary-uas7-seven-day-strip.md), [09](./09-pre-visit-report-b9-followup-display.md), [10](./10-patient-dynamic-form-mmkv-autosave.md), [11](./11-doctor-bhyt-display.md), [13](./13-fix-legacy-error-codes-and-flaky-ui-tests.md) |  4   | `feat/sync-team-api-170`                |

## 3. Sơ đồ Phụ thuộc

```mermaid
flowchart LR
  T01["01: Core 1000-1012 + Refresh + Cleartext (done)"]
  T02["02: Auth + Profile/Avatar + Notif (done)"]
  T03["03: Media + Lesion (done)"]
  T04["04: Dynamic Form + Patient Records (done)"]
  T05["05: UAS7 Scores & Cycles (done)"]
  T06["06: Doctor Patients + Clinical + PROMs + Activity (done)"]
  T07["07: Triage Red-Alert"]
  T08["08: AAS7 + 7-day UAS7 Strip"]
  T09["09: Pre-visit B.9 + Follow-up"]
  T10["10: Form MMKV Draft"]
  T11["11: Doctor BHYT UI (+2 tests)"]
  T13["13: Fix 13 Failing Test Suites"]
  T12["12: combo-ship"]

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
  T02 --> T13
  T03 --> T13
  T04 --> T13
  T05 --> T13
  T06 --> T13
  T07 --> T12
  T08 --> T12
  T09 --> T12
  T10 --> T12
  T11 --> T12
  T13 --> T12
```

## 4. Lộ trình Thực thi theo Wave

- **Wave 1 & Wave 2:** Đã hoàn tất `[x]`, merge xanh vào `feat/sync-team-api-170` (`5f975f5`), dọn sạch toàn bộ worktree `.worktrees/01..06`.
- **Wave 3 (Chặng 2 — 6 workers song song an toàn qua `using-git-worktrees` / `/swarm`):**
  - [07-triage-red-alert-screening.md](./07-triage-red-alert-screening.md), [08-aas7-diary-uas7-seven-day-strip.md](./08-aas7-diary-uas7-seven-day-strip.md), [09-pre-visit-report-b9-followup-display.md](./09-pre-visit-report-b9-followup-display.md), [10-patient-dynamic-form-mmkv-autosave.md](./10-patient-dynamic-form-mmkv-autosave.md), [11-doctor-bhyt-display.md](./11-doctor-bhyt-display.md), [13-fix-legacy-error-codes-and-flaky-ui-tests.md](./13-fix-legacy-error-codes-and-flaky-ui-tests.md): `files_owned` rời nhau tuyệt đối 100%, mỗi nhánh tách từ `feat/sync-team-api-170` trên worktree riêng `.worktrees\<id>`.
  - **Cổng qua Wave 4:** Merge toàn bộ 6 nhánh Wave 3 vào `feat/sync-team-api-170`, gỡ Junction + xóa worktree, tích `[x]` và chạy `npm run typecheck && npm run lint && npm test -- --forceExit` xanh 100%.
- **Wave 4 (Chốt nhánh tích hợp):**
  - [12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md) (`combo-ship`): chạy trực tiếp trên `feat/sync-team-api-170`, đối chiếu `git diff main..HEAD`, audit cleartext scope, chạy regression suite và soạn PR tổng vào `main`.

## 5. Bản đồ Vùng File / State Dùng Chung (Overlap Map)

| File / Vùng State                                                                                                         |        Loại         | Các Task chạm tới (theo Wave)                                                                                                                                                        | Rủi ro & Cách giải quyết xung đột                                               |
| :------------------------------------------------------------------------------------------------------------------------ | :-----------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------ |
| `src/contracts/api.contract.ts`, `src/core/api/errorCodes.ts`, `src/core/api/interceptors.ts`                             |      **Hard**       | [01](./01-core-error-codes-refresh-cleartext.md) (Wave 1, done) → Wave 2 (done) → Wave 3 (chỉ đọc)                                                                                   | Đã chốt ở Wave 1; Wave 3 chỉ tiêu thụ                                           |
| `src/contracts/medicalRecord.contract.ts`, `src/contracts/uas7.contract.ts`, `src/contracts/doctorClinicalV3.contract.ts` |      **Hard**       | Wave 2 ([04](./04-sync-dynamic-form-patient-records.md), [05](./05-sync-uas7-scores-cycles.md), [06](./06-sync-doctor-patients-clinical-proms-activity.md), done) → Wave 3 (chỉ đọc) | Đã chốt ở Wave 2; Wave 3 chỉ tiêu thụ                                           |
| `src/core/navigation/routeTypes.ts`                                                                                       | **Soft (Additive)** | [07](./07-triage-red-alert-screening.md) + [08](./08-aas7-diary-uas7-seven-day-strip.md) + [09](./09-pre-visit-report-b9-followup-display.md) (Wave 3)                               | Mỗi nhánh chỉ thêm type route độc lập; khi merge tuần tự giữ cả 3 khai báo mới  |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx`                                                       | **Soft (Additive)** | [07](./07-triage-red-alert-screening.md) + [09](./09-pre-visit-report-b9-followup-display.md) (Wave 3)                                                                               | Mỗi nhánh chỉ thêm `<Stack.Screen>` độc lập; khi merge tuần tự giữ cả 2 màn mới |
| `DoctorPatientRecordsScreen.test.tsx`, `DoctorPreExamSummaryScreen.test.tsx`                                              |      **Owned**      | Chỉ [11](./11-doctor-bhyt-display.md) (Wave 3); [13](./13-fix-legacy-error-codes-and-flaky-ui-tests.md) giữ 13 suite còn lại                                                         | Đã tách rời tuyệt đối giữa `#11` và `#13`, 0 overlap                            |

## 6. Cách kích hoạt nhanh cho phiên chat mới

Mở phiên chat mới sạch context tại repo (đúng nhánh nền `feat/sync-team-api-170`), rồi gửi 1 dòng (hoặc bung song song cả 6 brief Wave 3 bằng `/swarm-v1`):

> `Đọc và thực thi theo docs/dispatch/2026-12-20-sync-team-api-170/07-triage-red-alert-screening.md`
