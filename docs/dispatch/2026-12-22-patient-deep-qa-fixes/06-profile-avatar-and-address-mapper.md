---
id: '06'
title: 'Profile, Avatar thật, nghề tự do & street_address (cụm #03b)'
type: task-brief
wave: 2
size: S
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: fix/qa-w2-profile-avatar
blocked_by:
  - ./01-centralize-api-error-vietnamese.md
blocks:
  - ./08-ship-patient-deep-qa-fixes.md
files_owned:
  - src/features/profile/api/profileMapper.ts
  - src/features/profile/screens/ProfileScreen.tsx
  - src/core/ui/V3Badges.tsx
  - __tests__/features/profile/profileMapper.test.ts
  - __tests__/features/profile/ProfileScreen.test.tsx
  - __tests__/core/ui/V3Primitives.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/profile/api/profileRepository.ts
  - src/contracts/profile.contract.ts
  - src/core/ui/DatePickerField.tsx
  - src/features/auth/hooks/useAuthActions.ts
  - src/core/api/errorCodes.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 06: Profile, Avatar thật, nghề tự do & street_address (cụm #03b)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `03`, `04`, `05`, `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `fix/qa-w2-profile-avatar` tách từ `feat/sync-team-api-170` _(chỉ chạy sau khi `01` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ sửa đúng 6 file trong `files_owned`. Không sửa `profileRepository.ts` (đã có sẵn `uploadProfileAvatar`/`deleteProfileAvatar`), `useAuthActions.ts` (thuộc [05](./05-auth-recovery-logout-login-signup.md)), hay `src/contracts/profile.contract.ts`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `06` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Trang Hồ sơ Bệnh nhân hiển thị ảnh đại diện thật với đầy đủ thao tác chọn/tải lên/xóa avatar, dùng đúng biến thể `patient` thay vì hardcode `doctor`, giữ nguyên nghề nghiệp tự do và gửi `street_address` chống nhân đôi địa chỉ, đồng thời không cắt địa chỉ header và ghim banner offline gọn.
- **Yêu cầu gốc từ backlog:** Cụm `#03b` (`P1 + P2`):
  1. `ProfileScreen.tsx` + `V3Badges.tsx`: hiển thị ảnh đại diện thật (`avatarUrl`) với UI chọn/tải lên (`uploadProfileAvatar`) & xóa avatar (`deleteProfileAvatar`); bỏ hardcode `variant="doctor"` cho Bệnh nhân; không cắt địa chỉ header & ghim banner offline gọn.
  2. `profileMapper.ts`: không ghi đè nghề nghiệp tự do thành `"Khac"`; gửi `street_address` thay vì `address_line` (chống nhân đôi địa chỉ).

## 2. Hiện trạng & Hành vi mục tiêu

| Hạng mục                                                   | Hành vi cũ (`As-Is`)                                                        | Hành vi mới (`To-Be`)                                                                                                                                                                                          |
| :--------------------------------------------------------- | :-------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AvatarBadge` (`V3Badges.tsx` L170–L245)                   | Chỉ render chữ cái đầu (`initials`), chưa có prop hiển thị ảnh thật         | Thêm prop tùy chọn `imageUrl?: string \| null` (render `<Image>` bo góc khớp kích thước, fallback về `initials` khi trống hoặc tải lỗi)                                                                        |
| `ProfileScreen.tsx` L304–L309                              | Hardcode `variant="doctor"` cho cả Bệnh nhân và không có nút đổi/xóa avatar | Truyền `variant={isDoctor ? 'doctor' : 'patient'}` và `imageUrl={profileQuery.data?.avatarUrl}`; bổ sung nút chọn/tải ảnh (`uploadProfileAvatar`) và xóa ảnh (`deleteProfileAvatar`), disabled gọn khi offline |
| Header địa chỉ & banner offline (`ProfileScreen.tsx` L312) | `numberOfLines={1}` dễ cắt cụt địa chỉ; banner offline chưa ghim gọn        | Bỏ cắt cứng 1 dòng cho địa chỉ (tối đa 2 dòng/wrap gọn) và ghim banner offline rõ ràng, gọn gàng                                                                                                               |
| Nghề nghiệp (`profileMapper.ts` L609–L614)                 | `normalizeBackendOccupation()` ép mọi giá trị không khớp alias về `'Khac'`  | Giữ nguyên nghề nghiệp tự do người dùng nhập (trim sạch), không âm thầm ghi đè thành `'Khac'`                                                                                                                  |
| Địa chỉ (`profileMapper.ts` L651–L654)                     | `mapProfileToPersonUpdateDto()` gửi `dto.address_line = addressLine`        | Gửi `street_address` thay vì `address_line` để tránh server nhân đôi chuỗi địa chỉ                                                                                                                             |

- **Edge cases & Xử lý lỗi:**
  - Nếu `imageUrl` hỏng/404 hoặc người dùng offline → `AvatarBadge` fallback êm về monogram `initials` không vỡ layout.
  - Khi người dùng hủy chọn ảnh (`didCancel`) → không báo lỗi, không mutate.
  - Khi backend chấp nhận hoặc trả `avatar_url` mới → invalidate `PROFILE_QUERY_KEY` để header cập nhật tức thì.
  - Khi `isDoctor === true` → giữ nguyên hiển thị `variant="doctor"` và luồng cập nhật chi nhánh công tác.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                           | Vai trò / Symbol chính                                                                    | Quyền thao tác | Ghi chú                                                                                                                  |
| :-------------------------------------------------- | :---------------------------------------------------------------------------------------- | :------------- | :----------------------------------------------------------------------------------------------------------------------- |
| `src/features/profile/api/profileMapper.ts`         | `normalizeBackendOccupation()`, `mapProfileToPersonUpdateDto()`, `BackendPersonUpdateDto` | Sửa            | Giữ nghề tự do; đổi `address_line` → `street_address`                                                                    |
| `src/features/profile/screens/ProfileScreen.tsx`    | `ProfileScreen`                                                                           | Sửa            | Upload/xóa avatar, `variant={isDoctor ? 'doctor' : 'patient'}`, `imageUrl`, không cắt địa chỉ header, banner offline gọn |
| `src/core/ui/V3Badges.tsx`                          | `AvatarBadge`, `AvatarBadgeProps`                                                         | Sửa            | Thêm prop optional `imageUrl?: string \| null` kèm fallback `initials`                                                   |
| `__tests__/features/profile/profileMapper.test.ts`  | Test mapper                                                                               | Test (sửa)     | Case nghề tự do giữ nguyên, case `street_address` (không gửi `address_line`)                                             |
| `__tests__/features/profile/ProfileScreen.test.tsx` | Test màn Profile                                                                          | Test (sửa)     | Case `variant="patient"`, upload/xóa avatar, hiển thị offline banner & địa chỉ đầy đủ                                    |
| `__tests__/core/ui/V3Primitives.test.tsx`           | Test `AvatarBadge`                                                                        | Test (sửa)     | Case `imageUrl` hợp lệ và fallback về `initials`                                                                         |
| `src/features/profile/api/profileRepository.ts`     | `uploadProfileAvatar()`, `deleteProfileAvatar()`                                          | Chỉ đọc        | Đã có sẵn, tái sử dụng                                                                                                   |
| `src/contracts/profile.contract.ts`                 | `PatientProfile`, `AvatarResponse`                                                        | Chỉ đọc        | Đã có `avatarUrl`                                                                                                        |
| `src/features/auth/hooks/useAuthActions.ts`         | `useLogoutMutation()`                                                                     | Chỉ đọc        | Owned bởi [05](./05-auth-recovery-logout-login-signup.md)                                                                |

- **State / Type / API / Event contract:** Không đổi `src/contracts/profile.contract.ts`. `imageUrl` trên `AvatarBadgeProps` là optional (`?`) nên không phá bất kỳ caller cũ nào.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, Warm Paper & Ink V3 (`StyleSheet.create`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-22`; đối chiếu `git diff` sau khi [01](./01-centralize-api-error-vietnamese.md) merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [01-centralize-api-error-vietnamese.md](./01-centralize-api-error-vietnamese.md) — kế thừa thông báo lỗi upload/cập nhật đã Việt hóa từ `errorCodes.ts`.
- **Bàn giao cho `blocks`:** [08-ship-patient-deep-qa-fixes.md](./08-ship-patient-deep-qa-fixes.md) — sẵn sàng re-verify đổi Avatar + Lưu hồ sơ trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Chỉ duy nhất task này sửa `V3Badges.tsx` và `V3Primitives.test.tsx` trong toàn Wave 2.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `authMapper.ts`, `useAuthActions.ts`, `LoginScreen.tsx`, `SignupScreen.tsx` (thuộc [05](./05-auth-recovery-logout-login-signup.md)).
- Không sửa `profileRepository.ts`, `src/contracts/profile.contract.ts` hay `patientFlow.test.tsx`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Bệnh nhân thấy đúng `AvatarBadge` `variant="patient"` và ảnh đại diện thật (`avatarUrl`); có thể chọn/tải lên (`uploadProfileAvatar`) và xóa avatar (`deleteProfileAvatar`) với feedback rõ ràng.
- [ ] `profileMapper.ts` giữ nguyên nghề nghiệp tự do (không ép thành `'Khac'`) và gửi `street_address` thay vì `address_line`.
- [ ] Địa chỉ header không bị cắt mất thông tin và banner offline hiển thị gọn.
- [ ] Toàn bộ test targeted, `typecheck` và `lint` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/profile/ __tests__/core/ui/V3Primitives.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra lại trên Android Emulator tại [08](./08-ship-patient-deep-qa-fixes.md): đổi avatar, xóa avatar, lưu nghề tự do + địa chỉ rồi reload xác nhận không bị nhân đôi địa chỉ.

## 7. Điểm mở đầu cho `combo-adjust`

- Kiểm tra `profileMapper.test.ts` các assertion cũ cho `normalizeBackendOccupation` và `address_line` (dự kiến đổi có chủ đích).
- Kiểm tra `launchImageLibrary` + quyền ảnh đã dùng ở `MediaPickerStrip` để tái sử dụng pattern tương tự gọn nhất trên `ProfileScreen.tsx` (chỉ đọc `imageValidator.ts` nếu cần).
