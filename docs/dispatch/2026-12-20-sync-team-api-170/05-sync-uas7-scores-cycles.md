---
id: '05'
title: 'Chặng 1 — Sync UAS7 (/uas7-scores/*, /patients/{id}/uas7-cycles, /uas7-cycles/{id})'
type: task-brief
wave: 2
size: S
status: done
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w2-uas7
blocked_by:
  - ./01-core-error-codes-refresh-cleartext.md
blocks:
  - ./08-aas7-diary-uas7-seven-day-strip.md
  - ./12-ship-sync-team-api-170.md
  - ./13-fix-legacy-error-codes-and-flaky-ui-tests.md
files_owned:
  - src/contracts/uas7.contract.ts
  - src/features/uas7/api/uas7Mock.ts
  - src/features/uas7/api/uas7Repository.ts
  - __tests__/features/uas7/uas7Repository.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/api.contract.ts
  - src/core/session/sessionStore.ts
  - src/features/uas7/screens/Uas7DailyScoreScreen.tsx
  - src/features/uas7/screens/Uas7HistoryScreen.tsx
  - src/features/uas7/utils/uas7Calculator.ts
---

# 05: Chặng 1 — Sync UAS7 (`/uas7-scores/*`, `/patients/{id}/uas7-cycles`, `/uas7-cycles/{id}`)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `02`, `03`, `04`, `06` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w2-uas7` tách từ `feat/sync-team-api-170`** _(chỉ chạy sau khi `#01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `05` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Chuyển toàn bộ tầng dữ liệu UAS7 sang chuẩn 8 API mới (`/uas7-scores/*` và `/uas7-cycles/*`) để chạy thông suốt trên server `160.191.46.107:8090` và cấp đủ dữ liệu chu kỳ 7 ngày cho Wave 3 (`#08`).
- **Yêu cầu gốc từ backlog:** Chuyển Repository/Mapper của UAS7 (`/uas7-scores/*`) sang đúng hợp đồng mới.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - `uas7Repository.ts` đang gọi 3 endpoint cũ: `GET /api/v1/uas7/eligibility`, `POST /api/v1/uas7/scores`, `GET /api/v1/uas7/history`.
  - Chưa có các hàm gọi chu kỳ `uas7-cycles` và `PUT /api/v1/uas7-scores/{uas7_score_id}`.
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - `GET /api/v1/uas7-scores/eligibility` → `Uas7EligibilityResponse { is_eligible, active_record_id, active_cycle_id, current_day_in_cycle, scored_today, today_score_id }`.
  - `POST /api/v1/uas7-scores`: `CreateUas7ScoreRequest { record_id, hss_score, iss_score, date, medication_adherence_status? }` → `Uas7ScoreResponse { uas7_id, record_id, cycle_id, hss_score, iss_score, total_score, score_date, cycle_day_number, daily_status, medication_adherence_status, created_at }`.
  - `PUT /api/v1/uas7-scores/{uas7_score_id}`: cập nhật điểm ngày đã chấm (`UpdateUas7DailyScoreRequest`).
  - `GET /api/v1/uas7-scores/patient/{patient_id}` (query `from_date?`, `to_date?`, `cycle_id?`) → `Uas7ScoreResponse[]`.
  - **Chu kỳ 7 ngày:** `GET /api/v1/patients/{patient_id}/uas7-cycles`, `POST /api/v1/patients/{patient_id}/uas7-cycles`, `GET /api/v1/uas7-cycles/{id}` (`Uas7CycleDetailResponse` gồm `logs[]`), `PUT /api/v1/uas7-cycles/{id}`.
- **Edge cases & Xử lý lỗi:**
  - Xử lý mã lỗi mới: `1005` (`UAS7_NO_ACTIVE_RECORD`, `UAS7_OVERLAPPING_CYCLE`, `UAS7_RECORD_ALREADY_EXISTS_TODAY`), `1001` (`UAS7_SCORE_OUT_OF_RANGE`, `UAS7_INVALID_CYCLE_STATUS_TRANSITION`), `1004` (`UAS7_CYCLE_NOT_FOUND`).
  - Khi `scored_today = true` và có `today_score_id`, repository cung cấp sẵn `updateUas7DailyScore(today_score_id, payload)` cho luồng chỉnh sửa trong ngày.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                        | Vai trò / Symbol chính                                                                                                                 | Quyền thao tác | Ghi chú                                                               |
| :----------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------- | :------------- | :-------------------------------------------------------------------- |
| `src/contracts/uas7.contract.ts`                 | `Uas7EligibilityResponse`, `Uas7ScoreResponse`, `Uas7CycleResponse`, `Uas7CycleDetailResponse`                                         | Sửa            | Bổ sung đầy đủ DTO chu kỳ & `today_score_id`                          |
| `src/features/uas7/api/uas7Repository.ts`        | `getUas7Eligibility`, `submitUas7Score`, `updateUas7Score`, `getUas7History`, `getUas7Cycles`, `getUas7CycleDetail`, `createUas7Cycle` | Sửa            | Chuyển sang `/uas7-scores/*` và `/uas7-cycles/*`                      |
| `src/features/uas7/api/uas7Mock.ts`              | Mock UAS7 scores & cycles                                                                                                              | Sửa            | Đồng bộ field `uas7_id`, `score_date`, `cycle_id`, `cycle_day_number` |
| `__tests__/features/uas7/uas7Repository.test.ts` | UAS7 repo tests                                                                                                                        | Test (sửa)     | Verify toàn bộ 8 endpoints & error codes                              |

- **State / Type / API / Event contract:** Export `Uas7CycleDetailResponse` (có `logs[]` + `cycle_day_number`) để `#08` dựng Dải 7 ngày UAS7 trực tiếp ở Wave 3.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20`; đối chiếu `git diff` sau khi `#01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md) — `isApiSuccessCode('1000')` và bảng mã lỗi `1001–1012`.
- **Bàn giao cho `blocks`:** `08-aas7-diary-uas7-seven-day-strip (planned)`, `12-ship-sync-team-api-170 (planned)`.
- **Lưu ý chồng lấn (Overlap):** Không sửa màn hình UAS7 hay `Uas7Navigator.tsx` trong Wave 2 (dành cho `#08` ở Wave 3).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không xây Nhật ký AAS7 hoặc UI Dải 7 ngày UAS7 (`08-aas7-diary-uas7-seven-day-strip (planned)`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Không còn endpoint `/api/v1/uas7/*` cũ; toàn bộ chuyển sang `/api/v1/uas7-scores/*` và `/api/v1/patients/{patient_id}/uas7-cycles` + `/api/v1/uas7-cycles/{id}`.
- [ ] `Uas7DailyScoreScreen` và `Uas7HistoryScreen` vẫn biên dịch và pass test hiện tại mà không cần sửa screen.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/uas7/uas7Repository.test.ts __tests__/features/uas7/Uas7DailyScoreScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng.

## 7. Điểm mở đầu cho `combo-adjust`

- Kiểm tra `Uas7DailyScoreScreen.tsx` đang đọc field nào từ `getUas7Eligibility()` và `getUas7History()` để giữ alias/adapter tương thích trong `uas7Repository.ts`.
- Verify quy ước `record_id` gửi lên `POST /api/v1/uas7-scores` (OpenAPI là integer, dùng numeric coercion khi có thể).
