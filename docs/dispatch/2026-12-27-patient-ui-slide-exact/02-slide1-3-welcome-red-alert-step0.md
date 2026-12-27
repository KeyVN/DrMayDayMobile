---
id: '02'
title: 'Slide 1 & 3: WelcomeScreen & Bước 0 Báo động đỏ (0.1, 0.2, 0.3)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/slide-exact-w2-welcome-step0
blocked_by:
  - ./01-slide17-design-system-minimal-chrome-wizard-seam.md
blocks:
  - ./08-ship-patient-ui-slide-exact-visual-qa.md
files_owned:
  - src/features/auth/screens/WelcomeScreen.tsx
  - src/features/auth/navigation/AuthNavigator.tsx
  - src/core/navigation/routeTypes.ts
  - src/features/triage/screens/RedAlertScreeningScreen.tsx
  - src/features/triage/components/RedAlertBanner.tsx
  - __tests__/features/auth/WelcomeScreen.test.tsx
  - __tests__/features/auth/authCoreScreens.test.tsx
  - __tests__/features/triage/RedAlertScreeningScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/patient-screening/ui/index.ts
  - src/features/auth/screens/LoginScreen.tsx
  - src/features/triage/api/triageRepository.ts
  - src/features/triage/storage/pendingRedAlertStore.ts
---

# 02: Slide 1 & 3: WelcomeScreen & Bước 0 Báo động đỏ (0.1, 0.2, 0.3)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. **Đọc ảnh slide bắt buộc trước khi code:** Mở trực tiếp **Slide 1 và Slide 3** trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` bằng `read_file(DocumentOptions: { StartPage: 1, EndPage: 1, ContentLayers: ["page_image"], MediaResolution: "high" })` và `read_file(DocumentOptions: { StartPage: 3, EndPage: 3, ContentLayers: ["page_image"], MediaResolution: "high" })` để đối chiếu từng chi tiết bố cục, tỷ lệ chữ, màu đỏ `#C8402F` và 3 trạng thái `0.1 / 0.2 / 0.3`.
> 2. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 3. **Nhánh & Worktree:** Wave 2 chạy song song với `03`, `04`, `05` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` để làm việc trên nhánh `feat/slide-exact-w2-welcome-step0` tách từ `feat/patient-ui-slide-exact` (chỉ chạy sau khi `01` đã merge).
> 4. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file trong `files_owned`. Giữ nền trắng `#FFFFFF`, 3 tông chuẩn (màn này dùng Đỏ `#C8402F` / `#FDF2F0`), không thêm inline styles mới (0 warning ESLint), không chạm `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.
> 5. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `02` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact` sau khi merge** và dọn worktree (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Tạo màn chào `WelcomeScreen` khớp 1:1 Slide 1 đứng trước `LoginScreen` và tái thiết kế `RedAlertScreeningScreen` khớp 1:1 đủ 3 trạng thái `0.1` (checklist 4 dấu hiệu), `0.2` (modal chặn luồng scrim tối không có nút `×`), và `0.3` (màn đỏ toàn màn hình `#C8402F` `ĐANG GỌI 115` + hướng dẫn sơ cứu).
- **Yêu cầu gốc từ backlog:** Wave 2 `#02` — Slide 1 & 3 (Welcome + Bước 0: `0.1`, `0.2`, `0.3`).

## 2. Hiện trạng & Hành vi mục tiêu

| Thành phần                                | Hiện trạng (As-Is)                      | Mục tiêu 1:1 Slide (To-Be)                                                                                                                                                                                                                                                                                                                           |
| :---------------------------------------- | :-------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Điểm vào chưa đăng nhập (`AuthNavigator`) | Mở thẳng `LoginScreen` (form đăng nhập) | Mở `WelcomeScreen` (nền `#FFFFFF`, tiêu đề `Mày đay & Phù mạch`, đoạn ngắn 30 giây, nút đỏ `#C8402F` `Kiểm tra dấu hiệu nguy hiểm` dẫn tới `RedAlertScreening`, nút trắng viền mảnh `Tôi đã có tài khoản` dẫn tới `Login`). `AuthNavigator` nhận prop tùy chọn `initialRouteName` (mặc định `'Welcome'`) để test `LoginScreen` cũ tiếp tục gọn gàng. |
| Bước `0.1` Checklist                      | Thẻ/bố cục V3 warm paper                | Nền `#FFFFFF`, header tối giản `KIỂM TRA NHANH` + badge `APP`, câu hỏi lớn `22–24px` (`Bạn có đang gặp phải tình trạng nào sau đây không?`), 4 `SlideOptionCard` `>= 52px` **không icon trang trí**, đáy có nút đỏ `Xác nhận` (khi đã chọn `>= 1`) và nút trắng `Tôi không có dấu hiệu nào`.                                                         |
| Bước `0.2` Popup cảnh báo                 | Modal/banner chuẩn V3 có thể tắt        | Phủ scrim tối toàn màn hình, **không có nút `×`**, thẻ trắng bo góc lớn, badge tròn `!` đỏ `#C8402F`, tiêu đề `NGUY CƠ PHẢN VỆ`, nhắc đến ngay cơ sở y tế / dùng Adrenalin, nút đỏ `GỌI CẤP CỨU 115` và nút phụ `Tôi đã có người hỗ trợ`.                                                                                                            |
| Bước `0.3` Đang gọi 115                   | Màn sơ cứu V3 nền sáng                  | **Toàn màn hình đỏ `#C8402F`**, chữ trắng lớn `ĐANG GỌI` / `115`, lời nhắc giữ điện thoại nói rõ triệu chứng, **hộp sơ cứu trong suốt** (viền/nền trắng opacity nhẹ) với nội dung nằm đầu thấp, kê cao chân, tiêm bút Adrenalin mặt ngoài giữa đùi, nút trắng chữ đỏ `Gửi vị trí cho tổng đài`.                                                      |

- **Edge cases & Xử lý lỗi:**
  - Deep link `tel:115` xử lý an toàn khi thiết bị/emulator không hỗ trợ gọi điện (không crash, vẫn chuyển sang màn `0.3`).
  - Bảo toàn 100% logic lưu `pendingRedAlertStore` khi chưa đăng nhập và gọi `triageRepository` khi đã đăng nhập.
  - Khi người dùng bấm `Tôi không có dấu hiệu nào` từ pre-login, điều hướng sạch tới `Signup` (hoặc `Login` tùy `returnTo`); từ in-app về đúng `returnTo` (`ClassifyStart` / `MedicalRecordHistory`).
  - Cập nhật `RedAlertBanner.tsx` tối giản phẳng theo đúng bảng màu `#C8402F` / `#FDF2F0` nếu được gọi lại.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                    | Vai trò / Symbol chính                 | Quyền thao tác | Ghi chú                                                                                                                          |
| :----------------------------------------------------------- | :------------------------------------- | :------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/auth/screens/WelcomeScreen.tsx`                | `WelcomeScreen`, `WelcomeScreenProps`  | Tạo mới        | Khớp 1:1 Slide 1, nền `#FFFFFF`                                                                                                  |
| `src/features/auth/navigation/AuthNavigator.tsx`             | `AuthNavigator`                        | Sửa            | Thêm route `Welcome`, prop `initialRouteName?: keyof AuthStackParamList` mặc định `'Welcome'`, ẩn header cho `RedAlertScreening` |
| `src/core/navigation/routeTypes.ts`                          | `AuthStackParamList`                   | Sửa            | Thêm `Welcome: undefined;`                                                                                                       |
| `src/features/triage/screens/RedAlertScreeningScreen.tsx`    | `RedAlertScreeningScreen`              | Sửa            | Tái thiết kế đúng 3 trạng thái `0.1`, `0.2`, `0.3` bằng `Slide*` primitives                                                      |
| `src/features/triage/components/RedAlertBanner.tsx`          | `RedAlertBanner`                       | Sửa            | Đồng bộ phẳng `#FDF2F0` / `#C8402F`, 0 đổ bóng                                                                                   |
| `__tests__/features/auth/WelcomeScreen.test.tsx`             | Test màn Welcome & điều hướng          | Tạo mới        | Kiểm tra 2 nút chính & accessibility                                                                                             |
| `__tests__/features/auth/authCoreScreens.test.tsx`           | Test `AuthNavigator` & `LoginScreen`   | Sửa            | Cập nhật `initialRouteName="Login"` cho test cũ & thêm test luồng `Welcome -> Login / RedAlertScreening`                         |
| `__tests__/features/triage/RedAlertScreeningScreen.test.tsx` | Test đủ 3 trạng thái `0.1 / 0.2 / 0.3` | Sửa            | Kiểm chứng modal không có nút `×`, màn đỏ `115`, `Gửi vị trí cho tổng đài`                                                       |
| `src/features/patient-screening/ui/index.ts`                 | Bộ `Slide*` primitives                 | Chỉ đọc        | Import từ Wave 1                                                                                                                 |
| `src/features/auth/screens/LoginScreen.tsx`                  | Màn đăng nhập                          | Chỉ đọc        | Giữ nguyên chức năng đăng nhập                                                                                                   |
| `src/features/triage/api/triageRepository.ts`                | API sàng lọc triage                    | Chỉ đọc        | Giữ nguyên contract API                                                                                                          |
| `src/features/triage/storage/pendingRedAlertStore.ts`        | Store MMKV triage pre-login            | Chỉ đọc        | Bảo toàn auto-attach sau login                                                                                                   |

- **State / Type / API / Event contract:** Thêm `Welcome: undefined` vào `AuthStackParamList`; không đổi API backend triage/auth.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (`pendingRedAlertStore` MMKV).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-27; đối chiếu `git diff` sau khi `01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) — sử dụng `SlideFlowShell`, `SlideOptionCard`, `SlidePillBadge`, `SLIDE_COLORS`, và `authCoreScreens.test.tsx` đã tách `SignupScreen`.
- **Bàn giao cho `blocks`:** [./08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md) — đối chiếu trực quan 1:1 Slide 1 & Slide 3 trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Không overlap với `03`, `04`, `05` (`03` sở hữu `SignupScreen.tsx` và `SignupScreen.test.tsx`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `SignupScreen.tsx`, `ProfileScreen.tsx`, `ClassifyStartScreen.tsx` (thuộc [./03-slide4-5-identity-his-step1-classify-step2.md](./03-slide4-5-identity-his-step1-classify-step2.md)).
- Không sửa `LoginScreen.tsx` logic đăng nhập.
- Không sửa `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Mở app chưa đăng nhập hiện `WelcomeScreen` khớp 1:1 Slide 1 với 2 nút `Kiểm tra dấu hiệu nguy hiểm` (đỏ) và `Tôi đã có tài khoản` (trắng).
- [ ] `RedAlertScreeningScreen` hiển thị chuẩn 3 trạng thái `0.1`, `0.2` (modal scrim tối không có nút `×`), `0.3` (nền đỏ toàn màn hình `#C8402F`, `ĐANG GỌI 115`, hộp sơ cứu trong suốt, nút trắng `Gửi vị trí cho tổng đài`).
- [ ] 0 warning `no-inline-styles`, giữ nguyên logic `pendingRedAlertStore` và `triageRepository`.
- [ ] Test targeted, `typecheck`, `lint` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/auth/WelcomeScreen.test.tsx __tests__/features/auth/authCoreScreens.test.tsx __tests__/features/triage/RedAlertScreeningScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra kỹ luồng `0.1 -> 0.2 -> 0.3` và nút back phần cứng trên Android Emulator ở `#08` (đảm bảo modal `0.2` không bị bỏ qua vô tình).

## 7. Điểm mở đầu cho `combo-adjust`

- Đối chiếu toàn bộ `testID` đang được `authCoreScreens.test.tsx` và `RedAlertScreeningScreen.test.tsx` kiểm tra để chỉ đổi đúng phần có chủ đích.
- Rà lại behavior của nút `Gửi vị trí cho tổng đài` trên màn `0.3` (dùng toast/trạng thái xác nhận an toàn khi chưa cấu hình SMS/GPS native).
- Kiểm tra `LoginScreen` còn nút quay về hoặc mở lại Báo động đỏ nếu người dùng đi từ `Welcome -> Login`.
