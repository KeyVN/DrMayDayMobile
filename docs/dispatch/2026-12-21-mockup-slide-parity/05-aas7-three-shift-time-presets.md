---
id: '05'
title: 'Đồng bộ UI khung giờ 3 ca, disclaimer bản dịch & hướng dẫn chọn phụ lục trên Aas7DiaryScreen'
type: task-brief
wave: 1
size: S
status: pending
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/p3-w1-aas7-three-shifts
blocked_by: []
blocks:
  - ./06-ship-mockup-slide-parity.md
files_owned:
  - src/features/uas7/screens/Aas7DiaryScreen.tsx
  - __tests__/features/uas7/Aas7DiaryScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/contracts/aas7.contract.ts
  - src/features/uas7/api/aas7Repository.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 05: Đồng bộ UI khung giờ 3 ca, disclaimer bản dịch & hướng dẫn chọn phụ lục trên Aas7DiaryScreen

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `01`, `02`, `03` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p3-w1-aas7-three-shifts` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ sửa đúng 2 file trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `05` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Đồng bộ UI khung thời điểm khởi phát của `Aas7DiaryScreen.tsx` sang **3 chip ca giờ chuẩn Slide 16** (`0h – 8h`, `8h – 16h`, `16h – 0h` → ánh xạ mượt sang `onset_at` dạng `HH:mm` cho `/api/v1/aas7-scores`, vẫn giữ ô chỉnh giờ chi tiết), bổ sung **chú thích bản dịch AAS7 chờ duyệt** và **khối tóm tắt hướng dẫn chọn phụ lục** (Sẩn phù → UAS7, Phù mạch → AAS7, Cả hai → cả hai phụ lục).
- **Yêu cầu gốc từ backlog (Slide 16 — Phụ lục B AAS7):**
  - Thời điểm trong ngày: 3 khung `0h – 8h`, `8h – 16h`, `16h – 0h`.
  - Disclaimer: _"Cấu trúc suy luận theo AAS7 chuẩn — cần đối chiếu bản dịch chính thức trước khi dùng."_
  - Hướng dẫn chọn phụ lục: _Có sẩn phù → UAS7 · Có phù mạch → AAS7 · Có cả hai → cả hai phụ lục, cùng 7 ngày._

## 2. Hiện trạng & Hành vi mục tiêu

| Khía cạnh                      | Hiện trạng (As-Is)                                                   | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                                                                                       |
| :----------------------------- | :------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preset thời điểm khởi phát     | Hiện dùng các preset giờ đơn lẻ trên `Aas7DiaryScreen.tsx`.          | Thay/cập nhật thành **3 chip khung giờ chuẩn Slide 16**: `0h – 8h` (map `onset_at: '04:00'`), `8h – 16h` (map `onset_at: '12:00'`), `16h – 0h` (map `onset_at: '20:00'`), tự sáng chip tương ứng khi `onsetAt` nằm trong khoảng giờ đó (ví dụ `'09:00'` → sáng chip `8h – 16h`), và giữ nguyên ô nhập giờ chi tiết `aas7-onset-input` để tương thích 100% API `HH:mm`. |
| Disclaimer & Hướng dẫn phụ lục | Chưa có chú thích bản dịch AAS7 chờ duyệt và tóm tắt chọn UAS7/AAS7. | Thêm `AlertBox` (tone `info`) hiển thị chú thích bản dịch AAS7 chờ duyệt và thẻ/khối gọn tóm tắt quy tắc chọn phụ lục (`Sẩn phù → UAS7`, `Phù mạch → AAS7`, `Cả hai → cả hai phụ lục, cùng 7 ngày`).                                                                                                                                                                   |

- **Edge cases & Xử lý lỗi:**
  - Người dùng nhập giờ thủ công `'23:30'` vào `aas7-onset-input` → chip `16h – 0h` tự nhận active, payload gửi đi vẫn giữ chính xác `'23:30'`.
  - Dữ liệu cũ từ server có `onset_time: '09:00'` → tải lên tự highlight chip `8h – 16h` mà không ghi đè mất `'09:00'`.
  - Không thay đổi bất kỳ field nào của payload `POST/PUT /api/v1/aas7-scores`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                          | Vai trò / Symbol chính                                                | Quyền thao tác | Ghi chú                                                                                                        |
| :------------------------------------------------- | :-------------------------------------------------------------------- | :------------- | :------------------------------------------------------------------------------------------------------------- |
| `src/features/uas7/screens/Aas7DiaryScreen.tsx`    | `Aas7DiaryScreen`, `AAS7_TIME_SHIFTS`, helper `resolveShiftForTime()` | Sửa            | 3 chip ca giờ + disclaimer + hướng dẫn chọn phụ lục; Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles |
| `__tests__/features/uas7/Aas7DiaryScreen.test.tsx` | Component tests 3 chip ca giờ, map `HH:mm`, disclaimer & hướng dẫn    | Sửa            | Giữ xanh các test cũ + thêm test mới                                                                           |
| `src/contracts/aas7.contract.ts`                   | `CreateAas7ScorePayload`                                              | Chỉ đọc        | Giữ nguyên 100% contract                                                                                       |

- **State / Type / API / Event contract:** Giữ nguyên `onset_at: string | null` dạng `HH:mm`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3 (`StyleSheet.create`, 0 inline styles mới).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** [./06-ship-mockup-slide-parity.md](./06-ship-mockup-slide-parity.md) — chốt review & regression gate Wave 3.
- **Lưu ý chồng lấn (Overlap):** `files_owned` chỉ gồm 2 file thuộc `uas7`, tách biệt 100% khỏi `01`, `02`, `03`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không xây bộ câu hỏi từng câu UCT/AECT/DLQI/CU-Q2oL (bị chặn bởi tài liệu dịch chuẩn hóa).
- Không sửa `Uas7DailyScoreScreen.tsx` hay `aas7Repository.ts`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `Aas7DiaryScreen` hiển thị 3 chip ca giờ `0h – 8h`, `8h – 16h`, `16h – 0h`, map đúng sang `HH:mm`, tự đồng bộ active khi gõ giờ chi tiết trong `aas7-onset-input`.
- [ ] Hiển thị rõ chú thích bản dịch AAS7 chờ duyệt và hướng dẫn chọn phụ lục (UAS7 / AAS7 / cả hai).
- [ ] UI chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và `0` warnings mới.
- [ ] Toàn bộ test targeted và full repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/uas7/Aas7DiaryScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render chạm lần lượt 3 chip ca giờ và nhập giờ tùy chỉnh `'22:15'` vào `aas7-onset-input`.

## 7. Điểm mở đầu cho `combo-adjust`

- Kiểm tra các `testID` preset cũ trong `__tests__/features/uas7/Aas7DiaryScreen.test.tsx` để cập nhật đồng bộ với 3 ca giờ mới (`aas7-shift-0-8`, `aas7-shift-8-16`, `aas7-shift-16-24`).
