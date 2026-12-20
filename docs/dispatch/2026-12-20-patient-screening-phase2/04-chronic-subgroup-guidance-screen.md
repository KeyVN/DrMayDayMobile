---
id: '04'
title: 'Màn cảnh báo & định hướng 4 phân nhóm mạn tính + thang điểm UAS7/AAS7'
type: task-brief
wave: 1
size: S
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p2-w1-chronic-subgroup
blocked_by: []
blocks:
  - '09-screening-prefill-and-flow-wiring (planned)'
files_owned:
  - src/features/patient-screening/content/chronicSubgroupContent.ts
  - src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen.tsx
  - __tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx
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

# 04: Màn cảnh báo & định hướng 4 phân nhóm mạn tính + thang điểm UAS7/AAS7

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `01`, `02`, `03` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w1-chronic-subgroup` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký route độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `04` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xây dựng màn hình **Cảnh báo & Định hướng 4 phân nhóm mày đay mạn tính** (`ChronicSubgroupGuidanceScreen.tsx`, Slide p9 — B.1) đứng trước form Nhánh B (`≥ 6 tuần`), giúp bệnh nhân hiểu rõ phân nhóm dự kiến và các thang điểm theo dõi tương ứng (`UAS7`, `UCT`, `AAS7`, `AECT`), với toàn bộ nội dung tách riêng trong `chronicSubgroupContent.ts`.
- **Yêu cầu gốc từ backlog (Mục 11 — Slide p9):** Hỗ trợ đầy đủ 4 phân nhóm mạn tính và câu cảnh báo tương ứng:
  1. **CSU — Mày đay mạn tính tự phát:** Quản lý và điều trị lâu dài · thang điểm `UAS7` (7 ngày), `UCT` (4 câu), `AAS7` (7 ngày nếu có phù mạch), `AECT` (5 câu).
  2. **CIndU — Mày đay mạn tính cảm ứng:** Cần test kích thích chuyên sâu (test lạnh, test áp lực...) · thang điểm `UCT`.
  3. **CSU đồng mắc CIndU:** Test chuyên sâu + quản lý lâu dài · đủ 4 thang điểm (`UAS7`, `UCT`, `AAS7`, `AECT`).
  4. **Phù mạch đơn thuần:** Đến cơ sở y tế để đánh giá và tìm nguyên nhân · thang điểm `AAS7`, `AECT`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Phân nhóm `CSU` / `CIndU` / `CSU+CIndU` hiện chỉ tồn tại ở phía Bác sĩ (`DoctorDiagnosisScreen`). Bệnh nhân khi phân loại vào nhánh mạn (`≥ 6 tuần`) đi thẳng vào `CreateMedicalRecordScreen`, chưa được giải thích phân nhóm dự kiến và lý do cần theo dõi nhật ký `UAS7` / `AAS7`. Backend chưa có API gợi ý phân nhóm dành riêng cho sàng lọc Bệnh nhân.
- **Mục tiêu (To-Be):**
  - Tạo `src/features/patient-screening/content/chronicSubgroupContent.ts` định nghĩa type `ChronicSubgroupKey = 'csu' | 'cindu' | 'csu_cindu' | 'angioedema_only'`, cấu trúc 4 phân nhóm kèm khuyến nghị lâm sàng, danh sách thang điểm cần theo dõi (`UAS7`, `UCT`, `AAS7`, `AECT` kèm mô tả ngắn gọn: "7 ngày", "4 câu", "nếu có phù mạch", "5 câu") và disclaimer "Phân nhóm dự kiến mang tính định hướng trước khám, bác sĩ sẽ chẩn đoán xác định tại phòng khám".
  - `ChronicSubgroupGuidanceScreen.tsx` áp dụng chuẩn **Warm Paper & Ink V3** (`ScreenContainer`, `WarmCard`, `StatusBadge`, `FilterChip`, `AlertBox`, `LargeButton`), sử dụng `StyleSheet.create` (không inline styles mới):
    - Cho phép nhận `initialSubgroup?: ChronicSubgroupKey` từ `route.params` (mặc định `'csu'`), đồng thời cho phép bệnh nhân chạm chuyển giữa 4 phân nhóm (chip/tab gọn) để xem câu cảnh báo và danh sách thang điểm tương ứng.
    - Hiển thị rõ thẻ phân nhóm đang chọn, lời khuyên lâm sàng, danh sách các thang điểm cần theo dõi (gắn badge thời lượng/số câu) và disclaimer y khoa.
    - CTA chính **"Bắt đầu bộ câu hỏi mạn tính"** → điều hướng sang `CreateMedicalRecord` kèm `{ templateId }`.
    - Lưu ý ngắn gọn: "Các câu đã trả lời ở Bước 3 sẽ được điền sẵn, không phải nhập lại."
- **Edge cases & Xử lý lỗi:**
  - `route.params?.initialSubgroup` không hợp lệ hoặc `undefined` → fallback an toàn về `'csu'`.
  - `route.params?.templateId` bị thiếu → vẫn điều hướng sang `CreateMedicalRecord` để người dùng chọn mẫu an toàn.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                     | Vai trò / Symbol chính                                                 | Quyền thao tác | Ghi chú                                                                              |
| :---------------------------------------------------------------------------- | :--------------------------------------------------------------------- | :------------- | :----------------------------------------------------------------------------------- |
| `src/features/patient-screening/content/chronicSubgroupContent.ts`            | `ChronicSubgroupKey`, `CHRONIC_SUBGROUPS`, `CHRONIC_SCALE_DEFINITIONS` | Tạo mới        | Tách riêng nội dung 4 phân nhóm + giải thích `UAS7`/`UCT`/`AAS7`/`AECT` + disclaimer |
| `src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen.tsx`    | `ChronicSubgroupGuidanceScreen`, `ChronicSubgroupGuidanceScreenProps`  | Tạo mới        | Warm Paper & Ink V3, `StyleSheet.create`                                             |
| `__tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx` | Component & interaction tests                                          | Tạo mới        | Test chuyển đủ 4 phân nhóm, hiển thị đúng thang điểm, CTA điều hướng                 |
| `src/core/navigation/routeTypes.ts`                                           | `PatientRecordStackParamList['ChronicSubgroupGuidance']`               | Additive hub   | Chỉ thêm 1 khai báo route độc lập                                                    |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx`           | `<Stack.Screen name="ChronicSubgroupGuidance" />`                      | Additive hub   | Chỉ thêm 1 `<Stack.Screen>` độc lập                                                  |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx`                 | Điểm gọi tương lai ở `#09`                                             | Chỉ đọc        | Không sửa ở brief này                                                                |
| `src/features/medical-record/screens/CreateMedicalRecordScreen.tsx`           | Đích điều hướng `CreateMedicalRecord`                                  | Chỉ đọc        | Tham chiếu params `{ templateId }`                                                   |

- **State / Type / API / Event contract:**
  - `ChronicSubgroupGuidance` route params trong `PatientRecordStackParamList`: `{ templateId?: string; initialSubgroup?: 'csu' | 'cindu' | 'csu_cindu' | 'angioedema_only' } | undefined`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3 (`src/core/theme/tokens.ts`, `src/core/ui/index.ts`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** `09-screening-prefill-and-flow-wiring (planned)` — `#09` sẽ nối luồng `ClassifyStart` / Bước 3 nhánh mạn tính vào route `ChronicSubgroupGuidance`.
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` và `PatientRecordNavigator.tsx` là `files_additive_hub` dùng chung với `02` và `03` trong Wave 1 — chỉ thêm khai báo `ChronicSubgroupGuidance` độc lập ở cuối danh sách, không chỉnh sửa các route khác.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa màn nhật ký `Uas7DailyScoreScreen` hoặc `Aas7DiaryScreen` (đã hoàn tất ở Đợt 1).
- Không sửa `ClassifyStartScreen.tsx` để đổi luồng mặc định ở Wave 1 (thuộc `09-screening-prefill-and-flow-wiring (planned)`).
- Không xây màn tư vấn Nhánh A (thuộc [03-acute-branch-guidance-screen.md](./03-acute-branch-guidance-screen.md)).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `ChronicSubgroupGuidanceScreen` cho phép xem đầy đủ cả 4 phân nhóm (`CSU`, `CIndU`, `CSU đồng mắc CIndU`, `Phù mạch đơn thuần`) với câu cảnh báo và danh sách thang điểm (`UAS7`, `UCT`, `AAS7`, `AECT`) khớp chính xác Slide p9.
- [ ] Toàn bộ nội dung y khoa & disclaimer được tách trong `chronicSubgroupContent.ts`.
- [ ] Bấm "Bắt đầu bộ câu hỏi mạn tính" điều hướng sang `CreateMedicalRecord` kèm đúng `templateId`.
- [ ] Giao diện đúng chuẩn Warm Paper & Ink V3, sử dụng `StyleSheet.create`, `npm run lint` đạt `0` errors và không tăng warning `no-inline-styles`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/ChronicSubgroupGuidanceScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render khi chuyển qua lại đủ 4 phân nhóm, xác nhận `CIndU` chỉ hiển thị thang điểm `UCT` + nhắc test kích thích, `Phù mạch đơn thuần` hiển thị `AAS7`/`AECT`, `CSU` và `CSU+CIndU` hiển thị đủ 4 thang điểm.

## 7. Điểm mở đầu cho `combo-feature`

- 2 điểm chốt nhanh trong `grilling`: (a) Có thêm nút phụ "Mở nhật ký UAS7/AAS7" ở cuối màn hình (chuyển tab `Uas7Tab`) hay giữ gọn 1 CTA chính "Bắt đầu bộ câu hỏi mạn tính" đúng mockup Slide p9? (b) Có hiển thị gợi ý giải thích ngắn khi chạm vào từng thẻ thang điểm `UAS7`/`AAS7` không?
- Seam kiểm thử cho `tdd`: test pure data integrity trên `CHRONIC_SUBGROUPS` và component test chuyển đổi 4 phân nhóm + bấm CTA điều hướng `CreateMedicalRecord`.
