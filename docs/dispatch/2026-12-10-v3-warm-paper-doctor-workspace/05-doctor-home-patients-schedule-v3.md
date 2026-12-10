---
id: '05'
title: 'Doctor Entry Workspace: Home Hero, Danh sách BN V3, Lịch khám & Quick Sheet'
type: task-brief
wave: 2
size: M
status: done
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/doctor-entry-workspace-v3
blocked_by:
  - ./01-v3-design-system-foundation.md
  - ./02-clinical-v3-contracts-repositories-adapters.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/doctor/home/screens/DoctorHomeScreen.tsx
  - src/features/doctor/schedule/screens/DoctorScheduleScreen.tsx
  - src/features/doctor/components/DoctorQuickActionsSheet.tsx
  - src/features/doctor/patients/screens/DoctorPatientSearchScreen.tsx
  - src/features/doctor/patients/screens/DoctorPatientCreateScreen.tsx
  - src/features/doctor/cases/screens/DoctorPendingQueueScreen.tsx
  - __tests__/features/doctor/home/DoctorHomeScreen.test.tsx
  - __tests__/features/doctor/schedule/DoctorScheduleScreen.test.tsx
  - __tests__/features/doctor/patients/DoctorPatientSearchScreen.test.tsx
  - __tests__/features/doctor/patients/DoctorPatientCreateScreen.test.tsx
  - __tests__/features/doctor/cases/DoctorPendingQueueScreen.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/core/navigation/routeTypes.ts
  - src/core/session/sessionStore.ts
  - src/features/doctor/api/doctorPatientRepository.ts
  - src/features/doctor/api/doctorPendingRepository.ts
  - src/features/doctor-clinical/api/examRepository.ts
  - src/features/doctor-clinical/adapters/clinicalDraftStore.ts
  - src/features/doctor-clinical/adapters/hisSourceAdapter.ts
---

# 05: Doctor Entry Workspace: Home Hero, Danh sách BN V3, Lịch khám & Quick Sheet

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `./03-patient-v3-warm-paper-alignment.md`, `./04-shared-auth-profile-notifications-v3.md`, `./06-doctor-pre-exam-source-patient-strip-record-hub.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/doctor-entry-workspace-v3` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi `./01-v3-design-system-foundation.md` và `./02-clinical-v3-contracts-repositories-adapters.md` đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa `DoctorWorkspaceNavigator.tsx`, `DoctorTabs.tsx`, `DoctorCaseDetailScreen.tsx`, hay `doctorFlow.test.tsx`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `05` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xây dựng đầy đủ nhóm màn hình đầu vào của Bác sĩ theo `doctor_mobile_mockup_v3_final.html`: `#home` (Home Hero + 3 Metrics + Cần xử lý + Tiến độ hôm nay), `#patients` + `#empty` (nâng cấp `DoctorPatientSearchScreen` & `DoctorPatientCreateScreen`), `#schedule` + `#error` (`DoctorScheduleScreen` + trạng thái lỗi đồng bộ HIS), `DoctorQuickActionsSheet` (`quickSheet`), và làm mới V3 cho `DoctorPendingQueueScreen` mà vẫn giữ nguyên `testID` & luồng claim `medrec07`.
- **Yêu cầu gốc từ backlog:** Xây dựng đầy đủ không gian làm việc Bác sĩ bám sát các màn hình trong `doctor_mobile_mockup_v3_final.html` (Home Hero + Metrics, Danh sách BN, Lịch khám, Empty/Error states), nối vào API thật đã có trên `DrMayDayBackend`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Bác sĩ hiện chỉ có `DoctorPendingQueueScreen`, `DoctorPatientSearchScreen` và `DoctorPatientCreateScreen` theo style cũ; chưa có màn hình Home Dashboard (`#home`), chưa có màn Lịch khám (`#schedule`), chưa có `quickSheet`, và chưa có trạng thái lỗi HIS (`#error`).
- **Mục tiêu (To-Be):**
  1. **`DoctorHomeScreen` (`#home`):**
     - Topbar: `AvatarBadge` (2 chữ cái viết tắt tên bác sĩ), ngày hôm nay + lời chào `Chào BS. <Tên>`, nút chuông mở `DoctorNotificationsTab` (có badge số chưa đọc).
     - Thẻ Hero nền `#16211F` (`ink`) bo 24px có vòng tròn trang trí `#1F7D86` mờ: eyebrow `PHÒNG KHÁM MÀY ĐAY`, số hồ sơ hôm nay, tóm tắt số ca đang chờ / cần hoàn tất / cảnh báo dị ứng.
     - 3 `MetricTile` ngang: `Đang chờ` (`pending`), `Đang khám / Tái khám` (`in_progress`), `Hoàn tất` (`completed`) — tính thật từ `listDoctorPendingRecords`.
     - Mục `Cần xử lý` (kèm link `Xem tất cả` → `DoctorPatientsList` / `DoctorPendingQueue`): render các card bệnh nhân thực tế, chạm vào mở `DoctorPreExamSummary` (hoặc `DoctorCaseDetail` fallback).
     - Mục `Tiến độ hôm nay`: `ProgressBar` tỷ lệ hoàn tất trong ngày (`completed / total`).
  2. **`DoctorPatientSearchScreen` & `DoctorPatientCreateScreen` (`#patients`, `#empty`):**
     - Nâng cấp giao diện sang V3: ô tìm kiếm bo 15px, dải chip lọc nhanh (`Hôm nay`, `Đang chờ`, `Tái khám`, `Tất cả`) kết hợp bộ lọc giới tính & khoảng năm sinh cũ (`birthYearFilter`), card bệnh nhân có `AvatarBadge` Teal, meta mã/tuổi/giới, nút mở danh sách hồ sơ hoặc tạo bệnh nhân mới.
     - Trạng thái rỗng (`#empty`) dùng `StateView` V3 kèm nút `Xóa bộ lọc`. Giữ nguyên toàn bộ `testID` hiện có trong `DoctorPatientSearchScreen.test.tsx` & `DoctorPatientCreateScreen.test.tsx`.
  3. **`DoctorScheduleScreen` (`#schedule`, `#error`):**
     - Dải filter (`Hôm nay`, `Tuần này`, `Tái khám`), timeline dọc chấm tròn Teal theo `doctorScheduleAdapter` (tổng hợp hồ sơ đang mở + ngày `follow_up_date` từ `ExamController`).
     - Khi gặp lỗi đồng bộ / mất kết nối hoặc khi người dùng mở chế độ xem lỗi HIS (`hisSourceAdapter`), hiển thị trạng thái `#error` (_Không thể tải dữ liệu HIS_ + alert cảnh báo bản nháp cục bộ + nút `Thử lại`).
  4. **`DoctorQuickActionsSheet` (`quickSheet`):**
     - Dùng `BottomSheetModal` V3: chứa các thẻ thao tác nhanh (`Tìm & mở bệnh nhân`, `Hàng đợi chờ khám`, `Lịch khám`, `Thông báo`, `Hồ sơ & Cài đặt bác sĩ`, `Kiểm tra đồng bộ HIS`) để đảm bảo **không mất tính năng Notifications / Profile / PendingQueue** khi chuyển `DoctorTabs` sang 4 tab V3 ở Wave 4.
  5. **`DoctorPendingQueueScreen`:** Làm mới toàn bộ giao diện theo Warm Paper & Ink V3, giữ nguyên 100% logic filter, `medrec06` summary preview, `medrec07` claim + guard lỗi `1010`, và các `testID` (`doctor-pending-pagination-summary`, `doctor-pending-item-*`, `doctor-pending-claim-btn-*`).
- **Edge cases & Xử lý lỗi:**
  - Khi chưa có dữ liệu hôm nay (`total = 0`), `DoctorHomeScreen` hiển thị `0%` an toàn (không chia cho 0) và thẻ gợi ý mở danh sách bệnh nhân.
  - Khi offline (`isOfflineReadOnlyMode()`), cho phép xem dữ liệu đã cache trên MMKV và tắt nút ghi (`Tạo bệnh nhân`, `Tiếp nhận`) kèm `OfflineBanner`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                             | Vai trò / Symbol chính      | Quyền thao tác | Ghi chú                                                                          |
| :-------------------------------------------------------------------- | :-------------------------- | :------------- | :------------------------------------------------------------------------------- |
| `src/features/doctor/home/screens/DoctorHomeScreen.tsx`               | `DoctorHomeScreen`          | Tạo mới        | Khớp màn `#home` trong mockup V3, nối dữ liệu thật từ `listDoctorPendingRecords` |
| `src/features/doctor/schedule/screens/DoctorScheduleScreen.tsx`       | `DoctorScheduleScreen`      | Tạo mới        | Khớp màn `#schedule` & `#error` trong mockup V3                                  |
| `src/features/doctor/components/DoctorQuickActionsSheet.tsx`          | `DoctorQuickActionsSheet`   | Tạo mới        | Khớp `quickSheet` + shortcut tới Notifications & Profile                         |
| `src/features/doctor/patients/screens/DoctorPatientSearchScreen.tsx`  | `DoctorPatientSearchScreen` | Sửa            | Nâng cấp UI `#patients` + `#empty` V3, giữ bộ lọc & `testID` cũ                  |
| `src/features/doctor/patients/screens/DoctorPatientCreateScreen.tsx`  | `DoctorPatientCreateScreen` | Sửa            | Nâng cấp UI form V3, giữ nguyên validate & `docpat02`                            |
| `src/features/doctor/cases/screens/DoctorPendingQueueScreen.tsx`      | `DoctorPendingQueueScreen`  | Sửa            | Áp V3 cards/chips/badges, giữ nguyên `medrec04`/`06`/`07` & `testID`             |
| `__tests__/features/doctor/{home,schedule,patients,cases}/*.test.tsx` | Test cho từng màn hình      | Tạo mới / Sửa  | Bao phủ Home metrics, Empty/Error states, Schedule timeline, Search/Create/Claim |

- **State / Type / API / Event contract:** Tiêu thụ `listDoctorPendingRecords`, `searchDoctorPatients`, `createDoctorPatient`, `doctorScheduleAdapter`, `hisSourceAdapter` và `routeTypes.ts` đã chốt ở `#02`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (`#home`, `#patients`, `#schedule`, `#empty`, `#error`, `quickSheet`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi `./01-v3-design-system-foundation.md` và `./02-clinical-v3-contracts-repositories-adapters.md` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — `ThemeTokens` V3 & `src/core/ui/index.ts`.
  - [./02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) — `routeTypes.ts`, `doctorScheduleAdapter`, `hisSourceAdapter`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — gắn `DoctorHomeScreen`, `DoctorScheduleScreen`, `DoctorQuickActionsSheet` vào `DoctorTabs` và `DoctorWorkspaceNavigator`.
- **Lưu ý chồng lấn (Overlap):** Không sửa `DoctorCaseDetailScreen.tsx` (thuộc [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)) và không sửa Navigator (thuộc Wave 4).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không xây màn `#patient`, `#source`, `#record` (thuộc [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)).
- Không sửa `DoctorTabs.tsx` hay `DoctorWorkspaceNavigator.tsx` (thuộc Wave 4).
- Không sửa `doctorPendingRepository.ts` hoặc `doctorPatientRepository.ts`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorHomeScreen` hiển thị đủ Hero, 3 Metric tiles, danh sách Cần xử lý từ API thật, Progress bar tiến độ và nút chuông thông báo.
- [ ] `DoctorScheduleScreen` hiển thị timeline lịch khám + tái khám và hỗ trợ trạng thái lỗi HIS (`#error`) có nút thử lại.
- [ ] `DoctorPatientSearchScreen`, `DoctorPatientCreateScreen`, `DoctorPendingQueueScreen` đạt giao diện V3 và pass toàn bộ test cũ lẫn test mới.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor/home/ __tests__/features/doctor/schedule/ __tests__/features/doctor/patients/ __tests__/features/doctor/cases/DoctorPendingQueueScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Đối chiếu layout với `#home`, `#patients`, `#schedule`, `#empty`, `#error`, `quickSheet` trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.

## 7. Điểm mở đầu cho `combo-feature`

- Đọc `src/features/doctor/patients/screens/DoctorPatientSearchScreen.tsx`, `src/features/doctor/cases/screens/DoctorPendingQueueScreen.tsx` và các dòng 16–18, 35–36, 42 của `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.
- Kiểm tra `DoctorPendingQueueScreen.test.tsx` và `DoctorPatientSearchScreen.test.tsx` để bảo toàn 100% `testID` đang được integration test gọi.
