# Hướng dẫn Cài đặt & Kiểm thử — `DrMayDayMobile`

Tài liệu này hướng dẫn từng bước để cài đặt **từ đầu trên một máy tính mới hoàn toàn** (Windows / macOS), khởi chạy ứng dụng trên **Android Studio** (hoặc iOS), thực thi đầy đủ **3 tầng kiểm thử tự động** (TypeScript/ESLint, Jest Unit/Integration, và Script E2E Android) cũng như kiểm thử thủ công (UAT).

---

## 1. Cài đặt Công cụ Nền tảng (Cho Máy tính Mới Hoàn toàn)

### 1.1. Bảng công cụ bắt buộc

| Thành phần                 | Phiên bản yêu cầu          | Nguồn tải / Ghi chú                                                                                                                                                                                                        |
| -------------------------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Git**                    | Bản mới nhất               | [git-scm.com](https://git-scm.com/downloads)                                                                                                                                                                               |
| **Node.js**                | `>= 22.11.0`               | [nodejs.org](https://nodejs.org/) (theo `engines.node` trong [`package.json`](../package.json); dự án dùng React `19.3.0`, RN `0.88.1`, TypeScript `6.x`)                                                                  |
| **JDK**                    | JDK `17` – `25` LTS        | [Adoptium Temurin](https://adoptium.net/) (tương thích Gradle `9.4.1` trong [`gradle-wrapper.properties`](../android/gradle/wrapper/gradle-wrapper.properties))                                                            |
| **Android Studio**         | Bản mới nhất               | [developer.android.com/studio](https://developer.android.com/studio)                                                                                                                                                       |
| **iOS** _(chỉ trên macOS)_ | Xcode `26+` (Swift `6.2+`) | Cài Xcode `26+` (bắt buộc cho `@react-native-firebase` v27+ / Firebase 13 SPM) + Ruby Bundler (`>= 2.6.10`, CI dùng `3.3`) + CocoaPods. Không có MacBook? Xem [`docs/IOS_SIDELOAD_TESTING.md`](./IOS_SIDELOAD_TESTING.md). |

### 1.2. Cài đặt các gói Android SDK, NDK & CMake bắt buộc

Dự án dùng React Native `0.88.1` cùng các thư viện biên dịch C++ (`react-native-mmkv`, `react-native-nitro-modules`, `react-native-screens`). Mở **Android Studio → Settings (hoặc More Actions) → SDK Manager**, tick ô **Show Package Details** ở góc dưới phải và cài đúng các gói sau (khớp [`android/build.gradle`](../android/build.gradle)):

1. Tab **SDK Platforms**:
   - **Android SDK Platform `37`** (`compileSdkVersion = 37`)
   - _(Khuyến nghị thêm 1 System Image có **Google APIs** ở API 35–37 để chạy máy ảo)_
2. Tab **SDK Tools**:
   - **Android SDK Build-Tools `37.0.0`**
   - **NDK (Side by side) `27.1.12297006`** _(bắt buộc cho build C++)_
   - **CMake** _(bản mới nhất — bắt buộc cho build C++)_
   - **Android SDK Platform-Tools** _(cung cấp `adb`)_
   - **Android Emulator**

Bấm **Apply → OK** để Android Studio tải và cài đặt toàn bộ gói trên.

### 1.3. Thiết lập Biến môi trường (`ANDROID_HOME`, `JAVA_HOME`, `PATH`)

#### Trên Windows

Mở **Edit the system environment variables → Environment Variables → User variables**, thêm/cập nhật:

- `ANDROID_HOME` = `C:\Users\<TenUser>\AppData\Local\Android\Sdk`
- `JAVA_HOME` = thư mục cài JDK (ví dụ `C:\Program Files\Eclipse Adoptium\jdk-25...`)
- Thêm 2 dòng sau vào biến `Path`:
  - `%ANDROID_HOME%\platform-tools`
  - `%ANDROID_HOME%\emulator`

_(Đóng và mở lại PowerShell / Terminal sau khi lưu)._

#### Trên macOS / Linux

Thêm vào `~/.zshrc` (hoặc `~/.bashrc`), sau đó chạy `source ~/.zshrc`:

```bash
export ANDROID_HOME="$HOME/Library/Android/sdk" # Linux: "$HOME/Android/Sdk"
export PATH="$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools"
```

### 1.4. Tạo Máy ảo Android (AVD) & Bật Ảo hóa CPU

1. Trong **Android Studio**, mở **Device Manager** → bấm **`+` (Create Virtual Device)**.
2. Chọn cấu hình điện thoại (ví dụ **Medium Phone**) → bấm **Next**.
3. Chọn **System Image** có **Google APIs** (API `35`, `36` hoặc `37`, kiến trúc `x86_64` trên Windows/Intel hoặc `arm64-v8a` trên Apple Silicon) → tải về nếu chưa có → bấm **Finish**.
4. _(Chỉ trên Windows)_: Đảm bảo đã bật ảo hóa CPU (**Intel VT-x** / **AMD-V** trong BIOS và tính năng **Windows Hypervisor Platform** trong _Turn Windows features on or off_) để máy ảo khởi động nhanh, không báo lỗi HAXM/WHPX.

### 1.5. Kiểm tra nhanh Môi trường trước khi Clone

Mở cửa sổ Terminal mới và chạy 4 lệnh sau — tất cả phải in ra phiên bản hợp lệ:

```bash
git --version
node -v          # >= v22.11.0
java -version    # JDK 17 - 25
adb version      # Android Debug Bridge
```

---

## 2. Tải Mã nguồn, Cài đặt & Khởi chạy Dự án

### Bước 1: Clone mã nguồn (Lưu ý đường dẫn trên Windows)

> **Quan trọng trên Windows**: Clone dự án vào thư mục **ngắn, không dấu tiếng Việt, không chứa khoảng trắng** (ví dụ `D:\DrMayDayMobile` hoặc `C:\dev\DrMayDayMobile`) để tránh lỗi giới hạn độ dài đường dẫn (`MAX_PATH`) và lỗi Unicode của CMake/Ninja khi biên dịch C++.

```bash
git clone https://github.com/KeyVN/DrMayDayMobile.git
cd DrMayDayMobile
```

### Bước 2: Cài đặt thư viện Node.js

```bash
npm ci
```

_(Lệnh này cài đúng phiên bản từ `package-lock.json` và tự động kích hoạt Husky pre-commit hooks tại `.husky/pre-commit`: chạy Prettier qua `lint-staged` theo `.lintstagedrc` và chạy `npm run typecheck` trước mỗi commit.)_

### Bước 3: Kiểm tra đường dẫn Android SDK (`android/local.properties`)

Khi bạn mở thư mục `android/` trong Android Studio hoặc chạy `npm run test:e2e:android`, tệp `android/local.properties` sẽ được **tự động tạo**. Nếu muốn tạo thủ công:

- **Windows** (`android/local.properties`):
  ```properties
  sdk.dir=C\:\\Users\\<TenUser>\\AppData\\Local\\Android\\Sdk
  ```
- **macOS / Linux** (`android/local.properties`):
  ```properties
  sdk.dir=/Users/<TenUser>/Library/Android/sdk
  ```

### Bước 4: Cấu hình Backend & Chế độ dữ liệu (`USE_MOCK`)

Toàn bộ cấu hình được quản lý tập trung tại [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts):

- **Chế độ Production Railway HTTPS (Mặc định hiện tại — `13/14` module nối API thật):**
  1. `API_BASE_URL` mặc định trỏ thẳng **`PRODUCTION_API_BASE_URL`** (`https://drmaydaybackend-production.up.railway.app`) trên mọi máy ảo và thiết bị thật — **không cần chạy Docker Backend cục bộ**, chỉ cần thiết bị có kết nối Internet.
  2. Trong `USE_MOCK` (**14** cờ), có **13/14** module nối API thật ở runtime: `auth` & `profile` đặt `false`; **11** module khác (`signup`, `notificationSettings`, `media`, `template`, `medicalRecord`, `uas7`, `lesion`, `doctor`, **`doctorClinical`**, `clinical`, `notifications`) đặt `IS_TEST_RUNTIME` (`false` ở app runtime, `true` khi chạy Jest). Chỉ giữ `aiPredict: true` vì dịch vụ AI cổng `8000` chưa triển khai.
- **Chế độ Phát triển cục bộ với Docker Backend (Tùy chọn):**
  1. Trong [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts), đổi tạm `API_BASE_URL = LOCAL_API_BASE_URL` (`http://10.0.2.2:8080` trên Android Emulator, `http://localhost:8080` trên iOS Simulator; nếu chạy trên điện thoại thật qua Wi-Fi LAN thì đổi `DEFAULT_LOCAL_HOST` sang IP LAN của máy tính). Lưu ý HTTP cleartext chỉ bật ở bản `debug` (`android/app/build.gradle`) và hãy hoàn nguyên `API_BASE_URL = PRODUCTION_API_BASE_URL` trước khi chạy `npm test` / commit vì `mockConfig.test.ts` khẳng định URL mặc định là Production.
  2. Khởi chạy `DrMayDayBackend` ở cổng `8080`:
     ```bash
     cd ../DrMayDayBackend
     docker compose up -d --build
     ```
     _(Muốn reset sạch dữ liệu và chạy lại `DatabaseSeeder`: `docker compose down -v && docker compose up -d --build`.)_
- **Chế độ Demo ngoại tuyến không cần Backend (Tùy chọn):**
  Đổi tạm các cờ trong [`src/core/config/mockConfig.ts`](../src/core/config/mockConfig.ts) sang `true` (hoặc `!IS_TEST_RUNTIME` cho `auth` và `profile`).

### Bước 5: Build & Chạy ứng dụng trên Android Studio

> **Lưu ý lần build đầu tiên**: Lần biên dịch Android đầu tiên trên máy mới mất khoảng **5–8 phút** để Gradle tải dependency và biên dịch mã native C++; các lần chạy sau chỉ mất vài giây nhờ cache và Fast Refresh của Metro.

#### Cách A — Chạy từ giao diện Android Studio

1. Mở **Android Studio** → **Open** → chọn thư mục `DrMayDayMobile/android`.
2. Mở **Device Manager** → bấm nút **▶** để bật máy ảo đã tạo.
3. Mở tab **Terminal** tại thư mục gốc `DrMayDayMobile`:
   ```bash
   adb reverse tcp:8081 tcp:8081
   npm start
   ```
4. Bấm nút **▶ Run `'app'`** màu xanh trên thanh công cụ Android Studio.

#### Cách B — Chạy hoàn toàn bằng dòng lệnh

```bash
# Terminal 1: chạy Metro
npm start

# Terminal 2: build & cài lên máy ảo đang mở
npm run android
```

#### Tùy chọn iOS _(chỉ trên macOS, hoặc sideload từ Windows)_

```bash
bundle install
bundle exec pod install --project-directory=ios
npm run ios
```

_(Trên Windows không có MacBook, xem quy trình build unsigned `.ipa` qua GitHub Actions + Sideloadly tại [`docs/IOS_SIDELOAD_TESTING.md`](./IOS_SIDELOAD_TESTING.md).)_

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

- **Phạm vi**: **`86` test suites (`665` tests)**, bao gồm 3 bộ kiểm thử tích hợp luồng chính tại `__tests__/integration/` (`coreFlowsAndBenchmark.test.tsx`, `patientFlow.test.tsx`, `doctorFlow.test.tsx`) và benchmark render Dynamic Form `< 500ms`.
- **Ngưỡng khóa chất lượng (`coverageThreshold` trong `jest.config.js`)**: Tối thiểu `80%` ở cả 4 chỉ số (`statements`, `branches`, `functions`, `lines`) cho `./src/core/` và toàn bộ 9 engine/validator lõi.

### Tầng 3: Kiểm thử E2E Tự động trên Máy ảo Android Studio (`npm run test:e2e:android`)

> **Cảnh báo tương thích hiện tại (Legacy / Mock-mode pre-V3)**: Script [`scripts/e2e-android-emulator.mjs`](../scripts/e2e-android-emulator.mjs) được viết cho **dữ liệu mock toàn phần** (`OTP 123456`, `mr-001`, `mr-101`, SĐT Bác sĩ mock `0988776656`) và **giao diện Bác sĩ pre-V3** (3 tab `Khám bệnh`/`Thông báo`/`Hồ sơ`, mở thẳng `DoctorPendingQueue`). Ở cấu hình mặc định hiện tại (**`13/14` nối Railway + Doctor V3 4 tab `Trang chủ`/`Bệnh nhân`/`Lịch khám`/`Hồ sơ`**), script sẽ **không khớp luồng live/V3**: cần chuyển tạm sang chế độ mock khi chạy `--flow=patient`, và nhánh `--flow=doctor` cần được cập nhật lên luồng V3 (`DoctorHome`, `DoctorPatientsList`, `DoctorPatientRecords`, `DoctorClinicalRecordHub`) trước khi dùng lại cho regression tự động.

#### 3.1. Cơ chế tự động của Script

Khi bạn chạy lệnh, script sẽ **tự động thực hiện từ A–Z**:

1. Tự dò đường dẫn Android SDK trên máy và tạo `android/local.properties` nếu chưa có.
2. Kiểm tra `adb devices`: nếu máy ảo đang tắt, **tự động khởi động máy ảo AVD** trong Android Studio và chờ hệ điều hành Android boot xong.
3. Kiểm tra cổng `8081`: nếu Metro chưa bật, **tự động khởi chạy Metro Bundler** và cấu hình `adb reverse tcp:8081 tcp:8081`.
4. Kiểm tra ứng dụng trên máy ảo: nếu chưa cài, **tự động build `app-debug.apk` (nếu chưa có) → cài đặt lên máy ảo** và tự bấm chấp nhận hộp thoại quyền hệ thống Android.
5. Tự động thao tác, nhập liệu, gạt chế độ Máy bay (Airplane Mode), kiểm tra không có lỗi `ReactNativeJS:E` / `AndroidRuntime:E` qua **26 hạng mục kiểm chứng** của cả 2 vai trò **Bệnh nhân** và **Bác sĩ**.
6. Chụp ảnh màn hình từng bước và xuất báo cáo tổng hợp tại `coverage/e2e-android/report.md`.

#### 3.2. Các lệnh chạy Script E2E

Mở tab **Terminal** trong **Android Studio** (hoặc PowerShell/Terminal ngoài) tại thư mục gốc `DrMayDayMobile` và chạy:

```bash
# Chạy toàn bộ E2E cả Bệnh nhân + Bác sĩ (mặc định)
npm run test:e2e:android

# Chỉ chạy riêng luồng Bệnh nhân (OTP, Form động, UAS7, BodyMap SVG, Deep-link, Airplane Offline)
npm run test:e2e:android -- --flow=patient

# Chỉ chạy riêng luồng Bác sĩ (kịch bản legacy pre-V3)
npm run test:e2e:android -- --flow=doctor

# Giữ Metro tiếp tục chạy sau khi test xong để bạn bấm tay thêm trên máy ảo
npm run test:e2e:android -- --keep-metro

# Chỉ định tên AVD cụ thể và ép cài lại APK mới nhất
npm run test:e2e:android -- --avd=Medium_Phone_API_37.0 --install
```

#### 3.3. Gắn nút bấm 1-Click trong Android Studio _(Tùy chọn)_

1. Vào **File → Settings → Tools → External Tools** → bấm dấu **`+`**.
2. Điền thông tin:
   - **Name**: `DrMayDay E2E Test`
   - **Program**: `npm.cmd` _(Windows)_ hoặc `npm` _(macOS/Linux)_
   - **Arguments**: `run test:e2e:android -- --keep-metro`
   - **Working directory**: đường dẫn thư mục `DrMayDayMobile` (ví dụ `D:\DrMayDayMobile`)
3. Nhấn **OK**. Từ nay chỉ cần chọn **Tools → External Tools → DrMayDay E2E Test** để chạy bộ kiểm thử ngay trong Android Studio.

#### 3.4. Danh mục 26 hạng mục hiện có trong Script E2E (`scripts/e2e-android-emulator.mjs`)

| Mã                            | Vai trò   | Nội dung kiểm chứng trong script hiện tại                                                                                                         |
| ----------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `P1.0 – P1.2`                 | Bệnh nhân | Mở màn Đăng nhập sạch → Quên mật khẩu & đặt lại bằng OTP `123456` → Đăng nhập & kiểm tra đủ 5 tab đáy                                             |
| `P2.1 – P2.3`                 | Bệnh nhân | Phân loại triệu chứng → mở Phiếu khám động 4 tầng → xem Kết quả XN (`IgE 245 IU/mL`) & Đơn thuốc (`Cetirizine 10mg`)                              |
| `P3.1 – P3.2`                 | Bệnh nhân | Chấm điểm `UAS7` (`HSS7`/`ISS7`) → xác nhận chặn tạo trùng ngày (`1010`; app hiện đã có thêm nút sửa điểm đã chấm) → mở Lịch sử & Biểu đồ         |
| `P4.1 – P4.2`                 | Bệnh nhân | Mở Sơ đồ cơ thể SVG (`Mặt trước`/`Mặt sau`) → xem tiến triển ảnh 3 mốc (`Start/Peak/Normal`) & điểm triệu chứng/AI                                |
| `P5.1`                        | Bệnh nhân | Nhấn Thông báo xét nghiệm → nhảy Deep-link mở đúng phiếu `IgE 245 IU/mL`                                                                          |
| `P5.2a – P5.2b`               | Bệnh nhân | Bật **Airplane Mode** → hiện `OfflineBanner` chỉ đọc, khóa xám nút tạo mới, vẫn mở đọc được `mr-001` từ cache **MMKV**                            |
| `P5.3 & P0`                   | Bệnh nhân | Lưu Hồ sơ cá nhân, Đăng xuất về màn Đăng nhập & xác nhận `0` lỗi JS/Native Crash                                                                  |
| `D1.1` _(legacy)_             | Bác sĩ    | Script hiện kiểm tra UI cũ 3 tab (`Khám bệnh`, `Thông báo`, `Hồ sơ`); **UI V3 thực tế** là 4 tab (`Trang chủ`, `Bệnh nhân`, `Lịch khám`, `Hồ sơ`) |
| `D2.1 – D2.4` _(legacy)_      | Bác sĩ    | Lọc năm sinh bệnh nhân (`1985–2000`), mở form `+ Tạo bệnh nhân`, xem tóm tắt (`medrec06`) & tiếp nhận `mr-101` qua `DoctorPendingQueue`           |
| `D3.1 – D3.3` _(legacy)_      | Bác sĩ    | Chỉ định xét nghiệm (`lab01`) → nhập & lưu kết quả `310 IU/mL` → kê đơn thuốc điện tử `Bilastine 20mg` (`rx01`)                                   |
| `D3.4 – D3.5 & D0` _(legacy)_ | Bác sĩ    | Ghi chỉ dẫn y tế & chốt bệnh án qua `DoctorCaseDetail` → tự khóa chỉnh sửa → lọc **Hoàn tất** & `0` lỗi Crash                                     |

---

## 4. Tài khoản Mẫu phục vụ Kiểm thử Thủ công (Manual UAT)

| Vai trò                   | Số điện thoại (Live Backend / `DatabaseSeeder`) | Mật khẩu      | Ghi chú                                                                                                                                              |
| :------------------------ | :---------------------------------------------- | :------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bệnh nhân (`PATIENT`)** | `0912345678`                                    | `Patient@123` | `Nguyễn Văn A` (tự động seed kèm dữ liệu mẫu; ở chế độ mock cũng dùng số này / `patient@drmayday.vn` và OTP `123456`)                                |
| **Bác sĩ (`DOCTOR`)**     | `0987654321` _(mock mode: `0988776656`)_        | `Doctor@123`  | Live seeder: `Bác sĩ Nguyễn Văn B`; Mock (`0988776656` / `doctor@drmayday.vn`): `BS. Nguyễn Văn C` (không gian V3 9 nhóm CSU/CIndU, CLS, kê đơn)     |
| **Quản trị (`ADMIN`)**    | `0900000001`                                    | `Admin@123`   | `Hệ thống Admin` — **chỉ dùng cho API quản trị Backend**; ứng dụng Mobile chủ động từ chối vai trò `ADMIN` tại `authMapper` để tránh điều hướng nhầm |

Xem thêm danh mục kịch bản UAT chi tiết tại [`docs/uat/UAT_PATIENT.md`](./uat/UAT_PATIENT.md), [`docs/uat/UAT_DOCTOR.md`](./uat/UAT_DOCTOR.md) và hướng dẫn người dùng cuối tại [`docs/USER_GUIDE.md`](./USER_GUIDE.md).

---

## 5. Xử lý Sự cố Thường gặp (Troubleshooting)

1. **Lỗi thiếu NDK hoặc CMake khi build Android (`NDK 27.1.12297006 not found` / `CMake was unable to find`)**:
   - Mở **Android Studio → SDK Manager → SDK Tools**, bật **Show Package Details** và cài đúng **NDK `27.1.12297006`** + **CMake** + **Build-Tools `37.0.0`** (mục 1.2).
2. **Lỗi `SDK location not found`**:
   - Chạy `npm run test:e2e:android` một lần để tự sinh `android/local.properties`, hoặc tạo file theo mục 2 (Bước 3).
3. **Lỗi CMake/Ninja đường dẫn dài hoặc ký tự tiếng Việt trên Windows**:
   - Di chuyển thư mục repo ra đường dẫn ngắn không dấu (ví dụ `D:\DrMayDayMobile`), xóa thư mục `android/app/.cxx` và build lại.
4. **Màn hình đỏ `Unable to load script` hoặc mất kết nối Metro trên máy ảo**:
   - Đảm bảo `npm start` đang chạy ở cổng `8081` và chạy lại:
     ```bash
     adb reverse tcp:8081 tcp:8081
     ```
5. **Bấm Đăng nhập xoay 15 giây rồi báo lỗi mạng**:
   - Mặc định **13/14 module** gọi thẳng **Railway HTTPS** (`https://drmaydaybackend-production.up.railway.app`): hãy kiểm tra kết nối Internet của máy ảo/điện thoại hoặc tình trạng cold-start của Railway Backend.
   - Nếu bạn đã đổi `API_BASE_URL = LOCAL_API_BASE_URL`, hãy đảm bảo `DrMayDayBackend` đang chạy ở cổng `8080` (`docker compose up -d --build`) — hoặc đổi tạm `USE_MOCK` sang `true` để chạy demo ngoại tuyến.
6. **Jest báo timeout `5000ms` khi chạy lần đầu trên máy nhiều nhân**:
   - Dùng lệnh `npm run test:ci` (`jest --maxWorkers=2 --forceExit`) để tránh nghẽn CPU khi Babel biên dịch lạnh.
