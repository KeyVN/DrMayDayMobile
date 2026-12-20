---
id: '03'
title: 'Chặng 1 — Sync Media (/attachments) & Lesion (/lesion-episodes, query params locations/photos)'
type: task-brief
wave: 2
size: M
status: done
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w2-media-lesion
blocked_by:
  - ./01-core-error-codes-refresh-cleartext.md
blocks:
  - ./12-ship-sync-team-api-170.md
  - ./13-fix-legacy-error-codes-and-flaky-ui-tests.md
files_owned:
  - src/contracts/media.contract.ts
  - src/contracts/lesion.contract.ts
  - src/features/media/api/mediaMock.ts
  - src/features/media/api/mediaRepository.ts
  - src/features/media/services/mediaUploadQueue.ts
  - src/features/lesion/api/lesionMock.ts
  - src/features/lesion/api/lesionRepository.ts
  - __tests__/features/media/mediaRepository.test.ts
  - __tests__/features/media/mediaUploadQueue.test.ts
  - __tests__/features/lesion/lesionRepository.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/api.contract.ts
  - src/features/media/services/imageValidator.ts
  - src/features/lesion/screens/LesionEpisodeListScreen.tsx
  - src/features/lesion/screens/LesionPhotoScreen.tsx
---

# 03: Chặng 1 — Sync Media (`/attachments`) & Lesion (`/lesion-episodes`, query params locations/photos)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `02`, `04`, `05`, `06` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w2-media-lesion` tách từ `feat/sync-team-api-170`** _(chỉ chạy sau khi `#01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `03` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Chuyển toàn bộ luồng upload media sang `/api/v1/attachments` và đồng bộ toàn bộ Lesion API sang `/api/v1/lesion-episodes` + query params cho `lesion-locations` & `lesion-photos`.
- **Yêu cầu gốc từ backlog:** Chuyển Repository/Mapper của Media (`/attachments`) và Lesion (`/lesion-episodes`, query param locations/photos) sang đúng hợp đồng mới.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - `mediaRepository.ts` đang gọi `POST /api/v1/image-attachments/upload`.
  - `lesionRepository.ts` đang gọi `/api/v1/lesions`, `/api/v1/lesions/${episodeId}`, `/api/v1/lesion-locations/episode/${episodeId}`, và `/api/v1/lesion-photos/location/${locationId}`.
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - **Media (`mediaRepository.ts` & `mediaUploadQueue.ts`):**
    - `POST /api/v1/attachments`: query params (`record_id?`, `purpose_category?`, `file_description?`) + `multipart/form-data` → `AttachmentResponse { attachment_id, record_id, original_file_name, file_url, file_format, media_type, file_size_bytes, purpose_category, file_description, created_at }`.
    - `GET /api/v1/attachments?record_id=`: trả `AttachmentResponse[]`.
    - `DELETE /api/v1/attachments/{attachment_id}`.
    - Xử lý lỗi mới: `1009` (`FILE_SIZE_EXCEEDS_LIMIT`), `1010` (`UNSUPPORTED_MEDIA_TYPE`), `1005` (`ATTACHMENT_IN_USE`).
  - **Lesion (`lesionRepository.ts`):**
    - `GET /api/v1/lesion-episodes?chronic_record_id=`, `POST /api/v1/lesion-episodes`, `GET/PUT/DELETE /api/v1/lesion-episodes/{lesion_episode_id}`.
    - `GET /api/v1/lesion-locations?episode_id=`, `POST /api/v1/lesion-locations`, `PUT/DELETE /api/v1/lesion-locations/{lesion_location_id}`.
    - `GET /api/v1/lesion-photos?location_id=&episode_id=`, `POST /api/v1/lesion-photos`, `PUT/DELETE /api/v1/lesion-photos/{photo_id}`.
    - Khớp field DTO mới: `episode_id`, `chronic_record_id`, `lesion_episode_name`, `location_id`, `body_location`, `photo_id`, `attachment_id`, `progression_stage`, `diem_ngua_nrs`, `diem_dau_nrs`, `diem_bong_rat_nrs`, `wheal_count`, `local_auas_index`, `photo_url`.
- **Edge cases & Xử lý lỗi:**
  - `mediaUploadQueue.ts` cần giữ ổn định retry khi gặp `NETWORK_ERROR` / `TIMEOUT` / `1011`, và dừng retry (failed permanently) khi gặp `1009` (file quá lớn) hoặc `1010` (sai định dạng).
  - Bảo toàn domain shape mà `LesionEpisodeListScreen` & `LesionPhotoScreen` đang tiêu thụ qua mapper trong `lesionRepository.ts`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                                               | Vai trò / Symbol chính                               | Quyền thao tác | Ghi chú                                              |
| :------------------------------------------------------------------------------------------------------ | :--------------------------------------------------- | :------------- | :--------------------------------------------------- |
| `src/contracts/media.contract.ts`                                                                       | `AttachmentResponse`, `UploadMediaPayload`           | Sửa            | Khớp `attachment_id`, `file_url`, `purpose_category` |
| `src/contracts/lesion.contract.ts`                                                                      | `LesionEpisode`, `LesionLocation`, `LesionPhoto`     | Sửa            | Khớp DTO OpenAPI `lesion-episodes/locations/photos`  |
| `src/features/media/api/mediaRepository.ts`                                                             | `uploadMedia`, `listAttachments`, `deleteAttachment` | Sửa            | Chuyển sang `/api/v1/attachments`                    |
| `src/features/media/api/mediaMock.ts`                                                                   | Mock media                                           | Sửa            | Đồng bộ response `AttachmentResponse`                |
| `src/features/media/services/mediaUploadQueue.ts`                                                       | `MediaUploadQueue`                                   | Sửa            | Map mã lỗi `1009`/`1010` & truyền query metadata     |
| `src/features/lesion/api/lesionRepository.ts`                                                           | CRUD episodes/locations/photos                       | Sửa            | Đổi sang `/lesion-episodes` & query params           |
| `src/features/lesion/api/lesionMock.ts`                                                                 | Mock lesion                                          | Sửa            | Đồng bộ field mới                                    |
| `__tests__/features/media/mediaRepository.test.ts`, `__tests__/features/media/mediaUploadQueue.test.ts` | Media tests                                          | Test (sửa)     | Verify `/attachments` & mã lỗi `1009`/`1010`         |
| `__tests__/features/lesion/lesionRepository.test.ts`                                                    | Lesion tests                                         | Test (sửa)     | Verify `/lesion-episodes` & query params             |

- **State / Type / API / Event contract:** Chuẩn hóa ID trả về sang `string` (coerce `number | string`) để tương thích toàn bộ React Query keys hiện có.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20`; đối chiếu `git diff` sau khi `#01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md) — `isApiSuccessCode('1000')`, mã lỗi `1009` (413) và `1010` (415).
- **Bàn giao cho `blocks`:** `12-ship-sync-team-api-170 (planned)`.
- **Lưu ý chồng lấn (Overlap):** Không sửa `src/features/doctor-clinical/components/DoctorPhotoCaptureSheet.tsx` hay `clinicalCatalogRepository.ts` (thuộc `#06`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa UI màn Lesion (`LesionEpisodeListScreen`, `LesionPhotoScreen`, `BodyMapSvg`).
- Không sửa `imageCompressor.ts` hoặc `imageValidator.ts`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `mediaRepository` không còn gọi `/api/v1/image-attachments/upload`; gọi đúng `POST/GET/DELETE /api/v1/attachments`.
- [ ] `lesionRepository` không còn gọi `/api/v1/lesions` hoặc path `/episode/{id}`, `/location/{id}`; chuyển hoàn toàn sang `/api/v1/lesion-episodes` và query param `episode_id` / `location_id`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/media/mediaRepository.test.ts __tests__/features/media/mediaUploadQueue.test.ts __tests__/features/lesion/lesionRepository.test.ts

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng.

## 7. Điểm mở đầu cho `combo-adjust`

- Kiểm tra `LesionPhotoResponse` có cả `photo_url` lẫn `attachment.file_url` → fallback lấy `photo_url ?? attachment?.file_url` để hiển thị ảnh ổn định với cả MinIO presigned URL và local signed URL.
- Kiểm tra `mediaUploadQueue.test.ts` đang mock mã lỗi `1006` (cũ) cho file quá lớn → cập nhật sang `1009` theo bảng mới.
