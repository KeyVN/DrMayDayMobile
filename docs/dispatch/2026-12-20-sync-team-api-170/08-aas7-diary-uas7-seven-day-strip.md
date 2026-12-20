---
id: "08"
title: "Chặng 2 — Nhật ký AAS7 (/api/v1/aas7-scores*) & Dải 7 ngày UAS7"
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/sync-w3-aas7-uas7-strip
blocked_by:
  - ./05-sync-uas7-scores-cycles.md
blocks:
  - ./12-ship-sync-team-api-170.md
files_owned:
  - src/contracts/aas7.contract.ts
  - src/features/uas7/api/aas7Mock.ts
  - src/features/uas7/api/aas7Repository.ts
  - src/features/uas7/components/Uas7SevenDayStrip.tsx
  - src/features/uas7/screens/Aas7DiaryScreen.tsx
  - src/features/uas7/screens/Uas7DailyScoreScreen.tsx
  - src/features/uas7/screens/Uas7HistoryScreen.tsx
  - src/features/uas7/navigation/Uas7Navigator.tsx
  - __tests__/features/uas7/aas7Repository.test.ts
  - __tests__/features/uas7/Aas7DiaryScreen.test.tsx
  - __tests__/features/uas7/Uas7DailyScoreScreen.test.tsx
files_additive_hub:
  - src/core/navigation/routeTypes.ts
files_readonly:
  - src/contracts/uas7.contract.ts
  - src/features/uas7/api/uas7Repository.ts
  - src/core/session/sessionStore.ts
  - src/core/ui/index.ts
---

# 08: Chặng 2 — Nhật ký AAS7 (`/api/v1/aas7-scores*`) & Dải 7 ngày UAS7

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` (kết hợp `ui-ux-pro-max`); dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `07`, `09`, `10`, `11`, `13` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w3-aas7-uas7-strip` tách từ `feat/sync-team-api-170`** *(chỉ chạy sau khi `#05` đã merge)*.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `08` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện màn Nhật ký phù mạch AAS7 (3 API `/api/v1/aas7-scores*`) và thanh Dải 7 ngày chu kỳ UAS7 trực quan hiển thị ngay trên `Uas7DailyScoreScreen` và `Uas7HistoryScreen`.
- **Yêu cầu gốc từ backlog:** Nhật ký AAS7 (`/api/v1/aas7-scores*`) & Dải 7 ngày UAS7.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `uas7Repository.ts` đã đồng bộ đủ 8 API `/uas7-scores/*` và `/uas7-cycles/*` ở `#05`, nhưng chưa có tầng API/UI cho AAS7 và chưa có component dải 7 ngày chu kỳ trên màn `Uas7DailyScoreScreen`.
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - **AAS7 APIs (`aas7Repository.ts`):**
    - `POST /api/v1/aas7-scores`: `CreateAasScoreRequest { record_id, date, has_swelling_episode, onset_at?, discomfort_level?, activity_limitation?, appearance_impact?, overall_severity? }` → `AasScoreResponse` (`aas_id`, `daily_aas_score`).
    - `PUT /api/v1/aas7-scores/{aas7_score_id}`: `UpdateAasScoreRequest` → `AasScoreResponse`.
    - `GET /api/v1/aas7-scores/patient/{patient_id}?from_date=&to_date=` → `Aas7DailyScoreResponse[]` (`aas7_score_id`, `chronic_record_id`, `tracking_date`, `onset_time`, `daily_aas_score`).
  - **UI `Aas7DiaryScreen.tsx`:**
    - Công tắc `has_swelling_episode` (không phù mạch → tổng 0); nếu có phù mạch cho chọn thời điểm khởi phát (`onset_at`) và 4 thang điểm 0–3 (`discomfort_level`, `activity_limitation`, `appearance_impact`, `overall_severity`), hiển thị tổng `daily_aas_score` và lịch sử gần đây.
    - Xử lý sửa bản ghi trong ngày (`PUT`) khi đã tồn tại (mã lỗi `1005` `AAS7_RECORD_ALREADY_EXISTS_TODAY`) và chặn ngoài khoảng 0–3 (mã lỗi `1001` `AAS7_SCORE_OUT_OF_RANGE`).
  - **UI `Uas7SevenDayStrip.tsx`:**
    - Thanh 7 ô (`N1`–`N7`) bám sát dữ liệu `cycle_day_number`, `total_score`, `daily_status` từ `getUas7Cycles` / `getUas7CycleDetail` / `getUas7History`, hiển thị ngày đã chấm, ngày hôm nay, ngày còn trống và điểm tổng chu kỳ /42.
    - Nhúng vào `Uas7DailyScoreScreen` (kèm nút mở `Aas7Diary`) và `Uas7HistoryScreen`.
- **Edge cases & Xử lý lỗi:**
  - Chế độ offline: hiển thị read-only, không cho gửi `POST`/`PUT` AAS7 khi mất mạng.
  - Chuẩn hóa ID `number | string` về `string` khi map response.
  - Bảo toàn test hiện có trong `Uas7DailyScoreScreen.test.tsx`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn | Vai trò / Symbol chính | Quyền thao tác | Ghi chú |
| :--- | :--- | :--- | :--- |
| `src/contracts/aas7.contract.ts` | `CreateAasScoreRequest`, `UpdateAasScoreRequest`, `AasScoreResponse`, `Aas7DailyScoreResponse` | Tạo mới | Khớp OpenAPI `160.191.46.107:8090` |
| `src/features/uas7/api/aas7Mock.ts` | Mock 3 API AAS7 | Tạo mới | Bám sát mã lỗi `1001`/`1005` |
| `src/features/uas7/api/aas7Repository.ts` | `createAas7Score`, `updateAas7Score`, `getAas7ScoresByPatient` | Tạo mới | Fallback `patient_id` từ `sessionStore` |
| `src/features/uas7/components/Uas7SevenDayStrip.tsx` | `Uas7SevenDayStrip` | Tạo mới | Dải 7 ngày chu kỳ UAS7 |
| `src/features/uas7/screens/Aas7DiaryScreen.tsx` | `Aas7DiaryScreen` | Tạo mới | Form + lịch sử nhật ký phù mạch |
| `src/features/uas7/screens/Uas7DailyScoreScreen.tsx` | `Uas7DailyScoreScreen` | Sửa | Nhúng `Uas7SevenDayStrip` + CTA mở `Aas7Diary` |
| `src/features/uas7/screens/Uas7HistoryScreen.tsx` | `Uas7HistoryScreen` | Sửa | Hiển thị tóm tắt chu kỳ 7 ngày |
| `src/features/uas7/navigation/Uas7Navigator.tsx` | `<Stack.Screen name="Aas7Diary" />` | Sửa | Đăng ký màn mới |
| `__tests__/features/uas7/aas7Repository.test.ts` | Repo tests AAS7 | Tạo mới | Verify 3 API + lỗi `1001`/`1005` |
| `__tests__/features/uas7/Aas7DiaryScreen.test.tsx` | Screen tests AAS7 | Tạo mới | Verify create/update & toggle phù mạch |
| `__tests__/features/uas7/Uas7DailyScoreScreen.test.tsx` | Screen tests UAS7 | Test (sửa) | Verify hiển thị dải 7 ngày & link AAS7 |
| `src/core/navigation/routeTypes.ts` | `Uas7StackParamList.Aas7Diary` | Additive hub | Chỉ thêm dòng route mới |

- **State / Type / API / Event contract:** `Aas7Diary: { medicalRecordId?: string; date?: string } | undefined`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trên `feat/sync-team-api-170` (`5f975f5`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./05-sync-uas7-scores-cycles.md](./05-sync-uas7-scores-cycles.md) — `Uas7CycleDetailResponse`, `getUas7Cycles`, `getUas7CycleDetail`, `getUas7History`.
- **Bàn giao cho `blocks`:** [./12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md).
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` là `files_additive_hub` dùng chung với `#07` / `#09` — chỉ thêm dòng route mới.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `src/contracts/uas7.contract.ts` hoặc `src/features/uas7/api/uas7Repository.ts` (đã chốt ở `#05`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `aas7Repository` gọi đúng 3 API `/api/v1/aas7-scores`, `/api/v1/aas7-scores/{aas7_score_id}`, `/api/v1/aas7-scores/patient/{patient_id}`.
- [ ] `Uas7SevenDayStrip` hiển thị đúng 7 ngày `N1`–`N7` trên `Uas7DailyScoreScreen` và `Uas7HistoryScreen`.
- [ ] Toàn bộ test mới/liên quan và `tsc --noEmit` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/uas7/aas7Repository.test.ts __tests__/features/uas7/Aas7DiaryScreen.test.tsx __tests__/features/uas7/Uas7DailyScoreScreen.test.tsx --forceExit

# Typecheck
npm run typecheck
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra dải 7 ngày và luồng toggle phù mạch không/có trên màn `Aas7Diary`.

## 7. Điểm mở đầu cho `combo-feature`

- Tái sử dụng token màu mức độ của `Uas7ChartCard.tsx` để `Uas7SevenDayStrip` đồng bộ thẩm mỹ Warm Paper V3.
- Lưu ý khác biệt tên trường nhỏ trong OpenAPI: `CreateAasScoreRequest`/`AasScoreResponse` dùng `aas_id`, `onset_at`, `record_id`, còn `Aas7DailyScoreResponse` (GET list) dùng `aas7_score_id`, `onset_time`, `chronic_record_id`.
