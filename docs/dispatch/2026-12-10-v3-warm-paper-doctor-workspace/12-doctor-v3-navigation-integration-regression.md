---
id: '12'
title: 'Tích hợp Điều hướng Doctor V3 & Hồi quy Toàn app'
type: task-brief
wave: 4
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: verification-before-completion
suggested_branch: feat/doctor-v3-navigation-integration
blocked_by:
  - ./03-patient-v3-warm-paper-alignment.md
  - ./04-shared-auth-profile-notifications-v3.md
  - ./05-doctor-home-patients-schedule-v3.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
  - ./07-doctor-clinical-wheal-angioedema.md
  - ./08-doctor-clinical-history-physical-exam.md
  - ./09-doctor-clinical-labs-cindu-tests.md
  - ./10-doctor-clinical-diagnosis-treatment.md
  - ./11-doctor-clinical-photos-followup-sign.md
blocks:
  - ./13-ship-v3-warm-paper-integration-pr.md
files_owned:
  - src/core/navigation/DoctorTabs.tsx
  - src/core/navigation/DoctorRootStack.tsx
  - src/features/doctor/navigation/DoctorWorkspaceNavigator.tsx
  - src/features/clinical/navigation/ClinicalNavigator.tsx
  - src/features/notifications/services/deepLinkRouter.ts
  - __tests__/features/clinical/ClinicalScreens.test.tsx
  - __tests__/features/notifications/deepLinkRouter.test.ts
  - __tests__/core/navigation/RootNavigator.test.tsx
  - __tests__/integration/doctorFlow.test.tsx
  - __tests__/integration/patientFlow.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - src/core/navigation/routeTypes.ts
  - src/core/navigation/headerOptions.ts
  - src/core/navigation/RootNavigator.tsx
  - src/core/navigation/PatientTabs.tsx
  - src/features/doctor/home/screens/DoctorHomeScreen.tsx
  - src/features/doctor/schedule/screens/DoctorScheduleScreen.tsx
  - src/features/doctor/components/DoctorQuickActionsSheet.tsx
  - src/features/doctor-clinical/screens/DoctorPreExamSummaryScreen.tsx
  - src/features/doctor-clinical/screens/DoctorDataSourceScreen.tsx
  - src/features/doctor-clinical/screens/DoctorClinicalRecordHubScreen.tsx
  - src/features/doctor-clinical/screens/DoctorWhealScreen.tsx
  - src/features/doctor-clinical/screens/DoctorAngioedemaScreen.tsx
  - src/features/doctor-clinical/screens/DoctorHistoryScreen.tsx
  - src/features/doctor-clinical/screens/DoctorPhysicalExamScreen.tsx
  - src/features/doctor-clinical/screens/DoctorLabsScreen.tsx
  - src/features/doctor-clinical/screens/DoctorCinduTestScreen.tsx
  - src/features/doctor-clinical/screens/DoctorDiagnosisScreen.tsx
  - src/features/doctor-clinical/screens/DoctorTreatmentScreen.tsx
  - src/features/doctor-clinical/screens/DoctorPhotosScreen.tsx
  - src/features/doctor-clinical/screens/DoctorFollowUpScreen.tsx
  - src/features/doctor-clinical/screens/DoctorRecordReviewSignScreen.tsx
---

# 12: Tích hợp Điều hướng Doctor V3 & Hồi quy Toàn app

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `verification-before-completion`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc trên nhánh `feat/doctor-v3-navigation-integration` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi toàn bộ Wave 2–3 đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa `routeTypes.ts` hay các file screen trong `doctor` / `doctor-clinical` / `medical-record` / `auth` / `profile` trừ trường hợp có lỗi tích hợp thực tế cần xin mở phạm vi.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `12` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Nối toàn bộ 16 màn hình Doctor V3 (đã xây ở Wave 2–3) vào hệ thống điều hướng thật (`DoctorTabs`, `DoctorWorkspaceNavigator`, `DoctorRootStack`, `ClinicalNavigator`, `deepLinkRouter`), giữ chặt role isolation `PATIENT ↔ DOCTOR` (ADR-0003) và xác minh hồi quy 100% toàn app.
- **Yêu cầu gốc từ backlog:** Tích hợp điều hướng Doctor V3 (`DoctorTabs`, `DoctorWorkspaceNavigator`, `DoctorRootStack`, `ClinicalNavigator`, `deepLinkRouter`) và chạy kiểm thử hồi quy toàn ứng dụng trên cả hai vai trò Bác sĩ & Bệnh nhân.

## 2. Hiện trạng & Hành vi mục tiêu

| Vùng điều hướng                | Hiện trạng (As-Is)                                                                                                             | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                     |
| :----------------------------- | :----------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DoctorWorkspaceNavigator.tsx` | Chỉ khai báo 4 màn (`DoctorPendingQueue` mặc định, `DoctorPatientsList`, `DoctorPatientCreate`, `DoctorCaseDetail`).           | Đặt `DoctorHome` làm `initialRouteName`, đăng ký đủ 20 route trong `DoctorWorkspaceStackParamList` (`DoctorHome`, `DoctorSchedule`, `DoctorPreExamSummary`, `DoctorDataSource`, `DoctorClinicalRecordHub`..`DoctorRecordReviewSign`), vẫn giữ đủ 4 route cũ để bảo toàn tương thích. |
| `DoctorTabs.tsx`               | 3 tab cũ (`DoctorWorkspaceTab`, `DoctorNotificationsTab`, `DoctorProfileTab`), chưa có Quick Sheet hay bố cục V3.              | Áp tab bar Warm Paper & Ink V3 theo mockup (`Trang chủ` / `Bệnh nhân` / `Lịch khám` + nút `+` mở `DoctorQuickActionsSheet`), đồng thời bảo đảm `DoctorNotificationsTab` & `DoctorProfileTab` vẫn truy cập qua chuông/avatar/Quick Sheet và `deepLinkRouter` không bị đứt route.      |
| `ClinicalNavigator.tsx`        | Chỉ đăng ký 3 màn modal (`LabRequest`, `LabResultEntry`, `Prescription`) kèm role guard `DOCTOR`.                              | Giữ nguyên role guard `DOCTOR` (ADR-0003) & 3 màn modal cũ; đăng ký bổ sung 12 route bệnh án V3 khớp `ClinicalFlowParamList` (`DoctorClinicalRecordHub`..`DoctorRecordReviewSign`).                                                                                                  |
| `DoctorRootStack.tsx`          | Mount `DoctorTabs` và modal `ClinicalFlow`.                                                                                    | Bảo đảm mở `ClinicalFlow` với bất kỳ `screen` nào trong `ClinicalFlowParamList` hoạt động thông suốt với tab bar V3 mới.                                                                                                                                                             |
| `deepLinkRouter.ts`            | `resolveDoctorRoute` trỏ về `DoctorWorkspaceTab -> DoctorCaseDetail` hoặc `DoctorPendingQueue`, hoặc `DoctorNotificationsTab`. | Rà soát & cập nhật `resolveDoctorRoute` khớp cấu trúc `DoctorTabs`/`DoctorWorkspaceNavigator` V3 (ưu tiên giữ tên tab/route hợp lệ hoặc cập nhật đồng bộ với `DoctorTabs.tsx`), giữ 100% cross-role denial `PATIENT ↔ DOCTOR`.                                                       |

- **Danh sách test dự kiến chịu tác động có chủ đích (cần cập nhật cùng thay đổi điều hướng):**
  - `__tests__/integration/doctorFlow.test.tsx`: cập nhật kỳ vọng màn đầu khi đăng nhập `DOCTOR` (`DoctorHome` thay vì `DoctorPendingQueue`), bổ sung luồng đi xuyên `DoctorHome` → `DoctorPreExamSummary` → `DoctorDataSource` → `DoctorClinicalRecordHub` → các màn Wave 3 (`#wheal`..`#sign`/`#done`).
  - `__tests__/core/navigation/RootNavigator.test.tsx`: cập nhật nếu test có assert màn mặc định / label tab của `DoctorTabs`.
  - `__tests__/features/notifications/deepLinkRouter.test.ts`: cập nhật params kỳ vọng nếu `resolveDoctorRoute` đổi đích mặc định sau khi thay `DoctorTabs`.
  - `__tests__/features/clinical/ClinicalScreens.test.tsx`: xác nhận role guard và điều hướng modal `ClinicalFlow` vẫn pass với `ClinicalNavigator` mở rộng.
  - `__tests__/integration/patientFlow.test.tsx`: giữ nguyên kỳ vọng chức năng Bệnh nhân, xác nhận không có hồi quy từ thay đổi chung.
- **Edge cases & Xử lý lỗi:**
  - Deep-link tới thông báo bác sĩ khi chưa sẵn sàng hoặc khác vai trò (`PATIENT` ↔ `DOCTOR`) phải tiếp tục bị chặn đúng `CROSS_ROLE_DENIED` / `UNAUTHENTICATED`.
  - Chuyển qua lại giữa các tab trong `DoctorTabs` (ví dụ `Bệnh nhân` → mở `DoctorPreExamSummary` → nhấn nút `+` Quick Sheet → mở `Thông báo` hoặc `Hồ sơ`) không làm kẹt stack hoặc mất params.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                     | Vai trò / Symbol chính                 | Quyền thao tác | Ghi chú                                                             |
| :------------------------------------------------------------ | :------------------------------------- | :------------- | :------------------------------------------------------------------ |
| `src/core/navigation/DoctorTabs.tsx`                          | `DoctorTabs`                           | Sửa            | Bố cục tab V3 + nút `+` mở `DoctorQuickActionsSheet`                |
| `src/core/navigation/DoctorRootStack.tsx`                     | `DoctorRootStack`                      | Sửa            | Đảm bảo modal `ClinicalFlow` nhận đủ route V3                       |
| `src/features/doctor/navigation/DoctorWorkspaceNavigator.tsx` | `DoctorWorkspaceNavigator`             | Sửa            | Đăng ký đủ 20 route của `DoctorWorkspaceStackParamList`             |
| `src/features/clinical/navigation/ClinicalNavigator.tsx`      | `ClinicalNavigator`                    | Sửa            | Đăng ký bổ sung các màn bệnh án V3 vào `ClinicalFlowParamList`      |
| `src/features/notifications/services/deepLinkRouter.ts`       | `openDeepLink`, `resolveDoctorRoute`   | Sửa            | Đồng bộ đích điều hướng Doctor V3 & giữ cross-role guard            |
| `__tests__/features/clinical/ClinicalScreens.test.tsx`        | Test `ClinicalNavigator` & modal flows | Sửa            | Xác minh `ClinicalNavigator` mở rộng không làm gãy modal cũ         |
| `__tests__/features/notifications/deepLinkRouter.test.ts`     | Test `deepLinkRouter`                  | Sửa            | Xác minh deep-link Doctor V3 & cross-role isolation                 |
| `__tests__/core/navigation/RootNavigator.test.tsx`            | Test `RootNavigator`                   | Sửa            | Xác minh chuyển vai trò Auth ↔ PatientTabs ↔ DoctorRootStack        |
| `__tests__/integration/doctorFlow.test.tsx`                   | Integration test Doctor                | Sửa            | Bao phủ end-to-end Doctor V3 workspace & clinical record            |
| `__tests__/integration/patientFlow.test.tsx`                  | Integration test Patient               | Sửa (nếu cần)  | Chỉ chạy/đồng bộ nếu có thay đổi token/navigator ảnh hưởng snapshot |

- **State / Type / API / Event contract:** Tuân thủ chặt `DoctorWorkspaceStackParamList`, `DoctorTabsParamList`, `ClinicalFlowParamList`, `DoctorRootStackParamList` trong `src/core/navigation/routeTypes.ts`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`.
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi toàn bộ Wave 2–3 (`03`–`11`) merge trên `integration/v3-warm-paper-doctor-workspace` trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./03-patient-v3-warm-paper-alignment.md](./03-patient-v3-warm-paper-alignment.md), [./04-shared-auth-profile-notifications-v3.md](./04-shared-auth-profile-notifications-v3.md), [./05-doctor-home-patients-schedule-v3.md](./05-doctor-home-patients-schedule-v3.md), [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) — toàn bộ màn hình Wave 2.
  - [./07-doctor-clinical-wheal-angioedema.md](./07-doctor-clinical-wheal-angioedema.md), [./08-doctor-clinical-history-physical-exam.md](./08-doctor-clinical-history-physical-exam.md), [./09-doctor-clinical-labs-cindu-tests.md](./09-doctor-clinical-labs-cindu-tests.md), [./10-doctor-clinical-diagnosis-treatment.md](./10-doctor-clinical-diagnosis-treatment.md), [./11-doctor-clinical-photos-followup-sign.md](./11-doctor-clinical-photos-followup-sign.md) — toàn bộ 11 màn hình Wave 3.
- **Bàn giao cho `blocks`:** [./13-ship-v3-warm-paper-integration-pr.md](./13-ship-v3-warm-paper-integration-pr.md) — bàn giao nhánh tích hợp xanh 100% trước khi mở PR tổng lên `main`.
- **Lưu ý chồng lấn (Overlap):** Wave 4 chạy đơn luồng một mình sau Wave 3, toàn quyền nối các navigator đã khóa ở Wave 1–3.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không thay đổi logic nghiệp vụ bên trong từng màn hình Wave 2–3 (chỉ sửa dây nối navigator / deep-link / test tích hợp).
- Không mở PR trực tiếp lên `main` trong phiên này (thuộc `./13-ship-v3-warm-paper-integration-pr.md`).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Toàn bộ 20 màn hình trong `DoctorWorkspaceStackParamList` và các màn `ClinicalFlowParamList` điều hướng qua lại trơn tru từ `DoctorHome` đến `DoctorRecordReviewSign` và quay về `DoctorHome`.
- [ ] `DoctorTabs` hiển thị đủ điều hướng V3 (`Trang chủ`, `Bệnh nhân`, `Lịch khám`, `+` Quick Sheet) và vẫn mở được `Thông báo` / `Hồ sơ` + nhận deep-link chính xác.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100% không skip/relax assertion.

```bash
# Test targeted vùng liên quan
npx jest __tests__/core/navigation/RootNavigator.test.tsx __tests__/features/clinical/ClinicalScreens.test.tsx __tests__/features/notifications/deepLinkRouter.test.ts __tests__/integration/doctorFlow.test.tsx __tests__/integration/patientFlow.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra trực quan tab bar `DoctorTabs` trên giả lập/build để chắc chắn nút `+` không che label và SafeArea đáy hiển thị đúng.

## 7. Điểm mở đầu cho `combo-adjust`

- Chốt tại `grilling`: (1) cấu trúc giữ/ẩn `DoctorNotificationsTab` & `DoctorProfileTab` trong `DoctorTabs` (dùng tab ẩn với `tabBarButton: () => null` để giữ nguyên `DoctorTabsParamList` & `deepLinkRouter`, hay mở qua modal/stack), (2) nút `Quay lại` trên màn đầu tiên `DoctorHome` vs `DoctorPendingQueue`.
- Chạy `npx jest __tests__/integration/doctorFlow.test.tsx __tests__/features/notifications/deepLinkRouter.test.ts` ngay đầu phiên để chốt danh sách assertion bị ảnh hưởng bởi `initialRouteName: 'DoctorHome'`.
