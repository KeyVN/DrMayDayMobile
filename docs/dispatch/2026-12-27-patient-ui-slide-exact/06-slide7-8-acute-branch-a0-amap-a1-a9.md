---
id: '06'
title: 'Slide 7 & 8: Nhánh A Mày đay cấp (A.0, A.map, A.1–A.9) tông Teal'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/slide-exact-w3-acute-branch
blocked_by:
  - ./01-slide17-design-system-minimal-chrome-wizard-seam.md
blocks:
  - ./08-ship-patient-ui-slide-exact-visual-qa.md
files_owned:
  - src/features/patient-screening/screens/AcuteGuidanceScreen.tsx
  - src/features/patient-screening/content/acuteGuidanceContent.ts
  - src/features/dynamic-form/components/OrganThreeTierSection.tsx
  - src/features/dynamic-form/components/AcuteSlideSectionRenderer.tsx
  - src/features/dynamic-form/templates/acuteATemplateFallback.ts
  - __tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx
  - __tests__/features/dynamic-form/OrganThreeTierSection.test.tsx
  - __tests__/features/dynamic-form/AcuteSlideSectionRenderer.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/patient-screening/ui/index.ts
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/components/QuestionItem.tsx
  - src/contracts/template.contract.ts
---

# 06: Slide 7 & 8: Nhánh A Mày đay cấp (A.0, A.map, A.1–A.9) tông Teal

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. **Đọc ảnh slide bắt buộc trước khi code:** Mở trực tiếp **Slide 7 và Slide 8** trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` bằng `read_file(DocumentOptions: { StartPage: 7, EndPage: 8, ContentLayers: ["page_image"], MediaResolution: "high" })` để đối chiếu chi tiết `A.0` (hero Teal `#1F7D86`), `A.map` (9 dòng tròn `✓`/số), `A.1` (chip nhanh + lịch), `A.2–A.5` (khuôn 3 tầng phẳng, `A.3` checkbox đỏ), và `A.6` (lưới 4 cột `Trước | Đồng thời | Sau | Không` + ô `Cách 3 ngày` phẳng `#F1EEE8`).
> 2. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 3. **Nhánh & Worktree:** Wave 3 chạy song song với `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` để làm việc trên nhánh `feat/slide-exact-w3-acute-branch` tách từ `feat/patient-ui-slide-exact` (chỉ chạy sau khi `01` và Wave 2 đã merge).
> 4. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file trong `files_owned`. Giữ nền `#FFFFFF`, tông Teal `#1F7D86` / `#EEF6F7` (riêng checkbox nguy hiểm `A.3` dùng `#FDF2F0` / `#C8402F`), 0 đổ bóng thẻ nội bộ, 0 warning `no-inline-styles`. Không chạm `DynamicFormWizard.tsx`, `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.
> 5. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `06` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact` sau khi merge** và dọn worktree (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện toàn bộ giao diện Nhánh A Mày đay cấp khớp 1:1 Slide 7 & Slide 8: màn tư vấn `A.0`, dữ liệu bản đồ 9 mục `A.map`, khuôn 3 tầng phẳng cho `A.2–A.5` (có checkbox đỏ `A.3` kích hoạt lại Bước 0), và `AcuteSlideSectionRenderer` cho `A.1`, `A.6`, `A.7–A.9`.
- **Yêu cầu gốc từ backlog:** Wave 3 `#06` — Slide 7 & 8 (Nhánh A: `A.0`, `A.map`, `A.1`, `A.2`, `A.3`, `A.6`).

## 2. Hiện trạng & Hành vi mục tiêu

| Màn / Thành phần                                        | Hiện trạng (As-Is)                                     | Mục tiêu 1:1 Slide (To-Be)                                                                                                                                                                                                                                                                                                              |
| :------------------------------------------------------ | :----------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AcuteGuidanceScreen` (`A.0`)                           | Thẻ tư vấn nền ấm V3                                   | `SlideFlowShell` nền `#FFFFFF`, hero Teal `#1F7D86` (`SlideHeroBanner`, eyebrow `KẾT QUẢ SÀNG LỌC`, tiêu đề `Mày đay cấp thông thường`), 3 thẻ trắng phẳng `HÃY ĐẾN CƠ SỞ Y TẾ NẾU`, ghi chú chờ bác sĩ duyệt câu chữ (`SlideNoteCallout` cát ấm `#F1EEE8`), nút Teal `Khai báo chi tiết bệnh án` và link phụ `Để sau`.                 |
| `A.map` (9 phần khai báo)                               | Chưa có metadata chuẩn 9 mục cho `SlideSectionMapView` | Chuẩn hóa tên & thứ tự 9 phần trong `acuteATemplateFallback.ts` (`A.1 Thời gian diễn biến` .. `A.9 Tiền sử gia đình`) để `SlideSectionMapView` (từ `#01`) render chính xác 9 dòng tròn `✓`/số tông Teal và nút `Tiếp tục phần A.x`.                                                                                                     |
| `A.1` Thời gian diễn biến (`AcuteSlideSectionRenderer`) | Form câu hỏi dọc mặc định                              | 5 chip nhanh (`Hôm nay`, `2 ngày trước`, `1 tuần`, `2–3 tuần`, `4–6 tuần`), ô `HOẶC CHỌN NGÀY CỤ THỂ` (DatePicker), ghi chú phẳng `#F1EEE8`, nút đáy split `[←] [Tiếp tục]`.                                                                                                                                                            |
| `A.2–A.5` (`OrganThreeTierSection`)                     | Khuôn 3 tầng có viền/shadow V3                         | Khuôn 3 tầng phẳng (`1. Triệu chứng đợt này`, `2. Tiền sử / bệnh nền liên quan`, `3. So với thường ngày` dùng `SlideThreeLevelScale`). Riêng `A.3` Hô hấp tô **checkbox đỏ `#FDF2F0` / `#C8402F`** cho 4 dấu hiệu đường thở (`Thở khò khè`, `Tiếng rít thanh quản`, `Khó thở`, `Nghẹn họng`) và kích hoạt lại cảnh báo Bước 0 khi chọn. |
| `A.6` Nhiễm trùng gần đây (`AcuteSlideSectionRenderer`) | Câu radio dọc lặp lại                                  | 3 thẻ gọn lưới 4 cột ngang `Trước \| Đồng thời \| Sau \| Không` (`Ho, hắt hơi, đau họng, sổ mũi`, `Tiểu buốt hoặc tiểu rắt`, `Mụn hoặc nhọt`) kèm ô ghi chú ngắn phẳng `#F1EEE8` (ví dụ `Cách 3 ngày`) khi chọn khác `Không`.                                                                                                           |
| `A.7–A.9` (`AcuteSlideSectionRenderer`)                 | Render mặc định                                        | Form phẳng gọn theo đúng chuẩn `Be Vietnam Pro`, ô text ngắn + trường phụ hiện theo điều kiện.                                                                                                                                                                                                                                          |

- **Edge cases & Xử lý lỗi:**
  - Chọn triệu chứng hô hấp nguy hiểm ở `A.3` → gọi `onRedAlertTrigger` đúng 1 lần kèm mô tả tiếng Việt rõ ràng và hiện `RedAlertBanner` đỏ `#FDF2F0` / `#C8402F`.
  - Chuyển chip nhanh trên `A.1` tự đồng bộ ngày tương ứng mà vẫn cho ghi đè bằng `DatePickerField`.
  - Bảo toàn toàn bộ `ACUTE_A_QUESTION_IDS` ổn định để không phá test/prefill hiện có.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                            | Vai trò / Symbol chính                 | Quyền thao tác | Ghi chú                                                     |
| :------------------------------------------------------------------- | :------------------------------------- | :------------- | :---------------------------------------------------------- |
| `src/features/patient-screening/screens/AcuteGuidanceScreen.tsx`     | `AcuteGuidanceScreen`                  | Sửa            | Hero Teal `#1F7D86` + 3 thẻ trắng + link `Để sau`           |
| `src/features/patient-screening/content/acuteGuidanceContent.ts`     | Nội dung tư vấn `A.0`                  | Sửa            | Đồng bộ câu chữ đúng Slide 7                                |
| `src/features/dynamic-form/components/OrganThreeTierSection.tsx`     | `OrganThreeTierSection`                | Sửa            | Phẳng `#FFFFFF`, checkbox đỏ `A.3`, `SlideThreeLevelScale`  |
| `src/features/dynamic-form/components/AcuteSlideSectionRenderer.tsx` | `AcuteSlideSectionRenderer`            | Sửa            | Hoàn thiện seam từ `#01` cho `A.1`, `A.6`, `A.7–A.9`        |
| `src/features/dynamic-form/templates/acuteATemplateFallback.ts`      | `ACUTE_A_QUESTION_IDS`, template 9 mục | Sửa            | Chuẩn hóa tiêu đề `A.1–A.9` & nhãn `A.6` theo Slide 7–8     |
| `__tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx`  | Test `A.0`                             | Sửa            | Kiểm chứng hero Teal, 3 thẻ, nút `Để sau`                   |
| `__tests__/features/dynamic-form/OrganThreeTierSection.test.tsx`     | Test `A.2–A.5`                         | Sửa            | Kiểm chứng checkbox đỏ `A.3` và `onRedAlertTrigger`         |
| `__tests__/features/dynamic-form/AcuteSlideSectionRenderer.test.tsx` | Test `A.1`, `A.6`, `A.7–A.9`           | Tạo mới        | Bao phủ chip nhanh `A.1`, lưới 4 cột `A.6`, ô `Cách 3 ngày` |
| `src/features/patient-screening/ui/index.ts`                         | Bộ `Slide*` primitives                 | Chỉ đọc        | Import từ Wave 1                                            |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`         | Wizard host                            | Chỉ đọc        | Đã gắn seam ở `#01`                                         |
| `src/features/dynamic-form/components/QuestionItem.tsx`              | Field renderer dự phòng                | Chỉ đọc        | Không sửa để tránh conflict                                 |
| `src/contracts/template.contract.ts`                                 | Template contracts                     | Chỉ đọc        | Không đổi contract ngoài                                    |

- **State / Type / API / Event contract:** Tuân thủ đúng chữ ký `AcuteSlideSectionRendererProps` đã khóa ở `#01`; giữ nguyên `ACUTE_A_QUESTION_IDS`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0005 (Dynamic Form 4 tầng).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-27; đối chiếu `git diff` sau khi `01` và Wave 2 merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) — sử dụng seam `AcuteSlideSectionRenderer`, `SlideSectionMapView`, `SlideHeroBanner`, `SlideThreeLevelScale`, `SlideNoteCallout`.
- **Bàn giao cho `blocks`:** [./08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md) — đối chiếu trực quan 1:1 Slide 7 & Slide 8 trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Rời nhau 100% với `07` (`07` chỉ chạm Nhánh B `ChronicSlideSectionRenderer` / `chronicBTemplateFallback`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `DynamicFormWizard.tsx`, `QuestionItem.tsx`, `MatrixCardField.tsx`, `MedicationListField.tsx`.
- Không sửa bất kỳ file nào của Nhánh B (thuộc [./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md](./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md)).
- Không sửa `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `AcuteGuidanceScreen` (`A.0`) khớp Slide 7: hero Teal `#1F7D86`, 3 thẻ trắng, nút Teal và link `Để sau`.
- [ ] `A.1` có 5 chip nhanh + lịch + ghi chú; `A.3` tô đỏ `#FDF2F0`/`#C8402F` và kích hoạt lại cảnh báo Bước 0; `A.6` hiển thị lưới 4 cột `Trước | Đồng thời | Sau | Không` + ô ghi chú phẳng `#F1EEE8`.
- [ ] Toàn bộ test targeted, `typecheck`, `lint` (`0` new `no-inline-styles` warnings) pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx __tests__/features/dynamic-form/OrganThreeTierSection.test.tsx __tests__/features/dynamic-form/AcuteSlideSectionRenderer.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lưới 4 cột `Trước | Đồng thời | Sau | Không` của `A.6` không cắt chữ trên màn hình 360dp ở `#08`.

## 7. Điểm mở đầu cho `combo-adjust`

- Đối chiếu 3 mục câu hỏi `A.6` trong `acuteATemplateFallback.ts` với nhãn chính xác trên Slide 8 (`Ho, hắt hơi, đau họng, sổ mũi`, `Tiểu buốt hoặc tiểu rắt`, `Mụn hoặc nhọt`).
- Giữ nguyên logic `detectRedAlertMatch` trong `OrganThreeTierSection.tsx` khi thay đổi styling sang phẳng chuẩn Slide 8.
