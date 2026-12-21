---
id: '03'
title: 'Bước 3 Ảnh & Lesion 3 cấp (cụm #02a)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-bugfix
supporting_skill: ui-ux-pro-max
suggested_branch: fix/qa-w2-photo-and-lesion
blocked_by:
  - ./01-centralize-api-error-vietnamese.md
blocks:
  - ./08-ship-patient-deep-qa-fixes.md
files_owned:
  - src/features/patient-screening/screens/PhotoComparisonScreeningScreen.tsx
  - src/features/lesion/api/lesionRepository.ts
  - src/features/lesion/screens/LesionPhotoScreen.tsx
  - src/features/lesion/screens/LesionEpisodeListScreen.tsx
  - src/features/lesion/components/LesionProgressGallery.tsx
  - __tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx
  - __tests__/features/lesion/lesionRepository.test.ts
  - __tests__/features/lesion/LesionPhotoScreen.test.tsx
  - __tests__/features/lesion/LesionScreens.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/media/components/MediaPickerStrip.tsx
  - src/features/uas7/api/uas7Repository.ts
  - src/contracts/lesion.contract.ts
  - src/contracts/media.contract.ts
  - src/core/api/errorCodes.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 03: Bước 3 Ảnh & Lesion 3 cấp (cụm #02a)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-bugfix` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `04`, `05`, `06`, `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `fix/qa-w2-photo-and-lesion` tách từ `feat/sync-team-api-170` _(chỉ chạy sau khi `01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test trong `files_owned`. Không sửa `MediaPickerStrip.tsx`, `QuestionItem.tsx` (thuộc [04](./04-form-safety-a3-and-screening-ui.md)), hay `uas7Repository.ts` (thuộc [07](./07-notifications-deeplink-and-uas7-aas7.md)).
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `03` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Bệnh nhân có thể chụp/chọn ảnh so sánh ở Bước 3 kể cả khi chưa có `record_id` (không bị chặn `400/1001`), tải/phân tích AI/lưu ảnh tổn thương ở `LesionPhotoScreen` có đủ `record_id`, xóa đợt tổn thương còn con không bị khóa nhầm toàn tab, và xem gallery tiếng Việt đúng múi giờ VN.
- **Yêu cầu gốc từ backlog:** Cụm `#02a` (`P0 + P1`):
  1. `PhotoComparisonScreeningScreen.tsx`: truyền `active_record_id` (nếu bệnh nhân đã có hồ sơ active) vào `uploadParams`; nếu bệnh nhân mới chưa có `record_id` nào, cho phép giữ ảnh cục bộ (`localUri`) để so sánh và đi tiếp không bị chặn `400/1001`.
  2. `LesionPhotoScreen.tsx`: truyền `record_id` (active `record_id` từ hồ sơ) vào `MediaPickerStrip` / `uploadQueue` để mở khóa cả Upload, Phân tích AI và Lưu ảnh tổn thương.
  3. `lesionRepository.ts` + `LesionEpisodeListScreen.tsx`: thu hẹp `isCompletedMedicalRecordError()` chỉ khóa tab khi lỗi đúng là hồ sơ đã hoàn tất/đóng (KHÔNG khóa khi `409/1005` do đợt tổn thương còn vị trí/ảnh con).
  4. `LesionProgressGallery.tsx`: định dạng timestamp sang `dd/MM/yyyy HH:mm` giờ VN và Việt hóa nhãn `(peak)` / `(normal)` / `(hour)` / `(day)`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Triệu chứng & Nguyên nhân gốc khả nghi:**
  - `PhotoComparisonScreeningScreen.tsx` L318–L322 đang truyền hằng `UPLOAD_PARAMS` tĩnh không có `record_id`, dẫn tới server trả `400/1001` khi upload và chặn bệnh nhân mới chưa có hồ sơ.
  - `LesionPhotoScreen.tsx` L83–L90 khởi tạo `useMediaUploadQueue({ maxFiles: 1, uploadParams: { category: 'lesion', media_type: 'image' } })` thiếu `record_id`, làm upload bị server từ chối và khóa cả bước Phân tích AI lẫn Lưu ảnh.
  - `lesionRepository.ts` L318–L320 định nghĩa `isCompletedMedicalRecordError(error)` là `return hasErrorCode(error, '1005')`, nên mọi lỗi `409/1005` (kể cả xóa đợt còn vị trí/ảnh con) đều bị `LesionEpisodeListScreen.tsx` hiểu nhầm là hồ sơ đã hoàn tất và khóa toàn bộ tab.
  - `LesionProgressGallery.tsx` L21–L22 còn hậu tố tiếng Anh `(peak)` / `(normal)` (cùng đơn vị thời gian `(hour)` / `(day)` nếu hiển thị trong card/list) và timestamp chưa đồng bộ `dd/MM/yyyy HH:mm` giờ VN.
- **Hành vi đúng thiết kế:**
  - Bước 3 Ảnh tự lấy `active_record_id` (từ query eligibility/hồ sơ active) gắn vào `uploadParams`; nếu không có `record_id`, vẫn giữ `localUri` trong draft để so sánh & tiếp tục mà không hiện lỗi chặn `400/1001`.
  - `LesionPhotoScreen` gắn `record_id` (từ route param / episode / eligibility active) vào `uploadParams`, cho phép upload, gọi AI và lưu ảnh bình thường.
  - `isCompletedMedicalRecordError()` kiểm tra thông điệp cụ thể về hồ sơ hoàn tất/đã đóng/locked (kết hợp `code === '1005'`), tuyệt đối trả `false` khi lỗi là xóa đợt còn vị trí hoặc ảnh con (nhờ Wave 1 [01](./01-centralize-api-error-vietnamese.md) bảo toàn nguyên thông báo tiếng Việt chi tiết từ server).
  - Timestamp gallery hiển thị `dd/MM/yyyy HH:mm` (giờ VN) và nhãn thuần Việt không còn `(peak)`/`(normal)`/`(hour)`/`(day)`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                      | Vai trò / Symbol chính                     | Quyền thao tác | Ghi chú                                                                                       |
| :----------------------------------------------------------------------------- | :----------------------------------------- | :------------- | :-------------------------------------------------------------------------------------------- |
| `src/features/patient-screening/screens/PhotoComparisonScreeningScreen.tsx`    | `PhotoComparisonScreeningScreen`           | Sửa            | Truyền `active_record_id` vào `uploadParams`; fallback giữ `localUri` khi chưa có `record_id` |
| `src/features/lesion/api/lesionRepository.ts`                                  | `isCompletedMedicalRecordError()`          | Sửa            | Thu hẹp điều kiện khỏi mọi `1005` sang đúng lỗi hồ sơ hoàn tất/đóng                           |
| `src/features/lesion/screens/LesionPhotoScreen.tsx`                            | `LesionPhotoScreen`, `useMediaUploadQueue` | Sửa            | Truyền `record_id` active vào `uploadParams` (kể cả prop `route.params` / episode fallback)   |
| `src/features/lesion/screens/LesionEpisodeListScreen.tsx`                      | `LesionEpisodeListScreen`                  | Sửa            | Hiển thị lỗi tiếng Việt thân thiện khi xóa đợt còn con mà không khóa tab                      |
| `src/features/lesion/components/LesionProgressGallery.tsx`                     | `LesionProgressGallery`                    | Sửa            | Format `dd/MM/yyyy HH:mm` giờ VN, Việt hóa nhãn bỏ `(peak)`/`(normal)`/`(hour)`/`(day)`       |
| `__tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx` | Test Bước 3 Ảnh                            | Test (sửa)     | Case có `active_record_id` và case chưa có `record_id` giữ `localUri`                         |
| `__tests__/features/lesion/lesionRepository.test.ts`                           | Test repo Lesion                           | Test (sửa)     | Case `1005` hồ sơ đã đóng (`true`) vs `1005` xóa đợt còn con (`false`)                        |
| `__tests__/features/lesion/LesionPhotoScreen.test.tsx`                         | Test màn ảnh tổn thương                    | Test (sửa)     | Verify `record_id` truyền vào queue/strip                                                     |
| `__tests__/features/lesion/LesionScreens.test.tsx`                             | Test EpisodeList & Gallery                 | Test (sửa)     | Verify không khóa tab khi xóa đợt còn con, format giờ VN & nhãn Việt                          |
| `src/features/media/components/MediaPickerStrip.tsx`                           | Strip upload ảnh                           | Chỉ đọc        | Không sửa component gốc                                                                       |
| `src/features/uas7/api/uas7Repository.ts`                                      | `checkUas7Eligibility()`                   | Chỉ đọc        | Có thể gọi đọc `active_record_id`                                                             |
| `src/core/api/errorCodes.ts`                                                   | Lớp lỗi Việt hóa từ Wave 1                 | Chỉ đọc        | Bảo toàn thông báo tiếng Việt chi tiết từ server                                              |

- **State / Type / API / Event contract:** Không đổi `src/contracts/*.ts`. Giữ nguyên export `isCompletedMedicalRecordError(error: unknown): boolean`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3.
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-22`; đối chiếu `git diff` sau khi [01](./01-centralize-api-error-vietnamese.md) merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md) — đảm bảo `error.message` tiếng Việt chi tiết của server (ví dụ `"Đợt tổn thương vẫn còn vị trí hoặc hình ảnh đính kèm"`) được giữ nguyên để `isCompletedMedicalRecordError()` phân biệt chính xác.
- **Bàn giao cho `blocks`:** [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md) — bàn giao luồng upload ảnh Bước 3 và Lesion 3 cấp để re-verify trực tiếp trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** `QuestionItem.tsx` (thông báo `"Không thể tải ảnh đã lưu."` khi chưa có `medicalRecordId`) thuộc [04](./04-form-safety-a3-and-screening-ui.md); `PreVisitPhotoTimelineCard.tsx` thuộc [02](./02-medical-record-prescription-lab-previsit.md).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `QuestionItem.tsx`, `DynamicFormWizard.tsx`, `OrganThreeTierSection.tsx`, `AcuteGuidanceScreen.tsx`, `ChronicSubgroupGuidanceScreen.tsx`, `RiskWarningScreeningScreen.tsx` (thuộc [04](./04-form-safety-a3-and-screening-ui.md)).
- Không sửa `MediaPickerStrip.tsx`, `uas7Repository.ts` hay `patientFlow.test.tsx`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `PhotoComparisonScreeningScreen` truyền `active_record_id` khi có hồ sơ active; khi bệnh nhân mới chưa có `record_id`, giữ `localUri` để so sánh & đi tiếp không gặp lỗi `400/1001`.
- [ ] `LesionPhotoScreen` truyền đúng `record_id`, mở khóa Upload, Phân tích AI và Lưu ảnh tổn thương.
- [ ] `isCompletedMedicalRecordError()` trả `false` với lỗi `409/1005` xóa đợt còn vị trí/ảnh con và trả `true` với lỗi hồ sơ đã hoàn tất/đóng; tab Lesion không bị khóa nhầm.
- [ ] `LesionProgressGallery` hiển thị `dd/MM/yyyy HH:mm` giờ VN và nhãn thuần Việt (không còn `(peak)`, `(normal)`, `(hour)`, `(day)`).
- [ ] Toàn bộ test targeted, `typecheck` và `lint` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx __tests__/features/lesion/

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lại trên Android Emulator tại [08](./08-ship-patient-deep-qa-fixes.md): upload ảnh Bước 3 (cả user mới & user có hồ sơ), upload/AI/lưu ảnh Lesion, xóa đợt còn con không khóa tab, xem gallery đúng giờ VN.

## 7. Điểm mở đầu cho `combo-bugfix`

- Kiểm tra nguồn `active_record_id` sẵn có trên cả `PhotoComparisonScreeningScreen.tsx` lẫn `LesionPhotoScreen.tsx` (ưu tiên param route/episode → cache/query `checkUas7Eligibility` read-only).
- Đối chiếu câu thông báo server thật cho 2 trường hợp `1005`: hồ sơ đã hoàn tất vs đợt còn vị trí/ảnh con (nếu gặp `(hour)`/`(day)` nằm ở `LesionEpisodeListScreen.tsx`, Việt hóa tại đó luôn vì đã thuộc `files_owned`).
