---
id: '04'
title: 'Bản đồ tiến độ A.map/B.map, Chip nhanh A.1 & Thẻ trực quan Bước 2'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p3-w2-section-map-step2
blocked_by:
  - ./02-chronic-b-template-slide-10-14-parity.md
blocks:
  - ./06-ship-mockup-slide-parity.md
files_owned:
  - src/features/dynamic-form/components/SectionMapSheet.tsx
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/templates/acuteATemplateFallback.ts
  - src/features/medical-record/screens/ClassifyStartScreen.tsx
  - __tests__/features/dynamic-form/SectionMapSheet.test.tsx
  - __tests__/features/dynamic-form/DynamicFormWizard.test.tsx
  - __tests__/features/medical-record/PatientRecordScreens.test.tsx
files_additive_hub: []
files_readonly:
  - src/contracts/template.contract.ts
  - src/features/dynamic-form/engine/visibilityEngine.ts
  - src/features/dynamic-form/engine/formValidator.ts
  - src/features/dynamic-form/components/QuestionItem.tsx
  - src/features/dynamic-form/templates/chronicBTemplateFallback.ts
  - src/features/patient-screening/mappers/screeningPrefillMapper.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 04: Bản đồ tiến độ A.map/B.map, Chip nhanh A.1 & Thẻ trực quan Bước 2

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc trên nhánh `feat/p3-w2-section-map-step2` tách từ `feat/sync-team-api-170` _(chỉ chạy sau khi `02` đã merge vào `feat/sync-team-api-170`)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Tuyệt đối không sửa `QuestionItem.tsx`, `chronicBTemplateFallback.ts`, `DoctorCreateMedicalRecordScreen.tsx` hay `patientFlow.test.tsx`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `04` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện 3 điểm UX nổi bật của Slide 5, 7, 10: (1) **Bản đồ tiến độ `A.map`/`B.map`** (`SectionMapSheet.tsx`) ngay trong `DynamicFormWizard` cho phép xem trạng thái ✓ hoàn thành / đang điền / chưa điền và nhảy nhanh tới phần bất kỳ; (2) **Chip chọn mốc thời gian nhanh** trên A.1 (`acuteATemplateFallback.ts`); và (3) **Thẻ trực quan 3 loại tổn thương + hộp nhánh dự kiến** trên `ClassifyStartScreen.tsx` (Slide 5).
- **Yêu cầu gốc từ backlog (Slide 5, 7, 10):**
  - Slide 7 & 10 (`A.map` / `B.map`): Hiển thị danh sách các phần đang mở (`A.1–A.9` hoặc `B.1–B.10` theo `visibleSections` thực tế), đánh dấu trạng thái ✓ hoàn thành / đang điền / chưa điền, chạm để nhảy thẳng tới phần đó.
  - Slide 7 (`A.1`): Bổ sung chip chọn nhanh mốc thời gian (_Hôm nay_, _2 ngày trước_, _1 tuần_, _2–3 tuần_, _4–6 tuần_) song song chọn ngày cụ thể để giảm gõ chữ cho người lớn tuổi.
  - Slide 5 (Bước 2): Hiển thị thẻ lựa chọn kèm biểu tượng/mô tả trực quan cho 3 loại tổn thương (_Mày đay_ — sẩn đỏ, gồ lên, rất ngứa; _Phù mạch_ — sưng nề sâu, căng tức, ít ngứa; _Cả hai_ — vừa sẩn ngứa, vừa sưng nề) và hộp hiển thị ngay nhánh dự kiến (_Nhánh A — mày đay cấp `< 6 tuần`_ vs _Nhánh B — mày đay mạn tính `≥ 6 tuần`_) ngay sau khi bệnh nhân chọn câu trả lời, trước khi bấm sang Bước 3.

## 2. Hiện trạng & Hành vi mục tiêu

| Khía cạnh                                        | Hiện trạng (As-Is)                                                                                                               | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| :----------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Bản đồ tiến độ (`A.map`/`B.map`)                 | `DynamicFormWizard` mới chỉ có nhãn `Bước X / Y` và nút Trước/Tiếp, chưa cho xem tổng quan các phần hay nhảy nhanh.              | Tạo `SectionMapSheet.tsx` (`BottomSheetModal`, Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles): hiển thị danh sách `visibleSections` với trạng thái (`completed` khi đã trả lời hợp lệ các câu bắt buộc trong section, `current`, `pending`), chạm 1 mục sẽ nhảy thẳng tới `stepIndex` đó và đóng sheet. Gắn nút mở gọn **"Bản đồ phần"** (`testID="dynamic-form-map-btn"`) trên header của `DynamicFormWizard.tsx` (chỉ hiện khi `visibleSections.length > 1`, giữ 100% tương thích ngược với `DoctorCreateMedicalRecordScreen`).           |
| Chip mốc nhanh A.1                               | `acuteATemplateFallback.ts` hiện có câu ngày khởi phát (`date`) + số ngày (`number`).                                            | Bổ sung câu `radio` tùy chọn mốc thời gian nhanh (_Hôm nay_, _2 ngày trước_, _1 tuần_, _2–3 tuần_, _4–6 tuần_) trong section `A.1` của `acuteATemplateFallback.ts` (tận dụng `QuestionType = 'radio'` sẵn có, không sửa `QuestionItem.tsx`, giữ nguyên `a1OnsetDate` và các test cũ ở `DynamicFormWizard.test.tsx`).                                                                                                                                                                                                                                    |
| Thẻ trực quan Bước 2 (`ClassifyStartScreen.tsx`) | Các lựa chọn phân loại mới là radio text đơn giản, chưa hiện mô tả trực quan 3 loại tổn thương và chưa hiện trước nhánh dự kiến. | Nâng cấp `ClassifyStartScreen.tsx` (Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles): thêm thẻ minh họa trực quan (icon + mô tả ngắn) cho 3 loại tổn thương (Mày đay / Phù mạch / Cả hai) và khối `AlertBox` preview nhánh dự kiến (_Nhánh A — Mày đay cấp `< 6 tuần`_ hoặc _Nhánh B — Mày đay mạn tính `≥ 6 tuần`_) ngay khi người dùng chọn mốc thời gian. **Bắt buộc giữ nguyên toàn bộ `testID` hiện có** (`patient-classify-start-screen`, `classify-option-${option.id}`, `classify-continue-btn`) để `patientFlow.test.tsx` xanh 100%. |

- **Edge cases & Xử lý lỗi:**
  - Khi section `B.3`/`B.4` đang bị ẩn theo `B.2`, `SectionMapSheet` chỉ hiển thị đúng `visibleSections` hiện tại (không cho nhảy vào section đang ẩn).
  - Trong chế độ `readOnly={true}` (Bác sĩ xem hồ sơ Bệnh nhân), `SectionMapSheet` vẫn cho phép nhảy nhanh giữa các phần để Bác sĩ đọc nhanh.
  - Khi các câu hỏi phân loại từ backend có văn bản khác với câu mẫu, preview nhánh dự kiến dùng logic khớp mềm an toàn (kiểm tra `option_value` / `option_label` / `template_id` bằng `resolveBranchTypeFromTemplate`), nếu chưa đủ thông tin thì không hiện đoán bừa.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                         | Vai trò / Symbol chính                                                       | Quyền thao tác | Ghi chú                                                                                                      |
| :---------------------------------------------------------------- | :--------------------------------------------------------------------------- | :------------- | :----------------------------------------------------------------------------------------------------------- |
| `src/features/dynamic-form/components/SectionMapSheet.tsx`        | `SectionMapSheet`, `SectionMapItemStatus`                                    | Tạo mới        | `BottomSheetModal` hiển thị bản đồ tiến độ & nhảy phần                                                       |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`      | `DynamicFormWizard`                                                          | Sửa            | Thêm nút mở `SectionMapSheet` (`dynamic-form-map-btn`), tính trạng thái hoàn thành section, nhảy `stepIndex` |
| `src/features/dynamic-form/templates/acuteATemplateFallback.ts`   | `ACUTE_A_TEMPLATE_FALLBACK`, `ACUTE_A_QUESTION_IDS`                          | Sửa            | Bổ sung câu chip mốc thời gian nhanh trong `A.1`                                                             |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx`     | `ClassifyStartScreen`                                                        | Sửa            | Thẻ trực quan 3 loại tổn thương + hộp preview nhánh dự kiến; giữ nguyên mọi `testID` cũ                      |
| `__tests__/features/dynamic-form/SectionMapSheet.test.tsx`        | Unit/component tests hiển thị trạng thái & nhảy phần                         | Tạo mới        | Test completed/current/pending + nhấn nhảy bước                                                              |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx`      | Integration test mở `SectionMapSheet` & nhảy bước trên `DynamicFormWizard`   | Sửa            | Đối chiếu diff `#02` trước khi sửa                                                                           |
| `__tests__/features/medical-record/PatientRecordScreens.test.tsx` | Test thẻ trực quan Bước 2 & preview nhánh dự kiến trên `ClassifyStartScreen` | Sửa            | Giữ xanh toàn bộ test cũ                                                                                     |

- **State / Type / API / Event contract:** Không thay đổi `DynamicFormWizardProps` hay API contract `/medical-records/classify*`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3 (`StyleSheet.create`, 0 inline styles mới).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-21`; đối chiếu `git diff` sau khi `#02` merge vào `feat/sync-team-api-170` trước khi sửa `DynamicFormWizard.test.tsx`.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./02-chronic-b-template-slide-10-14-parity.md](./02-chronic-b-template-slide-10-14-parity.md) — `#02` chốt xong `chronicBTemplateFallback.ts` và cập nhật dòng 557–642 của `DynamicFormWizard.test.tsx`.
- **Bàn giao cho `blocks`:** [./06-ship-mockup-slide-parity.md](./06-ship-mockup-slide-parity.md) — chốt review & regression gate Wave 3.
- **Lưu ý chồng lấn (Overlap):** Chạy độc lập một mình ở Wave 2, không chạy song song với `#02`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `QuestionItem.tsx`, `chronicBTemplateFallback.ts`, `DoctorCreateMedicalRecordScreen.tsx` hay `patientFlow.test.tsx`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DynamicFormWizard` có nút mở `SectionMapSheet` hiển thị đúng các section trong `visibleSections` kèm trạng thái ✓ hoàn thành / đang điền / chưa điền, chạm nhảy thẳng tới phần chọn; không hồi quy `DoctorCreateMedicalRecordScreen`.
- [ ] `acuteATemplateFallback.ts` có mốc chọn nhanh A.1 (5 mốc Slide 7) song song `a1OnsetDate`.
- [ ] `ClassifyStartScreen` hiển thị trực quan 3 loại tổn thương và hộp nhánh dự kiến `< 6 tuần` / `≥ 6 tuần` trước khi bấm Tiếp tục; `patientFlow.test.tsx` pass 100% không cần sửa.
- [ ] UI chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và `0` warnings mới.
- [ ] Toàn bộ test targeted và full repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/ __tests__/features/medical-record/PatientRecordScreens.test.tsx __tests__/integration/patientFlow.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render mở `SectionMapSheet` trên `CHRONIC_B_TEMPLATE_FALLBACK`, nhảy từ bước 1 sang bước cuối, và kiểm tra preview nhánh Cấp/Mạn trên `ClassifyStartScreen`.

## 7. Điểm mở đầu cho `combo-adjust`

- Dùng `validateSection()` sẵn có từ `formValidator.ts` (hoặc kiểm tra các câu `is_required` đã có đáp án) để xác định trạng thái `completed` cho từng section trong `SectionMapSheet` mà không phải viết lại logic validation.
