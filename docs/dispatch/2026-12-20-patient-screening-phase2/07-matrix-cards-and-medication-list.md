---
id: '07'
title: 'Tách bảng ma trận thành thẻ dọc & Kiểu câu hỏi danh sách thuốc nhiều dòng (chụp vỏ thuốc)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p2-w2-matrix-medication-list
blocked_by:
  - ./01-section-visibility-and-chronic-b-template.md
blocks:
  - '08-acute-organ-3tier-wizard-a1-a9 (planned)'
files_owned:
  - src/contracts/template.contract.ts
  - src/features/dynamic-form/api/templateRepository.ts
  - src/features/dynamic-form/engine/answerReducer.ts
  - src/features/dynamic-form/engine/formValidator.ts
  - src/features/dynamic-form/components/MedicationListField.tsx
  - src/features/dynamic-form/components/MatrixCardField.tsx
  - src/features/dynamic-form/components/QuestionItem.tsx
  - __tests__/features/dynamic-form/answerReducer.test.ts
  - __tests__/features/dynamic-form/formValidator.test.ts
  - __tests__/features/dynamic-form/templateRepository.test.ts
  - __tests__/features/dynamic-form/MedicationListField.test.tsx
  - __tests__/features/dynamic-form/MatrixCardField.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/media/components/MediaPickerStrip.tsx
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - jest.config.js
  - GLOSSARY.md
---

# 07: Tách bảng ma trận thành thẻ dọc & Kiểu câu hỏi danh sách thuốc nhiều dòng (chụp vỏ thuốc)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `05`, `06` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w2-matrix-medication-list` tách từ `feat/sync-team-api-170`** _(sau khi `01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Tuyệt đối **KHÔNG** sửa `DynamicFormWizard.tsx` (dành cho `#08` ở Wave 3). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `07` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Mở rộng `QuestionItem` và tầng engine/contract của Dynamic Form để hỗ trợ 2 kiểu câu hỏi di động chuyên biệt: **thẻ dọc thay bảng ma trận** (`matrix_cards`, Slide p11 B.3c) và **danh sách thuốc nhiều dòng** (`medication_list` / alias `repeatable_list`, Slide p13 B.6: nút `+ Thêm` / `Xóa` dòng + chụp vỏ thuốc bằng `MediaPickerStrip`), tương thích ngược 100% với 6 kiểu câu hỏi hiện có và giữ coverage `>= 80%` trên `answerReducer.ts`, `formValidator.ts`.
- **Yêu cầu gốc từ backlog (Mục 13 — Slide p11, p13–p15):**
  - Bảng ma trận trên giấy (ví dụ B.3c đặc điểm nốt sẩn khi KHÔNG thuốc / khi CÓ thuốc: dạng tổn thương, kích thước `≤5mm` / `>5mm`, thời gian tồn tại, hay xuất hiện Sáng/Chiều/Đêm) tách thành **từng thẻ xếp dọc** có nút `+ Thêm một dạng tổn thương` và `Xóa`.
  - Bảng thuốc nhiều dòng (B.6 thuốc đã dùng): mỗi thuốc là 1 thẻ dọc gồm tên thuốc, liều lượng, thời gian dùng, mức độ tuân thủ (`Đều` / `Không đều` / `Không rõ`), đáp ứng (`Hết hẳn` / `Đỡ một phần` / `Không đỡ`), có nút `+ Thêm thuốc` / `Xóa` và cho **chụp ảnh vỏ thuốc / đơn cũ bằng `MediaPickerStrip`** thay vì phải gõ tên thuốc bằng tay.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `QuestionType` hiện chỉ có 6 kiểu cơ bản (`text`, `number`, `date`, `radio`, `checkbox`, `image_upload`). `QuestionItem.tsx` đã có sẵn callbacks `onTextChange(questionId, value)` và `onAttachmentsChange(questionId, attachments)`, nên có thể lưu dữ liệu mảng thẻ dưới dạng JSON string trong `answer_value` / `answer_text` và ảnh vỏ thuốc trong `attachments` mà không cần thay đổi props của `DynamicFormWizard.tsx`.
- **Mục tiêu (To-Be):**
  - `template.contract.ts`:
    - Mở rộng `QuestionType` thêm `'medication_list' | 'repeatable_list' | 'matrix_cards'` (giữ nguyên 6 kiểu cũ).
    - Định nghĩa interface chuẩn `MedicationListEntry` (`id`, `drugName`, `dosage`, `duration`, `adherence: 'regular' | 'irregular' | 'unknown'`, `response: 'resolved' | 'partial' | 'none'`) và `MatrixCardEntry` (`id`, `conditionMode: 'without_medication' | 'with_medication'`, `lesionShape`, `sizeCategory: '<=5mm' | '>5mm'`, `durationRange`, `timeOfDay: string[]`).
  - `templateRepository.ts`:
    - Cập nhật `questionTypeSchema` chấp nhận thêm `'medication_list'`, `'repeatable_list'`, `'matrix_cards'`, giữ tương thích ngược 100% với payload server hiện có.
  - `answerReducer.ts` (giữ coverage `>= 80%` cả 4 chỉ số):
    - Thêm pure helpers `parseMedicationListEntries(raw?: string | null): MedicationListEntry[]`, `serializeMedicationListEntries(entries)`, `parseMatrixCardEntries(raw?: string | null): MatrixCardEntry[]`, `serializeMatrixCardEntries(entries)` — parse JSON an toàn, trả `[]` khi rỗng hoặc corrupt.
  - `formValidator.ts` (giữ coverage `>= 80%` cả 4 chỉ số):
    - Trong `validateQuestion()`:
      - Với `'medication_list'` / `'repeatable_list'`: nếu `is_required === true` → hợp lệ khi có ít nhất 1 dòng có `drugName.trim().length > 0` HOẶC có ít nhất 1 ảnh vỏ thuốc (`attachments.length > 0`) (đúng yêu cầu "cho chụp vỏ thuốc thay vì gõ tay toàn bộ").
      - Với `'matrix_cards'`: nếu `is_required === true` → hợp lệ khi có ít nhất 1 thẻ có dữ liệu (`lesionShape.trim().length > 0` hoặc `durationRange.trim().length > 0` hoặc `timeOfDay.length > 0`).
      - Không làm thay đổi bất kỳ rule nào của 6 kiểu câu hỏi cũ.
  - `MedicationListField.tsx` (Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles):
    - Hiển thị danh sách thẻ dọc ("Thuốc 1", "Thuốc 2"...), nút `Xóa` trên từng thẻ (khi `> 1` dòng hoặc xóa về rỗng khi không bắt buộc), nút `+ Thêm thuốc` ở cuối.
    - Mỗi thẻ gồm `FormField` (tên thuốc, liều dùng, thời gian), chip chọn mức tuân thủ & đáp ứng.
    - Tích hợp `MediaPickerStrip` ở cuối khối với gợi ý "Không nhớ tên thuốc? Chụp ảnh vỏ thuốc hoặc đơn cũ" gọi `onAttachmentsChange` (tôn trọng `readOnly`, `isOffline`, `maxImages`).
  - `MatrixCardField.tsx` (Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles):
    - Tab/Segmented chọn chế độ `Khi KHÔNG thuốc` / `Khi CÓ thuốc` (hoặc chọn trên từng thẻ), danh sách thẻ dọc ("Dạng 1", "Dạng 2"...) gồm `FormField` dạng tổn thương & thời gian tồn tại, chip kích thước (`≤5mm`, `>5mm`), chip thời điểm hay xuất hiện (`Sáng`, `Chiều`, `Đêm`, chọn nhiều), nút `Xóa` và `+ Thêm một dạng tổn thương`.
  - `QuestionItem.tsx`:
    - Render `<MedicationListField />` khi `question_type === 'medication_list' || question_type === 'repeatable_list'`, render `<MatrixCardField />` khi `question_type === 'matrix_cards'`, nối trực tiếp với `onTextChange` (JSON string) và `onAttachmentsChange` (ảnh vỏ thuốc).
    - Không thêm inline styles mới vào các nhánh mới trong `QuestionItem.tsx` (dùng `StyleSheet.create`).
- **Edge cases & Xử lý lỗi:**
  - `answer_value` chứa JSON hỏng hoặc chuỗi thường cũ → `parseMedicationListEntries` / `parseMatrixCardEntries` fallback an toàn về `[]`, không crash render.
  - Chế độ `readOnly={true}` (khi Bác sĩ xem phần Bệnh nhân khai) → ẩn nút `+ Thêm` và `Xóa`, khóa các input/chip, chỉ hiển thị dữ liệu đã nhập.
  - Bệnh nhân không gõ tên thuốc nhưng đã chụp ảnh vỏ thuốc cho câu `medication_list` bắt buộc → `validateQuestion()` trả `{ valid: true }`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                      | Vai trò / Symbol chính                                                                                                         | Quyền thao tác | Ghi chú                                                                                                   |
| :------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :------------- | :-------------------------------------------------------------------------------------------------------- |
| `src/contracts/template.contract.ts`                           | `QuestionType`, `MedicationListEntry`, `MatrixCardEntry`                                                                       | Sửa            | Thêm 3 kiểu mới + 2 entry interface                                                                       |
| `src/features/dynamic-form/api/templateRepository.ts`          | `questionTypeSchema`                                                                                                           | Sửa            | Chấp nhận `medication_list`, `repeatable_list`, `matrix_cards`                                            |
| `src/features/dynamic-form/engine/answerReducer.ts`            | `parseMedicationListEntries()`, `serializeMedicationListEntries()`, `parseMatrixCardEntries()`, `serializeMatrixCardEntries()` | Sửa            | Giữ coverage `>= 80%` cả 4 chỉ số                                                                         |
| `src/features/dynamic-form/engine/formValidator.ts`            | `validateQuestion()`                                                                                                           | Sửa            | Validate `medication_list`/`repeatable_list` (chấp nhận ảnh vỏ thuốc) & `matrix_cards`; coverage `>= 80%` |
| `src/features/dynamic-form/components/MedicationListField.tsx` | `MedicationListField`, `MedicationListFieldProps`                                                                              | Tạo mới        | Thẻ thuốc lặp `+ Thêm`/`Xóa` + `MediaPickerStrip` chụp vỏ thuốc; `StyleSheet.create`                      |
| `src/features/dynamic-form/components/MatrixCardField.tsx`     | `MatrixCardField`, `MatrixCardFieldProps`                                                                                      | Tạo mới        | Thẻ dọc thay bảng ma trận `+ Thêm`/`Xóa`; `StyleSheet.create`                                             |
| `src/features/dynamic-form/components/QuestionItem.tsx`        | `QuestionItem`                                                                                                                 | Sửa            | Nối 2 kiểu câu hỏi mới qua `onTextChange` & `onAttachmentsChange`                                         |
| `__tests__/features/dynamic-form/answerReducer.test.ts`        | Unit tests parse/serialize medication & matrix                                                                                 | Sửa            | Đủ nhánh valid, rỗng, JSON lỗi                                                                            |
| `__tests__/features/dynamic-form/formValidator.test.ts`        | Unit tests validate medication (gõ tay vs chụp ảnh vỏ thuốc) & matrix                                                          | Sửa            | Giữ coverage `>= 80%`                                                                                     |
| `__tests__/features/dynamic-form/templateRepository.test.ts`   | Zod parse test cho 3 `question_type` mới                                                                                       | Sửa            | Giữ tương thích ngược 6 kiểu cũ                                                                           |
| `__tests__/features/dynamic-form/MedicationListField.test.tsx` | Component tests thêm/xóa thuốc, chọn tuân thủ/đáp ứng, chụp vỏ thuốc, `readOnly`                                               | Tạo mới        | Test tương tác đầy đủ                                                                                     |
| `__tests__/features/dynamic-form/MatrixCardField.test.tsx`     | Component tests thêm/xóa dạng tổn thương, đổi chế độ thuốc, `readOnly`                                                         | Tạo mới        | Test tương tác đầy đủ                                                                                     |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`   | Wizard hiện tại                                                                                                                | Chỉ đọc        | Tuyệt đối không sửa ở `#07`                                                                               |
| `src/features/media/components/MediaPickerStrip.tsx`           | Component chụp/tải ảnh chuẩn                                                                                                   | Chỉ đọc        | Tái sử dụng trong `MedicationListField`                                                                   |

- **State / Type / API / Event contract:**
  - `QuestionType = 'text' | 'number' | 'date' | 'radio' | 'checkbox' | 'image_upload' | 'medication_list' | 'repeatable_list' | 'matrix_cards'`.
  - Dữ liệu serialize dạng JSON array trong `DynamicFormAnswerValue.answer_value` & `answer_text` — 100% tương thích với `PUT /api/v1/medical_records/{id}/answers` và `formDraftStore.ts` (MMKV auto-save).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0005 (Dynamic Form 4 tầng), `jest.config.js` (`coverageThreshold >= 80%`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trực tiếp sau khi `#01` merge (`41a64cd`); đối chiếu `git diff` nếu có cập nhật mới trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-section-visibility-and-chronic-b-template.md](./01-section-visibility-and-chronic-b-template.md) — `template.contract.ts`, `templateRepository.ts`, `answerReducer.ts`, `formValidator.ts` sau khi đã có section visibility.
- **Bàn giao cho `blocks`:** `08-acute-organ-3tier-wizard-a1-a9 (planned)` — `#08` sẽ tiếp nối trên `template.contract.ts`, `templateRepository.ts` và `DynamicFormWizard.tsx` ở Wave 3.
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt hoàn toàn khỏi [05-photo-comparison-screening.md](./05-photo-comparison-screening.md) và [06-risk-warning-nearest-branches.md](./06-risk-warning-nearest-branches.md) trong Wave 2 (`files_additive_hub: []`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `DynamicFormWizard.tsx` và không xây giao diện thẻ 3 tầng `A.1–A.9` (thuộc `08-acute-organ-3tier-wizard-a1-a9 (planned)`).
- Không sửa `chronicBTemplateFallback.ts` trong brief này (tránh mở rộng phạm vi; giữ ổn định test `#01`, có thể nâng cấp fallback ở `#08`/`#09` nếu cần).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `QuestionType` & Zod `questionTypeSchema` hỗ trợ `medication_list`, `repeatable_list`, `matrix_cards` và tương thích ngược 100% với 6 kiểu câu hỏi cũ.
- [ ] `MedicationListField` cho `+ Thêm thuốc`, `Xóa` dòng, nhập tên/liều/thời gian/tuân thủ/đáp ứng, chụp ảnh vỏ thuốc bằng `MediaPickerStrip`, và khóa chỉnh sửa khi `readOnly={true}`.
- [ ] `MatrixCardField` hiển thị thẻ dọc xếp tầng (không bảng cuộn ngang), cho `+ Thêm` / `Xóa` dạng tổn thương và khóa chỉnh sửa khi `readOnly={true}`.
- [ ] `validateQuestion()` chấp nhận câu `medication_list` bắt buộc hợp lệ khi chỉ có ảnh vỏ thuốc (không bắt gõ tay tên thuốc).
- [ ] `answerReducer.ts` và `formValidator.ts` đều đạt `>= 80%` ở cả 4 chỉ số (`statements`, `branches`, `functions`, `lines`).
- [ ] Không sửa `DynamicFormWizard.tsx`; giao diện chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và không tăng warning `no-inline-styles`.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/ --coverage

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render trên `QuestionItem` với cả 2 kiểu `medication_list` (thêm 2 dòng, xóa 1 dòng, đính ảnh vỏ thuốc) và `matrix_cards` (đổi chế độ thuốc, thêm/xóa thẻ).

## 7. Điểm mở đầu cho `combo-feature`

- 2 điểm chốt gọn: (a) Trong `QuestionItem.tsx`, khi `question_type === 'medication_list' || question_type === 'repeatable_list'`, tắt khối `showImageSection` mặc định bên dưới để tránh render 2 `MediaPickerStrip` trùng lặp (vì `MedicationListField` đã nhúng sẵn `MediaPickerStrip` chụp vỏ thuốc). (b) Khi khởi tạo `MedicationListField` với `answer_value` rỗng ở chế độ chỉnh sửa, hiển thị sẵn 1 thẻ trống (hoặc nút `+ Thêm thuốc`) để bệnh nhân điền ngay không cần thêm thao tác thừa.
- Seam kiểm thử cho `tdd`: test pure parse/serialize (`answerReducer.ts`) + `validateQuestion()` (`formValidator.ts`) trước, sau đó test 2 component mới và tích hợp trong `QuestionItem`.
