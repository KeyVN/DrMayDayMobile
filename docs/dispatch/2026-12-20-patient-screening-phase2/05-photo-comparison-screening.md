---
id: '05'
title: 'Bước chụp ảnh mới & so sánh với ảnh lần trước trong luồng sàng lọc'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p2-w2-photo-comparison
blocked_by:
  - ./02-screening-contract-and-allergy-triggers.md
blocks:
  - '09-screening-prefill-and-flow-wiring (planned)'
files_owned:
  - src/features/patient-screening/components/PhotoComparisonCard.tsx
  - src/features/patient-screening/screens/PhotoComparisonScreeningScreen.tsx
  - __tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx
files_additive_hub:
  - src/core/navigation/routeTypes.ts
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
files_readonly:
  - src/contracts/patientScreening.contract.ts
  - src/features/patient-screening/storage/screeningDraftStore.ts
  - src/features/lesion/components/LesionProgressGallery.tsx
  - src/features/lesion/api/lesionRepository.ts
  - src/features/media/components/MediaPickerStrip.tsx
  - src/features/media/api/mediaRepository.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/core/session/sessionStore.ts
---

# 05: Bước chụp ảnh mới & so sánh với ảnh lần trước trong luồng sàng lọc

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `06`, `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w2-photo-comparison` tách từ `feat/sync-team-api-170`** _(sau khi `02` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký route độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `05` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xây dựng bước **Chụp ảnh mới & So sánh với ảnh lần trước** (`PhotoComparisonScreeningScreen.tsx` + `PhotoComparisonCard.tsx`, Slide p6 — 3.1) trong luồng sàng lọc Bệnh nhân, tái sử dụng hạ tầng ảnh `LesionProgressGallery`, `lesionRepository` và `MediaPickerStrip`, đồng bộ kết quả `PhotoComparisonDraft` vào `screeningDraftStore.ts` (MMKV mã hóa).
- **Yêu cầu gốc từ backlog (Mục 4 — Slide p6):** Hiển thị song song ảnh đã lưu lần trước (nếu có lịch sử tổn thương) và ảnh mới chụp hôm nay; hỏi bệnh nhân "Bạn thấy tổn thương hôm nay so với ảnh cũ thế nào?" với 3 lựa chọn (`Đỡ hơn` / `Không thay đổi` / `Lan rộng / nặng lên nhanh`), lưu lại để bước đánh giá nguy cơ (`#06`) và prefill B.3 (`#09`) dùng lại mà không bắt chụp lại.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `LesionProgressGallery.tsx`, `lesionRepository.ts` (`listLesionEpisodes`, `listLesionLocationsByEpisode`, `listLesionPhotosByLocation`) và `MediaPickerStrip.tsx` đã hoàn chỉnh trong tab Tổn thương riêng, nhưng chưa được ghép thành bước đối chiếu ảnh trực tiếp trong Bước 3 sàng lọc Bệnh nhân. `patientScreening.contract.ts` và `screeningDraftStore.ts` đã chốt sẵn `PhotoComparisonDraft` (`previousPhotoUri`, `previousAttachmentId`, `previousCapturedAt`, `newPhotoUri`, `newAttachmentId`, `outcome: 'better' | 'unchanged' | 'worsening_rapidly'`, `note?`, `comparedAt`) từ `#02`.
- **Mục tiêu (To-Be):**
  - `PhotoComparisonCard.tsx`: Thẻ đối chiếu 2 cột (Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles):
    - Trái: ảnh lần trước gần nhất từ lịch sử `lesionRepository` (kèm ngày chụp; nếu bệnh nhân khám lần đầu chưa có ảnh cũ thì hiển thị trạng thái trống lịch sự "Chưa có ảnh lần trước — đây là lần lưu đầu tiên").
    - Phải: ảnh mới chụp hôm nay (hiển thị preview ngay khi chụp/chọn qua `MediaPickerStrip`, cho phép chụp lại hoặc tiếp tục không ảnh nếu hiện tại không nổi tổn thương).
    - Hỗ trợ nút/khối thu gọn mở `LesionProgressGallery` (chế độ `readOnly`) khi bệnh nhân có nhiều ảnh lịch sử muốn xem tiến triển theo mốc `start / peak / normal`.
  - `PhotoComparisonScreeningScreen.tsx`:
    - Tự động nạp ảnh lịch sử gần nhất qua `lesionRepository` (`listLesionEpisodes` → `listLesionLocationsByEpisode` → `listLesionPhotosByLocation`) và khôi phục `photoComparison` đã lưu (nếu có) từ `loadScreeningDraft(userId)`.
    - Cho phép chụp/tải ảnh mới qua `MediaPickerStrip` (`maxFiles={1}`, `uploadParams={{ entityType: 'lesion_photo' }}`).
    - Chọn 1 trong 3 trạng thái so sánh (`better`: "Đỡ hơn", `unchanged`: "Không thay đổi", `worsening_rapidly`: "Lan rộng / nặng lên nhanh" — nổi bật tông cảnh báo khi chọn) + ô ghi chú tùy chọn.
    - Nút **"Tiếp tục"** gọi `patchScreeningDraft(userId, { photoComparison, templateId, branchType })` (không ghi đè `allergyTriggers` hay `riskAssessment`) rồi điều hướng sang `AllergyTriggerScreening` (truyền `{ templateId, branchType }`).
- **Edge cases & Xử lý lỗi:**
  - Lần khám đầu tiên (không có episode/location/photo cũ) → không báo lỗi, hiển thị khung ảnh cũ trống thân thiện và vẫn cho chụp ảnh mới + chọn diễn tiến.
  - Đang ngoại tuyến hoặc API `lesionRepository` lỗi → hiển thị thông báo nhẹ (`AlertBox` tone `info`/`warn`) không chặn bệnh nhân tiếp tục sàng lọc.
  - Bệnh nhân chưa chụp ảnh mới → vẫn cho phép chọn đánh giá diễn tiến và bấm "Tiếp tục" (lưu `newPhotoUri: null`, `newAttachmentId: null`).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                      | Vai trò / Symbol chính                                                             | Quyền thao tác | Ghi chú                                                                                                        |
| :----------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- | :------------- | :------------------------------------------------------------------------------------------------------------- |
| `src/features/patient-screening/components/PhotoComparisonCard.tsx`            | `PhotoComparisonCard`, `PhotoComparisonCardProps`                                  | Tạo mới        | So sánh 2 khung ảnh cũ/mới + tùy chọn xem `LesionProgressGallery` read-only                                    |
| `src/features/patient-screening/screens/PhotoComparisonScreeningScreen.tsx`    | `PhotoComparisonScreeningScreen`, `PhotoComparisonScreeningScreenProps`            | Tạo mới        | Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles                                                      |
| `__tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx` | Component & integration tests                                                      | Tạo mới        | Test có ảnh cũ, không có ảnh cũ, chọn outcome, lưu `patchScreeningDraft`, điều hướng `AllergyTriggerScreening` |
| `src/core/navigation/routeTypes.ts`                                            | `PatientRecordStackParamList['PhotoComparisonScreening']`                          | Additive hub   | Chỉ thêm 1 khai báo route độc lập cuối danh sách                                                               |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx`            | `<Stack.Screen name="PhotoComparisonScreening" />`                                 | Additive hub   | Chỉ thêm 1 `<Stack.Screen>` độc lập                                                                            |
| `src/contracts/patientScreening.contract.ts`                                   | `PhotoComparisonDraft`, `PhotoComparisonOutcome`                                   | Chỉ đọc        | Đã chốt ở `#02`                                                                                                |
| `src/features/patient-screening/storage/screeningDraftStore.ts`                | `loadScreeningDraft()`, `patchScreeningDraft()`                                    | Chỉ đọc        | Đã chốt ở `#02`                                                                                                |
| `src/features/lesion/components/LesionProgressGallery.tsx`                     | `LesionProgressGallery`                                                            | Chỉ đọc        | Tái sử dụng ở chế độ `readOnly`                                                                                |
| `src/features/lesion/api/lesionRepository.ts`                                  | `listLesionEpisodes`, `listLesionLocationsByEpisode`, `listLesionPhotosByLocation` | Chỉ đọc        | Tái sử dụng lấy lịch sử ảnh                                                                                    |
| `src/features/media/components/MediaPickerStrip.tsx`                           | `MediaPickerStrip`                                                                 | Chỉ đọc        | Tái sử dụng chụp/tải ảnh mới                                                                                   |

- **State / Type / API / Event contract:**
  - `PhotoComparisonScreening` route params trong `PatientRecordStackParamList`: `{ templateId?: string; branchType?: 'acute' | 'chronic' } | undefined`.
  - Dữ liệu ghi vào `patchScreeningDraft(userId, { photoComparison })` phải khớp 100% `photoComparisonDraftSchema` trong `patientScreening.contract.ts`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (MMKV mã hóa), Warm Paper & Ink V3 (`src/core/theme/tokens.ts`, `src/core/ui/index.ts`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trực tiếp sau khi `#02` merge (`41a64cd`); đối chiếu `git diff` nếu có cập nhật mới trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./02-screening-contract-and-allergy-triggers.md](./02-screening-contract-and-allergy-triggers.md) — `PhotoComparisonDraft`, `PhotoComparisonOutcome`, `patchScreeningDraft()`, `loadScreeningDraft()` và route `AllergyTriggerScreening`.
- **Bàn giao cho `blocks`:** `09-screening-prefill-and-flow-wiring (planned)` — `#09` sẽ đọc `photoComparison.newAttachmentId` / `newPhotoUri` từ `screeningDraftStore` để prefill ảnh B.3 và nối `ClassifyStart` → `PhotoComparisonScreening`.
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` và `PatientRecordNavigator.tsx` là `files_additive_hub` dùng chung với [06-risk-warning-nearest-branches.md](./06-risk-warning-nearest-branches.md) trong Wave 2 — chỉ thêm khai báo `PhotoComparisonScreening` độc lập, không sửa các route hiện có.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `LesionProgressGallery.tsx`, `lesionRepository.ts` hay `MediaPickerStrip.tsx` (chỉ tái sử dụng).
- Không viết logic đánh giá nguy cơ nhập viện (thuộc [06-risk-warning-nearest-branches.md](./06-risk-warning-nearest-branches.md)).
- Không sửa `ClassifyStartScreen.tsx` hay `CreateMedicalRecordScreen.tsx` (thuộc `09-screening-prefill-and-flow-wiring (planned)`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Hiển thị ảnh lần trước gần nhất từ `lesionRepository` (và trạng thái trống lịch sự nếu khám lần đầu) đặt cạnh khung chụp ảnh mới bằng `MediaPickerStrip`.
- [ ] Hỗ trợ mở xem `LesionProgressGallery` (`readOnly`) khi có ảnh lịch sử.
- [ ] Lưu đúng `PhotoComparisonDraft` qua `patchScreeningDraft` vào `drmayday-medical-cache` (không làm mất `allergyTriggers` đã có) và điều hướng sang `AllergyTriggerScreening`.
- [ ] Giao diện chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và không tăng warning `no-inline-styles`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/PhotoComparisonScreeningScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render 3 kịch bản: (1) có ảnh lịch sử + chụp ảnh mới + chọn "Lan rộng / nặng lên nhanh", (2) lần đầu chưa có ảnh cũ + bỏ qua chụp ảnh, (3) API lịch sử lỗi/offline vẫn tiếp tục được.

## 7. Điểm mở đầu cho `combo-feature`

- 2 điểm chốt gọn: (a) Khi có nhiều episode/location trong `lesionRepository`, lấy ảnh gần nhất theo `captured_at` (hoặc `created_at`) giảm dần trong episode mới nhất (giới hạn 1–2 lời gọi nhẹ tránh N+1). (b) Khi người dùng chưa chọn 1 trong 3 mức so sánh mà bấm "Tiếp tục", hiển thị `ErrorBanner` yêu cầu chọn mức độ (hoặc mặc định `'unchanged'` nếu không có ảnh cũ).
- Seam kiểm thử cho `tdd`: mock `lesionRepository` + `MediaPickerStrip` + `screeningDraftStore` để test trọn vòng đời từ load ảnh cũ → chụp ảnh mới → patch draft → navigate `AllergyTriggerScreening`.
