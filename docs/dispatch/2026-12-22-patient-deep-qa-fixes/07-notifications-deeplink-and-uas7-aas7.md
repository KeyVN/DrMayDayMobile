---
id: '07'
title: 'Thông báo Deep-link & Nhật ký UAS7/AAS7 (cụm #04)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-bugfix
supporting_skill: ui-ux-pro-max
suggested_branch: fix/qa-w2-notif-uas7-aas7
blocked_by:
  - ./01-centralize-api-error-vietnamese.md
blocks:
  - ./08-ship-patient-deep-qa-fixes.md
files_owned:
  - src/features/notifications/services/deepLinkRouter.ts
  - src/features/notifications/screens/NotificationListScreen.tsx
  - src/features/uas7/api/uas7Repository.ts
  - src/features/uas7/screens/Uas7DailyScoreScreen.tsx
  - src/features/uas7/screens/Uas7HistoryScreen.tsx
  - src/features/uas7/screens/Aas7DiaryScreen.tsx
  - __tests__/features/notifications/deepLinkRouter.test.ts
  - __tests__/features/notifications/NotificationListScreen.test.tsx
  - __tests__/features/uas7/uas7Repository.test.ts
  - __tests__/features/uas7/Uas7DailyScoreScreen.test.tsx
  - __tests__/features/uas7/Aas7DiaryScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/notifications/components/ForegroundNotificationBanner.tsx
  - src/features/notifications/hooks/usePushNotificationListener.ts
  - src/features/uas7/utils/uas7Calculator.ts
  - src/features/uas7/api/uas7Mock.ts
  - src/features/medical-record/api/patientRecordRepository.ts
  - src/core/api/errorCodes.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 07: Thông báo Deep-link & Nhật ký UAS7/AAS7 (cụm #04)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-bugfix` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `03`, `04`, `05`, `06` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `fix/qa-w2-notif-uas7-aas7` tách từ `feat/sync-team-api-170` _(chỉ chạy sau khi `01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng 11 file trong `files_owned`. Không sửa `ForegroundNotificationBanner.tsx`, `usePushNotificationListener.ts`, `patientRecordRepository.ts` (thuộc [02](./02-medical-record-prescription-lab-previsit.md)), hay `uas7Mock.ts`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `07` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Cả 3 loại thông báo thật từ server (Đơn thuốc, Lịch hẹn, Kết quả XN) mở đúng màn hình & đúng `record_id` không bị 404, thanh lọc có chip `Đơn thuốc` gọn thoáng; nhật ký UAS7 nhận diện đúng trùng ngày `409/1005` sang tiếng Việt và tự cập nhật biểu đồ/lịch sử ngay sau khi chấm/sửa, còn `Aas7DiaryScreen` có nhãn ngắn không bị cắt chữ.
- **Yêu cầu gốc từ backlog:** Cụm `#04` (`P0 + P1 + P2`):
  1. Deep-link Thông báo (`deepLinkRouter.ts`, `NotificationListScreen.tsx`):
     - Đơn thuốc (`type="general"` kèm tiêu đề/nội dung đơn thuốc hoặc `rx:`) → mở `PatientPrescription` (tự resolve `active_record_id` thay vì truyền `prescription_id` làm `medicalRecordId`).
     - `appointment` → mở `PreVisitReport` / `MedicalRecordDetail` đúng `record_id` (resolve từ `exam_id` nếu cần, không truyền `exam_id=2` thành `medicalRecordId="2"` gây 404).
     - `lab_result` → mở `PatientLabResult` đúng `record_id`.
     - Thêm chip lọc `Đơn thuốc`, padding phải dải chip và ghim thanh lọc gọn.
  2. UAS7 & AAS7 (`uas7Repository.ts`, `Uas7DailyScoreScreen.tsx`, `Uas7HistoryScreen.tsx`, `Aas7DiaryScreen.tsx`):
     - Mở rộng `isDuplicateUas7Error()` bắt cả `409/1005` kèm thông điệp xung đột chung (đã Việt hóa từ Wave 1 [01](./01-centralize-api-error-vietnamese.md) hoặc gốc `"Request conflicts with the current resource state"`) sang tiếng Việt `UAS7_DUPLICATE_ERROR_MESSAGE`.
     - Invalidate đúng query key để `Uas7HistoryScreen` tự cập nhật ngay sau khi chấm/sửa.
     - Đồng bộ ngày địa phương UTC+7 ở eligibility.
     - Trên `Aas7DiaryScreen`, sửa nhãn 4 nút `"Hạn chế sinh hoạt"` ngắn gọn không bị cắt (`"Không"`, `"Nhẹ"`, `"Vừa"`, `"Nặng"`) và bỏ/làm gọn câu ghi chú dịch thuật nội bộ (L471).

## 2. Hiện trạng & Hành vi mục tiêu

- **Triệu chứng & Nguyên nhân gốc khả nghi:**
  - `deepLinkRouter.ts` L82–L180 lấy thẳng `cleanId` từ `referenceId` gán làm `medicalRecordId`, khiến thông báo đơn thuốc (`rx:<prescription_id>` hoặc `type="general"` không có prefix) điều hướng nhầm `MedicalRecordDetail`/sai ID, và `appointment` gán `exam_id=2` thành `medicalRecordId="2"` gây 404.
  - `NotificationListScreen.tsx` thiếu chip lọc `Đơn thuốc`, dải chip dễ sát mép phải, và thanh lọc chưa ghim gọn.
  - `uas7Repository.ts` L351–L367 (`isDuplicateUas7Error`) chỉ bắt `code === '1005'` khi `message` chứa `'already' | 'tồn tại' | 'đã chấm' | 'duplicate' | 'today'` — bị hụt khi server trả `409/1005` với câu `"Request conflicts with the current resource state"` (hoặc bản Việt hóa mặc định từ Wave 1 `"Thao tác bị xung đột hoặc dữ liệu đã tồn tại."`).
  - `Uas7HistoryScreen.tsx` có thể không refetch đúng query key sau khi `Uas7DailyScoreScreen.tsx` chấm/sửa (cần kiểm `params` key trong `UAS7_QUERY_KEYS.history` và `useFocusEffect`/invalidation).
  - `Aas7DiaryScreen.tsx` L471 còn ghi chú nội bộ `"Cấu trúc suy luận theo AAS7 chuẩn — cần đối chiếu bản dịch chính thức trước khi dùng."` và L665 nhóm 4 nút `"Hạn chế sinh hoạt (0–3)"` có nhãn dài dễ cắt chữ.
- **Hành vi đúng thiết kế:**
  - Giữ chữ ký đồng bộ `openDeepLink()` (không làm hỏng `ForegroundNotificationBanner.tsx` / `usePushNotificationListener.ts`), và bổ sung helper bất đồng bộ resolve `active_record_id` / `record_id` từ `exam_id` gọi tại `NotificationListScreen.tsx` trước khi điều hướng (fallback êm về `MedicalRecordHistory` nếu không resolve được).
  - `NotificationListScreen` có chip lọc `Đơn thuốc`, padding phải thoáng, thanh lọc ghim gọn.
  - `isDuplicateUas7Error()` bắt chuẩn `409/1005` trùng ngày kể cả khi server gửi câu conflict chung (tiếng Anh lẫn bản tiếng Việt mặc định từ [01](./01-centralize-api-error-vietnamese.md)), trả `UAS7_DUPLICATE_ERROR_MESSAGE` thân thiện.
  - `Uas7HistoryScreen` cập nhật ngay khi vừa chấm/sửa xong trên `Uas7DailyScoreScreen`; eligibility đồng bộ ngày UTC+7 (`formatLocalScoreDate`).
  - `Aas7DiaryScreen` hiển thị 4 nút ngắn `"Không"`, `"Nhẹ"`, `"Vừa"`, `"Nặng"` và bỏ/làm gọn ghi chú dịch thuật nội bộ.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                | Vai trò / Symbol chính                                                                      | Quyền thao tác | Ghi chú                                                                                                                       |
| :----------------------------------------------------------------------- | :------------------------------------------------------------------------------------------ | :------------- | :---------------------------------------------------------------------------------------------------------------------------- |
| `src/features/notifications/services/deepLinkRouter.ts`                  | `openDeepLink()`, `resolvePatientRoute()`, helper nhận diện đơn thuốc & resolve `record_id` | Sửa            | Giữ sync `openDeepLink()`, hỗ trợ metadata `title`/`body`/`resolvedRecordId`                                                  |
| `src/features/notifications/screens/NotificationListScreen.tsx`          | `NotificationListScreen`, `NotificationFilter`                                              | Sửa            | Resolve `active_record_id` / `exam_id → record_id` trước khi điều hướng, thêm chip `Đơn thuốc`, padding phải & ghim thanh lọc |
| `src/features/uas7/api/uas7Repository.ts`                                | `isDuplicateUas7Error()`, `UAS7_QUERY_KEYS`, `checkUas7Eligibility()`                       | Sửa            | Bắt thêm `409/1005` conflict chung (EN/VI), đồng bộ UTC+7 ở eligibility                                                       |
| `src/features/uas7/screens/Uas7DailyScoreScreen.tsx`                     | `Uas7DailyScoreScreen`                                                                      | Sửa            | Invalidate đầy đủ query key `history` + `cycles` + `eligibility` sau chấm/sửa                                                 |
| `src/features/uas7/screens/Uas7HistoryScreen.tsx`                        | `Uas7HistoryScreen`                                                                         | Sửa            | Đảm bảo refetch/render dữ liệu mới ngay sau chấm/sửa                                                                          |
| `src/features/uas7/screens/Aas7DiaryScreen.tsx`                          | `Aas7DiaryScreen` (L471, L665)                                                              | Sửa            | Đổi nhãn 4 mức thành `"Không"`, `"Nhẹ"`, `"Vừa"`, `"Nặng"`, gọn/bỏ disclaimer dịch nội bộ                                     |
| `__tests__/features/notifications/deepLinkRouter.test.ts`                | Test deep-link                                                                              | Test (sửa)     | Test `general` đơn thuốc, `rx:`, `appointment` có `exam_id`, `lab_result`, giữ chặn cross-role                                |
| `__tests__/features/notifications/NotificationListScreen.test.tsx`       | Test danh sách thông báo                                                                    | Test (sửa)     | Test chip `Đơn thuốc` & resolve `record_id` trước khi mở màn đích                                                             |
| `__tests__/features/uas7/uas7Repository.test.ts`                         | Test repo UAS7                                                                              | Test (sửa)     | Test `409/1005` EN/VI conflict trong `isDuplicateUas7Error()` & eligibility UTC+7                                             |
| `__tests__/features/uas7/Uas7DailyScoreScreen.test.tsx`                  | Test chấm điểm UAS7                                                                         | Test (sửa)     | Verify invalidate query key & hiển thị `UAS7_DUPLICATE_ERROR_MESSAGE`                                                         |
| `__tests__/features/uas7/Aas7DiaryScreen.test.tsx`                       | Test AAS7                                                                                   | Test (sửa)     | Verify 4 nhãn ngắn và gọn/bỏ ghi chú dịch nội bộ                                                                              |
| `src/features/notifications/components/ForegroundNotificationBanner.tsx` | Caller sync của `openDeepLink()`                                                            | Chỉ đọc        | Giữ tương thích                                                                                                               |
| `src/features/notifications/hooks/usePushNotificationListener.ts`        | Caller sync của `openDeepLink()`                                                            | Chỉ đọc        | Giữ tương thích                                                                                                               |
| `src/features/uas7/utils/uas7Calculator.ts`                              | `formatLocalScoreDate()`                                                                    | Chỉ đọc        | Tái sử dụng UTC+7                                                                                                             |
| `src/features/medical-record/api/patientRecordRepository.ts`             | Hàm đọc hồ sơ/exam                                                                          | Chỉ đọc        | Owned bởi [02](./02-medical-record-prescription-lab-previsit.md)                                                              |

- **State / Type / API / Event contract:** Không đổi `src/contracts/*.ts`. Giữ nguyên chữ ký gọi tối thiểu `openDeepLink(target, options)` đồng bộ để không gãy các caller read-only.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3.
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-22`; đối chiếu `git diff` sau khi [01](./01-centralize-api-error-vietnamese.md) merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md) — kế thừa thông điệp conflict Việt hóa mặc định từ `errorCodes.ts` để cập nhật `isDuplicateUas7Error()`.
- **Bàn giao cho `blocks`:** [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md) — sẵn sàng re-verify bấm 3 loại thông báo deep-link & chấm/sửa UAS7/AAS7 trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Chỉ đọc `patientRecordRepository.ts` / `apiClient` để resolve `record_id`, không chỉnh sửa bất kỳ file nào của [02](./02-medical-record-prescription-lab-previsit.md).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `ForegroundNotificationBanner.tsx`, `usePushNotificationListener.ts`, `uas7Mock.ts`, `uas7Calculator.ts`, `patientRecordRepository.ts`.
- Không sửa `patientFlow.test.tsx` và không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Bấm thông báo đơn thuốc (`general` kèm nội dung đơn thuốc hoặc `rx:`) mở `PatientPrescription` đúng `active_record_id`; `appointment` mở đúng `record_id` (không dùng `exam_id` làm `medicalRecordId`); `lab_result` mở `PatientLabResult` đúng `record_id`.
- [ ] `NotificationListScreen` có chip lọc `Đơn thuốc`, padding phải thoáng và thanh lọc ghim gọn.
- [ ] `isDuplicateUas7Error()` bắt chuẩn `409/1005` kèm câu conflict EN/VI; `Uas7HistoryScreen` tự cập nhật ngay sau khi chấm/sửa; eligibility đồng bộ ngày UTC+7.
- [ ] `Aas7DiaryScreen` hiện 4 nhãn `"Không"`, `"Nhẹ"`, `"Vừa"`, `"Nặng"` không bị cắt chữ và gọn/bỏ ghi chú dịch thuật nội bộ.
- [ ] Toàn bộ test targeted, `typecheck` và `lint` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/notifications/ __tests__/features/uas7/

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lại trên Android Emulator tại [08](./08-ship-patient-deep-qa-fixes.md): bấm 3 loại thông báo deep-link, chấm/sửa UAS7 xem chart cập nhật ngay, kiểm tra nhãn nút trên `Aas7DiaryScreen`.

## 7. Điểm mở đầu cho `combo-bugfix`

- Đọc `src/features/notifications/screens/NotificationListScreen.tsx` xem payload thật (`title`, `body`, `type`, `reference_id`) được truyền vào handler bấm dòng thông báo.
- Kiểm tra xem `deepLinkRouter.test.ts` hiện có test cross-role (`DOCTOR`/`PATIENT`) nào cần bảo toàn nguyên vẹn.
- Rà `uas7Repository.ts` L339–L367 (kết hợp câu conflict tiếng Việt mặc định từ Wave 1 [01](./01-centralize-api-error-vietnamese.md)) và đảm bảo `UAS7_QUERY_KEYS.all` có khớp với key dùng trong `Uas7HistoryScreen.tsx`.
