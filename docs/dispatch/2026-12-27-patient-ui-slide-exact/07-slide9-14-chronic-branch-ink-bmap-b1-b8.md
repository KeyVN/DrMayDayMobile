---
id: '07'
title: 'Slide 9–14: Nhánh B Mày đay mạn tông Đen mực (B.1 phân nhóm, B.map, B.1–B.8)'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/slide-exact-w3-chronic-branch
blocked_by:
  - ./01-slide17-design-system-minimal-chrome-wizard-seam.md
blocks:
  - ./08-ship-patient-ui-slide-exact-visual-qa.md
files_owned:
  - src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen.tsx
  - src/features/patient-screening/content/chronicSubgroupContent.ts
  - src/features/dynamic-form/components/MatrixCardField.tsx
  - src/features/dynamic-form/components/MedicationListField.tsx
  - src/features/dynamic-form/components/ChronicSlideSectionRenderer.tsx
  - src/features/dynamic-form/templates/chronicBTemplateFallback.ts
  - __tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx
  - __tests__/features/dynamic-form/MatrixCardField.test.tsx
  - __tests__/features/dynamic-form/MedicationListField.test.tsx
  - __tests__/features/dynamic-form/ChronicSlideSectionRenderer.test.tsx
  - __tests__/features/dynamic-form/chronicBTemplateFallback.test.ts
files_additive_hub: []
files_readonly:
  - src/features/patient-screening/ui/index.ts
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/components/QuestionItem.tsx
  - src/features/patient-screening/mappers/screeningPrefillMapper.ts
  - src/features/patient-screening/storage/screeningDraftStore.ts
  - src/contracts/template.contract.ts
---

# 07: Slide 9–14: Nhánh B Mày đay mạn tông Đen mực (B.1 phân nhóm, B.map, B.1–B.8)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. **Đọc ảnh slide bắt buộc trước khi code:** Mở trực tiếp **Slide 9 đến Slide 14** trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` bằng `read_file(DocumentOptions: { StartPage: 9, EndPage: 14, ContentLayers: ["page_image"], MediaResolution: "high" })` để đối chiếu từng chi tiết màu Đen mực `#16211F` (`#1B2422`) + cát ấm `#EAE7E1`/`#F1EEE8`, stepper `B.2`, thẻ nét đứt `B.3a`, chip `B.3b`, thẻ ma trận `B.3c`, chip đỏ `B.4b`, thời gian ngang `B.4c`, thẻ thuốc `B.6`, 2 hàng prefill xanh `B.7`, và thẻ lặp `Người 1` `B.8`.
> 2. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 3. **Nhánh & Worktree:** Wave 3 chạy song song với `06` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` để làm việc trên nhánh `feat/slide-exact-w3-chronic-branch` tách từ `feat/patient-ui-slide-exact` (chỉ chạy sau khi `01` và Wave 2 đã merge).
> 4. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file trong `files_owned`. Giữ nền `#FFFFFF`, tông Đen mực `#16211F` + cát ấm `#EAE7E1`/`#F1EEE8` (riêng chip nguy hiểm `Họng – thanh quản` tô đỏ `#FDF2F0`/`#C8402F`, 2 hàng prefill `B.7` tô xanh nhạt `#EEF4F4`), 0 đổ bóng thẻ nội bộ, 0 warning `no-inline-styles`. Không chạm `DynamicFormWizard.tsx`, `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.
> 5. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `07` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact` sau khi merge** và dọn worktree (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Tái thiết kế 1:1 toàn bộ Nhánh B Mày đay mạn tính tông Đen mực `#16211F` theo Slide 9–14: màn phân nhóm `B.1`, chuẩn hóa bản đồ 10 mục `B.map`, và trọn bộ UI chuyên biệt cho `B.1–B.8` thông qua `ChronicSlideSectionRenderer`, `MatrixCardField` và `MedicationListField`.
- **Yêu cầu gốc từ backlog:** Wave 3 `#07` — Slide 9–14 (Nhánh B tông Đen mực `#16211F`: `B.1` phân nhóm, `B.map`, `B.1–B.8`).

## 2. Hiện trạng & Hành vi mục tiêu

| Màn / Mục                                                  | Hiện trạng (As-Is)        | Mục tiêu 1:1 Slide (To-Be)                                                                                                                                                                                                                                                                                                                                  |
| :--------------------------------------------------------- | :------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ChronicSubgroupGuidanceScreen` (`B.1` phân nhóm, Slide 9) | Layout V3 teal/warm paper | Hero Đen mực `#16211F` (`SlideHeroBanner` tone `'ink'`), 4 dòng thang điểm căn 2 đầu (`UAS7 — hoạt động bệnh 7 ngày \| 7 ngày`, `UCT — mức kiểm soát \| 4 câu`, `AAS7 — nếu có phù mạch \| 7 ngày`, `AECT — kiểm soát phù mạch \| 5 câu`), nút đáy đen mực `Bắt đầu bộ câu hỏi mạn tính`.                                                                   |
| `B.map` (Slide 10)                                         | Danh sách mặc định V3     | Chuẩn hóa 10 đề mục trong `chronicBTemplateFallback.ts` (`1 B.1` .. `10 B.10`) hiển thị qua `SlideSectionMapView` tông Đen mực `#16211F`, kèm ghi chú `B.3 và B.4 chỉ hiện theo biểu hiện bạn chọn ở B.2.`                                                                                                                                                  |
| `B.1` & `B.2` (Slide 10)                                   | Input text & số thường    | `B.1` 2 câu text cho phép bỏ trống + ghi chú `#F1EEE8`; `B.2` **`SlideStepper` `[−] 14 tuần [+]`** + 3 thẻ chọn biểu hiện lớn (`Chỉ nổi sẩn phù`, `Chỉ phù mạch`, `Cả sẩn phù và phù mạch`).                                                                                                                                                                |
| `B.3a`, `B.3b`, `B.3c` (Slide 11)                          | Thẻ/form mặc định         | `B.3a` nút nét đứt `Dùng lại ảnh đã tải ở Bước 3` + `Chụp ảnh mới`; `B.3b` 11–12 chip nhóm + khung cát ấm `#F1EEE8` + 3 mức tần suất; `B.3c` `MatrixCardField` 2 tab (`Khi KHÔNG thuốc \| Khi CÓ thuốc`) + thẻ `Dạng 1` (Xóa), kích thước `≤5mm \| >5mm`, thời gian, buổi `Sáng \| Chiều \| Đêm`, nút nét đứt `+ Thêm một dạng tổn thương`.                 |
| `B.4a`, `B.4b`, `B.4c` (Slide 12)                          | Danh sách radio/text dọc  | `B.4a` nhóm thuốc tách riêng (`NSAIDs`, `Ức chế men chuyển`, `Opioids`, `Thuốc khác`); `B.4b` chip **đỏ `#FDF2F0`/`#C8402F` cho `Họng – thanh quản`** (gọi `onRedAlertTrigger` kèm khó thở/khó nuốt) + 2 ô số song song `TỔNG SỐ LẦN \| PHẢI ĐẾN VIỆN`; `B.4c` 2 thẻ chip thời gian ngang (`Khi KHÔNG dùng thuốc`, `Khi CÓ dùng thuốc`) + thứ tự xuất hiện. |
| `B.5` & `B.6` (Slide 13)                                   | Form dọc & list V3        | `B.5` gom 8 câu rõ nhóm (2 ô số `TUỔI KHỞI PHÁT \| SỐ ĐỢT TRƯỚC`, dòng `Có \| Không \| 1 lần`, mô tả); `B.6` `MedicationListField` mỗi thuốc 1 thẻ dọc (`Thuốc 1`, `Xóa`, tên/liều/thời gian, `Đều \| Không đều \| Không rõ`, `Hết hẳn \| Đỡ một phần \| Không đỡ`, nút `+ Thêm thuốc`, gợi ý chụp ảnh vỏ thuốc).                                           |
| `B.7` & `B.8` (Slide 14)                                   | Radio dọc từng câu        | `B.7` 7 hàng ngang gọn với `Có \| Không \| Không rõ`, **2 hàng prefill từ Bước 3 tô xanh nhạt `#EEF4F4`** (`Tiền sử dị ứng thuốc / thức ăn` — `Đã lấy từ Bước 3`, `Đã từng bị phản vệ` — `Đã lấy từ Bước 3 — chỉ cần xác nhận`); `B.8` 1 câu chung + thẻ lặp `Người 1` + nút nét đứt `+ Thêm người trong gia đình` + CTA đen mực `Hoàn tất bệnh án`.        |

- **Edge cases & Xử lý lỗi:**
  - Chọn `Họng – thanh quản` ở `B.4b` kích hoạt cảnh báo đỏ ngay trên thẻ và gọi `onRedAlertTrigger` khi kèm khó thở/khó nuốt.
  - Bảo toàn 100% logic ẩn/hiện `B.3` / `B.4` theo `B.2` và toàn bộ ID trong `CHRONIC_B_QUESTION_IDS`.
  - `MatrixCardField` và `MedicationListField` serialize JSON tương thích 100% với bản lưu draft và API backend.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                     | Vai trò / Symbol chính                    | Quyền thao tác | Ghi chú                                                                   |
| :---------------------------------------------------------------------------- | :---------------------------------------- | :------------- | :------------------------------------------------------------------------ |
| `src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen.tsx`    | `ChronicSubgroupGuidanceScreen`           | Sửa            | Hero Đen mực `#16211F` + 4 dòng thang điểm căn 2 đầu                      |
| `src/features/patient-screening/content/chronicSubgroupContent.ts`            | Nội dung 4 phân nhóm                      | Sửa            | Đồng bộ câu chữ đúng Slide 9                                              |
| `src/features/dynamic-form/components/MatrixCardField.tsx`                    | `MatrixCardField`                         | Sửa            | 2 tab + thẻ `Dạng 1` phẳng cát ấm / đen mực                               |
| `src/features/dynamic-form/components/MedicationListField.tsx`                | `MedicationListField`                     | Sửa            | Thẻ dọc `Thuốc 1` + chụp ảnh vỏ thuốc phẳng                               |
| `src/features/dynamic-form/components/ChronicSlideSectionRenderer.tsx`        | `ChronicSlideSectionRenderer`             | Sửa            | Hoàn thiện seam từ `#01` cho `B.1–B.8`                                    |
| `src/features/dynamic-form/templates/chronicBTemplateFallback.ts`             | `CHRONIC_B_QUESTION_IDS`, template 10 mục | Sửa            | Chuẩn hóa đề mục & nhãn theo Slide 10–14                                  |
| `__tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx` | Test phân nhóm Slide 9                    | Sửa            | Kiểm chứng 4 phân nhóm & 4 dòng thang điểm                                |
| `__tests__/features/dynamic-form/MatrixCardField.test.tsx`                    | Test `B.3c`                               | Sửa            | Kiểm chứng 2 tab + thêm/xóa `Dạng`                                        |
| `__tests__/features/dynamic-form/MedicationListField.test.tsx`                | Test `B.6`                                | Sửa            | Kiểm chứng thẻ `Thuốc 1` + adherence/response                             |
| `__tests__/features/dynamic-form/ChronicSlideSectionRenderer.test.tsx`        | Test `B.1–B.8`                            | Tạo mới        | Bao phủ stepper `B.2`, chip đỏ `B.4b`, prefill `#EEF4F4` `B.7`, lặp `B.8` |
| `__tests__/features/dynamic-form/chronicBTemplateFallback.test.ts`            | Test cấu trúc 10 mục                      | Sửa            | Giữ vững ID và logic ẩn/hiện `B.3`/`B.4`                                  |
| `src/features/patient-screening/ui/index.ts`                                  | Bộ `Slide*` primitives                    | Chỉ đọc        | Import từ Wave 1                                                          |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`                  | Wizard host                               | Chỉ đọc        | Đã gắn seam ở `#01`                                                       |
| `src/features/dynamic-form/components/QuestionItem.tsx`                       | Field renderer dự phòng                   | Chỉ đọc        | Không sửa để tránh conflict                                               |
| `src/features/patient-screening/mappers/screeningPrefillMapper.ts`            | Prefill từ Bước 3                         | Chỉ đọc        | Đọc dữ liệu đã prefill cho `B.3a`/`B.7`                                   |
| `src/features/patient-screening/storage/screeningDraftStore.ts`               | Store Bước 3                              | Chỉ đọc        | Dùng lấy ảnh Bước 3 cho `B.3a`                                            |
| `src/contracts/template.contract.ts`                                          | Template contracts                        | Chỉ đọc        | Không đổi contract ngoài                                                  |

- **State / Type / API / Event contract:** Tuân thủ chữ ký `ChronicSlideSectionRendererProps` đã khóa ở `#01`; giữ nguyên `CHRONIC_B_QUESTION_IDS`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0005 (Dynamic Form 4 tầng).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-27; đối chiếu `git diff` sau khi `01` và Wave 2 merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) — sử dụng seam `ChronicSlideSectionRenderer`, `SlideSectionMapView`, `SlideHeroBanner`, `SlideStepper`, `SlideDashedButton`, `SlideNoteCallout`.
- **Bàn giao cho `blocks`:** [./08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md) — đối chiếu trực quan 1:1 Slide 9–14 trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Rời nhau 100% với `06` (`06` chỉ chạm Nhánh A `AcuteSlideSectionRenderer` / `acuteATemplateFallback`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `DynamicFormWizard.tsx`, `QuestionItem.tsx`, `OrganThreeTierSection.tsx`.
- Không sửa `PreVisitReportScreen.tsx` (`B.9–B.10` thuộc Wave 2 [./05-slide15-16-previsit-b9-b10-uas7-aas7.md](./05-slide15-16-previsit-b9-b10-uas7-aas7.md)).
- Không sửa `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `ChronicSubgroupGuidanceScreen` dùng hero Đen mực `#16211F` + 4 dòng thang điểm căn 2 đầu chuẩn Slide 9.
- [ ] `ChronicSlideSectionRenderer` + `MatrixCardField` + `MedicationListField` khớp Slide 10–14 (`B.2` stepper `[−] 14 tuần [+]`, `B.3a` dùng lại ảnh Bước 3, `B.3b` chip nhóm + `#F1EEE8`, `B.3c` 2 tab + `Dạng 1`, `B.4b` chip đỏ `Họng – thanh quản` + 2 ô số, `B.4c` chip thời gian ngang, `B.5` số liệu + `Có | Không | 1 lần`, `B.6` `Thuốc 1`, `B.7` 7 hàng ngang với 2 hàng xanh `#EEF4F4`, `B.8` `Người 1` + `Hoàn tất bệnh án`).
- [ ] Toàn bộ test targeted, `typecheck`, `lint` (`0` new `no-inline-styles` warnings) pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx __tests__/features/dynamic-form/MatrixCardField.test.tsx __tests__/features/dynamic-form/MedicationListField.test.tsx __tests__/features/dynamic-form/ChronicSlideSectionRenderer.test.tsx __tests__/features/dynamic-form/chronicBTemplateFallback.test.ts

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra 7 hàng `B.7` và thẻ lặp `B.8` cuộn mượt trên màn hình 360dp không tràn chữ ở `#08`.

## 7. Điểm mở đầu cho `combo-adjust`

- Rà nhanh `screeningPrefillMapper.ts` để xác định chính xác câu nào ở `B.7` đã được prefill từ Bước 3 (dùng tô nền `#EEF4F4` và hiện dòng `Đã lấy từ Bước 3`).
- Xác nhận định dạng JSON serialize của danh sách `Người 1` ở `B.8` tương thích ngược nếu người dùng đã lưu nháp text cũ.
