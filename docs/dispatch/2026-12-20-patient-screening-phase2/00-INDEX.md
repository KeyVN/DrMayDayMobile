---
type: dispatch-index
batch: patient-screening-phase2
created: 2026-12-20
repo_base_branch: feat/sync-team-api-170
pr_target_branch: main
branch_strategy: integration-branch
export_mode: incremental
backlog_items: 9
total_briefs: 10
exported_briefs: 7
planned_briefs: 3
waves: 4
status: in-progress
---

# Dispatch Index: Đợt 2 — Hoàn thiện 9 tính năng Sàng lọc Bệnh nhân (Mobile)

## 1. Bối cảnh & Quy chuẩn Repo

Hoàn thiện 9 hạng mục còn thiếu phía Bệnh nhân (Mục 4, 5, 6, 7, 8, 9, 11, 12, 13 theo `D:\DrMayDay\Doi_soat_chuc_nang_DrMayDay.xlsx` và `Mobile_app_mockup_slide_deck-2.pptx` slide p6–p15) trên `DrMayDayMobile`, giữ tương thích ngược 100% với server nhóm `http://160.191.46.107:8090` (104 paths OpenAPI đã đối chiếu) và giữ nguyên chuẩn giao diện **Warm Paper & Ink V3** (`src/core/theme/tokens.ts`, `src/core/ui/*`, dùng `StyleSheet.create` không thêm inline styles mới). Toàn bộ đợt này tích hợp trực tiếp lên nhánh `feat/sync-team-api-170` để giữ nguyên `main` nối Railway.

- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0004 MMKV mã hóa `drmayday-medical-cache`, ADR-0005 Dynamic Form 4 tầng), `jest.config.js` (coverage `>= 80%` cho `src/core/` và 9 engine/validator lõi gồm `visibilityEngine.ts`, `answerReducer.ts`, `formValidator.ts`).
- **Trạng thái Git lúc khảo sát:** Nhánh nền `feat/sync-team-api-170` (HEAD `25a5973`, 93/93 suites PASS); 4 mục báo cáo kỹ thuật untracked (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`) giữ ngoài commit; `.worktrees/` đã có trong `.gitignore` (dòng 112), tiếp tục dùng `.worktrees/<id>` cho các phiên song song.
- **Chiến lược nhánh (`branch_strategy`):** `integration-branch` — toàn bộ nhánh task Wave 1–3 tách từ và merge lần lượt vào `feat/sync-team-api-170`; Wave 4 chạy `combo-ship` trực tiếp trên `feat/sync-team-api-170` để đối chiếu `git diff main..HEAD` và mở 1 PR tổng vào `main` khi duyệt.
- **Lệnh kiểm chứng chuẩn:**
  - **Test:** `npm run test:ci` (và `npm run test:ci -- --coverage` để kiểm tra ngưỡng `>= 80%`)
  - **Typecheck:** `npm run typecheck`
  - **Lint:** `npm run lint`
  - **Build:** Không áp dụng (kiểm chứng qua TypeScript + ESLint + Jest CI; native Android/iOS build kiểm chứng riêng trên thiết bị thật)

## 2. Bảng Điều phối & Theo dõi Tiến độ

| Trạng thái | File                                                                                                 | Đầu việc                                                                                                                                                          | Ưu tiên | Skill / Combo (+ Bổ trợ)          | Cỡ  | Phụ thuộc                                                                                                                                                                                                                                  | Wave | Nhánh Git gợi ý                     |
| :--------- | :--------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :-------------------------------- | :-: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--: | :---------------------------------- |
| [x]        | [01-section-visibility-and-chronic-b-template.md](./01-section-visibility-and-chronic-b-template.md) | Mục 12 (p10–p12): Ẩn/hiện cấp Section (`B.3`/`B.4` theo `B.2`) trên `visibilityEngine` & `DynamicFormWizard` + fallback 56 câu `B.1–B.10`                         |   P1    | `combo-adjust`                    |  M  | Không có                                                                                                                                                                                                                                   |  1   | `feat/p2-w1-section-visibility`     |
| [x]        | [02-screening-contract-and-allergy-triggers.md](./02-screening-contract-and-allergy-triggers.md)     | Mục 5 (p6 — 3.2): Contract + MMKV mã hóa `screeningDraftStore` + Bước khai báo 4 nhóm dị nguyên, tái phản ứng, phản vệ & bệnh nền                                 |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | Không có                                                                                                                                                                                                                                   |  1   | `feat/p2-w1-screening-allergy`      |
| [x]        | [03-acute-branch-guidance-screen.md](./03-acute-branch-guidance-screen.md)                           | Mục 8 (p7): Màn tư vấn mức độ Nhánh A (`< 6 tuần`) — theo dõi tại nhà vs đến viện & mốc quay lại viện                                                             |   P1    | `combo-feature` + `ui-ux-pro-max` |  S  | Không có                                                                                                                                                                                                                                   |  1   | `feat/p2-w1-acute-guidance`         |
| [x]        | [04-chronic-subgroup-guidance-screen.md](./04-chronic-subgroup-guidance-screen.md)                   | Mục 11 (p9): Màn cảnh báo & định hướng 4 phân nhóm mạn (CSU, CIndU, CSU+CIndU, phù mạch đơn thuần) + thang điểm `UAS7`/`AAS7`                                     |   P1    | `combo-feature` + `ui-ux-pro-max` |  S  | Không có                                                                                                                                                                                                                                   |  1   | `feat/p2-w1-chronic-subgroup`       |
| [ ]        | [05-photo-comparison-screening.md](./05-photo-comparison-screening.md)                               | Mục 4 (p6 — 3.1): Bước chụp ảnh mới & so sánh ảnh lần trước (tái sử dụng `LesionProgressGallery` & `lesionRepository`/`mediaRepository`)                          |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [02](./02-screening-contract-and-allergy-triggers.md)                                                                                                                                                                                      |  2   | `feat/p2-w2-photo-comparison`       |
| [ ]        | [06-risk-warning-nearest-branches.md](./06-risk-warning-nearest-branches.md)                         | Mục 6 (p6 — 3.3): Rule đánh giá nguy cơ + màn cảnh báo nhập viện nêu rõ căn cứ + nút xem cơ sở y tế gần nhất (`/api/v1/branches` + mở bản đồ)                     |   P0    | `combo-feature` + `ui-ux-pro-max` |  M  | [02](./02-screening-contract-and-allergy-triggers.md)                                                                                                                                                                                      |  2   | `feat/p2-w2-risk-warning-branches`  |
| [ ]        | [07-matrix-cards-and-medication-list.md](./07-matrix-cards-and-medication-list.md)                   | Mục 13 (p13–p15): Tách bảng ma trận thành thẻ dọc + kiểu câu hỏi danh sách thuốc nhiều dòng (`+ Thêm`/`Xóa` + chụp vỏ thuốc `MediaPickerStrip`)                   |   P1    | `combo-feature` + `ui-ux-pro-max` |  M  | [01](./01-section-visibility-and-chronic-b-template.md)                                                                                                                                                                                    |  2   | `feat/p2-w2-matrix-medication-list` |
| [ ]        | `08-acute-organ-3tier-wizard-a1-a9.md` _(planned)_                                                   | Mục 9 (p7–p8): Nâng cấp `DynamicFormWizard` hỗ trợ thẻ 3 tầng theo cơ quan (da, hô hấp, tuần hoàn, tiêu hóa) + fallback 9 phần `A.1–A.9`                          |   P1    | `combo-adjust` + `ui-ux-pro-max`  |  M  | [01](./01-section-visibility-and-chronic-b-template.md), [07](./07-matrix-cards-and-medication-list.md)                                                                                                                                    |  3   | `feat/p2-w3-organ-3tier-a1-a9`      |
| [ ]        | `09-screening-prefill-and-flow-wiring.md` _(planned)_                                                | Mục 7 (p6 → B.3/B.4/B.7): Mapping & truyền state prefill Bước 3 sang `B.3`/`B.4`/`B.7` + nối trọn luồng `ClassifyStart` → Bước 3 → Tư vấn → `CreateMedicalRecord` |   P1    | `combo-adjust`                    |  M  | [01](./01-section-visibility-and-chronic-b-template.md), [03](./03-acute-branch-guidance-screen.md), [04](./04-chronic-subgroup-guidance-screen.md), [05](./05-photo-comparison-screening.md), [06](./06-risk-warning-nearest-branches.md) |  3   | `feat/p2-w3-prefill-flow-wiring`    |
| [ ]        | `10-ship-patient-screening-phase2.md` _(planned)_                                                    | Chốt nhánh tích hợp `feat/sync-team-api-170`: Review diff tổng, kiểm chứng coverage `>= 80%` & `combo-ship` vào `main`                                            |   P0    | `combo-ship`                      |  S  | `08` _(planned)_, `09` _(planned)_                                                                                                                                                                                                         |  4   | `feat/sync-team-api-170`            |

## 3. Sơ đồ Phụ thuộc

```mermaid
flowchart LR
  T01["01: Section Visibility + B.1-B.10 (done)"]
  T02["02: Screening Contract + 4 nhóm dị nguyên (done)"]
  T03["03: Màn tư vấn Nhánh A (done)"]
  T04["04: Màn 4 phân nhóm mạn (done)"]
  T05["05: Chụp & so sánh ảnh"]
  T06["06: Rule nguy cơ + CSYT gần nhất"]
  T07["07: Matrix Cards + Medication List"]
  T08["08: Thẻ 3 tầng cơ quan A.1-A.9 (planned)"]
  T09["09: Prefill B.3/B.4/B.7 + Nối luồng (planned)"]
  T10["10: combo-ship (planned)"]

  T01 --> T07
  T01 --> T08
  T07 --> T08
  T02 --> T05
  T02 --> T06
  T01 --> T09
  T03 --> T09
  T04 --> T09
  T05 --> T09
  T06 --> T09
  T08 --> T10
  T09 --> T10
```

## 4. Lộ trình Thực thi theo Wave

- **Chuẩn bị trước Wave 1:**
  - Commit thư mục `docs/dispatch/2026-12-20-patient-screening-phase2/` trực tiếp lên nhánh tích hợp `feat/sync-team-api-170` (chỉ `git add docs/dispatch/2026-12-20-patient-screening-phase2/`, giữ nguyên 4 mục báo cáo kỹ thuật untracked ngoài commit) trước khi mở worktree song song để mọi worktree `.worktrees/<id>` đều thấy bộ brief và link `./` hoạt động.
  - `.worktrees/` đã có trong `.gitignore` (dòng 112); sử dụng nhất quán thư mục `.worktrees/<id>` cho mọi nhánh song song.
  - Chỉ đánh dấu `[x]` trên `00-INDEX.md` tại `feat/sync-team-api-170` sau khi merge từng nhánh và dọn worktree; YAML `status` sẽ được đồng bộ khi chạy Resume Dispatch.
- **Wave 1 (Đã hoàn tất `[x]`):** Cả 4 nhánh (`#01`–`#04`) đã merge xanh vào `feat/sync-team-api-170` (`41a64cd`), dọn sạch `.worktrees/01..04`, `typecheck` + `lint` + `test:ci --coverage` (`98/98` suites, `780/780` tests) PASS 100%.
- **Wave 2 (Chạy được ngay — 3 workers song song an toàn qua `using-git-worktrees` / `/swarm`):**
  - [05-photo-comparison-screening.md](./05-photo-comparison-screening.md) (`combo-feature` + `ui-ux-pro-max`), [06-risk-warning-nearest-branches.md](./06-risk-warning-nearest-branches.md) (`combo-feature` + `ui-ux-pro-max`), [07-matrix-cards-and-medication-list.md](./07-matrix-cards-and-medication-list.md) (`combo-feature` + `ui-ux-pro-max`): `files_owned` tách biệt tuyệt đối 100%; chỉ `#05` và `#06` dùng chung `files_additive_hub` (`routeTypes.ts`, `PatientRecordNavigator.tsx`).
  - **Cổng qua Wave 3:** Merge cả 3 nhánh Wave 2 vào `feat/sync-team-api-170`, dọn worktree `.worktrees/05..07`, tích `[x]` và chạy `npm run typecheck`, `npm run lint`, `npm run test:ci -- --coverage` xanh 100%.
- **Wave 3–4 (Resume Dispatch):** Sau khi Wave 2 merge, gọi lại `combo-dispatch` trỏ vào `docs/dispatch/2026-12-20-patient-screening-phase2/00-INDEX.md` để đồng bộ YAML `status` theo `[x]` và xuất tiếp các brief `planned` (`08`–`10`).

## 5. Bản đồ Vùng File / State Dùng Chung (Overlap Map)

| File / Vùng State                                                                                             |        Loại         | Các Task chạm tới (theo Wave)                                                                                                                                                      | Rủi ro & Cách giải quyết xung đột                                                                                 |
| :------------------------------------------------------------------------------------------------------------ | :-----------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------- |
| `src/contracts/template.contract.ts`, `src/features/dynamic-form/api/templateRepository.ts`                   |      **Hard**       | [01](./01-section-visibility-and-chronic-b-template.md) (Wave 1) → `07` _(planned, Wave 2)_ → `08` _(planned, Wave 3)_                                                             | Tách tuần tự qua 3 Wave nối tiếp; Wave sau đối chiếu diff sau khi Wave trước merge                                |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`                                                  |      **Hard**       | [01](./01-section-visibility-and-chronic-b-template.md) (Wave 1) → `08` _(planned, Wave 3)_                                                                                        | Tách Wave nối tiếp; `07` (Wave 2) chỉ chạm `QuestionItem.tsx`                                                     |
| `src/features/dynamic-form/engine/answerReducer.ts`, `src/features/dynamic-form/engine/formValidator.ts`      |      **Hard**       | [01](./01-section-visibility-and-chronic-b-template.md) (Wave 1) → `07` _(planned, Wave 2)_                                                                                        | Tách Wave nối tiếp; giữ ngưỡng coverage `>= 80%`                                                                  |
| `src/contracts/patientScreening.contract.ts`, `src/features/patient-screening/storage/screeningDraftStore.ts` |      **Hard**       | [02](./02-screening-contract-and-allergy-triggers.md) (Wave 1) → `05`, `06` _(planned, Wave 2 chỉ đọc/dùng)_ → `09` _(planned, Wave 3 chỉ đọc)_                                    | `#02` định nghĩa đủ schema nền cho ảnh so sánh, nguy cơ và prefill ngay ở Wave 1                                  |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx`, `CreateMedicalRecordScreen.tsx`                |      **Hard**       | Chỉ `09` _(planned, Wave 3)_                                                                                                                                                       | Chỉ 1 task duy nhất nối luồng điều hướng ở Wave 3, tránh xung đột với Wave 1–2                                    |
| `src/core/navigation/routeTypes.ts`                                                                           | **Soft (Additive)** | [02](./02-screening-contract-and-allergy-triggers.md) + [03](./03-acute-branch-guidance-screen.md) + [04](./04-chronic-subgroup-guidance-screen.md) (Wave 1); `05` + `06` (Wave 2) | Mỗi nhánh chỉ thêm khai báo route độc lập trong `PatientRecordStackParamList`; khi merge giữ toàn bộ các dòng mới |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx`                                           | **Soft (Additive)** | [02](./02-screening-contract-and-allergy-triggers.md) + [03](./03-acute-branch-guidance-screen.md) + [04](./04-chronic-subgroup-guidance-screen.md) (Wave 1); `05` + `06` (Wave 2) | Mỗi nhánh chỉ thêm `<Stack.Screen>` độc lập; khi merge giữ toàn bộ màn hình mới                                   |

## 6. Cách kích hoạt nhanh cho phiên chat mới

Mở phiên chat mới sạch context tại repo (đúng nhánh nền `feat/sync-team-api-170` sau khi đã commit thư mục dispatch này), rồi gửi 1 dòng (hoặc chạy song song cả 4 brief Wave 1 bằng `/swarm`):

> `Đọc và thực thi theo docs/dispatch/2026-12-20-patient-screening-phase2/01-section-visibility-and-chronic-b-template.md`
