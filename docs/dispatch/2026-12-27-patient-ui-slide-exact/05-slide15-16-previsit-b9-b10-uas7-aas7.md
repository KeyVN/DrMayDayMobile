---
id: '05'
title: 'Slide 15 & 16: Pre-visit (B.9a, B.9b, B.10) & Phụ lục 7 ngày (PL-A UAS7, PL-B AAS7)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/slide-exact-w2-previsit-uas7-aas7
blocked_by:
  - ./01-slide17-design-system-minimal-chrome-wizard-seam.md
blocks:
  - ./08-ship-patient-ui-slide-exact-visual-qa.md
files_owned:
  - src/features/medical-record/screens/PreVisitReportScreen.tsx
  - src/features/medical-record/components/PreVisitPhotoTimelineCard.tsx
  - src/features/uas7/screens/Uas7DailyScoreScreen.tsx
  - src/features/uas7/components/Uas7SevenDayStrip.tsx
  - src/features/uas7/screens/Aas7DiaryScreen.tsx
  - __tests__/features/medical-record/PreVisitReportScreen.test.tsx
  - __tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx
  - __tests__/features/uas7/Uas7DailyScoreScreen.test.tsx
  - __tests__/features/uas7/Aas7DiaryScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/patient-screening/ui/index.ts
  - src/contracts/preVisitReport.contract.ts
  - src/features/medical-record/api/preVisitReportRepository.ts
  - src/contracts/uas7.contract.ts
  - src/features/uas7/api/uas7Repository.ts
  - src/contracts/aas7.contract.ts
  - src/features/uas7/api/aas7Repository.ts
---

# 05: Slide 15 & 16: Pre-visit (B.9a, B.9b, B.10) & Phụ lục 7 ngày (PL-A UAS7, PL-B AAS7)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. **Đọc ảnh slide bắt buộc trước khi code:** Mở trực tiếp **Slide 9, Slide 15 và Slide 16** trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` bằng `read_file(DocumentOptions: { StartPage: 9, EndPage: 9, ContentLayers: ["page_image"], MediaResolution: "high" })` và `read_file(DocumentOptions: { StartPage: 15, EndPage: 16, ContentLayers: ["page_image"], MediaResolution: "high" })` để đối chiếu chi tiết `B.9a`, `B.9b`, `B.10` (tông Đen mực `#16211F` + badge đỏ `MỚI`), `PL-A UAS7` (dải 7 ngày Teal `#1F7D86`) và `PL-B AAS7` (badge `CHƯA DUYỆT`, 3 khung giờ, nút đen `#16211F`).
> 2. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 3. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `03`, `04` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` để làm việc trên nhánh `feat/slide-exact-w2-previsit-uas7-aas7` tách từ `feat/patient-ui-slide-exact` (chỉ chạy sau khi `01` đã merge).
> 4. **Ràng buộc phạm vi:** Chỉ sửa đúng các file trong `files_owned`. Giữ nền `#FFFFFF`, 0 đổ bóng thẻ nội bộ, 0 warning `no-inline-styles`. Không chạm `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.
> 5. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `05` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact` sau khi merge** và dọn worktree (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Tái thiết kế 1:1 bộ màn hình tái khám `B.9a`, `B.9b`, `B.10` theo Slide 15 (tông Đen mực `#16211F` + badge `MỚI` đỏ) và 2 phụ lục theo dõi 7 ngày `PL-A UAS7` (tông Teal `#1F7D86`) & `PL-B AAS7` (tông Đen mực `#16211F` + badge `CHƯA DUYỆT`) theo Slide 9 & 16.
- **Yêu cầu gốc từ backlog:** Wave 2 `#05` — Slide 15 & 16 (Pre-visit `B.9a`/`B.9b`/`B.10` + Phụ lục `PL-A UAS7` & `PL-B AAS7`).

## 2. Hiện trạng & Hành vi mục tiêu

| Màn / Component                                       | Hiện trạng (As-Is)                  | Mục tiêu 1:1 Slide (To-Be)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| :---------------------------------------------------- | :---------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PreVisitReportScreen` (`B.9a`, `B.9b`)               | Form dài 1 trang kiểu V3 warm paper | Tách rõ 3 bước `B.9a` → `B.9b` → `B.10` trong `SlideFlowShell` tông Đen mực `#16211F`: **`B.9a`** badge đỏ `MỚI`, 4 thẻ chọn đơn tuân thủ thuốc, 6 chip lý do không đều chọn nhiều (`Quên uống`, `Thấy đỡ nên tự giảm`, `Tác dụng phụ`, `Dùng mà không đỡ`, `Không mua được`, `Khác`), hộp câu trấn an phẳng `#F1EEE8`; **`B.9b`** toggle `Có \| Không` tác dụng phụ + 5 chip (`Buồn ngủ`, `Khô miệng`, `Đau đầu`, `Tăng cân`, `Khác (ghi rõ)`), 5 mức tự đánh giá đáp ứng, ô câu hỏi gửi bác sĩ. |
| `PreVisitPhotoTimelineCard` (`B.10`)                  | Danh sách ảnh thẻ V3                | Khớp `B.10`: badge đỏ `MỚI`, dòng thời gian ảnh theo từng lần khám (`Lần khám 1`, `Lần khám 2`, `Lần khám 3 · hôm nay`), 3 chip phân loại `Sẩn phù \| Phù mạch \| Khác`, nút nét đứt `+ Thêm ảnh cho lần khám này`, ghi chú dùng chung hạ tầng lưu ảnh với Bước 3, nút đáy đen mực `Gửi cho bác sĩ`.                                                                                                                                                                                              |
| `Uas7DailyScoreScreen` + `Uas7SevenDayStrip` (`PL-A`) | Giao diện chấm điểm V3              | `SlideFlowShell` tông Teal `#1F7D86`, nhãn `PHỤ LỤC A · UAS7` + badge `ĐÃ CÓ TRÊN APP`, dải 7 ngày `T2..CN` hiển thị điểm/dấu `·` (ngày đang chọn nổi bật Teal), 4 hàng lựa chọn sẩn phù `0đ–3đ` (`Không có 0đ`, `Ít hơn 20 sẩn 1đ`, `20 – 50 sẩn 2đ`, `Hơn 50 sẩn / mảng lớn 3đ`) + phần mức độ ngứa 0–3 (đồng bộ Slide 9), ghi chú `Sẩn phù (HSS) + ngứa (ISS) = điểm UAS ngày. Cộng 7 ngày ra UAS7.`, nút đáy Teal `Lưu ngày T5` (động theo thứ hiện chọn).                                    |
| `Aas7DiaryScreen` (`PL-B`)                            | Giao diện nhật ký V3                | `SlideFlowShell` tông Đen mực `#16211F`, nhãn `PHỤ LỤC B · AAS7` + badge `CHƯA DUYỆT`, câu hỏi `Trong 24 giờ qua, bạn có đợt sưng phù nào không?` (`Có \| Không`), 3 khung giờ ngang `0h – 8h \| 8h – 16h \| 16h – 0h`, 3 thẻ 4 mức viền mảnh (`Khó chịu về thể chất`, `Hoạt động hằng ngày`, `Ảnh hưởng đến ngoại hình`), disclaimer bản dịch phẳng `#F1EEE8`, nút đáy đen mực `#16211F` `Lưu hôm nay`.                                                                                          |

- **Edge cases & Xử lý lỗi:**
  - `PreVisitReportScreen` vẫn tương thích đầy đủ hàm `parseSideEffectsDescription` / `composeSideEffectsDescription` và API `preVisitReportRepository`.
  - `Uas7DailyScoreScreen` giữ nguyên logic tính tổng `HSS + ISS` (0–6) và cho phép chọn điền bù ngày hôm trước trên dải 7 ngày.
  - `Aas7DiaryScreen` khi chọn `Không` sưng phù vẫn cho bấm `Lưu hôm nay` mà không bắt điền 3 khung giờ/3 thẻ mức độ.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                              | Vai trò / Symbol chính      | Quyền thao tác | Ghi chú                                                 |
| :--------------------------------------------------------------------- | :-------------------------- | :------------- | :------------------------------------------------------ |
| `src/features/medical-record/screens/PreVisitReportScreen.tsx`         | `PreVisitReportScreen`      | Sửa            | 3 bước `B.9a / B.9b / B.10` tông Đen mực `#16211F`      |
| `src/features/medical-record/components/PreVisitPhotoTimelineCard.tsx` | `PreVisitPhotoTimelineCard` | Sửa            | Dòng thời gian ảnh `B.10` phẳng, 0 đổ bóng              |
| `src/features/uas7/screens/Uas7DailyScoreScreen.tsx`                   | `Uas7DailyScoreScreen`      | Sửa            | `PL-A UAS7` tông Teal `#1F7D86`, 4 hàng `0đ–3đ`         |
| `src/features/uas7/components/Uas7SevenDayStrip.tsx`                   | `Uas7SevenDayStrip`         | Sửa            | Dải 7 ngày `T2..CN` phẳng chuẩn Slide 16                |
| `src/features/uas7/screens/Aas7DiaryScreen.tsx`                        | `Aas7DiaryScreen`           | Sửa            | `PL-B AAS7` tông Đen mực `#16211F` + badge `CHƯA DUYỆT` |
| `__tests__/features/medical-record/PreVisitReportScreen.test.tsx`      | Test `B.9a / B.9b / B.10`   | Sửa            | Kiểm chứng điều hướng 3 bước & submit API               |
| `__tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx` | Test timeline ảnh `B.10`    | Sửa            | Kiểm chứng chip loại tổn thương & thêm ảnh              |
| `__tests__/features/uas7/Uas7DailyScoreScreen.test.tsx`                | Test `PL-A UAS7`            | Sửa            | Kiểm chứng dải 7 ngày, `0đ–3đ`, nhãn nút theo thứ       |
| `__tests__/features/uas7/Aas7DiaryScreen.test.tsx`                     | Test `PL-B AAS7`            | Sửa            | Kiểm chứng badge `CHƯA DUYỆT`, 3 khung giờ, 3 thẻ 4 mức |
| `src/features/patient-screening/ui/index.ts`                           | Bộ `Slide*` primitives      | Chỉ đọc        | Import từ Wave 1                                        |
| `src/contracts/preVisitReport.contract.ts`                             | Contract Pre-visit          | Chỉ đọc        | Không đổi schema API                                    |
| `src/features/medical-record/api/preVisitReportRepository.ts`          | API Pre-visit               | Chỉ đọc        | Giữ nguyên                                              |
| `src/contracts/uas7.contract.ts`                                       | Contract UAS7               | Chỉ đọc        | Không đổi schema API                                    |
| `src/features/uas7/api/uas7Repository.ts`                              | API UAS7                    | Chỉ đọc        | Giữ nguyên                                              |
| `src/contracts/aas7.contract.ts`                                       | Contract AAS7               | Chỉ đọc        | Không đổi schema API                                    |
| `src/features/uas7/api/aas7Repository.ts`                              | API AAS7                    | Chỉ đọc        | Giữ nguyên                                              |

- **State / Type / API / Event contract:** Không đổi contract API `preVisitReport`, `uas7`, `aas7`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`.
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-27; đối chiếu `git diff` sau khi `01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) — sử dụng `SlideFlowShell`, `SlideOptionCard`, `SlideNoteCallout`, `SlideDashedButton`, `SlidePillBadge`, `SLIDE_COLORS`.
- **Bàn giao cho `blocks`:** [./08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md) — đối chiếu trực quan 1:1 Slide 9, 15, 16 trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Không overlap với `02`, `03`, `04`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không dựng UCT, AECT, DLQI, CU-Q2oL chi tiết từng câu (chưa có bản dịch tiếng Việt chuẩn hóa).
- Không sửa `Uas7HistoryScreen.tsx` hoặc `Uas7ChartCard.tsx`.
- Không sửa `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `PreVisitReportScreen` đi đủ 3 bước `B.9a`, `B.9b`, `B.10` tông Đen mực `#16211F` + badge đỏ `MỚI` + câu trấn an phẳng `#F1EEE8`.
- [ ] `Uas7DailyScoreScreen` + `Uas7SevenDayStrip` khớp `PL-A` (dải 7 ngày Teal, 4 hàng `0đ–3đ`, nút `Lưu ngày T...`).
- [ ] `Aas7DiaryScreen` khớp `PL-B` (badge `CHƯA DUYỆT`, 3 khung giờ `0h – 8h | 8h – 16h | 16h – 0h`, 3 thẻ 4 mức viền mảnh, nút đen `#16211F`).
- [ ] Toàn bộ test targeted, `typecheck`, `lint` (`0` new `no-inline-styles` warnings) pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/medical-record/PreVisitReportScreen.test.tsx __tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx __tests__/features/uas7/Uas7DailyScoreScreen.test.tsx __tests__/features/uas7/Aas7DiaryScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra trên Android Emulator ở `#08` xem 3 thẻ 4 mức trên `Aas7DiaryScreen` và dải 7 ngày `Uas7SevenDayStrip` không bị xuống dòng xấu trên màn hình hẹp 360dp.

## 7. Điểm mở đầu cho `combo-adjust`

- Kiểm tra lại `Uas7DailyScoreScreen` đang có sẵn link chuyển sang `Uas7History` và `Aas7Diary` để giữ tiện ích điều hướng tối giản ở góc trên.
- Rà soát `PreVisitReportScreen` giữ nguyên logic gửi multipart ảnh và không làm mất dữ liệu khi chuyển qua lại giữa `B.9a`, `B.9b`, `B.10`.
