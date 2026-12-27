---
id: '04'
title: 'Slide 6: Bước 3 Đối chiếu ảnh, Dị nguyên & Cảnh báo nguy cơ (3.1, 3.2, 3.3)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/slide-exact-w2-step3-screening
blocked_by:
  - ./01-slide17-design-system-minimal-chrome-wizard-seam.md
blocks:
  - ./08-ship-patient-ui-slide-exact-visual-qa.md
files_owned:
  - src/features/patient-screening/screens/PhotoComparisonScreeningScreen.tsx
  - src/features/patient-screening/components/PhotoComparisonCard.tsx
  - src/features/patient-screening/screens/AllergyTriggerScreeningScreen.tsx
  - src/features/patient-screening/screens/RiskWarningScreeningScreen.tsx
  - src/features/patient-screening/components/NearestBranchSheet.tsx
  - __tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx
  - __tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx
  - __tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/patient-screening/ui/index.ts
  - src/contracts/patientScreening.contract.ts
  - src/features/patient-screening/engine/riskAssessmentEngine.ts
  - src/features/patient-screening/storage/screeningDraftStore.ts
  - src/features/patient-screening/utils/safeMapUrl.ts
---

# 04: Slide 6: Bước 3 Đối chiếu ảnh, Dị nguyên & Cảnh báo nguy cơ (3.1, 3.2, 3.3)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. **Đọc ảnh slide bắt buộc trước khi code:** Mở trực tiếp **Slide 6** trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` bằng `read_file(DocumentOptions: { StartPage: 6, EndPage: 6, ContentLayers: ["page_image"], MediaResolution: "high" })` để đối chiếu chi tiết bố cục 2 khung ảnh song song (`3.1`), 4 ô dị nguyên + hộp phẳng `#F1EEE8` (`3.2`) và hero đỏ `#C8402F` + danh sách căn cứ (`3.3`).
> 2. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 3. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `03`, `05` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` để làm việc trên nhánh `feat/slide-exact-w2-step3-screening` tách từ `feat/patient-ui-slide-exact` (chỉ chạy sau khi `01` đã merge).
> 4. **Ràng buộc phạm vi:** Chỉ sửa đúng các file trong `files_owned`. Giữ nền `#FFFFFF`, 0 đổ bóng thẻ nội bộ, 0 warning `no-inline-styles`. Không chạm `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.
> 5. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `04` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact` sau khi merge** và dọn worktree (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Tái thiết kế 1:1 toàn bộ Bước 3 (dùng chung cho cả Nhánh A và Nhánh B) theo Slide 6: `3.1` đối chiếu ảnh song song, `3.2` 4 ô dị nguyên + hộp phẳng `#F1EEE8` 3 nút + phản vệ & 7 bệnh nền, `3.3` hero đỏ `#C8402F` minh bạch căn cứ cảnh báo.
- **Yêu cầu gốc từ backlog:** Wave 2 `#04` — Slide 6 (Bước 3: `3.1`, `3.2`, `3.3`).

## 2. Hiện trạng & Hành vi mục tiêu

| Màn                                                                            | Hiện trạng (As-Is)                 | Mục tiêu 1:1 Slide (To-Be)                                                                                                                                                                                                                                                                                                                                                                           |
| :----------------------------------------------------------------------------- | :--------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `3.1` Đối chiếu ảnh (`PhotoComparisonScreeningScreen` + `PhotoComparisonCard`) | Khung thẻ V3 nền ấm có viền/shadow | Nền `#FFFFFF`, `SlideFlowShell` tông Teal (`progress: 3/4`), 2 khung ảnh song song (`28.08.2026` ảnh đã lưu vs `Hôm nay` ảnh mới chụp), 3 lựa chọn `SlideOptionCard`: `Đỡ hơn`, `Không thay đổi`, và **`Lan rộng / nặng lên nhanh`** highlight đỏ (`dangerHighlight` `#FDF2F0` / `#C8402F`).                                                                                                         |
| `3.2` Dị nguyên & tiền sử (`AllergyTriggerScreeningScreen`)                    | Danh sách form dọc nhiều viền      | Eyebrow `TIỀN SỬ DỊ NGUYÊN` + badge `BA CẤP 3.1`, 4 ô dị nguyên phẳng (`THỨC ĂN`, `THUỐC`, `CÔN TRÙNG ĐỐT / CHÍCH`, `YẾU TỐ KHÁC`), hộp phẳng cát ấm `#F1EEE8` (`SlideNoteCallout` / container phẳng) chứa `SlideThreeLevelScale` 3 nút `Có \| Không \| Không rõ`, theo sau là tiền sử phản vệ (kèm ô ghi rõ tác nhân khi chọn `Có`) và 7 chip bệnh nền chuẩn `SCREENING_COMORBIDITIES`.             |
| `3.3` Cảnh báo nguy cơ (`RiskWarningScreeningScreen` + `NearestBranchSheet`)   | Banner cảnh báo V3                 | Hero đỏ `#C8402F` (`SlideHeroBanner` tone `'danger'`, eyebrow `HỆ THỐNG TỰ ĐỘNG ĐÁNH GIÁ`, badge `AUTO`, tiêu đề `Bạn có yếu tố nguy cơ cao`), danh sách `CĂN CỨ CẢNH BÁO` với chấm đỏ `#C8402F`, ghi chú ngưỡng đang chờ bác sĩ lâm sàng chốt (`SlideNoteCallout` phẳng `#F1EEE8`), nút đỏ `Xem cơ sở y tế gần nhất` (mở `NearestBranchSheet` phẳng) và link xanh Teal `Tiếp tục khai báo bệnh án`. |

- **Edge cases & Xử lý lỗi:**
  - Chưa có ảnh lần trước → hiển thị placeholder lịch sự trong khung trái, vẫn cho đánh giá và đi tiếp.
  - Bảo toàn 100% logic đánh giá `riskAssessmentEngine` và lưu nháp `screeningDraftStore` để Nhánh A/B prefill đúng ở Wave 3 (`B.3`, `B.4`, `B.7`).
  - `NearestBranchSheet` giữ nguyên kiểm chứng URL bản đồ an toàn qua `safeMapUrl.ts`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                      | Vai trò / Symbol chính           | Quyền thao tác | Ghi chú                                                                 |
| :----------------------------------------------------------------------------- | :------------------------------- | :------------- | :---------------------------------------------------------------------- |
| `src/features/patient-screening/screens/PhotoComparisonScreeningScreen.tsx`    | `PhotoComparisonScreeningScreen` | Sửa            | Bọc `SlideFlowShell` tông Teal, giữ flow sang `AllergyTriggerScreening` |
| `src/features/patient-screening/components/PhotoComparisonCard.tsx`            | `PhotoComparisonCard`            | Sửa            | 2 khung ảnh song song phẳng, placeholder rõ ngày                        |
| `src/features/patient-screening/screens/AllergyTriggerScreeningScreen.tsx`     | `AllergyTriggerScreeningScreen`  | Sửa            | 4 ô dị nguyên + hộp phẳng `#F1EEE8` 3 nút + phản vệ & 7 bệnh nền        |
| `src/features/patient-screening/screens/RiskWarningScreeningScreen.tsx`        | `RiskWarningScreeningScreen`     | Sửa            | Hero đỏ `#C8402F`, căn cứ chấm đỏ, nút đỏ + link xanh                   |
| `src/features/patient-screening/components/NearestBranchSheet.tsx`             | `NearestBranchSheet`             | Sửa            | Đồng bộ style phẳng nền `#FFFFFF`, 0 đổ bóng                            |
| `__tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx` | Test `3.1`                       | Sửa            | Khẳng định highlight đỏ cho `worsening_rapidly`                         |
| `__tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx`  | Test `3.2`                       | Sửa            | Kiểm chứng 4 nhóm dị nguyên, `Có/Không/Không rõ`, phản vệ, 7 bệnh nền   |
| `__tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx`     | Test `3.3`                       | Sửa            | Kiểm chứng hero đỏ, căn cứ chấm đỏ, nút mở sheet & link tiếp tục        |
| `src/features/patient-screening/ui/index.ts`                                   | Bộ `Slide*` primitives           | Chỉ đọc        | Import từ Wave 1                                                        |
| `src/contracts/patientScreening.contract.ts`                                   | Screening contracts              | Chỉ đọc        | Không đổi schema                                                        |
| `src/features/patient-screening/engine/riskAssessmentEngine.ts`                | Rule đánh giá nguy cơ            | Chỉ đọc        | Bảo toàn logic y khoa                                                   |
| `src/features/patient-screening/storage/screeningDraftStore.ts`                | Store MMKV nháp Bước 3           | Chỉ đọc        | Bảo toàn dữ liệu prefill sang Wave 3                                    |
| `src/features/patient-screening/utils/safeMapUrl.ts`                           | Validate link bản đồ             | Chỉ đọc        | Bảo toàn bảo mật URL                                                    |

- **State / Type / API / Event contract:** Không thay đổi contract hay rule trong `riskAssessmentEngine`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (`screeningDraftStore`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-27; đối chiếu `git diff` sau khi `01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) — sử dụng `SlideFlowShell`, `SlideOptionCard`, `SlideThreeLevelScale`, `SlideHeroBanner`, `SlideNoteCallout`, `SlidePillBadge`.
- **Bàn giao cho `blocks`:** [./08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md) — đối chiếu trực quan 1:1 Slide 6 trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Không overlap với `02`, `03`, `05` (tuyệt đối không chạm `src/features/patient-screening/ui/*`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không thay đổi ngưỡng cảnh báo trong `riskAssessmentEngine.ts` (đang chờ bác sĩ chốt).
- Không sửa `screeningPrefillMapper.ts` hay các màn Nhánh A/B (thuộc Wave 3 `#06`, `#07`).
- Không sửa `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `3.1` hiển thị 2 khung ảnh song song + lựa chọn đỏ `Lan rộng / nặng lên nhanh` trên nền `#FFFFFF`.
- [ ] `3.2` có 4 ô dị nguyên rõ ràng, hộp phẳng `#F1EEE8` 3 nút `Có | Không | Không rõ`, phản vệ & 7 bệnh nền chọn mượt.
- [ ] `3.3` có hero đỏ `#C8402F`, danh sách căn cứ chấm đỏ, nút đỏ `Xem cơ sở y tế gần nhất` và link xanh `Tiếp tục khai báo bệnh án`.
- [ ] Toàn bộ test targeted, `typecheck`, `lint` (`0` new `no-inline-styles` warnings) pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx __tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx __tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra tỷ lệ 2 ảnh song song trên màn hình 360dp không bị tràn hoặc bóp méo ở `#08`.

## 7. Điểm mở đầu cho `combo-adjust`

- Rà nhanh các `testID` hiện có trong `PhotoComparisonScreeningScreen.test.tsx`, `AllergyTriggerScreeningScreen.test.tsx` và `RiskWarningScreeningScreen.test.tsx` để bảo toàn tối đa.
- Đảm bảo câu chữ `BA CẤP 3.1` và `AUTO` dùng đúng `SlidePillBadge`.
