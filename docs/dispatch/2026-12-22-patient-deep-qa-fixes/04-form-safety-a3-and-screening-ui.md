---
id: '04'
title: 'QuestionItem, sửa trùng B.3a, an toàn hô hấp A.3 & UI Dynamic Form (cụm #02b)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-bugfix
supporting_skill: ui-ux-pro-max
suggested_branch: fix/qa-w2-form-safety-ui
blocked_by:
  - ./01-centralize-api-error-vietnamese.md
blocks:
  - ./08-ship-patient-deep-qa-fixes.md
files_owned:
  - src/features/dynamic-form/components/QuestionItem.tsx
  - src/features/dynamic-form/templates/chronicBTemplateFallback.ts
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/components/OrganThreeTierSection.tsx
  - src/features/medical-record/screens/ClassifyStartScreen.tsx
  - src/features/patient-screening/screens/AcuteGuidanceScreen.tsx
  - src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen.tsx
  - src/features/patient-screening/screens/RiskWarningScreeningScreen.tsx
  - __tests__/features/dynamic-form/DynamicFormWizard.test.tsx
  - __tests__/features/dynamic-form/OrganThreeTierSection.test.tsx
  - __tests__/features/dynamic-form/chronicBTemplateFallback.test.ts
  - __tests__/features/medical-record/ClassifyStartScreen.test.tsx
  - __tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx
  - __tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx
  - __tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/dynamic-form/api/templateRepository.ts
  - src/features/media/components/MediaPickerStrip.tsx
  - src/contracts/template.contract.ts
  - src/core/api/errorCodes.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 04: QuestionItem, sửa trùng B.3a, an toàn hô hấp A.3 & UI Dynamic Form (cụm #02b)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-bugfix` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `03`, `05`, `06`, `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `fix/qa-w2-form-safety-ui` tách từ `feat/sync-team-api-170` _(chỉ chạy sau khi `01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test trong `files_owned`. Không sửa `PhotoComparisonScreeningScreen.tsx` (thuộc [03](./03-photo-screening-and-lesion-3tier.md)), `CreateMedicalRecordScreen.tsx` (thuộc [02](./02-medical-record-prescription-lab-previsit.md)), hay `patientFlow.test.tsx`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `04` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Triệt tiêu lỗi giả `"Không thể tải ảnh đã lưu."` khi tạo hồ sơ mới, đảm bảo phát hiện cảnh báo đỏ hô hấp A.3 ngay cả trên template live `CAP_TU_KHAI` từ server, chuẩn hóa đánh số `B.3a`/`B.3b`/`B.3c` và header Dynamic Form, đồng thời xử lý dứt điểm các lỗi mâu thuẫn/lệch UI trên 4 màn screening.
- **Yêu cầu gốc từ backlog:** Cụm `#02b` (`P0 + P1`):
  1. `QuestionItem.tsx`: sửa lỗi P1 `"Không thể tải ảnh đã lưu."` khi chưa có `medicalRecordId` (bỏ gọi fetch hoặc xử lý êm không báo lỗi khi tạo hồ sơ mới).
  2. `chronicBTemplateFallback.ts`: sửa trùng nhãn `B.3a.` (hiện đang có 3 dòng cùng tiền tố `B.3a.` tại L248, L274, L285).
  3. `OrganThreeTierSection.tsx`: tự động nhận diện triệu chứng báo động đỏ hô hấp (_khó thở / thở khò khè / tiếng rít / nghẹn họng / sưng môi lưỡi_) ngay cả trên template live `CAP_TU_KHAI` từ server (khi thiếu `red_alert_values`) để bật cảnh báo đỏ + nút chuyển sang `RedAlertScreening`.
  4. `DynamicFormWizard.tsx`: sửa header gọn 1–2 dòng không vỡ 3 dòng; đồng bộ chỉ số bước `Bước X/Y` khớp với `B.10` (không lệch `Bước 9/9` vs `B.10`).
  5. `ClassifyStartScreen.tsx`: sửa card chọn lệch khoảng trống.
  6. `AcuteGuidanceScreen.tsx`: giải quyết mâu thuẫn giữa banner vàng (`tone="warning"`) và card xanh (`tone="success"`).
  7. `ChronicSubgroupGuidanceScreen.tsx`: thêm nút `"Để sau"`.
  8. `RiskWarningScreeningScreen.tsx`: chỉnh badge & đồng nhất tên thương hiệu `"Dr Mày Đay"`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Triệu chứng & Nguyên nhân gốc khả nghi:**
  - `QuestionItem.tsx` L140–L167 gọi tải danh sách ảnh đã lưu; khi chưa có `medicalRecordId` (hoặc API lỗi trên hồ sơ chưa tạo), catch set `'Không thể tải ảnh đã lưu.'` (L162) gây báo lỗi sai trên form tạo mới.
  - `chronicBTemplateFallback.ts` L248, L274, L285 có 3 câu hỏi khác nhau đều mở đầu bằng `'B.3a.'`.
  - `OrganThreeTierSection.tsx` L75–L118 (`detectRedAlertMatch`) chỉ khớp `question.red_alert_values`, nên template live `CAP_TU_KHAI` từ server không khai báo `red_alert_values` sẽ **bỏ lọt** triệu chứng đỏ hô hấp nghiêm trọng.
  - `DynamicFormWizard.tsx` L522 hiển thị `Bước ${safeStepIndex + 1} / ${visibleSections.length}` lệch với mã mục `B.10` và header dài dễ vỡ 3 dòng trên màn hình hẹp.
  - `AcuteGuidanceScreen.tsx` L93–L125 đặt `AlertBox tone="warning"` cạnh `WarmCard` có badge `tone="success"` gây mâu thuẫn mức độ cảnh báo; `ChronicSubgroupGuidanceScreen.tsx` thiếu CTA phụ `"Để sau"`; `ClassifyStartScreen.tsx` lệch khoảng trống giữa các card chọn; `RiskWarningScreeningScreen.tsx` cần chỉnh badge và đồng nhất `"Dr Mày Đay"`.
- **Hành vi đúng thiết kế:**
  - `QuestionItem.tsx` không gọi API / không hiển thị `"Không thể tải ảnh đã lưu."` khi `medicalRecordId` chưa có (hồ sơ tạo mới).
  - Các câu hỏi mục B.3 trong `chronicBTemplateFallback.ts` có mã duy nhất, thứ tự rõ ràng không trùng `B.3a.`.
  - `detectRedAlertMatch()` khớp cả `red_alert_values` lẫn fallback từ khóa lâm sàng hô hấp chuẩn hóa không dấu/có dấu (_khó thở, thở khò khè, tiếng rít, nghẹn họng, sưng môi, sưng lưỡi_), luôn hiện cảnh báo đỏ + nút chuyển sang `RedAlertScreening`.
  - Header `DynamicFormWizard` gọn 1–2 dòng, số bước khớp đúng với section đang hiển thị (`B.10` không lệch `9/9`).
  - `ClassifyStartScreen` cân đều card; `AcuteGuidanceScreen` nhất quán sắc thái cảnh báo; `ChronicSubgroupGuidanceScreen` có nút `"Để sau"` quay về an toàn; `RiskWarningScreeningScreen` hiển thị badge chuẩn và đúng tên `"Dr Mày Đay"`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                     | Vai trò / Symbol chính                           | Quyền thao tác | Ghi chú                                                                                                                                |
| :---------------------------------------------------------------------------- | :----------------------------------------------- | :------------- | :------------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/dynamic-form/components/QuestionItem.tsx`                       | `QuestionItem` (L140–L167)                       | Sửa            | Bỏ fetch/báo lỗi `"Không thể tải ảnh đã lưu."` khi chưa có `medicalRecordId`                                                           |
| `src/features/dynamic-form/templates/chronicBTemplateFallback.ts`             | `CHRONIC_B_TEMPLATE_FALLBACK` (L248, L274, L285) | Sửa            | Đánh lại mã câu hỏi duy nhất, hết trùng `B.3a.`                                                                                        |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`                  | `DynamicFormWizard` (L522)                       | Sửa            | Header 1–2 dòng gọn, đồng bộ bước `Bước X/Y` vs `B.10`                                                                                 |
| `src/features/dynamic-form/components/OrganThreeTierSection.tsx`              | `detectRedAlertMatch()` (L75–L118)               | Sửa            | Thêm nhận diện từ khóa báo động đỏ hô hấp cho template live `CAP_TU_KHAI`                                                              |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx`                 | `ClassifyStartScreen`                            | Sửa            | Sửa card chọn lệch khoảng trống                                                                                                        |
| `src/features/patient-screening/screens/AcuteGuidanceScreen.tsx`              | `AcuteGuidanceScreen`                            | Sửa            | Đồng bộ tone giữa banner vàng & card xanh                                                                                              |
| `src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen.tsx`    | `ChronicSubgroupGuidanceScreen`                  | Sửa            | Thêm nút `"Để sau"`                                                                                                                    |
| `src/features/patient-screening/screens/RiskWarningScreeningScreen.tsx`       | `RiskWarningScreeningScreen`                     | Sửa            | Chỉnh badge & đồng nhất `"Dr Mày Đay"`                                                                                                 |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx`                  | Test wizard                                      | Test (sửa)     | Header & bước hiển thị, không hiện lỗi ảnh đã lưu khi thiếu `medicalRecordId`                                                          |
| `__tests__/features/dynamic-form/OrganThreeTierSection.test.tsx`              | Test 3 tầng cơ quan                              | Test (sửa)     | Case template live không có `red_alert_values` vẫn bật red alert khi chọn _khó thở / khò khè / tiếng rít / nghẹn họng / sưng môi lưỡi_ |
| `__tests__/features/dynamic-form/chronicBTemplateFallback.test.ts`            | Test template B                                  | Test (sửa)     | Assert không trùng nhãn `B.3a.`                                                                                                        |
| `__tests__/features/medical-record/ClassifyStartScreen.test.tsx`              | Test màn ClassifyStart                           | Test (tạo mới) | Tách riêng để không chạm `patientFlow.test.tsx` hay test của `02`                                                                      |
| `__tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx`           | Test AcuteGuidance                               | Test (sửa)     | Verify nhất quán banner/card                                                                                                           |
| `__tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx` | Test ChronicSubgroup                             | Test (sửa)     | Verify nút `"Để sau"`                                                                                                                  |
| `__tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx`    | Test RiskWarning                                 | Test (sửa)     | Verify badge & tên `"Dr Mày Đay"`                                                                                                      |
| `src/features/dynamic-form/api/templateRepository.ts`                         | API template                                     | Chỉ đọc        | Không sửa                                                                                                                              |
| `src/features/media/components/MediaPickerStrip.tsx`                          | Strip upload ảnh                                 | Chỉ đọc        | Không sửa                                                                                                                              |

- **State / Type / API / Event contract:** Không đổi `src/contracts/*.ts`. Giữ nguyên mọi `question.id` trong `CHRONIC_B_QUESTION_IDS` (chỉ sửa text nhãn `B.3a.` để không phá prefill mapping).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3 (`StyleSheet.create`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-22`; đối chiếu `git diff` sau khi [01](./01-centralize-api-error-vietnamese.md) merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md) — dùng thông điệp lỗi chuẩn hóa từ `errorCodes.ts` nếu có lỗi API.
- **Bàn giao cho `blocks`:** [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md) — giữ nguyên `testID` cũ trên `ClassifyStartScreen`, `DynamicFormWizard`, `AcuteGuidanceScreen`, `ChronicSubgroupGuidanceScreen`, `RiskWarningScreeningScreen`.
- **Lưu ý chồng lấn (Overlap):** `CreateMedicalRecordScreen.tsx` thuộc [02](./02-medical-record-prescription-lab-previsit.md); `PhotoComparisonScreeningScreen.tsx` thuộc [03](./03-photo-screening-and-lesion-3tier.md). File test `ClassifyStartScreen.test.tsx` tạo mới hoàn toàn độc lập với [02](./02-medical-record-prescription-lab-previsit.md).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `CHRONIC_B_QUESTION_IDS` hoặc `screeningPrefillMapper.ts`.
- Không sửa `PhotoComparisonScreeningScreen.tsx` ([03](./03-photo-screening-and-lesion-3tier.md)) hay `CreateMedicalRecordScreen.tsx` ([02](./02-medical-record-prescription-lab-previsit.md)).
- Không sửa `patientFlow.test.tsx` và không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Mở câu hỏi upload ảnh khi chưa có `medicalRecordId` không hiện `"Không thể tải ảnh đã lưu."`.
- [ ] `chronicBTemplateFallback.ts` không còn nhãn trùng `B.3a.` nhưng giữ nguyên toàn bộ `question.id`.
- [ ] `OrganThreeTierSection` bật cảnh báo đỏ + nút chuyển sang `RedAlertScreening` cho các triệu chứng hô hấp nghiêm trọng ngay cả khi template live `CAP_TU_KHAI` thiếu `red_alert_values`.
- [ ] Header `DynamicFormWizard` gọn 1–2 dòng, số bước khớp với mã mục `B.10`.
- [ ] 4 màn screening (`ClassifyStart`, `AcuteGuidance`, `ChronicSubgroupGuidance`, `RiskWarning`) sạch lỗi lệch khoảng trống, mâu thuẫn tone, có nút `"Để sau"`, badge chuẩn & đồng nhất `"Dr Mày Đay"`.
- [ ] Toàn bộ test targeted, `typecheck` và `lint` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/dynamic-form/DynamicFormWizard.test.tsx __tests__/features/dynamic-form/OrganThreeTierSection.test.tsx __tests__/features/dynamic-form/chronicBTemplateFallback.test.ts __tests__/features/medical-record/ClassifyStartScreen.test.tsx __tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx __tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx __tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lại trên Android Emulator tại [08](./08-ship-patient-deep-qa-fixes.md): chọn `khó thở` trên màn A.3 live `CAP_TU_KHAI`, kiểm tra header wizard, nhãn B.3 và 4 màn screening.

## 7. Điểm mở đầu cho `combo-bugfix`

- Rà `src/features/dynamic-form/components/QuestionItem.tsx` quanh L130–L168 để xác định điều kiện `shouldLoadSavedImages` vì sao vẫn kích hoạt khi thiếu `medicalRecordId`.
- Kiểm tra `DynamicFormWizard.tsx` xem `B.10` (mục báo cáo trước tái khám / section thứ 10) đang được tính hay loại khỏi `visibleSections` dẫn tới lệch `Bước 9/9` vs `B.10`.
- Chú ý giữ tương thích `chronicBTemplateFallback.test.ts` và `patientFlow.test.tsx` khi cập nhật text `B.3a.` và tone `AcuteGuidanceScreen`.
