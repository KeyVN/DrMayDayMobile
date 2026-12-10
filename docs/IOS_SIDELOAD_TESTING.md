# Hướng dẫn Build & Test `DrMayDayMobile` trên iPhone không cần MacBook (GitHub Actions + Sideloadly)

Tài liệu này hướng dẫn cách build file **unsigned `.ipa`** trên macOS runner của GitHub Actions (`macos-15`) và cài lên iPhone thật từ Windows bằng **Sideloadly** với **Apple ID miễn phí** (không cần MacBook, không cần tài khoản Apple Developer \$99/năm).

- **API mặc định**: Bản `Release` nhúng sẵn `main.jsbundle` và trỏ tới Backend Railway HTTPS (`https://drmaydaybackend-production.up.railway.app`) theo `src/core/config/mockConfig.ts` (12/13 module nối API thật, riêng `aiPredict` dùng mock/fallback).
- **Bundle ID**: `com.drmaydaymobile` (khi ký qua Sideloadly bằng Apple ID miễn phí, Sideloadly sẽ tự gắn tiền tố Team ID nên không bị xung đột).

---

## 1. Chạy build file `.ipa` trên GitHub Actions

1. Push code lên repo `https://github.com/KeyVN/DrMayDayMobile`.
2. Vào tab **Actions** trên GitHub → chọn workflow **Build iOS Unsigned IPA** (`.github/workflows/ios-unsigned-ipa.yml`).
3. Bấm **Run workflow** và giữ các giá trị mặc định:
   - **`use_frameworks`**: `static` _(khuyến nghị cho `@react-native-firebase/_`+ Swift`AppDelegate`; chỉ đổi sang `none` nếu cần test fallback CocoaPods)\*.
   - **`configuration`**: `Release` _(bắt buộc cho test độc lập trên iPhone vì nhúng sẵn `main.jsbundle`, không cần Metro server)_.
   - **`strip_remote_notification_bg_mode`**: `false` _(chỉ bật `true` nếu Sideloadly báo lỗi/cảnh báo liên quan đến `UIBackgroundModes: remote-notification` — xem mục 3)_.
4. Chờ workflow hoàn tất:
   - Lần chạy đầu mất khoảng 8–15 phút để cài CocoaPods và biên dịch Hermes/React Native/Firebase/Nitro.
   - Các lần sau nhanh hơn đáng kể nhờ cache `ccache` (`:ccache_enabled => true` trong `ios/Podfile`) và cache `ios/Pods`.
5. Khi job xanh, vào mục **Artifacts** ở cuối trang chạy workflow và tải về file **`DrMayDayMobile-Release-unsigned-ipa`** (giải nén ra `DrMayDayMobile-unsigned.ipa`).
   - Nếu build lỗi, tải artifact `ios-xcodebuild-log` để xem chi tiết lỗi Xcode.

> **Mẹo tiết kiệm quota macOS runner**: Workflow chỉ kích hoạt thủ công (`workflow_dispatch`), không tự chạy mỗi lần `git push`. Nếu repo ở chế độ Private, macOS runner trên GitHub Free tính hệ số 10x phút (2.000 phút/tháng ≈ 200 phút macOS/tháng).

---

## 2. Cài `.ipa` lên iPhone bằng Sideloadly (Windows)

### 2.1. Chuẩn bị phần mềm trên Windows

1. Cài **iTunes** và **iCloud** bản cài đặt trực tiếp từ trang chủ Apple (**KHÔNG** cài bản trên Microsoft Store — Sideloadly yêu cầu Apple Mobile Device Support từ bản cài trực tiếp).
2. Tải và cài **Sideloadly** từ trang chủ `https://sideloadly.io`.

### 2.2. Ký và cài lên iPhone

1. Cắm iPhone vào máy Windows bằng cáp USB → mở khóa iPhone và bấm **Tin cậy máy tính này (Trust)**.
2. Mở **Sideloadly**, kiểm tra ô **iDevice** đã nhận đúng iPhone.
3. Kéo thả file `DrMayDayMobile-unsigned.ipa` vào Sideloadly.
4. Nhập **Apple ID miễn phí** ở ô Apple ID _(khuyên dùng 1 Apple ID phụ dành riêng cho dev/test)_.
5. Bấm **Start** → nhập mật khẩu Apple ID và mã xác thực 2 yếu tố (2FA) nếu được hỏi → chờ Sideloadly ký và cài xong.

### 2.3. Cấp quyền chạy trên iPhone

1. Mở **Cài đặt → Cài đặt chung → Quản lý VPN & Thiết bị** → chọn tài khoản Apple ID vừa dùng → bấm **Tin cậy (Trust)**.
2. Nếu dùng iOS 16 trở lên và chưa bật Chế độ nhà phát triển: vào **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển (Developer Mode)** → bật lên và khởi động lại iPhone theo hướng dẫn.

---

## 3. Xử lý cảnh báo `UIBackgroundModes: remote-notification` với Apple ID miễn phí

Apple ID miễn phí **không** cấp entitlement **Push Notifications (`aps-environment`)**. Do `ios/DrMayDayMobile/Info.plist` có khai báo `UIBackgroundModes` chứa `remote-notification`, Sideloadly hoặc iOS có thể hiện cảnh báo hoặc từ chối ký/cài đặt ở một số phiên bản iOS/Sideloadly.

Khi gặp tình huống này, xử lý theo 1 trong 2 cách sau:

1. **Cách nhanh nhất (không cần sửa code trong repo)**:
   - Quay lại GitHub Actions → chạy lại workflow **Build iOS Unsigned IPA**.
   - Bật tùy chọn **`strip_remote_notification_bg_mode = true`**.
   - CI sẽ tự động xóa key `UIBackgroundModes` khỏi `ios/DrMayDayMobile/Info.plist` trong bản build `.ipa` đó (chỉ áp dụng tạm thời trong workspace CI, không làm bẩn nhánh git).
2. **Cách kiểm tra trên Sideloadly / build cục bộ**:
   - Trong Sideloadly, mở **Advanced Options** kiểm tra tùy chọn _Remove limitation on supported devices_ nếu thiết bị báo giới hạn capability, hoặc gỡ tạm khối `UIBackgroundModes` trong `ios/DrMayDayMobile/Info.plist` nếu build trên máy Mac cục bộ.

> **Ảnh hưởng chức năng**: App vẫn hoạt động bình thường khi bỏ `remote-notification`. `AppDelegate.swift` và `firebaseMessagingAdapter.ts` đã có guard fallback an toàn khi thiếu cấu hình push; người dùng vẫn xem đầy đủ danh sách thông báo kéo từ API trong hộp thư thông báo.

---

## 4. Checklist smoke-test trên iPhone thật & Giới hạn cần biết

### Checklist kiểm thử ưu tiên

1. **Khởi động & Safe Area**: App mở lên không crash (MMKV/Nitro & Firebase guard hoạt động), không bị che bởi notch/Dynamic Island.
2. **Đăng nhập & Keychain**: Đăng nhập Bệnh nhân / Bác sĩ nối Railway HTTPS, thoát hẳn app rồi mở lại để kiểm tra giữ phiên (`react-native-keychain`), thử đăng xuất.
3. **Bàn phím iOS (`KeyboardAvoidingView`)**: Nhập liệu tại Login, Hồ sơ, Dynamic Form, UAS7 không bị bàn phím che nút bấm.
4. **Camera & Thư viện ảnh**: Chụp ảnh và chọn ảnh ở màn hình Tổn thương da / Dynamic Form — kiểm tra popup xin quyền Camera/Thư viện ảnh tiếng Việt và upload ảnh thành công.
5. **Biểu đồ & SVG**: Kiểm tra biểu đồ UAS7 (`react-native-gifted-charts`) và sơ đồ cơ thể (`BodyMapSvg` / `react-native-svg`).
6. **Offline Read-Only**: Bật Chế độ máy bay → vẫn xem được dữ liệu đã cache trong MMKV và các thao tác ghi/tạo mới bị khóa đúng thiết kế.

### Giới hạn của Apple ID miễn phí

- **Hết hạn sau 7 ngày**: Sau 7 ngày app sẽ không mở được; cắm cáp (hoặc bật _Wi-Fi Auto-Refresh_ trong Sideloadly) để ký lại.
- **Tối đa 3 app** sideload đang hoạt động cùng lúc trên 1 iPhone.
- **Không có Push Notification (APNs/FCM)**: Do thiếu Apple Developer Program và `GoogleService-Info.plist`.
