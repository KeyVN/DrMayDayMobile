---
id: '04'
title: 'Áp chuẩn Warm Paper & Ink V3 cho Auth, Profile & Notifications'
type: task-brief
wave: 2
size: S
status: done
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/shared-auth-profile-notif-v3
blocked_by:
  - ./01-v3-design-system-foundation.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/auth/screens/*
  - src/features/profile/screens/*
  - src/features/notifications/screens/*
  - src/features/notifications/components/*
  - __tests__/features/auth/authCoreScreens.test.tsx
  - __tests__/features/auth/authRecoveryPasswordScreens.test.tsx
  - __tests__/features/profile/ProfileScreen.test.tsx
  - __tests__/features/profile/NotificationSettingsScreen.test.tsx
  - __tests__/features/notifications/NotificationListScreen.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/features/auth/hooks/useAuthActions.ts
  - src/features/profile/api/profileRepository.ts
  - src/features/notifications/api/notificationRepository.ts
---

# 04: Áp chuẩn Warm Paper & Ink V3 cho Auth, Profile & Notifications

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `./03-patient-v3-warm-paper-alignment.md`, `./05-doctor-home-patients-schedule-v3.md`, `./06-doctor-pre-exam-source-patient-strip-record-hub.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/shared-auth-profile-notif-v3` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi `./01-v3-design-system-foundation.md` đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa `useAuthActions.ts`, repository, hay `deepLinkRouter.ts`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `04` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Làm mới toàn bộ các màn hình dùng chung cho cả 2 vai trò (`Login`, `Signup`, `ForgotPassword`, `OtpResetPassword`, `ChangePassword`, `Profile`, `NotificationSettings`, `NotificationList`, `ForegroundNotificationBanner`) theo đúng thẩm mỹ Warm Paper & Ink V3 — đặc biệt là màn `#login` với logo `MĐ` Teal trong `doctor_mobile_mockup_v3_final.html`.
- **Yêu cầu gốc từ backlog:** Áp chuẩn giao diện Warm Paper & Ink V3 đồng nhất cho toàn ứng dụng (`#login` + các màn hình chia sẻ cho cả Bác sĩ lẫn Bệnh nhân).

## 2. Hiện trạng & Hành vi mục tiêu

| Màn hình / Component                                                                     | Hiện trạng (As-Is)               | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                                                                                                       |
| :--------------------------------------------------------------------------------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LoginScreen`                                                                            | Header đơn giản, palette lạnh cũ | Bố cục `.login` chuẩn V3: Logo vuông bo 20px nền `#1F7D86` chữ trắng **`MĐ`**, tiêu đề `Dr Mày Đay` đậm `BeVietnamPro-ExtraBold`, phụ đề xám ấm, input bo 13px cao >= 52dp, CTA Teal, ghi chú nhẹ dưới form; giữ nguyên các link `Đăng ký` (cho BN), `Quên mật khẩu` & toàn bộ `testID` (`auth-login-screen`, `login-identifier-input`, `login-password-input`, `login-submit-button`) |
| `SignupScreen`, `ForgotPasswordScreen`, `OtpResetPasswordScreen`, `ChangePasswordScreen` | Form theo style cũ               | Áp Warm Paper `#FDFCFA`, `WarmCard`, `FormField` V3, giữ nguyên validate & flow                                                                                                                                                                                                                                                                                                        |
| `ProfileScreen`, `NotificationSettingsScreen`                                            | Card/toggle theo style cũ        | Áp `WarmCard`, `AvatarBadge` nền Ink `#16211F`, `StatusBadge` vai trò (`Bác sĩ` / `Bệnh nhân`), `KeyValueRow`, giữ nguyên sửa profile, đổi MK, bật/tắt thông báo & đăng xuất                                                                                                                                                                                                           |
| `NotificationListScreen`, `ForegroundNotificationBanner`                                 | Danh sách thông báo & banner cũ  | Áp `WarmCard`, `StatusBadge` loại thông báo, giữ nguyên `onPress` kích hoạt `deepLinkRouter`                                                                                                                                                                                                                                                                                           |

- **Edge cases & Xử lý lỗi:**
  - Bảo toàn 100% luồng đăng nhập cho cả `PATIENT`/`BENH_NHAN` và `DOCTOR`/`BAC_SI`, banner hết phiên đăng nhập (`sessionExpiredMessage`), và toàn bộ `testID` trong `authCoreScreens.test.tsx`, `authRecoveryPasswordScreens.test.tsx`, `ProfileScreen.test.tsx`, `NotificationListScreen.test.tsx`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                | Vai trò / Symbol chính                                                                                  | Quyền thao tác | Ghi chú                                                                       |
| :----------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ | :------------- | :---------------------------------------------------------------------------- |
| `src/features/auth/screens/*`                                            | `LoginScreen`, `SignupScreen`, `ForgotPasswordScreen`, `OtpResetPasswordScreen`, `ChangePasswordScreen` | Sửa            | Bám sát `.login` trong `doctor_mobile_mockup_v3_final.html` cho `LoginScreen` |
| `src/features/profile/screens/*`                                         | `ProfileScreen`, `NotificationSettingsScreen`                                                           | Sửa            | Áp V3 `WarmCard`, `AvatarBadge`, `KeyValueRow`                                |
| `src/features/notifications/screens/NotificationListScreen.tsx`          | `NotificationListScreen`                                                                                | Sửa            | Áp V3 card, filter chip/unread dot                                            |
| `src/features/notifications/components/ForegroundNotificationBanner.tsx` | `ForegroundNotificationBanner`                                                                          | Sửa            | Banner nền Ink/Teal V3                                                        |
| `__tests__/features/{auth,profile,notifications}/*.test.tsx`             | Unit/component test các màn hình trên                                                                   | Sửa (nếu cần)  | Giữ nguyên assertion hiện có + kiểm tra hiển thị logo `MĐ` V3                 |

- **State / Type / API / Event contract:** Không thay đổi Auth/Profile/Notification API contract hay navigation params.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (phần `#login`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi `./01-v3-design-system-foundation.md` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — sử dụng token V3 và `src/core/ui/index.ts`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — tích hợp `Profile` & `NotificationList` vào Quick Sheet / Bell của Doctor V3.
- **Lưu ý chồng lấn (Overlap):** Không sửa `AuthNavigator.tsx`, `ProfileNavigator.tsx`, `NotificationNavigator.tsx`, `deepLinkRouter.ts`, `RootNavigator.test.tsx`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không thay đổi logic xác thực JWT, Keychain, hay MMKV session.
- Không bổ sung SSO bệnh viện thật (chỉ là _Assumption_ trong mockup).
- Không sửa màn hình phía Bệnh nhân ([03](./03-patient-v3-warm-paper-alignment.md)) hay Doctor ([05](./05-doctor-home-patients-schedule-v3.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `LoginScreen` khớp thiết kế `#login` Warm Paper & Ink V3 (logo `MĐ` Teal, nền `#FDFCFA`, font `BeVietnamPro`).
- [ ] `ProfileScreen`, `NotificationSettingsScreen`, `NotificationListScreen` và các màn khôi phục mật khẩu dùng chuẩn V3 và giữ 100% tính năng.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/auth/ __tests__/features/profile/ __tests__/features/notifications/NotificationListScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Xác nhận màn `Login` và `Profile` hiển thị gọn, không che nút bấm khi bàn phím mở.

## 7. Điểm mở đầu cho `combo-adjust`

- Đọc `src/features/auth/screens/LoginScreen.tsx`, `src/features/profile/screens/ProfileScreen.tsx` và dòng 15 của `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.
- Chú ý giữ nguyên `testID` trên `LoginScreen` để `RootNavigator.test.tsx` và `doctorFlow.test.tsx` tiếp tục pass mà không cần đụng file integration test.
