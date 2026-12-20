---
id: '03'
title: 'Màn tư vấn mức độ Nhánh A (mày đay cấp < 6 tuần)'
type: task-brief
wave: 1
size: S
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p2-w1-acute-guidance
blocked_by: []
blocks:
  - '09-screening-prefill-and-flow-wiring (planned)'
files_owned:
  - src/features/patient-screening/content/acuteGuidanceContent.ts
  - src/features/patient-screening/screens/AcuteGuidanceScreen.tsx
  - __tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx
files_additive_hub:
  - src/core/navigation/routeTypes.ts
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
files_readonly:
  - src/features/medical-record/screens/ClassifyStartScreen.tsx
  - src/features/medical-record/screens/CreateMedicalRecordScreen.tsx
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - GLOSSARY.md
---

# 03: Màn tư vấn mức độ Nhánh A (mày đay cấp < 6 tuần)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `01`, `02`, `04` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w1-acute-guidance` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký route độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `03` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xây dựng màn hình **Tư vấn mức độ Nhánh A** (`AcuteGuidanceScreen.tsx`, Slide p7 — A.0) đứng giữa bước phân loại/sàng lọc và `CreateMedicalRecordScreen` cho bệnh nhân mày đay cấp (`< 6 tuần`), với toàn bộ nội dung tư vấn tách riêng trong `acuteGuidanceContent.ts` (kèm disclaimer chờ bác sĩ duyệt câu chữ).
- **Yêu cầu gốc từ backlog (Mục 8 — Slide p7):** Hiển thị kết quả sàng lọc "Mày đay cấp thông thường" khi không có yếu tố nguy hiểm ở Bước 3: hướng dẫn theo dõi tại nhà (dùng thuốc theo hướng dẫn nếu đã có đơn trước đó), nêu rõ **3 mốc bắt buộc phải đến cơ sở y tế** (triệu chứng nặng lên hoặc lan rộng nhanh; xuất hiện khó thở, sưng môi – lưỡi, chóng mặt; kéo dài quá 6 tuần), nút "Khai báo chi tiết bệnh án" và nút "Để sau".

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Sau khi phân loại Cấp tính (`< 6 tuần`) tại `ClassifyStartScreen`, ứng dụng đi thẳng vào `CreateMedicalRecordScreen` mà chưa có màn hình tóm tắt kết quả tư vấn mức độ và các mốc cảnh báo bắt buộc quay lại viện. Backend hiện chưa có API cấu hình nội dung tư vấn theo mức độ.
- **Mục tiêu (To-Be):**
  - Tách toàn bộ copywriting y khoa ra `src/features/patient-screening/content/acuteGuidanceContent.ts` (gồm tiêu đề, mô tả hướng dẫn theo dõi tại nhà, danh sách các mốc bắt buộc đến cơ sở y tế, lưu ý/disclaimer "Nội dung tư vấn cụ thể đang chờ bác sĩ lâm sàng duyệt câu chữ", nhãn CTA) để bác sĩ dễ hiệu đính sau mà không cần sửa code UI.
  - `AcuteGuidanceScreen.tsx` áp dụng chuẩn **Warm Paper & Ink V3** (`ScreenContainer`, `WarmCard`, `StatusBadge`, `AlertBox`, `LargeButton`, `AppIcon`), dùng `StyleSheet.create` (không inline styles mới):
    - Thẻ kết luận "Mày đay cấp thông thường" (hoặc hỗ trợ biến thể `hasHighRiskNotice?: boolean` nếu bệnh nhân chọn tiếp tục từ màn cảnh báo nguy cơ ở Wave 2–3).
    - Khối "HÃY ĐẾN CƠ SỞ Y TẾ NẾU" nổi bật với 3 mốc rõ ràng, dễ đọc cho người lớn tuổi.
    - Khối `AlertBox` ghi rõ disclaimer câu chữ chờ bác sĩ duyệt.
    - CTA chính **"Khai báo chi tiết bệnh án"** → điều hướng `CreateMedicalRecord` với `{ templateId }` nhận từ `route.params`.
    - CTA phụ **"Để sau"** → điều hướng về `MedicalRecordHistory` (hoặc `goBack()` nếu không có stack history).
- **Edge cases & Xử lý lỗi:**
  - `route.params?.templateId` bị thiếu/rỗng → vẫn mở `CreateMedicalRecord` không truyền `templateId` để `TemplatePickerView` cho người dùng chọn mẫu an toàn.
  - Thiết bị đang offline → màn tư vấn là nội dung tĩnh nên vẫn hiển thị đầy đủ; nút "Để sau" hoạt động bình thường.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                           | Vai trò / Symbol chính                             | Quyền thao tác | Ghi chú                                         |
| :------------------------------------------------------------------ | :------------------------------------------------- | :------------- | :---------------------------------------------- |
| `src/features/patient-screening/content/acuteGuidanceContent.ts`    | `ACUTE_GUIDANCE_CONTENT`, `AcuteGuidanceMilestone` | Tạo mới        | Tách riêng toàn bộ nội dung y khoa + disclaimer |
| `src/features/patient-screening/screens/AcuteGuidanceScreen.tsx`    | `AcuteGuidanceScreen`, `AcuteGuidanceScreenProps`  | Tạo mới        | Warm Paper & Ink V3, `StyleSheet.create`        |
| `__tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx` | Component & navigation tests                       | Tạo mới        | Test hiển thị đủ 3 mốc, disclaimer, 2 nút CTA   |
| `src/core/navigation/routeTypes.ts`                                 | `PatientRecordStackParamList['AcuteGuidance']`     | Additive hub   | Chỉ thêm 1 khai báo route độc lập               |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx` | `<Stack.Screen name="AcuteGuidance" />`            | Additive hub   | Chỉ thêm 1 `<Stack.Screen>` độc lập             |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx`       | Điểm gọi tương lai ở `#09`                         | Chỉ đọc        | Không sửa ở brief này                           |
| `src/features/medical-record/screens/CreateMedicalRecordScreen.tsx` | Đích điều hướng `CreateMedicalRecord`              | Chỉ đọc        | Tham chiếu params `{ templateId }`              |

- **State / Type / API / Event contract:**
  - `AcuteGuidance` route params trong `PatientRecordStackParamList`: `{ templateId?: string; hasHighRiskNotice?: boolean } | undefined`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3 (`src/core/theme/tokens.ts`, `src/core/ui/index.ts`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** `09-screening-prefill-and-flow-wiring (planned)` — `#09` sẽ nối luồng `ClassifyStart` / Bước 3 nhánh cấp tính vào route `AcuteGuidance`.
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` và `PatientRecordNavigator.tsx` là `files_additive_hub` dùng chung với `02` và `04` trong Wave 1 — chỉ thêm khai báo `AcuteGuidance` độc lập ở cuối danh sách, không chỉnh sửa các route khác.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `ClassifyStartScreen.tsx` để đổi luồng điều hướng mặc định ngay ở Wave 1 (để tránh xung đột và giữ luồng hiện tại ổn định tới khi `#09` nối trọn vẹn Bước 3).
- Không xây dựng màn 4 phân nhóm mạn tính (thuộc [04-chronic-subgroup-guidance-screen.md](./04-chronic-subgroup-guidance-screen.md)).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `AcuteGuidanceScreen` hiển thị rõ kết luận "Mày đay cấp thông thường", hướng dẫn theo dõi tại nhà, đủ 3 mốc bắt buộc đến cơ sở y tế và disclaimer chờ bác sĩ duyệt câu chữ.
- [ ] Toàn bộ nội dung y khoa được tách sạch trong `acuteGuidanceContent.ts` (không hardcode rải rác trong JSX).
- [ ] Bấm "Khai báo chi tiết bệnh án" điều hướng sang `CreateMedicalRecord` với đúng `templateId`; bấm "Để sau" quay về `MedicalRecordHistory`.
- [ ] Giao diện đúng chuẩn Warm Paper & Ink V3, sử dụng `StyleSheet.create`, `npm run lint` đạt `0` errors và không tăng warning `no-inline-styles`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/AcuteGuidanceScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Xác nhận qua test render đầy đủ 3 mốc cảnh báo, touch target các nút CTA ≥ 48px, và không tràn chữ trên màn hình nhỏ.

## 7. Điểm mở đầu cho `combo-feature`

- 2 điểm chốt nhanh trong `grilling`: (a) Có thêm nút shortcut mở nhanh `RedAlertScreening` ngay dưới mục "Xuất hiện khó thở, sưng môi – lưỡi, chóng mặt" không? (b) Khi `hasHighRiskNotice` là `true`, có hiển thị thêm banner nhắc lại khuyến nghị đến cơ sở y tế không?
- Seam kiểm thử cho `tdd`: test render từ `acuteGuidanceContent.ts` và test 2 nhánh điều hướng (`CreateMedicalRecord` kèm/không kèm `templateId`, và `MedicalRecordHistory`).
