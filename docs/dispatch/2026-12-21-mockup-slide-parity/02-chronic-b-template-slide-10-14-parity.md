---
id: '02'
title: 'Đồng bộ 100% chronicBTemplateFallback.ts theo Slide 10–14 & screeningPrefillMapper'
type: task-brief
wave: 1
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/p3-w1-chronic-b-parity
blocked_by: []
blocks:
  - ./04-section-map-a1-chips-and-step2-visual-cards.md
files_owned:
  - src/features/dynamic-form/templates/chronicBTemplateFallback.ts
  - src/features/patient-screening/mappers/screeningPrefillMapper.ts
  - __tests__/features/dynamic-form/chronicBTemplateFallback.test.ts
  - __tests__/features/dynamic-form/DynamicFormWizard.test.tsx
  - __tests__/features/dynamic-form/answerReducer.test.ts
  - __tests__/features/dynamic-form/formValidator.test.ts
  - __tests__/features/patient-screening/screeningPrefillMapper.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/template.contract.ts
  - src/features/dynamic-form/engine/visibilityEngine.ts
  - src/features/dynamic-form/engine/answerReducer.ts
  - src/features/dynamic-form/engine/formValidator.ts
  - src/features/dynamic-form/components/QuestionItem.tsx
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - jest.config.js
---

# 02: Đồng bộ 100% chronicBTemplateFallback.ts theo Slide 10–14 & screeningPrefillMapper

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `01`, `03`, `05` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p3-w1-chronic-b-parity` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Tuyệt đối không sửa `DynamicFormWizard.tsx`, `QuestionItem.tsx` hay `acuteATemplateFallback.ts` (dành cho `#04` ở Wave 2). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `02` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Chuẩn hóa 100% bộ fallback 10 phần `B.1–B.10` (`chronicBTemplateFallback.ts`) khớp chính xác từng đề mục và kiểu câu hỏi trên Slide 10–14 — đặc biệt gắn `matrix_cards` cho **B.3c** và `medication_list` cho **B.6**, bổ sung đầy đủ 7 mục **B.7** (gồm _Viêm nhiễm mạn tính_) — và đồng bộ `screeningPrefillMapper.ts` cùng toàn bộ test liên quan mà giữ nguyên `coverageThreshold >= 80%`.
- **Yêu cầu gốc từ backlog (Slide 10–14):**
  - **B.1 Chẩn đoán trước khi đến khám:** 2 câu text (đã từng chẩn đoán ở nơi khác chưa; chẩn đoán ban đầu khi đăng ký khám hôm nay), đều cho phép bỏ trống (`is_required: false`).
  - **B.2 Thời gian & biểu hiện bệnh:** Số tuần bị bệnh + câu chọn biểu hiện (`wheal_only` / `angioedema_only` / `both`) điều khiển ẩn/hiện `B.3` và `B.4` + câu so sánh thứ tự xuất hiện (sẩn phù / phù mạch / đồng thời) chỉ hiện khi chọn `both`.
  - **B.3 Đặc điểm sẩn phù** _(chỉ hiện khi `B.2` chọn sẩn phù hoặc cả hai)_: 4 cụm — (a) đang bị không + ảnh dùng lại Bước 3 + vị trí; (b) 12 hoàn cảnh xuất hiện (ngẫu nhiên + nhóm kích thích) & cái nào thường xuyên hơn; (c) **ma trận `question_type: 'matrix_cards'`** Không thuốc / Có thuốc; (d) yếu tố làm nặng hơn (`checkbox`).
  - **B.4 Đặc điểm phù mạch** _(chỉ hiện khi `B.2` chọn phù mạch hoặc cả hai)_: (a) hoàn cảnh xuất hiện gồm nhóm thuốc NSAIDs / ức chế men chuyển / Opioids / khác; (b) vị trí sưng có Họng–thanh quản đánh dấu cảnh báo đỏ + một/hai bên + **tách 2 ô số riêng** (`Tổng số lần` và `Số lần phải đến viện`); (c) thời gian kéo dài Khi KHÔNG thuốc & Khi CÓ thuốc + câu cầu nối "Trong 1 tuần gần đây có bị phù mạch không?" (nối sang AAS7).
  - **B.5 Các đợt bệnh trước đây:** Đã từng bị đợt tương tự chưa (`Có`/`Không`/`Không rõ`), tuổi khởi phát, số đợt trước, diễn tiến (liên tục / từng đợt), từng cấp cứu/nhập viện chưa + số lần, mô tả thêm.
  - **B.6 Thuốc đã dùng trước khám:** Đã điều trị chưa (`Có`/`Không`/`Không rõ`) + **danh sách thuốc `question_type: 'medication_list'`** (`+ Thêm thuốc` / `Xóa` + chụp ảnh vỏ thuốc `MediaPickerStrip`).
  - **B.7 Tiền sử bản thân:** Đủ **7 mục** dạng `Có / Không / Không rõ` (Bệnh lý cơ địa, Bệnh lý tuyến giáp, Bệnh tự miễn, Tiền sử dị ứng thuốc/thức ăn — prefill Bước 3, Đã từng bị phản vệ — prefill Bước 3, **Viêm nhiễm mạn tính**, Bệnh lý khác) + ô chi tiết khi chọn `Có`.
  - **B.8 Tiền sử gia đình:** 1 câu chung (`Có / Không / Không rõ` về mày đay mạn / tự miễn / cơ địa) + trường phụ ghi rõ từng người khi chọn `Có`.
  - **B.9 Tuân thủ & đáp ứng điều trị** và **B.10 Ảnh theo dõi tái khám**.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `chronicBTemplateFallback.ts` tạo ở Đợt 2 (`#01`) trước khi `#07` thêm `matrix_cards`/`medication_list` nên `B.3c` và `B.6` đang dùng `checkbox`/`text`, và các đề mục `B.1`, `B.5`, `B.7`, `B.8` còn lệch thứ tự/nội dung so với Slide 10–14 (ví dụ B.5 đang là yếu tố kích thích, B.7 thiếu _Viêm nhiễm mạn tính_, B.8 đang là chất lượng sống).
- **Mục tiêu (To-Be):**
  - Cập nhật `CHRONIC_B_TEMPLATE_FALLBACK` & `CHRONIC_B_QUESTION_IDS` đúng 10 đề mục Slide 10–14; bảo đảm `B.3` có `condition_rules` theo `B.2` (`wheal_only` | `both`), `B.4` có `condition_rules` theo `B.2` (`angioedema_only` | `both`), câu `B.3c` dùng `question_type: 'matrix_cards'`, câu `B.6` dùng `question_type: 'medication_list'`.
  - Đồng bộ `screeningPrefillMapper.ts` với các ID mới/giữ ổn định của `B.3` ảnh, `B.4` ảnh, `B.7` (dị ứng thuốc/thức ăn, phản vệ, bệnh lý cơ địa dạng `yes`/`no`/`unknown` + chi tiết).
  - Tạo `__tests__/features/dynamic-form/chronicBTemplateFallback.test.ts` kiểm chứng cấu trúc đủ 10 phần, đúng `matrix_cards` ở B.3c, đúng `medication_list` ở B.6, đủ 7 mục B.7 gồm _Viêm nhiễm mạn tính_, và cập nhật các test đang dùng `CHRONIC_B_TEMPLATE_FALLBACK` (`DynamicFormWizard.test.tsx`, `answerReducer.test.ts`, `formValidator.test.ts`, `screeningPrefillMapper.test.ts`).
- **Edge cases & Xử lý lỗi:**
  - `B.1` cả 2 câu đều `is_required: false` → bệnh nhân có thể bấm "Tiếp theo" từ B.1 sang B.2 ngay mà không bị chặn.
  - Khi đổi `B.7` Bệnh lý cơ địa sang `radio` (`Có`/`Không`/`Không rõ`) + ô chi tiết, `screeningPrefillMapper.ts` map đúng `comorbidities` (hen / viêm mũi dị ứng / viêm da cơ địa) sang `'yes'` + liệt kê tên bệnh vào ô chi tiết (nếu có).
  - Giữ `coverageThreshold >= 80%` trên `visibilityEngine.ts`, `answerReducer.ts`, `formValidator.ts`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                             | Vai trò / Symbol chính                                                                    | Quyền thao tác | Ghi chú                                                                                 |
| :-------------------------------------------------------------------- | :---------------------------------------------------------------------------------------- | :------------- | :-------------------------------------------------------------------------------------- |
| `src/features/dynamic-form/templates/chronicBTemplateFallback.ts`     | `CHRONIC_B_TEMPLATE_FALLBACK`, `CHRONIC_B_QUESTION_IDS`, `CHRONIC_B_MANIFESTATION_VALUES` | Sửa            | Chuẩn hóa 10 phần B.1–B.10, `matrix_cards` B.3c, `medication_list` B.6, 7 mục B.7       |
| `src/features/patient-screening/mappers/screeningPrefillMapper.ts`    | `buildScreeningPrefillAnswers()`                                                          | Sửa            | Đồng bộ map prefill B.3/B.4/B.7 với `CHRONIC_B_QUESTION_IDS` chuẩn mới                  |
| `__tests__/features/dynamic-form/chronicBTemplateFallback.test.ts`    | Unit tests kiểm chứng cấu trúc 10 phần Slide 10–14                                        | Tạo mới        | Xác nhận B.3c=`matrix_cards`, B.6=`medication_list`, B.7 đủ 7 mục + Viêm nhiễm mạn tính |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx`          | Cập nhật test rẽ nhánh B.2 → B.3/B.4 (dòng 557–642)                                       | Sửa            | Giữ nguyên test A.1–A.9 ở dòng 644+                                                     |
| `__tests__/features/dynamic-form/answerReducer.test.ts`               | Cập nhật ID nếu đổi theo `CHRONIC_B_QUESTION_IDS`                                         | Sửa            | Giữ coverage `>= 80%`                                                                   |
| `__tests__/features/dynamic-form/formValidator.test.ts`               | Cập nhật ID nếu đổi theo `CHRONIC_B_QUESTION_IDS`                                         | Sửa            | Giữ coverage `>= 80%`                                                                   |
| `__tests__/features/patient-screening/screeningPrefillMapper.test.ts` | Cập nhật & mở rộng test prefill B.7                                                       | Sửa            | Giữ test bất biến `initialDraft > prefillAnswers`                                       |

- **State / Type / API / Event contract:** Giữ nguyên interface `Template`, `TemplateSection`, `TemplateQuestion` và `ScreeningPrefillResult`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0005, `jest.config.js` (`coverageThreshold >= 80%`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** [./04-section-map-a1-chips-and-step2-visual-cards.md](./04-section-map-a1-chips-and-step2-visual-cards.md) — `#04` chạy ở Wave 2 sau khi `#02` merge xong `DynamicFormWizard.test.tsx` và bộ `B.1–B.10`.
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt 100% khỏi `01`, `03`, `05` trong Wave 1.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `DynamicFormWizard.tsx`, `QuestionItem.tsx`, `visibilityEngine.ts`, `answerReducer.ts`, `formValidator.ts` hay `acuteATemplateFallback.ts`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `CHRONIC_B_TEMPLATE_FALLBACK` có đúng 10 đề mục `B.1–B.10` khớp Slide 10–14; `B.3c` dùng `matrix_cards`, `B.6` dùng `medication_list`, `B.7` có đủ 7 mục `Có/Không/Không rõ` gồm _Viêm nhiễm mạn tính_.
- [ ] `B.3` và `B.4` ẩn/hiện động theo `B.2`; câu so sánh thứ tự chỉ hiện khi `B.2` chọn `both`.
- [ ] `screeningPrefillMapper.ts` prefill chính xác ảnh B.3/B.4 và dị ứng/phản vệ/bệnh cơ địa B.7; bất biến `initialDraft > prefillAnswers` giữ nguyên.
- [ ] `npx eslint` đạt `0` errors / `0` warnings; `npm run test:ci -- --coverage` pass 100% và giữ `coverageThreshold >= 80%`.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/ __tests__/features/patient-screening/screeningPrefillMapper.test.ts

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng (kiểm chứng qua Jest integration trên `DynamicFormWizard.test.tsx`).

## 7. Điểm mở đầu cho `combo-adjust`

- Rà soát tất cả chỗ đang import `CHRONIC_B_QUESTION_IDS` (`DynamicFormWizard.test.tsx`, `answerReducer.test.ts`, `formValidator.test.ts`, `visibilityEngine.test.ts`, `screeningPrefillMapper.ts`) để giữ các key cốt lõi (`b2Manifestation`, `b3WhealPhoto`, `b4AngioedemaLocations`, `b4AngioedemaPhoto`, `b7DrugFoodAllergy`, `b7DrugFoodAllergyDetail`, `b7AnaphylaxisHistory`, `b7AtopicDiseases`) nhất quán, tránh sửa lan tràn sang `visibilityEngine.test.ts`.
