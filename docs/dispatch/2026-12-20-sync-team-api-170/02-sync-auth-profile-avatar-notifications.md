---
id: '02'
title: 'Chặng 1 — Sync Auth (/register, /refresh-token), Profile (+ Avatar) & Notifications (/notifications/token)'
type: task-brief
wave: 2
size: M
status: done
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w2-auth-profile-notif
blocked_by:
  - ./01-core-error-codes-refresh-cleartext.md
blocks:
  - ./12-ship-sync-team-api-170.md
  - ./13-fix-legacy-error-codes-and-flaky-ui-tests.md
files_owned:
  - src/contracts/auth.contract.ts
  - src/contracts/profile.contract.ts
  - src/contracts/notification.contract.ts
  - src/features/auth/api/authMapper.ts
  - src/features/auth/api/authMock.ts
  - src/features/auth/api/authRepository.ts
  - src/features/profile/api/profileMapper.ts
  - src/features/profile/api/profileMock.ts
  - src/features/profile/api/profileRepository.ts
  - src/features/notifications/api/notificationMock.ts
  - src/features/notifications/api/notificationRepository.ts
  - __tests__/features/auth/authMapper.test.ts
  - __tests__/features/auth/authRepository.test.ts
  - __tests__/features/profile/profileMapper.test.ts
  - __tests__/features/profile/profileRepository.test.ts
  - __tests__/features/notifications/notificationRepository.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/api.contract.ts
  - src/core/api/interceptors.ts
  - src/features/auth/screens/SignupScreen.tsx
  - src/features/profile/screens/ProfileScreen.tsx
  - src/features/auth/hooks/usePostLoginDeviceToken.ts
---

# 02: Chặng 1 — Sync Auth (`/register`, `/refresh-token`), Profile (+ Avatar) & Notifications (`/notifications/token`)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `03`, `04`, `05`, `06` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w2-auth-profile-notif` tách từ `feat/sync-team-api-170`** _(chỉ chạy sau khi `#01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `02` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Đồng bộ toàn bộ contract, mapper và repository của 3 phân hệ Auth, Profile (bổ sung Avatar) và Notifications sang đúng 100% endpoint và DTO trên server `160.191.46.107:8090`.
- **Yêu cầu gốc từ backlog:** Chuyển Repository/Mapper của Auth (`/register`, `/refresh-token`), Profile (+ avatar) và Notifications (`/notifications/token`) sang đúng hợp đồng mới.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - `authRepository.ts` gọi `/api/v1/auth/signup` và `/api/v1/auth/refresh`.
  - `profileRepository.ts` chưa có hàm upload/xóa avatar (`PUT/DELETE /api/v1/profile/avatar`) và `PersonProfileResponse` chưa hứng `avatar_url`.
  - `notificationRepository.ts` gọi `POST /api/v1/device-tokens` thay vì `POST /api/v1/notifications/token`.
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - **Auth (`authRepository.ts` & `authMapper.ts`):**
    - `POST /api/v1/auth/login`: `{ login_identifier, password }` → `LoginResponse { access_token, token_type, expires_in, refresh_token, refresh_expires_in, user }`.
    - `POST /api/v1/auth/register`: `RegisterPatientRequest { full_name, phone_number, username, password, confirm_password, date_of_birth?, gender?, province_city?, ward_commune?, street_address?, his_code? }` → `RegisterPatientResponse`.
    - `POST /api/v1/auth/refresh-token`: `{ refresh_token }` → `LoginResponse`.
    - `POST /api/v1/auth/logout`: `{ refresh_token? }`.
    - `PUT /api/v1/auth/change-password`, `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`.
  - **Profile (`profileRepository.ts` & `profileMapper.ts`):**
    - `GET/PUT /api/v1/profile/person` (thêm `avatar_url`, chú ý `date_of_birth` kiểu integer/string coercion an toàn), `GET/PUT /api/v1/profile/patient` (`health_insurance_number`, `health_insurance_valid_until`, `emergency_contact_name_and_address`, `emergency_contact_phone_number`), `GET/PUT /api/v1/profile/employee`.
    - **Mới:** `PUT /api/v1/profile/avatar` (`multipart/form-data` → `AvatarResponse { avatar_url }`) & `DELETE /api/v1/profile/avatar`.
  - **Notifications (`notificationRepository.ts`):**
    - `POST /api/v1/notifications/token`: `SetDevTokenRequest { fcm_token, device_type }` → `FcmTokenResponse`.
    - `GET /api/v1/notifications` (`page`, `page_size`), `PUT /api/v1/notifications/{id}/read`, `DELETE /api/v1/notifications/{id}`.
- **Edge cases & Xử lý lỗi:**
  - Giữ tương thích ngược cho caller hiện có (ví dụ `SignupScreen`, `usePostLoginDeviceToken`) bằng adapter trong mapper/repository, không làm gãy màn hình UI ngoài phạm vi `files_owned`.
  - Xử lý lỗi `1005` (`USERNAME_ALREADY_EXISTS` / `USER_PHONE_ALREADY_EXISTS`) khi đăng ký và `1009`/`1010` khi upload avatar.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                                                  | Vai trò / Symbol chính                                                        | Quyền thao tác | Ghi chú                                             |
| :--------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------- | :------------- | :-------------------------------------------------- |
| `src/contracts/auth.contract.ts`                                                                           | `RegisterPatientRequest`, `LoginResponse`, `RefreshTokenRequest`              | Sửa            | Khớp DTO OpenAPI                                    |
| `src/contracts/profile.contract.ts`                                                                        | `PersonProfileResponse`, `PatientProfileResponse`, `AvatarResponse`           | Sửa            | Thêm `avatar_url` & BHYT fields                     |
| `src/contracts/notification.contract.ts`                                                                   | `SetDevTokenRequest`, `FcmTokenResponse`, `NotificationResponse`              | Sửa            | Khớp `fcm_token`, `device_type`, `page_size`        |
| `src/features/auth/api/authMapper.ts`                                                                      | `mapAuthResponseToSession`                                                    | Sửa            | Map `access_token`/`refresh_token`/`user`           |
| `src/features/auth/api/authRepository.ts`                                                                  | `register`, `refreshToken`, `login`, `logout`                                 | Sửa            | Đổi sang `/register`, `/refresh-token`              |
| `src/features/auth/api/authMock.ts`                                                                        | Mock Auth                                                                     | Sửa            | Đồng bộ payload mock                                |
| `src/features/profile/api/profileMapper.ts`                                                                | `mapPersonProfile`, `mapPatientProfile`                                       | Sửa            | Hỗ trợ `avatar_url`, `health_insurance_valid_until` |
| `src/features/profile/api/profileRepository.ts`                                                            | `uploadAvatar`, `deleteAvatar`, `getPersonProfile`                            | Sửa            | Thêm `PUT/DELETE /api/v1/profile/avatar`            |
| `src/features/profile/api/profileMock.ts`                                                                  | Mock Profile                                                                  | Sửa            | Thêm mock avatar                                    |
| `src/features/notifications/api/notificationRepository.ts`                                                 | `registerDeviceToken`, `getNotifications`, `markAsRead`, `deleteNotification` | Sửa            | Đổi sang `POST /api/v1/notifications/token`         |
| `src/features/notifications/api/notificationMock.ts`                                                       | Mock Notifications                                                            | Sửa            | Đồng bộ `page_size` & response                      |
| `__tests__/features/auth/authMapper.test.ts`, `__tests__/features/auth/authRepository.test.ts`             | Auth tests                                                                    | Test (sửa)     | Verify `/register`, `/refresh-token`, `1007`        |
| `__tests__/features/profile/profileMapper.test.ts`, `__tests__/features/profile/profileRepository.test.ts` | Profile tests                                                                 | Test (sửa)     | Verify avatar upload/delete & BHYT fields           |
| `__tests__/features/notifications/notificationRepository.test.ts`                                          | Notification tests                                                            | Test (sửa)     | Verify `/notifications/token`                       |

- **State / Type / API / Event contract:** Giữ nguyên signature export công khai của `useAuthActions` / `usePostLoginDeviceToken` callers; bổ sung hàm `uploadProfileAvatar` & `deleteProfileAvatar` trong `profileRepository.ts`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20`; đối chiếu `git diff` sau khi `#01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md) — `isApiSuccessCode('1000')`, bảng 13 mã lỗi `1000–1012` và silent refresh `/api/v1/auth/refresh-token`.
- **Bàn giao cho `blocks`:** `12-ship-sync-team-api-170 (planned)`.
- **Lưu ý chồng lấn (Overlap):** Không chồng lấn với `#03`–`#06` trong Wave 2 (`files_owned` rời nhau tuyệt đối).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa UI màn `ProfileScreen.tsx` hay `SignupScreen.tsx` (chỉ đọc để bảo đảm tương thích caller).
- Không sửa `src/core/api/interceptors.ts` (đã xử lý ở `#01`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `authRepository` gọi đúng `POST /api/v1/auth/register` và `POST /api/v1/auth/refresh-token` với payload chuẩn OpenAPI.
- [ ] `profileRepository` hỗ trợ `PUT /api/v1/profile/avatar` (multipart) và `DELETE /api/v1/profile/avatar`, map đúng `avatar_url`.
- [ ] `notificationRepository` gọi `POST /api/v1/notifications/token` với `{ fcm_token, device_type }` và hỗ trợ `GET/PUT/DELETE /api/v1/notifications`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/auth/authMapper.test.ts __tests__/features/auth/authRepository.test.ts __tests__/features/profile/profileMapper.test.ts __tests__/features/profile/profileRepository.test.ts __tests__/features/notifications/notificationRepository.test.ts

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng.

## 7. Điểm mở đầu cho `combo-adjust`

- Kiểm tra `SignupScreen.tsx` đang truyền field gì vào `authRepository.signup` để giữ adapter hàm cũ gọi sang `/api/v1/auth/register` mà không cần sửa file screen.
- Kiểm tra `date_of_birth` trong `PersonProfileResponse` (OpenAPI trả integer hoặc ISO string) → dùng Zod union coerce an toàn.
