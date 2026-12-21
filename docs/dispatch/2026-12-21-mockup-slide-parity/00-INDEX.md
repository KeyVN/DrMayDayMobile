---
type: dispatch-index
batch: mockup-slide-parity
created: 2026-12-21
repo_base_branch: feat/sync-team-api-170
pr_target_branch: main
branch_strategy: integration-branch
export_mode: full
backlog_items: 6
total_briefs: 6
exported_briefs: 6
planned_briefs: 0
waves: 3
status: in-progress
---

# Dispatch Index: Đợt 3 — Đồng bộ 100% Chi tiết Mockup 17 Slides (`Mobile_app_mockup_slide_deck-2.pptx`)

## 1. Bối cảnh & Quy chuẩn Repo

Hoàn thiện toàn bộ các chi tiết UX/UI và cấu trúc câu hỏi còn lệch so với 17 slide mockup của `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` trên `DrMayDayMobile` (tích hợp trực tiếp trên `feat/sync-team-api-170`, bảo toàn `main` nối Railway), giữ tương thích ngược 100% với server `http://160.191.46.107:8090`, không làm hồi quy luồng Bác sĩ (`DoctorCreateMedicalRecord`) hay integration test `patientFlow.test.tsx`.

- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0004 MMKV mã hóa `drmayday-medical-cache`, ADR-0005 Dynamic Form 4 tầng), `jest.config.js` (`coverageThreshold >= 80%`), Warm Paper & Ink V3 (`src/core/theme/tokens.ts`, `src/core/ui/*`, chỉ dùng `StyleSheet.create`, không thêm inline styles mới).
- **Trạng thái Git lúc khảo sát:** Nhánh nền `feat/sync-team-api-170` (HEAD `5a7e3ea`, `106/106` suites, `852/852` tests PASS, `0` lỗi TypeScript/ESLint); 4 mục báo cáo kỹ thuật untracked (`docs/MOBILE_TECHNICAL_REPORT.md`, `docs/diagrams/`, `docs/report-figures/`, `scripts/export-mobile-report-docx.py`) giữ ngoài commit; `.worktrees/` đã có trong `.gitignore` (dòng 112).
- **Chiến lược nhánh (`branch_strategy`):** `integration-branch` — toàn bộ nhánh Wave 1–2 tách từ và merge `--no-ff` vào `feat/sync-team-api-170`; Wave 3 chạy `combo-ship` trực tiếp trên `feat/sync-team-api-170` để chốt theo Phương án C (push sao lưu nhánh riêng, không chạm `main`).
- **Lệnh kiểm chứng chuẩn:**
  - **Test:** `npm run test:ci -- --coverage`
  - **Typecheck:** `npm run typecheck`
  - **Lint:** `npm run lint`
  - **Build:** Không áp dụng (kiểm chứng qua TypeScript + ESLint + Jest CI)

## 2. Bảng Điều phối & Theo dõi Tiến độ

| Trạng thái | File                                                                                                         | Đầu việc                                                                                                                                                                             | Ưu tiên | Skill / Combo (+ Bổ trợ)         | Cỡ  | Phụ thuộc                                                                                                                                                                                                           | Wave | Nhánh Git gợi ý                 |
| :--------- | :----------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-----: | :------------------------------- | :-: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--: | :------------------------------ |
| [x]        | [01-prelogin-red-alert-and-first-aid.md](./01-prelogin-red-alert-and-first-aid.md)                           | Slide 1 & 3: Bước 0 trước đăng nhập (`LoginScreen` + `AuthNavigator`), auto-attach sau login (MMKV mã hóa) & Màn 0.3 sơ cứu chờ 115                                                  |   P0    | `combo-adjust` + `ui-ux-pro-max` |  M  | Không có                                                                                                                                                                                                            |  1   | `feat/p3-w1-prelogin-red-alert` |
| [x]        | [02-chronic-b-template-slide-10-14-parity.md](./02-chronic-b-template-slide-10-14-parity.md)                 | Slide 10–14: Đồng bộ 100% `chronicBTemplateFallback.ts` (`matrix_cards` B.3c, `medication_list` B.6, 10 đề mục chuẩn, 7 mục B.7 + Viêm nhiễm mạn tính) & `screeningPrefillMapper.ts` |   P1    | `combo-adjust`                   |  M  | Không có                                                                                                                                                                                                            |  1   | `feat/p3-w1-chronic-b-parity`   |
| [x]        | [03-previsit-b9-side-effect-chips-and-b10-gallery.md](./03-previsit-b9-side-effect-chips-and-b10-gallery.md) | Slide 15: Hoàn thiện `PreVisitReportScreen` (câu trấn an B.9a, 5 chip tác dụng phụ B.9b & `PreVisitPhotoTimelineCard` B.10)                                                          |   P1    | `combo-adjust` + `ui-ux-pro-max` |  M  | Không có                                                                                                                                                                                                            |  1   | `feat/p3-w1-previsit-b9-b10`    |
| [x]        | [05-aas7-three-shift-time-presets.md](./05-aas7-three-shift-time-presets.md)                                 | Slide 16: Đồng bộ 3 ca giờ (`0h–8h`, `8h–16h`, `16h–0h`), disclaimer bản dịch AAS7 & hướng dẫn chọn UAS7/AAS7 trên `Aas7DiaryScreen`                                                 |   P2    | `combo-adjust`                   |  S  | Không có                                                                                                                                                                                                            |  1   | `feat/p3-w1-aas7-three-shifts`  |
| [x]        | [04-section-map-a1-chips-and-step2-visual-cards.md](./04-section-map-a1-chips-and-step2-visual-cards.md)     | Slide 5, 7, 10: `SectionMapSheet` (`A.map`/`B.map`) trên `DynamicFormWizard`, chip mốc nhanh A.1 & thẻ trực quan Bước 2 trên `ClassifyStartScreen`                                   |   P1    | `combo-adjust` + `ui-ux-pro-max` |  M  | [02](./02-chronic-b-template-slide-10-14-parity.md)                                                                                                                                                                 |  2   | `feat/p3-w2-section-map-step2`  |
| [ ]        | [06-ship-mockup-slide-parity.md](./06-ship-mockup-slide-parity.md)                                           | Chốt nhánh tích hợp `feat/sync-team-api-170`: Review `git diff 5a7e3ea..HEAD`, Full Gate (`coverage >= 80%`) & chốt theo Phương án C                                                 |   P0    | `combo-ship`                     |  S  | [01](./01-prelogin-red-alert-and-first-aid.md), [03](./03-previsit-b9-side-effect-chips-and-b10-gallery.md), [04](./04-section-map-a1-chips-and-step2-visual-cards.md), [05](./05-aas7-three-shift-time-presets.md) |  3   | `feat/sync-team-api-170`        |

### Các mục giữ ngoài phạm vi đợt này (Bị chặn bởi Backend / Bác sĩ)

- **Manual / Ngoài repo (Slide 4):** Tra cứu Mã HIS và trường Chiều cao / Cân nặng trên `/api/v1/profile/patient` — chờ Backend mở schema/endpoint.
- **Manual / Ngoài repo (Slide 16):** Bộ câu hỏi từng câu UCT, AECT, DLQI, CU-Q2oL — chờ đội ngũ y khoa cung cấp bản tiếng Việt chuẩn hóa.

## 3. Sơ đồ Phụ thuộc

```mermaid
flowchart LR
  T01["01: Bước 0 pre-login + Màn 0.3 sơ cứu"]
  T02["02: Đồng bộ B.1-B.10 Slide 10-14"]
  T03["03: PreVisit B.9 chips + B.10 timeline"]
  T05["05: AAS7 3 ca giờ Slide 16"]
  T04["04: SectionMapSheet + A.1 chips + Bước 2 cards"]
  T06["06: combo-ship Phương án C"]

  T02 --> T04
  T01 --> T06
  T03 --> T06
  T04 --> T06
  T05 --> T06
```

## 4. Lộ trình Thực thi theo Wave

- **Chuẩn bị trước Wave 1:**
  - Commit riêng thư mục `docs/dispatch/2026-12-21-mockup-slide-parity/` bằng `git add -f` lên `feat/sync-team-api-170` (giữ nguyên 4 mục báo cáo kỹ thuật untracked ngoài commit) trước khi mở worktree song song.
  - `.worktrees/` đã có trong `.gitignore` (dòng 112); dùng `.worktrees/01..05` + Windows Junction `node_modules` cho các nhánh song song.
- **Wave 1 (Chạy được ngay — 4 workers song song an toàn qua `using-git-worktrees` / `/swarm`):**
  - [01-prelogin-red-alert-and-first-aid.md](./01-prelogin-red-alert-and-first-aid.md), [02-chronic-b-template-slide-10-14-parity.md](./02-chronic-b-template-slide-10-14-parity.md), [03-previsit-b9-side-effect-chips-and-b10-gallery.md](./03-previsit-b9-side-effect-chips-and-b10-gallery.md), [05-aas7-three-shift-time-presets.md](./05-aas7-three-shift-time-presets.md): `files_owned` tách biệt tuyệt đối 100%, `files_additive_hub` rỗng (`[]`).
  - **Cổng qua Wave 2:** Merge cả 4 nhánh Wave 1 vào `feat/sync-team-api-170`, dọn `.worktrees/01,02,03,05`, tích `[x]` và chạy `npm run typecheck`, `npm run lint`, `npm run test:ci -- --coverage` xanh 100%.
- **Wave 2 (Chờ `#02` merge — 1 worker độc lập):**
  - [04-section-map-a1-chips-and-step2-visual-cards.md](./04-section-map-a1-chips-and-step2-visual-cards.md): chạy sau khi `#02` merge để tránh Hard Overlap trên `DynamicFormWizard.test.tsx`.
  - **Cổng qua Wave 3:** Merge `#04`, dọn `.worktrees/04`, tích `[x]` và chạy full gate xanh 100%.
- **Wave 3 (Chốt nhánh tích hợp — đứng 1 mình):**
  - [06-ship-mockup-slide-parity.md](./06-ship-mockup-slide-parity.md) (`combo-ship`): chạy trực tiếp trên `feat/sync-team-api-170`, review `git diff 5a7e3ea..HEAD`, xác nhận full gate và chốt theo Phương án C.

## 5. Bản đồ Vùng File / State Dùng Chung (Overlap Map)

| File / Vùng State                                            |     Loại      | Các Task chạm tới (theo Wave)                                                                                                     | Rủi ro & Cách giải quyết xung đột                                                                                   |
| :----------------------------------------------------------- | :-----------: | :-------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx` |   **Hard**    | [02](./02-chronic-b-template-slide-10-14-parity.md) (Wave 1) → [04](./04-section-map-a1-chips-and-step2-visual-cards.md) (Wave 2) | Tách 2 Wave nối tiếp; `#04` đối chiếu diff `#02` trước khi thêm test `SectionMapSheet`                              |
| `src/core/navigation/routeTypes.ts`                          |   **Owned**   | Chỉ [01](./01-prelogin-red-alert-and-first-aid.md) (Wave 1)                                                                       | Không có task nào khác trong đợt này chạm `routeTypes.ts`                                                           |
| `__tests__/integration/patientFlow.test.tsx`                 | **Read-only** | Không ai sửa                                                                                                                      | Giữ nguyên toàn bộ `testID` cũ trên `LoginScreen`, `ClassifyStartScreen`, `PreVisitReportScreen`, `Aas7DiaryScreen` |

## 6. Cách kích hoạt nhanh cho phiên chat mới

Mở phiên chat mới sạch context tại repo (đúng nhánh nền `feat/sync-team-api-170` sau khi đã commit thư mục dispatch này), rồi gửi 1 dòng (hoặc chạy song song 4 brief Wave 1 bằng `/swarm`):

> `Đọc và thực thi theo docs/dispatch/2026-12-21-mockup-slide-parity/01-prelogin-red-alert-and-first-aid.md`
