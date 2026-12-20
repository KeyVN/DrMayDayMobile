---
id: '01'
title: 'Ẩn/hiện cấp Section (B.3/B.4 theo B.2) & Fallback bộ 56 câu B.1–B.10'
type: task-brief
wave: 1
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/p2-w1-section-visibility
blocked_by: []
blocks:
  - '07-matrix-cards-and-medication-list (planned)'
  - '08-acute-organ-3tier-wizard-a1-a9 (planned)'
  - '09-screening-prefill-and-flow-wiring (planned)'
files_owned:
  - src/contracts/template.contract.ts
  - src/features/dynamic-form/api/templateRepository.ts
  - src/features/dynamic-form/engine/visibilityEngine.ts
  - src/features/dynamic-form/engine/answerReducer.ts
  - src/features/dynamic-form/engine/formValidator.ts
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/templates/chronicBTemplateFallback.ts
  - __tests__/features/dynamic-form/visibilityEngine.test.ts
  - __tests__/features/dynamic-form/answerReducer.test.ts
  - __tests__/features/dynamic-form/formValidator.test.ts
  - __tests__/features/dynamic-form/DynamicFormWizard.test.tsx
  - __tests__/features/dynamic-form/templateRepository.test.ts
files_additive_hub: []
files_readonly:
  - src/features/dynamic-form/components/QuestionItem.tsx
  - src/features/dynamic-form/api/templateMock.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - jest.config.js
  - GLOSSARY.md
---

# 01: Ẩn/hiện cấp Section (B.3/B.4 theo B.2) & Fallback bộ 56 câu B.1–B.10

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `02`, `03`, `04` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w1-section-visibility` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `01` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Nâng cấp lõi Dynamic Form (`template.contract.ts`, `visibilityEngine.ts`, `answerReducer.ts`, `formValidator.ts`, `DynamicFormWizard.tsx`) hỗ trợ ẩn/hiện động ở cấp độ **Section** (ví dụ B.3 Sẩn phù và B.4 Phù mạch chỉ hiện khi B.2 chọn biểu hiện tương ứng), kèm bộ fallback 10 phần / 56 câu `B.1–B.10` tương thích ngược 100% với template API hiện có.
- **Yêu cầu gốc từ backlog (Mục 12 — Slide p10–p12):** Bộ 56 câu mày đay mạn tính chia thành `B.1–B.10`. `B.3` (Đặc điểm sẩn phù) chỉ hiện khi `B.2` chọn "Chỉ nổi sẩn phù" hoặc "Cả hai"; `B.4` (Đặc điểm phù mạch) chỉ hiện khi `B.2` chọn "Chỉ phù mạch" hoặc "Cả hai". Không làm vỡ các template hiện có từ server (`SectionTreeResponse` hiện chưa có cột condition).

## 2. Hiện trạng & Hành vi mục tiêu

| Khía cạnh                                  | Hiện trạng (As-Is)                                                                                                   | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                           |
| :----------------------------------------- | :------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema `TemplateSection`                   | Chỉ có `id`, `title`, `filled_by`, `order`, `is_required`, `questions` (không có điều kiện hiển thị).                | Thêm optional `condition_rules?: ConditionRule[] \| Record<string, unknown> \| null` và `show_if_answer?: ...` (hoặc `visibility_condition`) trên `TemplateSection` + Zod schema `templateSectionSchema` trong `templateRepository.ts`; nếu thiếu/null thì Section luôn hiển thị (tương thích ngược 100%). |
| Engine hiển thị (`visibilityEngine.ts`)    | `filterSectionsByRole()` chỉ lọc theo `role` (`patient`/`doctor`), `getVisibleQuestionIds()` duyệt toàn bộ sections. | Bổ sung `isSectionVisible(section, questionsById, answersMap)` và `filterVisibleSections(sections, role, answersMap)` (tái sử dụng `evaluateConditionRule` & `isQuestionVisible` cho question nguồn). `getVisibleQuestionIds()` bỏ qua mọi câu hỏi nằm trong Section đang ẩn.                              |
| Lưu & lọc câu trả lời (`answerReducer.ts`) | Giữ câu trả lời câu con khi ẩn và `stripHiddenAnswers()` lọc theo `getVisibleQuestionIds()`.                         | Bảo toàn cơ chế **giữ-trong-state-khi-ẩn** (nếu bệnh nhân đổi B.2 rồi chọn lại thì câu trả lời B.3/B.4 vẫn còn) và **strip toàn bộ câu thuộc Section ẩn khi submit** qua `stripHiddenAnswers()`.                                                                                                           |
| Validation (`formValidator.ts`)            | `validateForm()` duyệt toàn bộ `filterSectionsByRole()`.                                                             | `validateForm()` chỉ validate các Section đang hiển thị (`filterVisibleSections()`), bỏ qua hoàn toàn lỗi bắt buộc của các câu nằm trong Section ẩn; `firstInvalidSectionIndex` tính theo danh sách Section đang hiển thị.                                                                                 |
| Wizard (`DynamicFormWizard.tsx`)           | `visibleSections` cố định theo `role`, bước tiến độ tính trên tổng section cố định.                                  | `visibleSections` cập nhật động theo `state.answers`; `safeStepIndex` tự kẹp an toàn nếu số bước thay đổi; thanh tiến độ hiển thị đúng số bước khả dụng hiện tại; giữ nguyên UI Warm Paper & Ink V3 và chỉ dùng `StyleSheet.create` (không thêm inline styles mới).                                        |
| Bộ 56 câu `B.1–B.10`                       | `templateMock.ts` mới có template mẫu 3 phần / 8 câu tóm tắt.                                                        | Tạo file riêng `src/features/dynamic-form/templates/chronicBTemplateFallback.ts` xuất bộ 10 phần (`B.1–B.10`, 56 câu bám sát Slide p10–p15, có `condition_rules` chuẩn cho `B.3` và `B.4` phụ thuộc câu biểu hiện ở `B.2`, và stable question IDs cho `B.3`, `B.4`, `B.7` để `#09` prefill).               |

- **Edge cases & Xử lý lỗi:**
  - Template từ server không có `condition_rules` trên bất kỳ section nào → hành vi giống hệt 100% hiện tại, toàn bộ test cũ pass không cần sửa giả định sai.
  - Nếu câu hỏi nguồn của điều kiện Section nằm trong một Section khác cũng bị ẩn (hoặc không tồn tại) → xử lý chống cycle tương tự `isQuestionVisible`, không crash vòng lặp vô hạn.
  - Nếu `B.4` chọn vị trí "Họng – thanh quản" kèm khó thở/khó nuốt (Slide p12), đánh dấu metadata/help_text cảnh báo đỏ (chưa bắt buộc điều hướng ở brief này nếu không có callback; hỗ trợ optional callback `onRedAlertTrigger?: (reason: string) => void` trên `DynamicFormWizardProps` nếu phù hợp).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                         | Vai trò / Symbol chính                                                     | Quyền thao tác | Ghi chú                                                                                     |
| :---------------------------------------------------------------- | :------------------------------------------------------------------------- | :------------- | :------------------------------------------------------------------------------------------ |
| `src/contracts/template.contract.ts`                              | `TemplateSection`, `ConditionRule`, `DynamicFormWizardProps`               | Sửa            | Thêm optional `condition_rules` trên `TemplateSection`                                      |
| `src/features/dynamic-form/api/templateRepository.ts`             | `templateSectionSchema`, `templateSchema`                                  | Sửa            | Parse optional `condition_rules` không làm vỡ payload server hiện tại                       |
| `src/features/dynamic-form/engine/visibilityEngine.ts`            | `isSectionVisible()`, `filterVisibleSections()`, `getVisibleQuestionIds()` | Sửa            | Giữ coverage `>= 80%` cả 4 chỉ số                                                           |
| `src/features/dynamic-form/engine/answerReducer.ts`               | `stripHiddenAnswers()`                                                     | Sửa            | Bỏ qua đáp án thuộc Section ẩn khi submit, giữ trong state khi chỉnh sửa; coverage `>= 80%` |
| `src/features/dynamic-form/engine/formValidator.ts`               | `validateForm()`                                                           | Sửa            | Bỏ qua validation Section ẩn; coverage `>= 80%`                                             |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`      | `DynamicFormWizard`                                                        | Sửa            | Dùng `filterVisibleSections`, cập nhật bước tiến độ, chỉ dùng `StyleSheet.create`           |
| `src/features/dynamic-form/templates/chronicBTemplateFallback.ts` | `CHRONIC_B_TEMPLATE_FALLBACK`, `CHRONIC_B_QUESTION_IDS`                    | Tạo mới        | Bộ 10 phần `B.1–B.10` (56 câu) kèm stable IDs cho B.2/B.3/B.4/B.7                           |
| `__tests__/features/dynamic-form/visibilityEngine.test.ts`        | Unit tests section visibility                                              | Sửa            | Test B.2 → B.3 / B.4 / cả hai / backward-compat / cycle                                     |
| `__tests__/features/dynamic-form/answerReducer.test.ts`           | Unit tests giữ-rồi-strip cấp section                                       | Sửa            | Test ẩn section giữ state, hiện lại khôi phục, submit strip sạch                            |
| `__tests__/features/dynamic-form/formValidator.test.ts`           | Unit tests bỏ qua validation section ẩn                                    | Sửa            | Test required question trong section ẩn không chặn submit                                   |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx`      | Integration test Wizard rẽ nhánh section                                   | Sửa            | Test đổi lựa chọn B.2 làm ẩn/hiện bước B.3 & B.4 động                                       |
| `__tests__/features/dynamic-form/templateRepository.test.ts`      | Zod parse test cho section `condition_rules`                               | Sửa            | Test parse có/không có `condition_rules` từ server                                          |
| `src/features/dynamic-form/components/QuestionItem.tsx`           | Renderer câu hỏi hiện tại                                                  | Chỉ đọc        | Wave 2 (`#07`) sẽ mở rộng                                                                   |
| `jest.config.js`                                                  | Ngưỡng `coverageThreshold` `>= 80%`                                        | Chỉ đọc        | Bắt buộc tuân thủ                                                                           |

- **State / Type / API / Event contract:**
  - `TemplateSection.condition_rules?: ConditionRule[] | Record<string, unknown> | null;`
  - Export stable map `CHRONIC_B_QUESTION_IDS` từ `chronicBTemplateFallback.ts` (tối thiểu gồm IDs của `B.2` biểu hiện bệnh, `B.3` ảnh sẩn phù, `B.4` phù mạch, `B.7` tiền sử dị ứng thuốc/thức ăn, `B.7` tiền sử phản vệ, `B.7` bệnh lý cơ địa) để `#09` map prefill không dùng magic string.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0005 (Dynamic Form 4 tầng), `jest.config.js`.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:**
  - `07-matrix-cards-and-medication-list (planned)` — mở rộng `QuestionType` trên `template.contract.ts`, `templateRepository.ts`, `answerReducer.ts`, `formValidator.ts`.
  - `08-acute-organ-3tier-wizard-a1-a9 (planned)` — mở rộng `DynamicFormWizard.tsx` cho thẻ 3 tầng A.1–A.9.
  - `09-screening-prefill-and-flow-wiring (planned)` — tiêu thụ `CHRONIC_B_QUESTION_IDS` & `CHRONIC_B_TEMPLATE_FALLBACK`.
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt hoàn toàn khỏi `02`, `03`, `04` trong Wave 1; không chạm `routeTypes.ts` hay `PatientRecordNavigator.tsx`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không thêm kiểu câu hỏi `medication_list` hoặc `matrix_cards` vào `QuestionItem.tsx` (thuộc `07-matrix-cards-and-medication-list (planned)` — các câu bảng ở `B.3`/`B.6` trong fallback tạm dùng `text`/`checkbox` tương thích 6 kiểu hiện có và sẽ nâng cấp ở `#07`).
- Không xây giao diện thẻ 3 tầng cơ quan `A.1–A.9` (thuộc `08-acute-organ-3tier-wizard-a1-a9 (planned)`).
- Không nối luồng điều hướng hay prefill từ Bước 3 vào `CreateMedicalRecordScreen.tsx` (thuộc `09-screening-prefill-and-flow-wiring (planned)`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Template cũ không có `condition_rules` ở cấp Section hoạt động y hệt trước (100% tương thích ngược).
- [ ] Chọn `B.2` = "Chỉ nổi sẩn phù" chỉ hiện `B.3` (ẩn `B.4`); "Chỉ phù mạch" chỉ hiện `B.4` (ẩn `B.3`); "Cả hai" hiện cả `B.3` và `B.4`.
- [ ] Khi Section bị ẩn: `validateForm()` bỏ qua các câu bắt buộc bên trong; state vẫn giữ câu trả lời cũ nếu bật lại; `stripHiddenAnswers()` loại bỏ hoàn toàn câu trả lời thuộc Section ẩn khi submit.
- [ ] `visibilityEngine.ts`, `answerReducer.ts`, `formValidator.ts` đều đạt `>= 80%` ở cả 4 chỉ số (`statements`, `branches`, `functions`, `lines`).
- [ ] Không thêm inline styles mới (`npm run lint` đạt `0` errors và không tăng warning `no-inline-styles`).
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/ --coverage

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra trên test render `DynamicFormWizard` chuyển đổi `B.2` qua lại 3 lựa chọn, xác nhận tổng số bước và nội dung bước tiếp theo cập nhật đúng không crash.

## 7. Điểm mở đầu cho `combo-adjust`

- Đối chiếu hành vi hiện có của `filterSectionsByRole`, `getVisibleQuestionIds`, `stripHiddenAnswers` và `validateForm` (cả chế độ `role="patient"` lẫn `role="doctor"` xem chỉ đọc phần patient).
- Kiểm tra xem có test nào trong `__tests__/features/dynamic-form/` giả định `visibleSections.length` bất biến khi thay đổi câu trả lời không (nếu có, ghi rõ trong Checkpoint của `combo-adjust`).
- Chốt thiết kế nhẹ nhất cho `ConditionRule` cấp Section (dùng chung `ConditionRule[]` với `TemplateQuestion` để tái sử dụng `evaluateConditionRule` và `normalizeConditionRules`, tránh nhân bản logic).
