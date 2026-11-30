# Hướng dẫn Cài đặt & Kiểm thử — `DrMayDayMobile`

Tài liệu này hướng dẫn chi tiết cách thiết lập môi trường phát triển, khởi chạy ứng dụng trên **Android Studio**, thực thi đầy đủ **3 tầng kiểm thử tự động** (TypeScript/ESLint, Jest Unit/Integration, và **Script E2E tự động bấm trên máy ảo Android Studio**) cũng như quy trình kiểm thử thủ công (UAT).

---

## 1. Yêu cầu Hệ thống

| Thành phần                      | Phiên bản yêu cầu | Ghi chú                                                                                          |
| ------------------------------- | ----------------- | ------------------------------------------------------------------------------------------------ |
| **Node.js**                     | `>= 22.11.0`      | Khai báo tại `engines.node` trong [`package.json`](../package.json)                              |
| **JDK**                         | JDK `17` trở lên  | Khuyến nghị OpenJDK / Temurin LTS (Android Studio đi kèm sẵn JBR)                                |
| **Android Studio**              | Bản mới nhất      | Cài kèm **Android SDK Platform**, **Android SDK Platform-Tools** (`adb`) và **Android Emulator** |
| **Máy ảo Android (AVD)**        | API `34` – `37`   | Tạo sẵn ít nhất 1 thiết bị trong **Device Manager** (ví dụ `Medium_Phone_API_37.0`)              |
| **iOS** _(tùy chọn, chỉ macOS)_ | Xcode + CocoaPods | Dùng Ruby Bundler (`bundle install` & `bundle exec pod install`)                                 |

---

## 2. Hướng dẫn Cài đặt & Khởi chạy

### Bước 1: Cài đặt thư viện Node.js

Mở Terminal tại thư mục gốc `DrMayDayMobile` và chạy:

```bash
npm ci
```

_(Lệnh này cài đúng phiên bản từ `package-lock.json` và kích hoạt Husky git hooks)._

### Bước 2: Trỏ đường dẫn Android SDK (`android/local.properties`)

Nếu bạn chạy script E2E (`npm run test:e2e:android`) hoặc mở thư mục `android/` bằng Android Studio, tệp `android/local.properties` sẽ được **tự động tạo**. Nếu muốn tạo thủ công:

- **Windows** (`android/local.properties`):
  ```properties
  sdk.dir=C\:\\Users\\<TenUser>\\AppData\\Local\\Android\\Sdk
  ```
- **macOS / Linux** (`android/local.properties`):
  ```properties
  sdk.dir=/Users/<TenUser>/Library/Android/sdk
  ```

### Bước 3: Chọn chế độ dữ liệu (`USE_MOCK` tại [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts))

- **Chế độ Demo / Kiểm thử độc lập (Mặc định khi chạy app)**:
  Tất cả 13 module dùng dữ liệu giả lập chuẩn `Slide APIs` ngay trên máy, không cần bật `DrMayDayBackend` hay dịch vụ AI.
- **Chế độ Tích hợp Backend thật**:
  1. Khởi chạy `DrMayDayBackend` ở cổng `8080` (và `AI Predict Service` ở cổng `8000` nếu có).
  2. Mở [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts), chuyển cờ module đã sẵn sàng (ví dụ `auth: false`, `profile: false`) theo hướng dẫn tại [`docs/BACKEND_SWITCH_CHECKLIST.md`](./BACKEND_SWITCH_CHECKLIST.md).
  3. Nếu chạy trên **điện thoại vật lý** qua mạng Wi-Fi LAN, đổi `DEFAULT_LOCAL_HOST` sang IP LAN của máy tính (ví dụ `192.168.1.10`).

### Bước 4: Build & Chạy ứng dụng trên Android Studio

#### Cách A — Chạy từ giao diện Android Studio

1. Mở **Android Studio** → **Open** → chọn thư mục `DrMayDayMobile/android`.
2. Mở **Device Manager** (thanh bên phải) → bấm nút **▶** để bật máy ảo (ví dụ `Medium_Phone_API_37.0`).
3. Mở tab **Terminal** của Android Studio (hoặc PowerShell ngoài) tại thư mục `DrMayDayMobile`:
   ```bash
   adb reverse tcp:8081 tcp:8081
   npm start
   ```
4. Bấm nút **▶ Run `'app'`** màu xanh trên thanh công cụ Android Studio (lần đầu Gradle sẽ biên dịch `app-debug.apk`; những lần sau có thể mở trực tiếp icon **DrMayDayMobile** trên máy ảo).

#### Cách B — Chạy hoàn toàn bằng dòng lệnh

```bash
# Cửa sổ Terminal 1: chạy Metro
npm start

# Cửa sổ Terminal 2: build & cài lên máy ảo đang mở
npm run android
```

> **Lưu ý về Firebase**: Không cần tệp `google-services.json` hay `GoogleService-Info.plist` để build và kiểm thử; ứng dụng tự động chuyển sang `noopMessagingAdapter` an toàn khi thiếu tệp cấu hình native.

---

## 3. Hướng dẫn Kiểm thử Tự động (3 Tầng)

### Tầng 1: Kiểm tra Kiểu dữ liệu (TypeScript) & Quy chuẩn Mã nguồn (ESLint)

```bash
npm run typecheck
npm run lint
```

- **Tiêu chí đạt**: Cả hai lệnh kết thúc với `exit code 0` (`0 errors`).

### Tầng 2: Unit Test, Integration Test & Độ phủ (Jest)

```bash
# Chạy ổn định trên mọi cấu hình máy / CI (khuyến nghị)
npm run test:ci

# Chạy kèm báo cáo độ phủ mã nguồn (coverage)
npm test -- --coverage --maxWorkers=2 --forceExit
```

- **Phạm vi**: `59` test suites (`409` tests), bao gồm 3 bộ kiểm thử tích hợp luồng chính tại `__tests__/integration/` (`coreFlowsAndBenchmark.test.tsx`, `patientFlow.test.tsx`, `doctorFlow.test.tsx`) và benchmark render Dynamic Form `< 500ms`.
- **Ngưỡng khóa chất lượng (`coverageThreshold` trong `jest.config.js`)**: Tối thiểu `80%` ở cả 4 chỉ số (`statements`, `branches`, `functions`, `lines`) cho `./src/core/` và toàn bộ 9 engine/validator lõi.

### Tầng 3: Kiểm thử E2E Tự động trên Máy ảo Android Studio (`npm run test:e2e:android`)

Dự án cung cấp sẵn script [`scripts/e2e-android-emulator.mjs`](../scripts/e2e-android-emulator.mjs) (thuần Node.js, không cần cài thêm thư viện ngoài) điều khiển trực tiếp máy ảo Android Studio thông qua `adb` và `uiautomator`.

#### 3.1. Cơ chế tự động của Script

Khi bạn chạy lệnh, script sẽ **tự động thực hiện từ A–Z**:

1. Tự dò đường dẫn Android SDK trên máy và tạo `android/local.properties` nếu chưa có.
2. Kiểm tra `adb devices`: nếu máy ảo đang tắt, **tự động khởi động máy ảo AVD** trong Android Studio và chờ hệ điều hành Android boot xong.
3. Kiểm tra cổng `8081`: nếu Metro chưa bật, **tự động khởi chạy Metro Bundler** và cấu hình `adb reverse tcp:8081 tcp:8081`.
4. Kiểm tra ứng dụng trên máy ảo: nếu chưa cài, **tự động cài `app-debug.apk`** (hoặc gọi Gradle build nếu chưa có file APK) và tự bấm chấp nhận hộp thoại quyền hệ thống Android.
5. Tự động thao tác, nhập liệu, gạt chế độ Máy bay (Airplane Mode), kiểm tra không có lỗi `ReactNativeJS:E` / `AndroidRuntime:E` qua **26 hạng mục kiểm chứng** của cả 2 vai trò **Bệnh nhân** và **Bác sĩ**.
6. Chụp ảnh màn hình từng bước và xuất báo cáo tổng hợp tại `coverage/e2e-android/report.md`.

#### 3.2. Các lệnh chạy Script E2E

Bạn có thể mở tab **Terminal** ngay bên dưới cửa sổ **Android Studio** (tại thư mục gốc `DrMayDayMobile`) và chạy:

```bash
# Chạy toàn bộ E2E cả Bệnh nhân + Bác sĩ (mặc định)
npm run test:e2e:android

# Chỉ chạy riêng luồng Bệnh nhân (gồm OTP, Form động, UAS7, BodyMap SVG, Deep-link, Airplane Offline)
npm run test:e2e:android -- --flow=patient

# Chỉ chạy riêng luồng Bác sĩ (gồm Lọc BN, Nhận ca, Xét nghiệm, Kê đơn, Chốt & Khóa bệnh án)
npm run test:e2e:android -- --flow=doctor

# Giữ Metro tiếp tục chạy sau khi test xong để bạn bấm tay tiếp trên máy ảo
npm run test:e2e:android -- --keep-metro

# Chỉ định tên AVD cụ thể và ép cài lại APK mới nhất
npm run test:e2e:android -- --avd=Medium_Phone_API_37.0 --install
```

#### 3.3. Gắn nút bấm 1-Click trong Android Studio _(Tùy chọn)_

Nếu muốn bấm chạy bộ test E2E ngay từ menu của Android Studio:

1. Vào **File → Settings → Tools → External Tools** → bấm dấu **`+`**.
2. Điền thông tin:
   - **Name**: `DrMayDay E2E Test`
   - **Program**: `npm.cmd` _(trên Windows)_ hoặc `npm` _(trên macOS/Linux)_
   - **Arguments**: `run test:e2e:android -- --keep-metro`
   - **Working directory**: đường dẫn thư mục `DrMayDayMobile` (ví dụ `D:\DrMayDay\DrMayDayMobile`)
3. Nhấn **OK**. Từ nay chỉ cần vào **Tools → External Tools → DrMayDay E2E Test** để xem máy ảo tự chạy toàn bộ kịch bản và in kết quả ngay trong cửa sổ Run của Android Studio.

#### 3.4. Danh mục 26 hạng mục kiểm chứng của Script E2E

| Mã                 | Vai trò   | Nội dung kiểm chứng tự động trên máy ảo                                                                                 |
| ------------------ | --------- | ----------------------------------------------------------------------------------------------------------------------- |
| `P1.0 – P1.2`      | Bệnh nhân | Mở màn Đăng nhập sạch → Quên mật khẩu & đặt lại bằng OTP `123456` → Đăng nhập & kiểm tra đủ 5 tab đáy                   |
| `P2.1 – P2.3`      | Bệnh nhân | Phân loại triệu chứng → mở Phiếu khám động 4 tầng → xem Kết quả XN (`IgE 245 IU/mL`) & Đơn thuốc (`Cetirizine 10mg`)    |
| `P3.1 – P3.2`      | Bệnh nhân | Chấm điểm `UAS7` (`HSS7`/`ISS7`) → xác nhận banner chặn chấm trùng ngày (`1010`) → mở Lịch sử & Biểu đồ UAS7            |
| `P4.1 – P4.2`      | Bệnh nhân | Mở Sơ đồ cơ thể SVG (`Mặt trước`/`Mặt sau`) → xem tiến triển ảnh 3 mốc (`Start/Peak/Normal`) & điểm triệu chứng/AI      |
| `P5.1`             | Bệnh nhân | Nhấn Thông báo xét nghiệm → nhảy Deep-link mở đúng phiếu `IgE 245 IU/mL`                                                |
| `P5.2a – P5.2b`    | Bệnh nhân | Bật **Airplane Mode** → hiện `OfflineBanner` chỉ đọc, khóa xám nút tạo mới, vẫn mở đọc được `mr-001` từ cache **MMKV**  |
| `P5.3 & P0`        | Bệnh nhân | Lưu Hồ sơ cá nhân, Đăng xuất về màn Đăng nhập & xác nhận `0` lỗi JS/Native Crash                                        |
| `D1.1`             | Bác sĩ    | Đăng nhập Bác sĩ → xác nhận cô lập đúng 3 tab (`Khám bệnh`, `Thông báo`, `Hồ sơ`)                                       |
| `D2.1 – D2.4`      | Bác sĩ    | Lọc năm sinh bệnh nhân (`1985–2000`), mở form `+ Tạo bệnh nhân`, xem tóm tắt (`medrec06`) & **Tiếp nhận ca** `mr-101`   |
| `D3.1 – D3.3`      | Bác sĩ    | Chỉ định xét nghiệm (`lab01`) → nhập & lưu kết quả `310 IU/mL` → kê đơn thuốc điện tử `Bilastine 20mg` (`rx01`)         |
| `D3.4 – D3.5 & D0` | Bác sĩ    | Ghi chỉ dẫn y tế & **Chốt bệnh án** → tự khóa chỉnh sửa → lọc **Hoàn tất** ngoài Hàng đợi thấy `mr-101` & `0` lỗi Crash |

---

## 4. Tài khoản Mẫu phục vụ Kiểm thử Thủ công (Manual UAT)

| Vai trò                   | Số điện thoại / Email                       | Mật khẩu      | Thông tin phụ trợ                                                           |
| ------------------------- | ------------------------------------------- | ------------- | --------------------------------------------------------------------------- |
| **Bệnh nhân (`PATIENT`)** | `0912345678` _(hoặc `patient@drmayday.vn`)_ | `Patient@123` | Mã OTP khôi phục mật khẩu: `123456`                                         |
| **Bác sĩ (`DOCTOR`)**     | `0988776656` _(hoặc `doctor@drmayday.vn`)_  | `Doctor@123`  | Hồ sơ mẫu chờ nhận: `mr-101`; hồ sơ giả lập xung đột `1010`: `Đặng Bảo Hân` |

Xem thêm danh mục kịch bản UAT chi tiết tại [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md), [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md) và hướng dẫn người dùng cuối tại [`docs/USER_GUIDE.md`](./USER_GUIDE.md).

---

## 5. Xử lý Sự cố Thường gặp (Troubleshooting)

1. **Báo lỗi `SDK location not found` khi build Android**:
   - Chạy `npm run test:e2e:android` một lần để tự sinh `android/local.properties`, hoặc tạo file theo **Bước 2** ở mục 2.
2. **Màn hình đỏ `Unable to load script` hoặc không kết nối được Metro trên máy ảo**:
   - Đảm bảo `npm start` đang chạy ở cổng `8081` và chạy lại lệnh nối cổng USB ảo:
     ```bash
     adb reverse tcp:8081 tcp:8081
     ```
3. **Bấm Đăng nhập xoay 15 giây rồi báo lỗi mạng**:
   - Xảy ra khi bạn đổi `USE_MOCK.auth = false` trong `mockConfig.ts` nhưng chưa bật server `DrMayDayBackend` ở cổng `8080`. Hãy bật Backend hoặc trả `auth: !IS_TEST_RUNTIME` để chạy độc lập.
4. **Jest báo timeout `5000ms` khi chạy lần đầu trên máy nhiều nhân**:
   - Dùng lệnh `npm run test:ci` (`jest --maxWorkers=2 --forceExit`) để tránh nghẽn CPU khi Babel biên dịch lạnh lần đầu.
