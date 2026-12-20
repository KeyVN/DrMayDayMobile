---
id: '08'
title: 'Nâng cấp DynamicFormWizard hỗ trợ thẻ 3 tầng theo cơ quan & Fallback 9 phần A.1–A.9'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p2-w3-organ-3tier-a1-a9
blocked_by:
  - ./01-section-visibility-and-chronic-b-template.md
  - ./07-matrix-cards-and-medication-list.md
blocks:
  - ./10-ship-patient-screening-phase2.md
files_owned:
  - src/contracts/template.contract.ts
  - src/features/dynamic-form/api/templateRepository.ts
  - src/features/dynamic-form/components/OrganThreeTierSection.tsx
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/templates/acuteATemplateFallback.ts
  - __tests__/features/dynamic-form/OrganThreeTierSection.test.tsx
  - __tests__/features/dynamic-form/DynamicFormWizard.test.tsx
  - __tests__/features/dynamic-form/templateRepository.test.ts
files_additive_hub: []
files_readonly:
  - src/features/dynamic-form/components/QuestionItem.tsx
  - src/features/dynamic-form/engine/visibilityEngine.ts
  - src/features/dynamic-form/engine/answerReducer.ts
  - src/features/dynamic-form/engine/formValidator.ts
  - src/features/dynamic-form/templates/chronicBTemplateFallback.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - jest.config.js
---

# 08: Nâng cấp DynamicFormWizard hỗ trợ thẻ 3 tầng theo cơ quan & Fallback 9 phần A.1–A.9

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `09` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w3-organ-3tier-a1-a9` tách từ `feat/sync-team-api-170`** _(sau khi `01` và `07` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Tuyệt đối không chạm `CreateMedicalRecordScreen.tsx` hay `patient-screening/*` (thuộc `#09`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `08` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Nâng cấp `DynamicFormWizard` hỗ trợ bố cục **thẻ 3 tầng theo cơ quan** (`OrganThreeTierSection.tsx`) dùng chung cho 4 cơ quan (Da, Hô hấp, Tuần hoàn, Tiêu hóa — kèm banner cảnh báo đỏ & nút gọi lại sàng lọc phản vệ khi chọn triệu chứng đỏ đường hô hấp) và cung cấp bộ template fallback đầy đủ 9 phần `A.1–A.9` (`acuteATemplateFallback.ts`), giữ tương thích ngược 100% với bộ `B.1–B.10` (`#01`) và kiểu `matrix_cards`/`medication_list` (`#07`).
- **Yêu cầu gốc từ backlog (Mục 9 — Slide p7–p8):** Khai báo Nhánh A (mày đay cấp `< 6 tuần`) gồm 9 phần: `A.1` Thời gian diễn biến, `A.2` Da, `A.3` Hô hấp, `A.4` Tuần hoàn, `A.5` Tiêu hóa, `A.6` Nhiễm trùng gần đây (lưới Trước / Đồng thời / Sau / Không), `A.7` Điều trị đã dùng, `A.8` Tiền sử bản thân, `A.9` Tiền sử gia đình. Riêng `A.2–A.5` dùng chung khuôn 3 tầng: (1) Triệu chứng trong đợt hiện tại, (2) Tiền sử / bệnh nền liên quan, (3) So với thường ngày (`Mới xuất hiện` / `Tăng nặng` / `Không thay đổi`). Chọn triệu chứng đỏ ở `A.3` Hô hấp sẽ kích hoạt lại cảnh báo Bước 0 (`RedAlertScreening`).

## 2. Hiện trạng & Hành vi mục tiêu

| Khía cạnh                                     | Hiện trạng (As-Is)                                                                                                                              | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| :-------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema `TemplateSection` & `TemplateQuestion` | Chưa có metadata phân biệt section thường vs section thẻ 3 tầng theo cơ quan, chưa có metadata tầng hay danh sách đáp án kích hoạt cảnh báo đỏ. | Thêm optional `layout_variant?: 'standard' \| 'organ_3tier'` và `organ_system?: 'skin' \| 'respiratory' \| 'cardiovascular' \| 'gastrointestinal'` trên `TemplateSection`; thêm optional `organ_tier?: 'current_symptoms' \| 'related_history' \| 'compared_to_baseline'` và `red_alert_values?: string[]` trên `TemplateQuestion`. Cập nhật Zod schema trong `templateRepository.ts` giữ 100% tương thích ngược với payload server hiện tại.                                                                                                                                                                |
| Component `OrganThreeTierSection.tsx`         | Chưa có; `DynamicFormWizard` render tất cả câu hỏi trong section theo 1 danh sách phẳng.                                                        | Tạo `OrganThreeTierSection.tsx` (Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles): nhóm các `visibleQuestions` thành 3 thẻ tầng có đánh số `Tầng 1 · Triệu chứng đợt này`, `Tầng 2 · Tiền sử / bệnh nền liên quan`, `Tầng 3 · So với thường ngày` (các câu không gắn `organ_tier` vẫn hiển thị gọn bên dưới, không bị mất). Khi bất kỳ câu nào có `red_alert_values` khớp đáp án hiện tại (ví dụ A.3 Hô hấp chọn Thở khò khè / Tiếng rít thanh quản / Khó thở / Nghẹn họng), hiển thị khối cảnh báo tông `danger` nổi bật kèm nút **"Mở sàng lọc báo động đỏ"** gọi `onRedAlertTrigger?.(reason)`. |
| `DynamicFormWizard.tsx`                       | Đã hỗ trợ `filterVisibleSections` (`#01`) và có optional prop `onRedAlertTrigger`.                                                              | Khi `currentSection.layout_variant === 'organ_3tier'`, render `<OrganThreeTierSection />` (tái sử dụng `QuestionItem` bên trong mỗi tầng để giữ 100% tương thích với mọi `QuestionType` gồm cả `matrix_cards`/`medication_list` từ `#07`); các section khác giữ nguyên danh sách `QuestionItem` hiện có. Không thêm inline styles mới.                                                                                                                                                                                                                                                                       |
| Bộ 9 phần `A.1–A.9`                           | Chưa có bộ fallback đầy đủ `A.1–A.9`.                                                                                                           | Tạo `src/features/dynamic-form/templates/acuteATemplateFallback.ts` xuất `ACUTE_A_TEMPLATE_FALLBACK` (đủ 9 section `A.1–A.9`, trong đó `A.2–A.5` gắn `layout_variant: 'organ_3tier'` và đầy đủ 3 tầng + `red_alert_values` cho `A.3` Hô hấp, `A.6` dùng radio Trước/Đồng thời/Sau/Không, `A.7` hỗ trợ `medication_list` đã xây ở `#07`) và `ACUTE_A_QUESTION_IDS`.                                                                                                                                                                                                                                           |

- **Edge cases & Xử lý lỗi:**
  - Template từ server không có `layout_variant` hoặc `organ_tier` → `DynamicFormWizard` render y hệt chế độ phẳng chuẩn (tương thích ngược 100%).
  - Section có `layout_variant: 'organ_3tier'` nhưng chỉ có câu ở Tầng 1 và Tầng 3 (không có câu Tầng 2 như `A.2` Da theo Slide p8) → chỉ hiển thị các tầng có câu hỏi khả dụng (không render thẻ tầng rỗng).
  - `onRedAlertTrigger` không được truyền → khối cảnh báo đỏ vẫn hiển thị thông điệp khẩn cấp (nhắc gọi 115 / đến cơ sở y tế), chỉ ẩn nút điều hướng callback để không lỗi.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                        | Vai trò / Symbol chính                                                                          | Quyền thao tác | Ghi chú                                                                                |
| :--------------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :------------- | :------------------------------------------------------------------------------------- |
| `src/contracts/template.contract.ts`                             | `SectionLayoutVariant`, `OrganSystemKey`, `OrganTierKey`, `TemplateSection`, `TemplateQuestion` | Sửa            | Thêm optional fields tương thích ngược                                                 |
| `src/features/dynamic-form/api/templateRepository.ts`            | `templateSectionSchema`, `templateQuestionSchema`                                               | Sửa            | Parse optional `layout_variant`, `organ_system`, `organ_tier`, `red_alert_values`      |
| `src/features/dynamic-form/components/OrganThreeTierSection.tsx` | `OrganThreeTierSection`, `OrganThreeTierSectionProps`                                           | Tạo mới        | Gom 3 tầng theo cơ quan + cảnh báo đỏ hô hấp; Warm Paper & Ink V3, `StyleSheet.create` |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`     | `DynamicFormWizard`                                                                             | Sửa            | Phân nhánh render `OrganThreeTierSection` khi `layout_variant === 'organ_3tier'`       |
| `src/features/dynamic-form/templates/acuteATemplateFallback.ts`  | `ACUTE_A_TEMPLATE_FALLBACK`, `ACUTE_A_QUESTION_IDS`                                             | Tạo mới        | Đủ 9 phần `A.1–A.9` bám sát Slide p7–p8                                                |
| `__tests__/features/dynamic-form/OrganThreeTierSection.test.tsx` | Component tests 3 tầng, ẩn tầng trống, kích hoạt cảnh báo đỏ                                    | Tạo mới        | Test đủ `A.2` (2 tầng) và `A.3` (3 tầng + `onRedAlertTrigger`)                         |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx`     | Integration test Wizard với `ACUTE_A_TEMPLATE_FALLBACK` & tương thích ngược                     | Sửa            | Test render `organ_3tier` + kích hoạt `onRedAlertTrigger` + giữ xanh toàn bộ test cũ   |
| `__tests__/features/dynamic-form/templateRepository.test.ts`     | Zod parse test cho optional fields mới                                                          | Sửa            | Xác nhận payload cũ & mới đều parse sạch                                               |
| `src/features/dynamic-form/components/QuestionItem.tsx`          | Renderer câu hỏi hiện tại                                                                       | Chỉ đọc        | Tái sử dụng trong `OrganThreeTierSection`                                              |

- **State / Type / API / Event contract:**
  - `TemplateSection`: `layout_variant?: 'standard' | 'organ_3tier'`, `organ_system?: 'skin' | 'respiratory' | 'cardiovascular' | 'gastrointestinal'`.
  - `TemplateQuestion`: `organ_tier?: 'current_symptoms' | 'related_history' | 'compared_to_baseline'`, `red_alert_values?: string[]`.
  - Dùng lại prop `onRedAlertTrigger?: (reason: string) => void` đã có trên `DynamicFormWizardProps`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0005, Warm Paper & Ink V3 (`src/core/theme/tokens.ts`, `src/core/ui/index.ts`), `jest.config.js`.
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-21` trực tiếp sau khi `#01` và `#07` merge (`6fdb1a1`); đối chiếu `git diff` nếu có thay đổi mới trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-section-visibility-and-chronic-b-template.md](./01-section-visibility-and-chronic-b-template.md) — `filterVisibleSections`, `onRedAlertTrigger` trên `DynamicFormWizardProps`.
  - [./07-matrix-cards-and-medication-list.md](./07-matrix-cards-and-medication-list.md) — `QuestionType` mở rộng (`medication_list`, `matrix_cards`) để dùng trong `A.7` của `acuteATemplateFallback.ts`.
- **Bàn giao cho `blocks`:** [./10-ship-patient-screening-phase2.md](./10-ship-patient-screening-phase2.md) — chốt review & regression gate Wave 4.
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt 100% khỏi [09-screening-prefill-and-flow-wiring.md](./09-screening-prefill-and-flow-wiring.md) trong Wave 3 (`#09` không chạm `template.contract.ts`, `templateRepository.ts` hay `DynamicFormWizard.tsx`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `CreateMedicalRecordScreen.tsx`, `ClassifyStartScreen.tsx` hay các file trong `src/features/patient-screening/*` (thuộc [09-screening-prefill-and-flow-wiring.md](./09-screening-prefill-and-flow-wiring.md)).
- Không sửa `visibilityEngine.ts`, `answerReducer.ts`, `formValidator.ts` hay `QuestionItem.tsx`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `ACUTE_A_TEMPLATE_FALLBACK` có đủ 9 phần `A.1–A.9` theo Slide p7–p8; `A.2–A.5` dùng `layout_variant: 'organ_3tier'`; `A.3` Hô hấp cấu hình `red_alert_values`.
- [ ] `OrganThreeTierSection` hiển thị rõ từng tầng có câu hỏi, bỏ qua tầng rỗng, và kích hoạt banner cảnh báo đỏ + gọi `onRedAlertTrigger` khi chọn triệu chứng đỏ hô hấp.
- [ ] Tương thích ngược 100% với template không có `layout_variant`, bộ `B.1–B.10` (`#01`) và `matrix_cards`/`medication_list` (`#07`).
- [ ] Giao diện chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và không tăng warning `no-inline-styles`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/ --coverage

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render `DynamicFormWizard` chuyển qua `A.1` → `A.2` (2 tầng) → `A.3` (chọn "Khó thở" thấy banner đỏ và bấm nút gọi `onRedAlertTrigger`).

## 7. Điểm mở đầu cho `combo-adjust`

- Đối chiếu `DynamicFormWizard.tsx` hiện tại để giữ nguyên `KeyboardScrollContext`, `useAutoScrollFocusedInput`, và thanh tiến độ bước khi render `OrganThreeTierSection`.
- Tái sử dụng `extractAnswerValues()` từ `visibilityEngine.ts` (hoặc kiểm tra trực tiếp `answer_value` dạng JSON array/string) khi so khớp `red_alert_values` để hoạt động chính xác cho cả câu `checkbox` lẫn `radio`.
