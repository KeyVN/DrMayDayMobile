# Hướng dẫn Build & Test `DrMayDayMobile` trên iPhone không cần MacBook (GitHub Actions + Sideloadly)

Tài liệu này hướng dẫn cách build file **unsigned `.ipa`** trên macOS runner của GitHub Actions (`macos-15`, tự động chọn **Xcode `26+` / Swift `6.2+`**) và cài lên iPhone thật (tối thiểu **iOS `15.1`**) từ Windows bằng **Sideloadly** với **Apple ID miễn phí** (không cần MacBook, không cần tài khoản Apple Developer \$99/năm).

- **API mặc định**: Bản `Release` nhúng sẵn `main.jsbundle` và trỏ tới Backend Railway HTTPS (`https://drmaydaybackend-production.up.railway.app`) theo [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts) (**13/14 module** nối API thật gồm cả `doctorClinical`, riêng `aiPredict` dùng mock/fallback).
- **Bundle ID & Deployment Target**: `com.drmaydaymobile` / `IPHONEOS_DEPLOYMENT_TARGET = 15.1` (khi ký qua Sideloadly bằng Apple ID miễn phí, Sideloadly sẽ tự gắn tiền tố Team ID nên không bị xung đột).

---

## 1. Chạy build file `.ipa` trên GitHub Actions

1. Push code lên repo `https://github.com/KeyVN/DrMayDayMobile`.
2. Vào tab **Actions** trên GitHub → chọn workflow **Build iOS Unsigned IPA** (`.github/workflows/ios-unsigned-ipa.yml`).
3. Bấm **Run workflow** và giữ các giá trị mặc định:
   - **`use_frameworks`**: `dynamic` _(bắt buộc cho `@react-native-firebase` v27+ dùng Firebase 13 SPM)_.
   - **`configuration`**: `Release` _(bắt buộc cho test độc lập trên iPhone vì nhúng sẵn `main.jsbundle`, không cần Metro server)_.
   - **`strip_remote_notification_bg_mode`**: `false` _(chỉ bật `true` nếu Sideloadly báo lỗi/cảnh báo liên quan đến `UIBackgroundModes: remote-notification` — xem mục 3)_.
4. Chờ workflow hoàn tất:
   - Lần chạy đầu mất khoảng 8–15 phút để cài CocoaPods và biên dịch Hermes/React Native/Firebase/Nitro (`ios/Podfile` đã tự động bổ sung `-framework MobileCoreServices -framework UniformTypeIdentifiers` cho `react-native-image-picker` dưới chế độ `use_frameworks: dynamic`).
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

1. **Khởi động, Font & Safe Area**: App mở lên không crash (MMKV/Nitro & Firebase guard hoạt động), hiển thị đúng phông tiếng Việt **`Be Vietnam Pro`** và bảng màu **Warm Paper & Ink V3** (`#FDFCFA` / Teal `#1F7D86`), không bị che bởi notch/Dynamic Island.
2. **Đăng nhập, Keychain & Silent Refresh Token**: Đăng nhập Bệnh nhân / Bác sĩ nối Railway HTTPS, thoát hẳn app rồi mở lại để kiểm tra giữ phiên (`react-native-keychain` lưu cả access token & refresh token), kiểm tra gia hạn phiên ngầm (`POST /api/v1/auth/refresh`), đổi mật khẩu (hiện banner xanh trên màn Đăng nhập) và đăng xuất thu hồi `refresh_token`.
3. **Bàn phím iOS, `BottomSheetModal` & `DatePickerField`**: Nhập liệu tại Login, Hồ sơ, Dynamic Form, UAS7 và các Bottom Sheet (`DoctorDrugOrderSheet`, `DoctorPhotoCaptureSheet`) không bị bàn phím che nút bấm; `DatePickerField` mở rộng **nội tuyến (inline)** bên trong `BottomSheetModal` không bị lỗi lồng 2 `<Modal>` trên iOS.
4. **Camera & Thư viện ảnh (`PHPicker` + HEIC → JPG)**:
   - **Camera**: Mở toàn màn hình (`presentationStyle: 'fullScreen'`), hiển thị popup xin quyền Camera tiếng Việt (`NSCameraUsageDescription`).
   - **Thư viện ảnh**: Mở thẳng **`PHPickerViewController`** hệ thống (`assetRepresentationMode: 'compatible'`, **không** hiện hộp thoại xin quyền Thư viện ảnh), chọn ảnh HEIC/JPG/PNG được nén sang `.jpg` (`1920px`, `quality 0.8`) và đồng bộ tên tệp/MIME (`syncCompressedMediaMetadata`) upload thành công trên **Dynamic Form**, **Tổn thương da (Patient)** và **Ảnh tổn thương Bác sĩ V3 (`DoctorPhotos` → `POST /api/v1/attachments`)**.
5. **Biểu đồ UAS7, Cài đặt Thông báo & Không gian Bác sĩ V3**:
   - Phía Bệnh nhân: kiểm tra biểu đồ UAS7 (`react-native-gifted-charts`), chọn ngày quá khứ & **sửa điểm UAS7 đã chấm**, sơ đồ cơ thể `BodyMapSvg`, và đồng bộ 2 chiều **Cấu hình thông báo** (`/api/v1/notification-settings`).
   - Phía Bác sĩ: kiểm tra thanh đáy **4 tab V3** (`Trang chủ`, `Bệnh nhân`, `Lịch khám`, `Hồ sơ`), `DoctorPatientRecords`, `DoctorCreateMedicalRecord`, 9 nhóm lâm sàng CSU/CIndU (`DoctorClinicalRecordHub`) và **gợi ý danh mục thuốc** (`/api/v1/medicines`).
6. **Chế độ Ngoại tuyến (Offline Read-Only & Doctor V3 Draft Sync)**:
   - **Bệnh nhân & thao tác bắt buộc trực tuyến** (tạo bệnh án, upload ảnh, sửa UAS7, cài đặt thông báo, tiếp nhận/ký chốt ca): bật Chế độ máy bay → vẫn xem được dữ liệu cache MMKV và các nút ghi bị khóa đúng thiết kế.
   - **Bác sĩ V3 (`DoctorClinicalRecordHub` & 9 nhóm)**: khi bật Chế độ máy bay, chỉnh sửa lâm sàng lưu **`Nháp cục bộ`** vào MMKV; tắt Chế độ máy bay kiểm tra tự động đồng bộ lại hoặc bấm **`Đồng bộ ngay`** trên `PatientStrip`.

### Giới hạn của Apple ID miễn phí

- **Hết hạn sau 7 ngày**: Sau 7 ngày app sẽ không mở được; cắm cáp (hoặc bật _Wi-Fi Auto-Refresh_ trong Sideloadly) để ký lại.
- **Tối đa 3 app** sideload đang hoạt động cùng lúc trên 1 iPhone.
- **Không có Push Notification (APNs/FCM)**: Do thiếu Apple Developer Program và `GoogleService-Info.plist`.
