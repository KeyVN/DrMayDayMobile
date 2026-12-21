---
id: '05'
title: 'Auth, Quên MK, Logout Banner, Login & Signup (cụm #03a)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-bugfix
supporting_skill: ui-ux-pro-max
suggested_branch: fix/qa-w2-auth-logout-signup
blocked_by:
  - ./01-centralize-api-error-vietnamese.md
blocks:
  - ./08-ship-patient-deep-qa-fixes.md
files_owned:
  - src/features/auth/api/authMapper.ts
  - src/features/auth/api/authRepository.ts
  - src/features/auth/utils/authValidation.ts
  - src/features/auth/hooks/useAuthActions.ts
  - src/features/auth/screens/ForgotPasswordScreen.tsx
  - src/features/auth/screens/OtpResetPasswordScreen.tsx
  - src/features/auth/screens/LoginScreen.tsx
  - src/features/auth/screens/SignupScreen.tsx
  - src/core/api/interceptors.ts
  - src/core/session/sessionStore.ts
  - __tests__/features/auth/authMapper.test.ts
  - __tests__/features/auth/authRepository.test.ts
  - __tests__/features/auth/authCoreScreens.test.tsx
  - __tests__/features/auth/authRecoveryPasswordScreens.test.tsx
  - __tests__/core/api/interceptors.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/auth.contract.ts
  - src/core/ui/DatePickerField.tsx
  - src/core/api/errorCodes.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 05: Auth, Quên MK, Logout Banner, Login & Signup (cụm #03a)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-bugfix` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `03`, `04`, `06`, `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `fix/qa-w2-auth-logout-signup` tách từ `feat/sync-team-api-170` _(chỉ chạy sau khi `01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test trong `files_owned`. Không sửa `ProfileScreen.tsx` / `profileMapper.ts` / `V3Badges.tsx` (thuộc [06](./06-profile-avatar-and-address-mapper.md)), `errorCodes.ts` (đã xong ở Wave 1), hay `src/contracts/auth.contract.ts`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `05` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Sửa khớp payload OpenAPI cho luồng Quên/Đặt lại mật khẩu, loại bỏ hoàn toàn banner đỏ `"Verification failed or expired"` giả sau khi người dùng chủ động bấm Đăng xuất, tránh cắt chữ chân nút `"Đăng ký ngay"` trên `LoginScreen`, và hoàn thiện form `SignupScreen` dành riêng cho Bệnh nhân tự đăng ký (có Ngày sinh, Giới tính, ẩn radio Bác sĩ, bàn phím không che ô mật khẩu).
- **Yêu cầu gốc từ backlog:** Cụm `#03a` (`P0 + P1 + P2`):
  1. Quên MK / Đặt lại MK (`authMapper.ts`, `authRepository.ts`, `ForgotPasswordScreen.tsx`, `OtpResetPasswordScreen.tsx`): gửi đúng `phone_number` (thay vì `phone`) và đủ `reset_token` + `confirm_password` theo OpenAPI `ForgotPasswordRequest`/`ResetPasswordRequest`; Việt hóa thông báo nếu server trả 500.
  2. Banner đỏ sau Đăng xuất (`interceptors.ts`, `useAuthActions.ts`, `LoginScreen.tsx`, `sessionStore.ts`): khi người dùng chủ động bấm Đăng xuất, đánh dấu cờ logout / bỏ qua việc ghi `sessionExpiredMessage` từ các request nền bị 401 để không hiện banner đỏ trên `LoginScreen`; thêm padding đáy `LoginScreen` tránh cắt chân chữ `"Đăng ký ngay"`.
  3. `SignupScreen.tsx` + `authValidation.ts`: thêm ô chọn Ngày sinh (`DatePickerField`) & Giới tính (`Nam`/`Nữ`), ẩn radio chọn vai trò Bác sĩ ở cổng bệnh nhân tự đăng ký (mặc định gửi `PATIENT`), sửa `KeyboardAvoidingView` không che ô mật khẩu.

## 2. Hiện trạng & Hành vi mục tiêu

- **Triệu chứng & Nguyên nhân gốc khả nghi:**
  - `authMapper.ts` L260–L297 gửi `payload.phone = phone` thay vì `phone_number` theo OpenAPI cho cả `mapForgotPasswordToBackendPayload` và `mapResetPasswordToBackendPayload`.
  - Khi người dùng bấm Đăng xuất (`useLogoutMutation` trong `useAuthActions.ts` L93–L106), các query/request nền còn bay trả 401 và `interceptors.ts` L151–L153, L228 vẫn gọi `clearSessionAndSensitiveCache(normalized.message)`, ghi đè `sessionExpiredMessage` khiến `LoginScreen.tsx` hiện banner đỏ giả.
  - `LoginScreen.tsx` L238 nút `"Đăng ký ngay"` thiếu padding đáy trên màn hình có thanh điều hướng/safe-area.
  - `SignupScreen.tsx` L29–L30, L94–L97 vẫn hiện radio `Bác sĩ` cho cổng tự đăng ký bệnh nhân, thiếu `DatePickerField` (`date_of_birth`) & chọn Giới tính (`gender`), và ô mật khẩu có thể bị bàn phím che khuất.
- **Hành vi đúng thiết kế:**
  - `forgot-password` và `reset-password` gửi `phone_number` (không gửi key `phone` thừa khi dùng SĐT), đủ `reset_token` và `confirm_password`; nếu server trả 500 hiển thị thông báo tiếng Việt thân thiện.
  - Khi đang trong quá trình chủ động Đăng xuất, mọi 401 phát sinh từ request nền đều bị bỏ qua khi set `sessionExpiredMessage`; quay về `LoginScreen` sạch banner đỏ (vẫn giữ banner xanh khi đổi mật khẩu thành công và banner đỏ khi phiên hết hạn thật).
  - `LoginScreen` có khoảng đệm đáy thoáng, `"Đăng ký ngay"` không bị cắt chân chữ.
  - `SignupScreen` có Ngày sinh (`DatePickerField` sẵn có ở `src/core/ui/DatePickerField.tsx`), Giới tính (`Nam`/`Nữ`), ẩn radio Bác sĩ (luôn gửi `role: 'PATIENT'`), cuộn/avoid bàn phím mượt không che ô mật khẩu.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                      | Vai trò / Symbol chính                                                      | Quyền thao tác | Ghi chú                                                                                                |
| :------------------------------------------------------------- | :-------------------------------------------------------------------------- | :------------- | :----------------------------------------------------------------------------------------------------- |
| `src/features/auth/api/authMapper.ts`                          | `mapForgotPasswordToBackendPayload()`, `mapResetPasswordToBackendPayload()` | Sửa            | Đổi `phone` → `phone_number`, đảm bảo `reset_token` + `confirm_password`                               |
| `src/features/auth/api/authRepository.ts`                      | `forgotPassword()`, `resetPassword()`, `logout()`                           | Sửa            | Đồng bộ payload/error handling tiếng Việt nếu 500                                                      |
| `src/features/auth/utils/authValidation.ts`                    | `signupFormSchema`                                                          | Sửa            | Bổ sung `date_of_birth`, `gender`, chốt mặc định `PATIENT`                                             |
| `src/features/auth/hooks/useAuthActions.ts`                    | `useLogoutMutation()`, `useSignupMutation()`                                | Sửa            | Bật/tắt cờ chủ động đăng xuất quanh `logout()` & `clearSessionAndSensitiveCache()`                     |
| `src/core/session/sessionStore.ts`                             | `useSessionStore`, `clearSessionAndSensitiveCache()`                        | Sửa            | Thêm cờ/state gọn (`isLoggingOut` hoặc `suppressExpiryNotice`) tránh 401 nền ghi đè notice             |
| `src/core/api/interceptors.ts`                                 | `handleNormalizedError()`, `executeSingleFlightRefresh()`                   | Sửa            | Kiểm tra cờ logout trước khi gọi `clearSessionAndSensitiveCache(message)`                              |
| `src/features/auth/screens/ForgotPasswordScreen.tsx`           | `ForgotPasswordScreen`                                                      | Sửa            | Lỗi 500 tiếng Việt gọn gàng                                                                            |
| `src/features/auth/screens/OtpResetPasswordScreen.tsx`         | `OtpResetPasswordScreen`                                                    | Sửa            | Truyền `confirm_password` + lỗi 500 tiếng Việt                                                         |
| `src/features/auth/screens/LoginScreen.tsx`                    | `LoginScreen`                                                               | Sửa            | Thêm padding đáy tránh cắt chân `"Đăng ký ngay"`; đảm bảo không hiện banner đỏ sau logout chủ động     |
| `src/features/auth/screens/SignupScreen.tsx`                   | `SignupScreen`                                                              | Sửa            | Thêm `DatePickerField` Ngày sinh + Giới tính (`Nam`/`Nữ`), ẩn radio Bác sĩ, sửa `KeyboardAvoidingView` |
| `__tests__/features/auth/authMapper.test.ts`                   | Test mapper                                                                 | Test (sửa)     | Verify `phone_number`, `reset_token`, `confirm_password`                                               |
| `__tests__/features/auth/authRepository.test.ts`               | Test repo                                                                   | Test (sửa)     | Verify payload forgot/reset                                                                            |
| `__tests__/features/auth/authCoreScreens.test.tsx`             | Test Login/Signup                                                           | Test (sửa)     | Verify ẩn radio Bác sĩ, có Ngày sinh/Giới tính, sạch banner đỏ sau logout                              |
| `__tests__/features/auth/authRecoveryPasswordScreens.test.tsx` | Test Forgot/OTP                                                             | Test (sửa)     | Verify thông báo lỗi 500 tiếng Việt                                                                    |
| `__tests__/core/api/interceptors.test.ts`                      | Test interceptor                                                            | Test (sửa)     | Verify 401 nền trong khi logout không set `sessionExpiredMessage`                                      |
| `src/contracts/auth.contract.ts`                               | DTO auth                                                                    | Chỉ đọc        | Không đổi contract                                                                                     |
| `src/core/ui/DatePickerField.tsx`                              | Component chọn ngày                                                         | Chỉ đọc        | Tái sử dụng trên `SignupScreen`                                                                        |
| `src/core/api/errorCodes.ts`                                   | Lớp lỗi Việt hóa từ Wave 1                                                  | Chỉ đọc        | Nhận từ `01`                                                                                           |

- **State / Type / API / Event contract:** Không đổi `src/contracts/auth.contract.ts`. Giữ nguyên export `useLogoutMutation`, `clearSessionAndSensitiveCache`, `attachApiInterceptors` tương thích mọi caller hiện tại (kể cả `ProfileScreen.tsx` ở [06](./06-profile-avatar-and-address-mapper.md)).
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3.
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-22`; đối chiếu `git diff` sau khi [01](./01-centralize-api-error-vietnamese.md) merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md) — kế thừa thông báo 401/500 đã Việt hóa từ `errorCodes.ts`.
- **Bàn giao cho `blocks`:** [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md) — giữ nguyên chữ ký `useLogoutMutation()` (dùng bởi [06](./06-profile-avatar-and-address-mapper.md)) và các `testID` chính trên `LoginScreen`/`SignupScreen`.
- **Lưu ý chồng lấn (Overlap):** `ProfileScreen.tsx` thuộc [06](./06-profile-avatar-and-address-mapper.md) — chỉ gọi `useLogoutMutation()`, không sửa `useAuthActions.ts` hay `sessionStore.ts`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `ProfileScreen.tsx`, `profileMapper.ts`, `V3Badges.tsx` (thuộc [06](./06-profile-avatar-and-address-mapper.md)).
- Không sửa `src/core/api/errorCodes.ts` (đã hoàn tất ở Wave 1 [01](./01-centralize-api-error-vietnamese.md)).
- Không sửa `patientFlow.test.tsx` và không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `forgot-password` và `reset-password` gửi đúng `phone_number`, `reset_token`, `confirm_password`; lỗi 500 hiện tiếng Việt thân thiện.
- [ ] Đăng xuất chủ động không bao giờ hiện banner đỏ `"Verification failed or expired"` trên `LoginScreen`, ngay cả khi request nền trả 401; vẫn giữ banner xanh sau đổi mật khẩu và banner đỏ khi hết phiên thật.
- [ ] `LoginScreen` không cắt chân chữ `"Đăng ký ngay"`.
- [ ] `SignupScreen` có chọn Ngày sinh (`DatePickerField`), Giới tính (`Nam`/`Nữ`), ẩn radio Bác sĩ, mặc định `PATIENT`, bàn phím không che ô mật khẩu.
- [ ] Toàn bộ test targeted, `typecheck` và `lint` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/auth/ __tests__/core/api/interceptors.test.ts

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lại trên Android Emulator tại [08](./08-ship-patient-deep-qa-fixes.md): đăng xuất không hiện banner đỏ, màn Quên MK, Signup cuộn bàn phím & nút `"Đăng ký ngay"`.

## 7. Điểm mở đầu cho `combo-bugfix`

- Rà `src/core/api/interceptors.ts` (L146–L156, L218–L232) và `src/features/auth/hooks/useAuthActions.ts` (L93–L106) để đảm bảo không race condition khi `authRepository.logout()` fail mạng hoặc 401 đồng thời với request khác.
- Kiểm tra `useKeyboardAvoidance` có sẵn trong `src/core/ui/` (chỉ đọc) trước khi chỉnh `KeyboardAvoidingView` trên `SignupScreen.tsx`.
- Kiểm tra `authCoreScreens.test.tsx` có case nào đang chọn `signup-role-doctor` (dự kiến đổi có chủ đích).
