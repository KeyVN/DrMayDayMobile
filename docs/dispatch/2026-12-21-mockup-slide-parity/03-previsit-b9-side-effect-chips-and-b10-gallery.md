---
id: '03'
title: 'Hoàn thiện Slide 15 trên PreVisitReportScreen (B.9 chip tác dụng phụ & B.10 thư viện ảnh)'
type: task-brief
wave: 1
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p3-w1-previsit-b9-b10
blocked_by: []
blocks:
  - ./06-ship-mockup-slide-parity.md
files_owned:
  - src/features/medical-record/components/PreVisitPhotoTimelineCard.tsx
  - src/features/medical-record/screens/PreVisitReportScreen.tsx
  - __tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx
  - __tests__/features/medical-record/PreVisitReportScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/contracts/preVisitReport.contract.ts
  - src/features/medical-record/api/preVisitReportRepository.ts
  - src/features/lesion/api/lesionRepository.ts
  - src/features/media/components/MediaPickerStrip.tsx
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 03: Hoàn thiện Slide 15 trên PreVisitReportScreen (B.9 chip tác dụng phụ & B.10 thư viện ảnh)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `01`, `02`, `05` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p3-w1-previsit-b9-b10` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `03` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện trọn vẹn **Slide 15 (B.9 & B.10 trước mỗi lần tái khám)** ngay trên `PreVisitReportScreen`: bổ sung câu trấn an B.9a, 5 chip chọn nhanh tác dụng phụ B.9b đồng bộ sạch vào `side_effects_description` (giữ nguyên 100% API payload `/exams/{id}/pre-visit-report`), và nhúng `PreVisitPhotoTimelineCard.tsx` (B.10 thư viện ảnh tổn thương xếp theo từng lần khám + chọn loại tổn thương + `+ Thêm ảnh cho lần khám này`).
- **Yêu cầu gốc từ backlog (Slide 15):**
  - B.9a: Hiển thị câu trấn an: _"Trả lời thật giúp bác sĩ điều chỉnh phác đồ đúng — không ai đánh giá bạn."_
  - B.9b: Khi chọn có tác dụng phụ, hiển thị 5 chip chọn nhanh (`Buồn ngủ`, `Khô miệng`, `Đau đầu`, `Tăng cân`, `Khác`) đồng bộ mượt vào `side_effects_description` (vẫn cho nhập/sửa mô tả tự do khi cần).
  - B.10: Thư viện ảnh tổn thương gom nhóm theo từng lần khám/đợt (`lesionRepository`), cho chọn loại tổn thương (`Sẩn phù`, `Phù mạch`, `Khác`) và bấm `+ Thêm ảnh cho lần khám này` (tái sử dụng `MediaPickerStrip`).

## 2. Hiện trạng & Hành vi mục tiêu

| Khía cạnh                  | Hiện trạng (As-Is)                                            | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| :------------------------- | :------------------------------------------------------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| B.9a câu trấn an           | Chưa có dòng trấn an khi bệnh nhân khai lý do không tuân thủ. | Thêm `AlertBox` (tone `info`) hiển thị đúng câu _"Trả lời thật giúp bác sĩ điều chỉnh phác đồ đúng — không ai đánh giá bạn."_ trong khối B.9a.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| B.9b chip tác dụng phụ     | Chỉ có ô text tự do `side_effects_description`.               | Thêm 5 `FilterChip` chọn nhiều (`Buồn ngủ`, `Khô miệng`, `Đau đầu`, `Tăng cân`, `Khác`), kèm helper parse/compose 2 chiều an toàn với `side_effects_description` để khi load dữ liệu cũ từ server chip tự sáng đúng và khi submit gửi nguyên chuỗi chuẩn trong `side_effects_description` (giữ 100% tương thích API hiện có).                                                                                                                                                                                                                                   |
| B.10 Thư viện ảnh tái khám | Chưa có trên `PreVisitReportScreen`.                          | Tạo `PreVisitPhotoTimelineCard.tsx` (Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles): tải ảnh lịch sử qua `lesionRepository` (`listLesionEpisodes` → `listLesionLocationsByEpisode` → `listLesionPhotosByLocation`), gom nhóm theo lần khám/đợt, cho chọn loại tổn thương hiện tại (`Sẩn phù` / `Phù mạch` / `Khác`) và thêm ảnh mới bằng `MediaPickerStrip` (`uploadParams={{ category: 'lesion', media_type: 'image', purpose_category: 'lesion_photo' }}`). Nếu offline/API ảnh lỗi, hiển thị thông báo nhẹ không chặn bệnh nhân gửi báo cáo B.9. |

- **Edge cases & Xử lý lỗi:**
  - Bệnh nhân đã có `side_effects_description` từ lần lưu trước (ví dụ `"Buồn ngủ, Khô miệng — hơi mệt buổi sáng"`) → tự tách chip trùng khớp và giữ nguyên phần ghi chú tự do, không làm mất dữ liệu.
  - Chưa có ảnh tổn thương lịch sử hoặc lỗi mạng khi tải ảnh → `PreVisitPhotoTimelineCard` hiển thị trạng thái trống/lỗi nhẹ, không chặn submit báo cáo B.9.
  - Giữ nguyên toàn bộ `testID` hiện có trên `PreVisitReportScreen.tsx` để không làm vỡ test cũ.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                              | Vai trò / Symbol chính                                                                              | Quyền thao tác | Ghi chú                                                                                                        |
| :--------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- | :------------- | :------------------------------------------------------------------------------------------------------------- |
| `src/features/medical-record/components/PreVisitPhotoTimelineCard.tsx` | `PreVisitPhotoTimelineCard`, `PREVISIT_LESION_TYPES`                                                | Tạo mới        | B.10 Thư viện ảnh theo lần khám + chọn loại tổn thương + `MediaPickerStrip`                                    |
| `src/features/medical-record/screens/PreVisitReportScreen.tsx`         | `PreVisitReportScreen`, `SIDE_EFFECT_CHIP_OPTIONS`, helper compose/parse `side_effects_description` | Sửa            | Bổ sung câu trấn an B.9a, 5 chip B.9b, nhúng `PreVisitPhotoTimelineCard`; `StyleSheet.create`, 0 inline styles |
| `__tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx` | Component tests gom nhóm ảnh theo đợt, chọn loại tổn thương, xử lý lỗi/rỗng                         | Tạo mới        | Test đầy đủ các trạng thái                                                                                     |
| `__tests__/features/medical-record/PreVisitReportScreen.test.tsx`      | Test câu trấn an, 5 chip tác dụng phụ đồng bộ `side_effects_description`, nhúng B.10                | Sửa            | Giữ xanh toàn bộ test cũ                                                                                       |
| `src/features/lesion/api/lesionRepository.ts`                          | `listLesionEpisodes`, `listLesionLocationsByEpisode`, `listLesionPhotosByLocation`                  | Chỉ đọc        | Tái sử dụng trực tiếp                                                                                          |
| `src/features/media/components/MediaPickerStrip.tsx`                   | `MediaPickerStrip`                                                                                  | Chỉ đọc        | Tái sử dụng chụp/tải ảnh                                                                                       |

- **State / Type / API / Event contract:** Không thay đổi `PreVisitReportRequest` / `PreVisitReportResponse` (`PUT /api/v1/exams/{exam_id}/pre-visit-report`).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3 (`StyleSheet.create`, 0 inline styles mới).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** [./06-ship-mockup-slide-parity.md](./06-ship-mockup-slide-parity.md) — chốt review & regression gate Wave 3.
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt 100% khỏi `01`, `02`, `05` trong Wave 1.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không thay đổi API contract `/exams/{exam_id}/pre-visit-report` hay sửa `lesionRepository.ts` / `MediaPickerStrip.tsx`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `PreVisitReportScreen` hiển thị đúng câu trấn an B.9a và 5 chip tác dụng phụ B.9b (`Buồn ngủ`, `Khô miệng`, `Đau đầu`, `Tăng cân`, `Khác`) đồng bộ 2 chiều sạch với `side_effects_description`.
- [ ] `PreVisitPhotoTimelineCard` hiển thị ảnh gom nhóm theo lần khám/đợt, cho chọn loại tổn thương (`Sẩn phù`, `Phù mạch`, `Khác`) và thêm ảnh qua `MediaPickerStrip`; lỗi mạng không chặn gửi báo cáo B.9.
- [ ] UI chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và `0` warnings mới.
- [ ] Toàn bộ test targeted và full repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/medical-record/PreVisitReportScreen.test.tsx __tests__/features/medical-record/PreVisitPhotoTimelineCard.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render bật có tác dụng phụ → chạm 2 chip (`Buồn ngủ`, `Đau đầu`) + nhập thêm ghi chú → submit xác nhận payload `side_effects_description` chứa đủ cả chip lẫn ghi chú.

## 7. Điểm mở đầu cho `combo-adjust`

- Đọc `PreVisitReportScreen.tsx` hiện tại để tái sử dụng `StyleSheet` / `theme` và giữ nguyên mọi `testID` hiện có (`previsit-adherence-card`, `non-adherence-reason-*`, v.v.).
- Giới hạn số episode tải trong `PreVisitPhotoTimelineCard` (ví dụ 3–5 đợt gần nhất) để tránh N+1 lời gọi mạng khi bệnh nhân có lịch sử dài.
