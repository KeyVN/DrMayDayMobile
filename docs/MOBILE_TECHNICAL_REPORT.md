# BÁO CÁO KỸ THUẬT PHẦN ỨNG DỤNG DI ĐỘNG — `DrMayDayMobile`

- **Môn học / Học phần**: Phát triển Ứng dụng Đa nền tảng (_Cross-Platform Mobile Application Development_)
- **Tên hệ thống / Module**: `DrMayDayMobile` (Ứng dụng di động đa nền tảng & đa vai trò cho hệ thống quản lý khám chữa bệnh và theo dõi bệnh mày đay/da liễu **DrMayDay**)
- **Nền tảng mục tiêu**: Android (`API 24+` / `targetSdk 36`, `compileSdk 37`) và iOS (`iOS 15.1+`) — **tỷ lệ tái sử dụng mã nguồn `99,54%`** (`66.270 / 66.579` LOC)
- **Nền tảng công nghệ**: React Native Community CLI `0.88.1` (New Architecture: JSI + Fabric + TurboModules + Hermes + Nitro Modules) · React `19.3.0` · TypeScript `6.0.3`
- **Mốc mã nguồn đối soát**: Nhánh `main` (commit `e107d69`, đối soát thực tế ngày `2026-12-15`)
- **Môi trường kết nối Backend**: `DrMayDayBackend` (Spring Boot `4.2.0`, Java `25`) triển khai qua Railway HTTPS (`https://drmaydaybackend-production.up.railway.app`) — **`13/14` module** vận hành API thực tế ở runtime

---

## Lời mở đầu & Tóm tắt báo cáo

Trong bối cảnh chuyển đổi số y tế, các bệnh lý da liễu mạn tính như mày đay tự phát (**CSU**) và mày đay cảm ứng (**CIndU**) đòi hỏi một ứng dụng di động vận hành ổn định đồng thời trên cả **Android** và **iOS**, phục vụ hai nhóm người dùng có quy trình nghiệp vụ khác biệt sâu sắc là **Bệnh nhân** (theo dõi triệu chứng hằng ngày tại nhà) và **Bác sĩ da liễu** (khám chuyên sâu tại phòng khám). Nếu phát triển hai ứng dụng Native riêng biệt bằng Kotlin và Swift, chi phí nhân lực, thời gian đồng bộ hợp đồng API và rủi ro lệch nghiệp vụ sẽ tăng gấp đôi.

Báo cáo này trình bày toàn bộ quá trình phân tích, thiết kế kiến trúc, cài đặt và kiểm định ứng dụng **`DrMayDayMobile`** trong khuôn khổ môn học **Phát triển Ứng dụng Đa nền tảng**. Bằng việc lựa chọn **React Native Community CLI `0.88.1`** kích hoạt **New Architecture (JSI, Fabric, TurboModules) + Hermes + Nitro Modules**, nhóm xây dựng thành công một cơ sở mã nguồn TypeScript duy nhất (`188` tệp, `66.270` LOC) đạt **tỷ lệ tái sử dụng mã nguồn `99,54%`**, chỉ cần `8/188` tệp rẽ nhánh theo hệ điều hành (`Platform.*`), đóng gói đầy đủ **46 màn hình**, **12 phân hệ nghiệp vụ**, hệ thống giao diện **Warm Paper & Ink V3**, cơ chế **Hybrid Offline MMKV AES-128** và quy trình **CI/CD đa nền tảng** (Android Gradle Release APK & GitHub Actions `macos-15` Unsigned IPA cài lên iPhone thật qua Sideloadly). Toàn bộ mã nguồn đạt **`0` lỗi TypeScript/ESLint**, **`86/86` test suites (`665/665` tests) PASS**, độ phủ lõi `>= 80%` và benchmark biểu mẫu động 50 câu đạt **`8–17 ms`** (nhanh hơn ngưỡng `< 500 ms` trên 29 lần).

Cấu trúc báo cáo gồm 6 chương: **Chương 1** trình bày bối cảnh, phân tích yêu cầu FR/NFR, so sánh công nghệ đa nền tảng, quy mô mã nguồn và phân công 5 thành viên; **Chương 2** phân tích kiến trúc React Native New Architecture, tỷ lệ tái sử dụng code, kiến trúc phân tầng, 11 hợp đồng API và cây điều hướng đa vai trò; **Chương 3** trình bày hệ thống thiết kế Warm Paper & Ink V3, các thành phần chuyên khoa và tổng hợp 7 kỹ thuật xử lý khác biệt Android ↔ iOS thực tế; **Chương 4** đi sâu vào 4 giải pháp kỹ thuật cốt lõi; **Chương 5** báo cáo kết quả kiểm thử tự động, benchmark hiệu năng và quy trình đóng gói đa nền tảng; **Chương 6** tổng kết kết quả, hạn chế và hướng phát triển tiếp theo, khép lại bằng **Tài liệu tham khảo**.

---

## Mục lục

- [Chương 1. Tổng quan Hệ thống, Phân tích Yêu cầu & Lựa chọn Công nghệ Đa nền tảng](#chương-1-tổng-quan-hệ-thống-phân-tích-yêu-cầu--lựa-chọn-công-nghệ-đa-nền-tảng)
- [Chương 2. Kiến trúc Đa nền tảng, Phân tầng & Điều hướng Đa vai trò](#chương-2-kiến-trúc-đa-nền-tảng-phân-tầng--điều-hướng-đa-vai-trò)
- [Chương 3. Hệ thống Thiết kế Warm Paper & Ink V3, Giao diện Chuyên khoa & Thích ứng Đa nền tảng](#chương-3-hệ-thống-thiết-kế-warm-paper--ink-v3-giao-diện-chuyên-khoa--thích-ứng-đa-nền-tảng)
- [Chương 4. Bốn Giải pháp Kỹ thuật Cốt lõi](#chương-4-bốn-giải-pháp-kỹ-thuật-cốt-lõi)
- [Chương 5. Kiểm thử Tự động, Benchmark Hiệu năng & Quy trình CI/CD Đóng gói Đa nền tảng](#chương-5-kiểm-thử-tự-động-benchmark-hiệu-năng--quy-trình-cicd-đóng-gói-đa-nền-tảng)
- [Chương 6. Kết luận & Hướng phát triển](#chương-6-kết-luận--hướng-phát-triển)
- [Tài liệu tham khảo](#tài-liệu-tham-khảo)

---

## Chương 1. Tổng quan Hệ thống, Phân tích Yêu cầu & Lựa chọn Công nghệ Đa nền tảng

### 1.1. Bối cảnh bài toán và mục tiêu kỹ thuật

Bệnh lý mày đay — đặc biệt là mày đay tự phát mạn tính (**CSU** — _Chronic Spontaneous Urticaria_) và mày đay cảm ứng mạn tính (**CIndU** — _Chronic Inducible Urticaria_) — đòi hỏi quá trình theo dõi liên tục theo chuỗi thời gian giữa hai đối tượng chính: người bệnh tự ghi nhận diễn biến triệu chứng hằng ngày tại nhà (chỉ số hoạt động bệnh 7 ngày **UAS7**, ảnh tiến triển tổn thương da theo mốc) và bác sĩ da liễu khai thác bệnh sử có cấu trúc, đối chiếu nguồn dữ liệu từ hệ thống bệnh viện (**HIS**), đánh giá nghiệm pháp kích thích, chấm các thang điểm **PROMs** (`UCT`, `AECT`, `DLQI`, `CU-Q2oL`), chỉ định cận lâm sàng và kê đơn điều trị bậc thang.

`DrMayDayMobile` được thiết kế như một ứng dụng di động độc lập (ngang hàng với kho mã nguồn `DrMayDayBackend`), đáp ứng năm mục tiêu kỹ thuật cốt lõi được chuẩn hóa qua **6 bản ghi Quyết định Kiến trúc (ADR-0001 đến ADR-0006)**:

1. **Kiểm soát trọn vẹn tầng Native Android/iOS (ADR-0001)**: Sử dụng **React Native Community CLI thuần + TypeScript** (bật New Architecture và Hermes) thay vì luồng quản lý đóng, cho phép tinh chỉnh trực tiếp Gradle `9.4.1`, CocoaPods `use_frameworks: dynamic` (Firebase Apple SDK 13 SPM), `react-native-nitro-modules` (MMKV v4) và bảo mật mạng TLS/ATS.
2. **Phát triển song song bằng Hợp đồng Song chuẩn & Cờ `USE_MOCK` (ADR-0002)**: Tách biệt tầng dữ liệu thông qua **11 tệp Contract** (`src/contracts/`) và **14 cờ `USE_MOCK`** tại `src/core/config/mockConfig.ts`, giúp chuyển đổi liền mạch sang Backend thực tế (hiện **`13/14` module** đã nối Railway HTTPS ở runtime, chỉ còn `aiPredict` chờ triển khai dịch vụ Python AI riêng).
3. **Một ứng dụng duy nhất cho hai vai trò, cô lập tuyệt đối tại tầng gốc (ADR-0003)**: Tái sử dụng toàn bộ lõi xác thực, mạng, lưu trữ và hệ thống giao diện **Warm Paper & Ink V3**, đồng thời tách bạch hoàn toàn cây điều hướng và luồng nghiệp vụ giữa `PATIENT` và `DOCTOR`.
4. **Hiệu năng mượt và khả năng chống mất dữ liệu khi ngoại tuyến (ADR-0004 & ADR-0005)**: Đảm bảo thời gian mở và chuyển bước biểu mẫu động **< 500 ms**, áp dụng **MMKV v4 mã hóa AES-128** cho chế độ đọc ngoại tuyến phía Bệnh nhân và mở rộng **Hybrid Offline Draft Sync** (15 thao tác idempotent) cho không gian khám Bác sĩ V3.
5. **Độ bền vững khi xử lý ảnh y khoa và dịch vụ AI bên thứ ba (ADR-0006)**: Chuẩn hóa pipeline nén ảnh `1920px` JPG, tải lên 2 pha có hàng đợi song song tối đa 3 luồng (timeout `60 s`) và cô lập `AiPredictClient` với ngưỡng timeout cứng `5 s` kèm cơ chế fallback nhập tay không chặn quy trình lưu ảnh.

### 1.2. Phân tích yêu cầu chức năng (FR) và yêu cầu phi chức năng đa nền tảng (NFR)

Từ bộ 37 đầu việc gốc (`Quan_ly_cong_viec_nhom-1.xlsx`), đặc tả `Slide APIs` (SLIDE 1–11) và thiết kế mở rộng Bác sĩ V3, hệ thống chuẩn hóa thành 8 nhóm **Yêu cầu Chức năng (FR)** theo 2 tác nhân và 6 nhóm **Yêu cầu Phi chức năng Đa nền tảng (NFR)** có chỉ số định lượng rõ ràng:

**Bảng 1.1. Tổng hợp Yêu cầu Chức năng (FR) và Yêu cầu Phi chức năng Đa nền tảng (NFR)**

|     Mã     | Nhóm yêu cầu                                   | Đặc tả yêu cầu & Tiêu chí nghiệm thu định lượng                                                                                                                                           |        Tác nhân / Phạm vi         |
| :--------: | :--------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------: |
| **FR-01**  | Xác thực & Hồ sơ đa vai trò                    | Đăng nhập/Đăng ký SĐT & Email, Quên MK/OTP, Đổi MK, cập nhật Hồ sơ (`/person`, `/patient`, `/employee`, `/branches`), cài đặt thông báo 2 chiều, chặn vai trò `ADMIN`                     | Dùng chung (`PATIENT` & `DOCTOR`) |
| **FR-02**  | Khai báo Y tế & Bệnh án động (A2)              | Chọn mẫu phiếu 4 tầng (`Template → Section → Question → Option`), rẽ nhánh nhiều cấp, đính kèm tối đa 10 ảnh, xem lịch sử, kết quả XN & đơn thuốc điện tử                                 |       Bệnh nhân (`PATIENT`)       |
| **FR-03**  | Chấm & Sửa điểm UAS7 (A4)                      | Chấm điểm `HSS7`/`ISS7` hằng ngày, cho phép chọn ngày quá khứ & sửa điểm (`PUT /uas7-scores/:id`), chặn trùng ngày (`1010`), biểu đồ xu hướng 7 ngày                                      |       Bệnh nhân (`PATIENT`)       |
| **FR-04**  | Theo dõi tổn thương 3 cấp & AI (A3)            | Quản lý `Episode → Location (BodyMapSvg 10 vùng) → Photo (start/peak/normal)`, gọi `AI Predict` đếm sẩn phù & `local_auas` có nhập tay dự phòng                                           |       Bệnh nhân (`PATIENT`)       |
| **FR-05**  | Quản lý Bệnh nhân, Lịch khám & Tạo bệnh án hộ  | Trang chủ KPI 4 tab, Lịch khám (`/doctor/schedule`), Tìm/Tạo mới BN, xem lịch sử theo BN (`DoctorPatientRecords`), tạo bệnh án hộ (`allowEditPatientSections`), Hàng đợi Pending          |         Bác sĩ (`DOCTOR`)         |
| **FR-06**  | Khám Lâm sàng Chuyên sâu V3 (9 nhóm)           | Tóm tắt trước khám, đối chiếu nguồn `HIS`/`BN nhập`/`Hệ thống`, Hub tự tạo lượt khám (`MAN` 9 nhóm / `CAP` 8 nhóm), PROMs (`UCT`/`AECT`/`DLQI`/`CU-Q2oL`), cảnh báo đường thở & sinh hiệu |         Bác sĩ (`DOCTOR`)         |
| **FR-07**  | Cận lâm sàng, Kê đơn & Ký chốt 3 bước          | Chỉ định XN, nhập kết quả XN, kê đơn có gợi ý `/medicines` (tối đa 5 thuốc), ký chốt điện tử 3 bước (`POST /medical-records/:id/close`, biên nhận `SIGN-<id>`)                            |         Bác sĩ (`DOCTOR`)         |
| **FR-08**  | Thông báo đẩy FCM & Deep-Link cô lập           | Đăng ký device token (`token01`), nhận thông báo foreground/background, định tuyến sâu đúng màn hình và chặn tuyệt đối chéo vai trò (`CROSS_ROLE_DENIED`)                                 | Dùng chung (`PATIENT` & `DOCTOR`) |
| **NFR-01** | Tái sử dụng mã nguồn đa nền tảng               | Vận hành trên cả **Android (API 24+)** và **iOS (15.1+)** từ 1 cơ sở mã nguồn chung đạt tỷ lệ chia sẻ **`> 95%` LOC**, cô lập chặt các điểm rẽ nhánh OS (`Platform.*`)                    |           Toàn hệ thống           |
| **NFR-02** | Hiệu năng tương tác & Form động                | Mở và chuyển bước phiếu khám động 50 câu **`< 500 ms`** trên luồng JS; đọc cache cấu trúc `Template` đồng bộ tức thì qua MMKV v4                                                          |        Dynamic Form / Core        |
| **NFR-03** | Khả năng sẵn sàng ngoại tuyến (Hybrid Offline) | Đọc lịch sử & mẫu phiếu offline (MMKV mã hóa AES-128, `maxAge 24h`) phía BN; lưu nháp & tự động đồng bộ `15` thao tác idempotent phía Bác sĩ V3                                           |          Storage & Sync           |
| **NFR-04** | Khả năng tiếp cận & Thích ứng màn hình         | Vùng chạm tối thiểu **`48 dp` / nút `52 dp`**, hỗ trợ Safe Area / Edge-to-Edge, chịu phóng đại cỡ chữ hệ thống **`1.3x–1.5x`**, tương phản mực/nền `> 14:1`                               |         Warm Paper V3 UI          |
| **NFR-05** | Bảo mật dữ liệu & Giao vận mạng                | Lưu cặp JWT trong OS Keychain/Keystore (`AFTER_FIRST_UNLOCK`), Silent Refresh `single-flight`, ép HTTPS TLS 1.2+ (cấm cleartext trên Android Release & bật ATS trên iOS)                  |        Security / Network         |
| **NFR-06** | Độ tin cậy Media, AI & Kiểm thử CI             | Nén ảnh `1920px` JPG `0.8`, giới hạn `10 MB`/`10 ảnh`, upload song song 3 luồng (`60 s`), timeout AI cứng `5 s`; `0` lỗi TS/ESLint, coverage lõi **`>= 80%`**                             |          Media / AI / QA          |

### 1.3. So sánh và biện minh lựa chọn công nghệ đa nền tảng (ADR-0001)

Trước khi khởi tạo dự án, nhóm đánh giá 4 hướng tiếp cận phổ biến trong phát triển ứng dụng di động đa nền tảng (`docs/adr/0001-react-native-cli-typescript.md`):

**Bảng 1.2. So sánh các công nghệ phát triển ứng dụng đa nền tảng cho `DrMayDayMobile`**

| Tiêu chí đánh giá                               | React Native CLI `0.88` (Đã chọn)                                                                                                                    | Expo Managed Workflow                                                                        | Flutter (Dart)                                                                    | Native riêng (Kotlin + Swift)                                |
| :---------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------- | :----------------------------------------------------------- |
| **Tỷ lệ dùng chung mã nguồn**                   | Rất cao (**`99,54%`** LOC thực đo trên `DrMayDayMobile`)                                                                                             | Rất cao (`~95–99%`)                                                                          | Rất cao (`~95–99%`)                                                               | Thấp (`0%` ở tầng UI/logic client, phải viết 2 lần)          |
| **Kiến trúc kết xuất & Hiệu năng**              | **New Architecture** (JSI + Fabric + TurboModules + Hermes + Nitro C++): render bằng thành phần Native thật, gọi C++ đồng bộ                         | Tương tự RN nhưng bị ràng buộc chu kỳ SDK của Expo                                           | Engine Skia/Impeller tự vẽ toàn bộ canvas, mượt nhưng không dùng Native UI widget | Hiệu năng tối đa tuyệt đối trên từng HĐH                     |
| **Kiểm soát tầng Native (`android/` & `ios/`)** | **Toàn quyền**: cấu hình thẳng Gradle `9.4.1`, `use_frameworks: dynamic` cho Firebase 13 SPM, Nitro C++, `network_security_config`, linker flags iOS | Hạn chế: phải viết Config Plugin hoặc _eject_ (`prebuild`) khi chạm sâu SPM/Podfile/Keystore | Tốt qua MethodChannel / FFI nhưng cần viết plugin cầu nối khi đụng SDK đặc thù    | Toàn quyền nhưng phải duy trì 2 codebase song song           |
| **Hệ sinh thái & Tái sử dụng kỹ năng**          | Dùng chung **TypeScript**, React `19`, Zod, TanStack Query, Jest — khớp kỹ năng Web/JS của cả 5 thành viên                                           | Hệ sinh thái TS/JS giống RN nhưng phụ thuộc thêm hệ sinh thái EAS/Expo                       | Yêu cầu cả nhóm học ngôn ngữ **Dart** và hệ sinh thái riêng biệt                  | Đòi hỏi đồng thời đội Android (Kotlin) và iOS (Swift) riêng  |
| **Đóng gói & Thử nghiệm iOS không cần MacBook** | **Chủ động 100%**: tự thiết lập GitHub Actions `macos-15` + `ccache` xuất Unsigned `.ipa` cài qua Sideloadly (miễn phí)                              | Phụ thuộc dịch vụ **EAS Build** (giới hạn lượt build miễn phí/tháng)                         | Hỗ trợ CI macOS tương tự nhưng thời gian biên dịch engine lớn                     | Cần máy Mac cục bộ hoặc CI riêng cho từng nhánh              |
| **Đánh giá mức độ phù hợp**                     | **Tối ưu nhất** — cân bằng hoàn hảo giữa tốc độ 5 người, chia sẻ code `99,54%` và toàn quyền Native                                                  | Chưa phù hợp do yêu cầu kiểm soát sâu Firebase 13 SPM, Nitro MMKV & ATS                      | Chưa tối ưu chi phí học tập Dart trong thời hạn đồ án                             | Không khả thi về nguồn lực để hoàn thành 46 màn hình × 2 HĐH |

### 1.4. Thống kê quy mô mã nguồn và bộ công nghệ nền tảng

Số liệu kiểm kê trực tiếp trên mã nguồn nhánh `main` (commit `e107d69`, đối soát `2026-12-15`):

**Bảng 1.3. Tổng hợp quy mô mã nguồn `DrMayDayMobile`**

| Phân vùng mã nguồn                | Số tệp (`.ts`/`.tsx`) | Số dòng mã (LOC) | Thành phần tiêu biểu                                                                                                                                                                                                                  |
| :-------------------------------- | :-------------------: | :--------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **`src/contracts/`**              |        **11**         |        —         | 10 hợp đồng bám `Slide APIs` (`api`, `auth`, `clinical`, `lesion`, `media`, `medicalRecord`, `notification`, `profile`, `template`, `uas7`) + `doctorClinicalV3.contract.ts`                                                          |
| **`src/core/`**                   |        **39**         |        —         | `api` (4), `config` (1), `navigation` (7), `session` (1), `storage` (3), `theme` (2), `ui` (21 tệp giao diện dùng chung V3)                                                                                                           |
| **`src/features/`**               |        **138**        |        —         | **12 module nghiệp vụ**: `doctor-clinical` (30), `doctor` (19), `auth` (13), `medical-record` (13), `lesion` (10), `notifications` (10), `dynamic-form` (9), `media` (8), `profile` (8), `clinical` (7), `uas7` (7), `ai-predict` (4) |
| **Tổng mã nguồn `src/`**          |        **188**        |    **66.270**    | Bao gồm **46 tệp màn hình (`*Screen.tsx`)** và 12 tệp điều hướng (4 lõi + 8 navigator tính năng)                                                                                                                                      |
| **Tổng mã kiểm thử `__tests__/`** |        **86**         |    **30.162**    | **86 test suites**, **665 test cases** (Unit, Component, Integration & Benchmark)                                                                                                                                                     |

**Bảng 1.4. Bộ thư viện lõi trong `package.json` (24 thư viện runtime, 22 thư viện phát triển)**

| Nhóm chức năng                 | Thư viện & Phiên bản (`package.json`)                                                                                                                                                         | Vai trò kiến trúc                                                                                                                   |
| :----------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| **Nền tảng & Runtime**         | `react-native@0.88.1`, `react@19.3.0`, `typescript@^6.0.3`, `@react-native-community/cli@20.2.0`                                                                                              | New Architecture + Hermes Engine; yêu cầu `Node.js >= 22.11.0`                                                                      |
| **Điều hướng (Navigation)**    | `@react-navigation/native@^7.5.2`, `@react-navigation/native-stack@^7.21.1`, `@react-navigation/bottom-tabs@^7.22.0`, `react-native-screens@^4.30.1`, `react-native-safe-area-context@^5.5.2` | Cây điều hướng đa vai trò native-stack, xử lý safe area notch/Dynamic Island                                                        |
| **Dữ liệu, Trạng thái & Mạng** | `@tanstack/react-query@^5.108.3`, `@tanstack/react-query-persist-client@^5.108.3`, `zustand@^5.1.0`, `axios@^1.21.1`                                                                          | Server-state caching `offlineFirst`, session store nhẹ, HTTP client có interceptor                                                  |
| **Biểu mẫu & Xác thực kiểu**   | `zod@^4.6.7`, `react-hook-form@^7.92.0`, `@hookform/resolvers@^7.0.8`                                                                                                                         | Ép kiểu dữ liệu chuỗi tại biên Adapter (Zod coercion) và validate form tĩnh                                                         |
| **Lưu trữ & Bảo mật**          | `react-native-keychain@^11.0.0`, `react-native-mmkv@^4.3.2`, `react-native-nitro-modules@^0.37.2`                                                                                             | Lưu cặp JWT trong OS Keychain/Keystore; lưu cache y tế mã hóa AES-128 trong MMKV v4                                                 |
| **Media, Đồ họa & Push**       | `react-native-image-picker@^8.3.0`, `react-native-compressor@^2.0.6`, `react-native-svg@^15.16.1`, `react-native-gifted-charts@^1.4.83`, `@react-native-firebase/{app,messaging}@^27.2.0`     | Chụp/chọn ảnh (`PHPicker` iOS), nén JPG `1920px`, `BodyMapSvg`, biểu đồ `UAS7`, nhận thông báo đẩy FCM (kèm `noopMessagingAdapter`) |
| **Kiểm thử & Chất lượng**      | `jest@^29.6.3`, `@testing-library/react-native@^14.1.0`, `eslint@^8.19.0`, `prettier@2.8.8`, `husky@^9.1.7`, `lint-staged@^17.6.2`                                                            | Pre-commit format + typecheck tự động; khóa ngưỡng coverage `>= 80%`                                                                |

### 1.5. Phân rã vai trò nghiệp vụ và phạm vi màn hình

Ứng dụng chuẩn hóa mọi biến thể định danh vai trò trả về từ máy chủ (`BAC_SI`/`BACSI`/`DOCTOR`/`role_id=2` $\rightarrow$ `DOCTOR`; `BENH_NHAN`/`BENHNHAN`/`PATIENT`/`role_id=4` $\rightarrow$ `PATIENT`) tại `src/features/auth/api/authMapper.ts` và **chủ động từ chối vai trò ngoài phạm vi Mobile** (như `ADMIN`) để ngăn rò rỉ luồng quản trị. Tổng cộng **46 tệp màn hình (`*Screen.tsx`)** được phân bổ rạch ròi theo ba vùng chức năng:

**Bảng 1.5. Phân rã 46 màn hình theo vai trò và phân hệ nghiệp vụ**

| Nhóm vai trò                       | Phân hệ nghiệp vụ                                    | Số màn hình | Phạm vi nghiệp vụ cốt lõi                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| :--------------------------------- | :--------------------------------------------------- | :---------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Dùng chung (8 màn)**             | `auth` (5), `profile` (2), `notifications` (1)       |    **8**    | Đăng nhập SĐT/Email, Đăng ký chọn vai trò, Quên mật khẩu/OTP, Đổi mật khẩu (kèm `SuccessBanner`), Hồ sơ cá nhân (`/person`, `/patient`, `/employee` + `/branches`), Cài đặt thông báo 2 chiều (`/notification-settings`), Hộp thư thông báo (`NotificationList`)                                                                                                                                                                                                                                                                                                                                                                           |
| **Bệnh nhân — `PATIENT` (12 màn)** | `medical-record` (6), `uas7` (2), `lesion` (4)       |   **12**    | **A2**: Lịch sử bệnh án (6 chip lọc), Phân loại triệu chứng, Tạo/Cập nhật phiếu khám động (`draft`/`pending`), Xem kết quả XN & Đơn thuốc điện tử.<br>**A4**: Chấm & chỉnh sửa điểm `UAS7` (`HSS7`/`ISS7`, chọn ngày quá khứ), Biểu đồ xu hướng 7 ngày.<br>**A3**: Theo dõi tổn thương 3 cấp (`Episode → Location BodyMapSvg → Photo 3 mốc`) & gợi ý `AI Predict`                                                                                                                                                                                                                                                                          |
| **Bác sĩ — `DOCTOR V3` (26 màn)**  | `doctor` (9), `doctor-clinical` (14), `clinical` (3) |   **26**    | Trang chủ KPI & Tác vụ nhanh, Lịch khám (`/doctor/schedule` + trạng thái HIS), Danh sách/Tìm kiếm nâng cao/Tạo mới Bệnh nhân, Hồ sơ theo Bệnh nhân (`DoctorPatientRecords`) & Tạo bệnh án hộ (`DoctorCreateMedicalRecord`), Hàng đợi chờ khám (`DoctorPendingQueue`), Cầu nối `DoctorCaseDetail`.<br>**Không gian lâm sàng V3 (14 màn)**: Tóm tắt trước khám, Nguồn dữ liệu HIS/BN, Hub tự tạo lượt khám (9 nhóm CSU/CIndU `MAN` / 8 nhóm `CAP`), 10 màn bước lâm sàng (`Wheal` → `FollowUp`), Ký xác nhận điện tử 3 bước.<br>**Modal `ClinicalFlow` (3 màn)**: Chỉ định XN, Nhập kết quả XN, Kê đơn đầy đủ (kèm gợi ý thuốc `/medicines`) |

### 1.6. Tổ chức nhóm và phân công công việc

Để hiện thực hóa toàn bộ **37 đầu việc (task) gốc** phía Mobile trong `Quan_ly_cong_viec_nhom-1.xlsx` (6 phân nhóm `A1`–`A4`, `B`, `D`), nhóm cấu trúc bài toán thành **12 hạng mục dọc (`EPIC-01` → `EPIC-12`)** và tổ chức triển khai song song bởi **5 thành viên (`Dev 1` – `Dev 5`)** xuyên suốt **5 đợt phát triển (`Wave 0.0` + `Wave 0` → `Wave 4`)** cùng cổng sửa lỗi **`Wave 4.5`** (chi tiết theo `docs/epic/dispatch/README.md`), bảo đảm mỗi thành viên phụ trách một mạch nghiệp vụ rõ ràng và tách biệt phạm vi tệp trong cùng đợt.

Sau khi hoàn tất 12 EPIC nền tảng, dự án tiếp tục thực hiện đợt **Gap Remediation (Wave 1–3)** và đợt mở rộng **Warm Paper & Ink V3 + Không gian Khám Lâm sàng Bác sĩ V3** gồm **13 đầu việc (`#01` → `#13`)** qua 5 Wave trên nhánh tích hợp `integration/v3-warm-paper-doctor-workspace` (`docs/dispatch/2026-12-10-v3-warm-paper-doctor-workspace/00-INDEX.md`).

**Bảng 1.6. Phân công trách nhiệm và lộ trình 5 Wave của 5 thành viên (`Dev 1` – `Dev 5`)**

| Thành viên | Họ và tên — MSSV       | Mạch nghiệp vụ phụ trách                                                | Phân bổ EPIC theo Wave (`Wave 0` → `Wave 4`)                                                                                                                                                                                                                                                           | Trạng thái |
| :--------- | :--------------------- | :---------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :--------: |
| **Dev 1**  | `[Họ tên SV 1 — MSSV]` | Platform, Navigation, Auth, AI Client, Pending & Firebase Native        | **W0.0–0**: `EPIC-01` Bootstrap & `01a` Navigation/Contracts.<br>**W1**: `EPIC-02` Auth, JWT, Quên MK/OTP.<br>**W2**: `EPIC-09a` Standalone `AiPredictClient` 5s.<br>**W3**: `EPIC-10b1` Doctor Pending Queue.<br>**W4**: `EPIC-12b1` Firebase Native SDK & HTTPS/TLS                                  |  **100%**  |
| **Dev 2**  | `[Họ tên SV 2 — MSSV]` | Network/API, Zod, Media Queue, Dynamic Form & Patient UAT               | **W0**: `EPIC-01b` Axios, Interceptors, Zod, `USE_MOCK`, Contracts.<br>**W1**: `EPIC-04` `MediaUploadQueue` 2 bước.<br>**W2**: `EPIC-05` Dynamic Form Engine 4 tầng `< 500ms`.<br>**W3**: `EPIC-12b0` Integration Wave 1–2 & Benchmark.<br>**W4**: `EPIC-12b2` Integration & UAT Bệnh nhân             |  **100%**  |
| **Dev 3**  | `[Họ tên SV 3 — MSSV]` | Storage/MMKV, Session, UAS7, Notifications, Patient Record & Doctor UAT | **W0**: `EPIC-01c` MMKV Encrypted, Keychain, Session, Contracts.<br>**W1**: `EPIC-07` Chấm điểm UAS7 & Biểu đồ.<br>**W2**: `EPIC-12a` Inbox Thông báo & Deep-link Router.<br>**W3**: `EPIC-06` Bệnh án BN Offline, XN & Đơn thuốc.<br>**W4**: `EPIC-12b3` Integration & UAT Bác sĩ, Cô lập Role        |  **100%**  |
| **Dev 4**  | `[Họ tên SV 4 — MSSV]` | Design System, Profile, Lesion 3 cấp/BodyMap, Wire AI & HDSD            | **W0**: `EPIC-01d` UI Core & Lesion/Clinical Contracts.<br>**W1**: `EPIC-03` Hồ sơ cá nhân & Cấu hình thông báo.<br>**W2**: `EPIC-08` Theo dõi tổn thương 3 cấp & `BodyMapSvg`.<br>**W3**: `EPIC-09b` Nối `AiPredict` vào `LesionPhotoScreen`.<br>**W4**: `EPIC-12b4a` Hướng dẫn Sử dụng & `README.md` |  **100%**  |
| **Dev 5**  | `[Họ tên SV 5 — MSSV]` | Doctor Clinical Core (Bệnh nhân → XN/Kê đơn → Ca khám & Release)        | **W0**: Onboarding môi trường, ADR & `Slide APIs`.<br>**W1**: `EPIC-10a` Tìm kiếm & Tạo mới Bệnh nhân.<br>**W2**: `EPIC-11` Chỉ định/Kết quả XN & Kê đơn thuốc.<br>**W3**: `EPIC-10b2` Chi tiết Ca khám & Chốt/Hủy ca.<br>**W4**: `EPIC-12b4b` Release Report & Checklist `USE_MOCK`                   |  **100%**  |

**Bảng 1.7. Đối chiếu 37 task gốc (`Quan_ly_cong_viec_nhom-1.xlsx`) và 13 đầu việc mở rộng Warm Paper & Ink V3**

| Giai đoạn / Phân nhóm                   |  Quy mô  | Ánh xạ EPIC / Đầu việc thực thi                                                                                                                  | Thành viên / Luồng triển khai                                         | Trạng thái |
| :-------------------------------------- | :------: | :----------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- | :--------: |
| **A1. Xác thực & Tài khoản (BN)**       | 6 tasks  | `EPIC-02` (Auth/JWT/OTP) & `EPIC-03` (Hồ sơ & Cấu hình TB)                                                                                       | Dev 1, Dev 4                                                          |  **100%**  |
| **A2. Khai báo Y tế & Bệnh án (BN)**    | 8 tasks  | `EPIC-04` (Media 10 ảnh), `EPIC-05` (Dynamic Form), `EPIC-06` (Bệnh án/XN/Đơn)                                                                   | Dev 2, Dev 3                                                          |  **100%**  |
| **A3. Tổn thương da & AI (BN)**         | 6 tasks  | `EPIC-08` (Lesion 3 cấp/`BodyMapSvg`), `EPIC-09a/09b` (`AiPredict` 5s)                                                                           | Dev 4, Dev 1                                                          |  **100%**  |
| **A4. Thang điểm UAS7 (BN)**            | 5 tasks  | `EPIC-07` (`HSS7`/`ISS7`, chặn `1010`, biểu đồ) & `EPIC-12a` (Nhắc FCM)                                                                          | Dev 3                                                                 |  **100%**  |
| **B. Ứng dụng Bác sĩ & NVYT**           | 6 tasks  | `EPIC-10a/10b1/10b2` (BN, Pending, Ca khám) & `EPIC-11` (XN & Kê đơn)                                                                            | Dev 5, Dev 1                                                          |  **100%**  |
| **D. Phi chức năng, Test & Tài liệu**   | 6 tasks  | `EPIC-01` (Core/Offline/UI), `EPIC-12b0..12b4b` (FCM, `<500ms`, UAT, Docs) & `Wave 4.5`                                                          | Cả 5 Dev (W0–W4.5)                                                    |  **100%**  |
| **Mở rộng V3 — Wave 1 (`#01`–`#02`)**   | 2 briefs | Nền tảng Warm Paper V3 (`tokens.ts`, `21` UI lõi) & Clinical V3 Data Layer (`13` API + `5` adapters)                                             | 2 luồng song song (UI & Data Layer)                                   |  **100%**  |
| **Mở rộng V3 — Wave 2 (`#03`–`#06`)**   | 4 briefs | Đồng bộ V3 Bệnh nhân (`#03`), Shared Auth/Profile/Notif (`#04`), Doctor Entry (`#05`), Pre-Exam/`PatientStrip`/Hub (`#06`)                       | 4 luồng song song trên nhánh tích hợp V3                              |  **100%**  |
| **Mở rộng V3 — Wave 3 (`#07`–`#11`)**   | 5 briefs | 9 nhóm lâm sàng CSU/CIndU: Sẩn phù/Phù mạch (`#07`), Bệnh sử/Khám (`#08`), CLS/CIndU (`#09`), Chẩn đoán/Điều trị (`#10`), Ảnh/Hẹn/Ký PIN (`#11`) | **5 luồng song song** (`git worktree` tách khóa `clinicalDraftStore`) |  **100%**  |
| **Mở rộng V3 — Wave 4–5 (`#12`–`#13`)** | 2 briefs | Tích hợp 24 route Doctor V3, `deepLinkRouter`, hồi quy toàn app (`#12`) & Review diff tổng lên `main` (`#13`)                                    | Luồng tích hợp & phát hành cuối                                       |  **100%**  |

**Quy chế phối hợp nhóm và kiểm soát xung đột mã nguồn**:

1. **Cổng chuyển đợt (Wave Gate) nghiêm ngặt**: Chỉ cắt nhánh cho Wave `N+1` sau khi toàn bộ PR của Wave `N` đã hợp nhất vào `main` và vượt qua đủ 3 lệnh kiểm định `npm run typecheck`, `npm run lint` và `npm run test:ci`.
2. **Khóa quyền sở hữu tệp (File Ownership Lock) và cấm Barrel chung**: Trong cùng một Wave, mỗi thành viên chỉ chỉnh sửa phạm vi thư mục được giao; không tạo tệp tổng hợp `src/contracts/index.ts` hay `src/features/index.ts`. Ở V3 Wave 3, 5 luồng làm việc trên 5 `git worktree` độc lập và chỉ ghi vào tập khóa phân vùng riêng trong `clinicalDraftStore`.
3. **Tập trung quyền sửa cấu hình nền tảng**: Chỉ `Dev 1` (tại Wave 0.0 và Wave 4 `EPIC-12b1`) điều chỉnh `package.json`, `android/**` và `ios/**` nhằm loại bỏ xung đột dependency và bản build Native.
4. **Tách bạch kiểm thử tích hợp và cổng sửa lỗi (`Wave 4.5`)**: Các nhánh kiểm thử tích hợp (`EPIC-12b0`, `12b2`, `12b3`) không tự sửa mã nguồn `src/**`; mọi lỗi phát hiện được đưa về nhánh `fix/w4.5-*` kèm bài test chống tái phát trước khi chốt phát hành.

---

## Chương 2. Kiến trúc Đa nền tảng, Phân tầng & Điều hướng Đa vai trò

### 2.1. Kiến trúc React Native New Architecture, tỷ lệ tái sử dụng mã nguồn & luồng dữ liệu phân tầng

Ở tầng thực thi đa nền tảng, `DrMayDayMobile` kích hoạt trọn bộ **React Native New Architecture** (`newArchEnabled=true` trên Android, `RCTNewArchEnabled=true` trên iOS) kết hợp **Hermes Engine** (`hermesEnabled=true`) và **Nitro Modules** (`react-native-nitro-modules@0.37.2`):

- **Loại bỏ nút cổ chai JSON Bridge cũ bằng JSI & TurboModules**: Thay vì tuần tự hóa JSON bất đồng bộ qua cầu nối Bridge truyền thống, **JSI (JavaScript Interface)** cho phép JavaScript/Hermes nắm tham chiếu trực tiếp tới đối tượng C++ ở tầng Native. Nhờ đó, **MMKV v4** (qua Nitro Modules) thực hiện đọc/ghi dữ liệu y tế mã hóa AES-128 **đồng bộ tức thì** (dùng thẳng làm `initialData` cho TanStack Query mà không gây nháy màn hình loading).
- **Kết xuất giao diện qua Fabric & Hermes Bytecode**: **Hermes** biên dịch trước mã nguồn JS/TS thành bytecode nhẹ giúp rút ngắn thời gian khởi động lạnh (cold start) và giảm tiêu thụ RAM trên thiết bị tầm trung; **Fabric** đồng bộ hóa cây Shadow Tree bằng C++ cho cả Android và iOS, giúp `DynamicFormWizard` 50 câu hỏi giữ tốc độ dựng giao diện `8–17 ms` (thấp hơn rất nhiều so với ngưỡng `< 500 ms`).

Nhờ đóng gói toàn bộ nghiệp vụ, giao diện và hợp đồng vào tầng TypeScript dùng chung, kết quả đo trực tiếp trên kho mã nguồn cho thấy **mức độ tái sử dụng mã nguồn đa nền tảng đạt `99,54%`**:

**Bảng 2.1. Thống kê tỷ lệ tái sử dụng mã nguồn đa nền tảng thực đo trên `DrMayDayMobile`**

| Phân vùng nền tảng                      | Đường dẫn trong repo          |   Số tệp    | Số dòng mã (LOC) |       Tỷ trọng       | Vai trò thực tế                                                                                                                                                                                      |
| :-------------------------------------- | :---------------------------- | :---------: | :--------------: | :------------------: | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Mã nguồn dùng chung (Android + iOS)** | `src/**/*.ts(x)`              |   **188**   |    **66.270**    |      **99,54%**      | Toàn bộ UI Warm Paper V3, 46 màn hình, 12 feature, 11 contracts, Zustand, TanStack Query, Zod, Media Queue, Offline Draft Sync                                                                       |
| **Tầng Native Android tùy biến**        | `android/app/src/main/`       |    **7**    |     **140**      |      **0,21%**       | `MainActivity.kt`, `MainApplication.kt`, `AndroidManifest.xml`, `network_security_config.xml`, tài nguyên XML giao diện                                                                              |
| **Tầng Native iOS tùy biến**            | `ios/DrMayDayMobile/`         |    **3**    |     **169**      |      **0,25%**       | `AppDelegate.swift` (Firebase guard), `SceneDelegate.swift`, `Info.plist` (ATS, `UIAppFonts`, quyền Camera/Thư viện)                                                                                 |
| **Độ cô lập rẽ nhánh OS trong `src/`**  | Tìm `Platform.*` trong `src/` | **8 / 188** |   **19 dòng**    | **95,7% độc lập OS** | Chỉ 8 tệp (`mockConfig`, `DoctorTabs`, `BottomSheetModal`, `ScreenContainer`, `useKeyboardAvoidance`, `usePostLoginDeviceToken`, `DynamicFormWizard`, `mediaPermissions`) cần phân nhánh Android/iOS |

Bên trong lớp mã nguồn dùng chung `src/`, `DrMayDayMobile` áp dụng mô hình **Feature-First Layered Architecture** kết hợp **Repository Pattern** và **Adapter/Mapper Pattern**, đảm bảo tầng Giao diện (UI) không bao giờ phụ thuộc trực tiếp vào định dạng thô của Backend hay cơ chế lưu trữ phần cứng. Luồng dữ liệu đi qua 5 lớp rõ rệt:

1. **Tầng Giao diện & Điều hướng (`UI / Screens / Navigators`)**: Tiếp nhận tương tác người dùng, hiển thị dữ liệu đã được định kiểu chặt theo hệ thống **Warm Paper & Ink V3** (`21` tệp UI lõi tại `src/core/ui/`). Mọi quyền truy cập theo vai trò đều bị khóa ngay tại `RootNavigator`, `ClinicalNavigator` và `deepLinkRouter`.
2. **Tầng Điều phối, Trạng thái & Dịch vụ Nghiệp vụ (`Hooks / Stores / Queues`)**:
   - **Server State**: `@tanstack/react-query` kết hợp `PersistQueryClientProvider` (`src/core/storage/QueryPersistProvider.tsx`) với chính sách `staleTime = 5 phút`, `gcTime / maxAge = 24 giờ`, `queries.networkMode = 'offlineFirst'` và `mutations.networkMode = 'online'`, đi kèm bộ kiểm tra kết nối chủ động (`HEAD https://clients3.google.com/generate_204` mỗi `2500 ms` và khi `AppState` chuyển `active`).
   - **Session State**: `useSessionStore` (Zustand, `src/core/session/sessionStore.ts`) lưu trạng thái phiên trong RAM (`token`, `refreshToken`, `role`, `user`, `isHydrated`), đồng bộ với Keychain/MMKV và tự động xóa sạch cache y tế khi người dùng đăng xuất hoặc chuyển đổi tài khoản/vai trò.
   - **Background Engines**: `MediaUploadQueue` điều phối nén và tải song song tối đa 3 ảnh; `clinicalDraftSyncEngine` điều phối tự động đồng bộ 15 loại thao tác nháp ngoại tuyến của Bác sĩ V3.
3. **Tầng Hợp đồng & Repository (`src/contracts/`, `features/*/api/*`)**:
   - Mỗi feature sở hữu `Repository` độc lập, tự kiểm tra cờ `isMockEnabled(module)` tại `src/core/config/mockConfig.ts` (`13/14` module nối API thật ở runtime, tự động bật mock khi chạy Jest thông qua `IS_TEST_RUNTIME = Boolean(process.env.JEST_WORKER_ID)`).
   - Toàn bộ payload phản hồi đi qua schema **Zod** kèm bộ ép kiểu `src/core/api/zodCoercion.ts` (`zodStringBoolean`, `zodStringNumber`, `zodOptionalStringNumber`, `zodJsonStringArray`) và các hàm mapper 2 chiều (`authMapper.ts`, `profileMapper.ts`) để hòa giải độ lệch giữa đặc tả `Slide APIs` và `DrMayDayBackend`.
4. **Tầng Giao vận & Lưu trữ Cục bộ (`src/core/api/`, `src/core/storage/`)**:
   - **HTTP chính (`apiClient`)**: Khởi tạo từ Axios (`timeout = 15.000 ms`, riêng upload ảnh ghi đè `60.000 ms`), gắn interceptor đính kèm `Bearer` token, xử lý **Single-Flight Silent Refresh Token** (`src/core/api/interceptors.ts`) và chuẩn hóa **30 mã lỗi `2xxx–8xxx`** của Backend về bộ mã `Slide APIs` (`1002..9998`, `src/core/api/errorCodes.ts`).
   - **HTTP AI độc lập (`aiPredictClient`)**: Khởi tạo một instance Axios hoàn toàn tách biệt (không đi qua JWT interceptor nội bộ), áp dụng timeout cứng `5.000 ms` kết hợp `AbortController`.
   - **Lưu trữ bảo mật 2 tầng**: OS Keychain/Keystore (`keychainTokenStore.ts`) lưu cặp JWT tách biệt hoàn toàn với 2 instance **MMKV v4** (`drmayday-medical-cache` mã hóa AES-128 và `drmayday-preferences` không mã hóa tại `mmkvStorage.ts`).
5. **Hạ tầng Máy chủ & Dịch vụ Ngoài**: Kết nối `DrMayDayBackend` qua Railway HTTPS (TLS 1.2+, cấm cleartext ở bản Release), dịch vụ `AI Predict` (`/predict`), và **Firebase Cloud Messaging** (`firebaseMessagingAdapter.ts` có fallback tự động sang `noopMessagingAdapter` khi thiếu tệp cấu hình native).

![Hình 1: Sơ đồ Kiến trúc phân tầng & Luồng dữ liệu của DrMayDayMobile](./diagrams/01-layered-architecture.png)

_Hình 1. Sơ đồ Kiến trúc phân tầng & Luồng dữ liệu của `DrMayDayMobile` (UI → Hooks → Repository/Zod → Axios/Keychain/MMKV → Backend/AI)._

**Bảng 2.2. Trạng thái tích hợp 14 cờ `USE_MOCK` tại `src/core/config/mockConfig.ts`**

| Nhóm cấu hình cờ              | Danh sách module (`USE_MOCK`)                                                                                                                     | Runtime (Android/iOS) |       Jest CI        | Ghi chú tích hợp                                                                                                                  |
| :---------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------ | :-------------------: | :------------------: | :-------------------------------------------------------------------------------------------------------------------------------- |
| **Luôn `false` (2 cờ)**       | `auth`, `profile`                                                                                                                                 |  API thật (Railway)   | API thật / mock HTTP | Đăng nhập SĐT/Email, Silent Refresh, `/profile/{person,patient,employee}`, `/branches`                                            |
| **`IS_TEST_RUNTIME` (11 cờ)** | `signup`, `notificationSettings`, `media`, `template`, `medicalRecord`, `uas7`, `lesion`, `doctor`, `doctorClinical`, `clinical`, `notifications` |  API thật (Railway)   |     Mock fixture     | Toàn bộ luồng Bệnh nhân A1–A4 và không gian Bác sĩ V3 (9 nhóm CSU/CIndU, PROMs, `/doctor/schedule`, `/medicines`, `/attachments`) |
| **Luôn `true` (1 cờ)**        | `aiPredict`                                                                                                                                       |  Mock + Fallback 5s   |   Mock 5 kịch bản    | Độc lập tại `AI_PREDICT_BASE_URL`, chờ triển khai dịch vụ Python AI riêng                                                         |

**Bảng 2.3. Ánh xạ 11 tệp Hợp đồng dữ liệu (`src/contracts/`) và các nhóm API Backend cốt lõi**

| Tệp Contract (`src/contracts/`) | Nhóm Endpoint Backend đại diện (`Railway HTTPS`)                                                 | Thực thể dữ liệu & Quy tắc kiểm định chính                                                        |
| :------------------------------ | :----------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------ |
| `api.contract.ts`               | Envelope chuẩn mọi REST API                                                                      | Chuẩn hóa `code` (`1000`/`1001` thành công), `message`, `data`, hàm `isApiSuccessCode()`          |
| `auth.contract.ts`              | `/api/v1/auth/{login,signup,refresh,logout,forgot-password,reset-password,change-password}`      | Cặp JWT `access_token` / `refresh_token`, chuẩn hóa role `DOCTOR` / `PATIENT`, chặn `ADMIN`       |
| `profile.contract.ts`           | `/api/v1/profile/{person,patient,employee}`, `/api/v1/branches`, `/api/v1/notification-settings` | Mapper 2 chiều `SLIDE 2` ↔ Backend, thông tin BHYT, cơ sở làm việc, đồng bộ cấu hình push         |
| `template.contract.ts`          | `/api/v1/templates`, `/sections`, `/questions`, `/api/v1/answer-images`                          | Cấu trúc 4 tầng `Template → Section → Question → Option`, Zod coercion chuỗi sang boolean/số      |
| `medicalRecord.contract.ts`     | `/api/v1/medical-records/*` (`medrec01..13`), `/close`                                           | Trạng thái `draft`/`pending`/`in_progress`/`completed`/`cancelled`, giữ-rồi-strip câu hỏi ẩn      |
| `uas7.contract.ts`              | `/api/v1/uas7-scores` (`POST`/`GET`/`PUT /:scoreId`)                                             | Điểm `HSS7` (`0–3`), `ISS7` (`0–3`), tổng 7 ngày (`0–42`), chặn trùng ngày (`1010`)               |
| `lesion.contract.ts`            | `/api/v1/lesion-episodes`, `/lesion-locations`, `/lesion-photos`, `POST /predict`                | Theo dõi 3 cấp `Episode → Location (10 vùng) → Photo (start/peak/normal)`, `AiPredictPort`        |
| `media.contract.ts`             | `POST /api/v1/image-attachments/upload`, `POST /api/v1/attachments`                              | Giới hạn cứng `10 ảnh`, `10 MB`, `MAX_CONCURRENCY=3`, `UPLOAD_TIMEOUT_MS=60.000`, 4 MIME chuẩn    |
| `clinical.contract.ts`          | `/api/v1/lab-requests`, `/result`, `/api/v1/prescriptions`, `/api/v1/medicines`                  | Chỉ định XN nhiều hạng mục, nhập kết quả, kê đơn gợi ý tối đa 5 thuốc, chặn quyền `1009`          |
| `doctorClinicalV3.contract.ts`  | `/api/v1/doctor/schedule`, `/api/v1/exams/*`, `/proms`, `/stimulation-*`, `/attachments`         | 9 nhóm lâm sàng CSU/CIndU (`MAN` / `CAP`), chỉ số `PROMs`, payload 15 thao tác Offline Draft Sync |
| `notification.contract.ts`      | `/api/v1/device-tokens` (`token01`), `/api/v1/notifications/*`                                   | Đăng ký FCM token kèm `device_type` (`android`/`ios`), hộp thư thông báo & metadata `referenceId` |

### 2.2. Cây điều hướng đa vai trò và cơ chế Deep-Link cô lập vai trò

Tại gốc ứng dụng (`App.tsx` $\rightarrow$ `NavigationContainer(ref=navigationRef)` $\rightarrow$ `RootNavigator`), hệ thống thực thi nguyên tắc **cô lập cấu trúc (structural isolation)**: trong cùng một thời điểm, cây điều hướng chỉ mount **duy nhất một** trong ba nhánh theo trạng thái phiên (`sessionStore`):

- **Chưa xác thực (`!token`)** $\rightarrow$ **`AuthStack`** (`AuthNavigator.tsx`, 4 màn: `Login`, `Signup`, `ForgotPassword`, `OtpResetPassword`).
- **Vai trò Bệnh nhân (`role === 'PATIENT'`)** $\rightarrow$ **`PatientTabs`** (`PatientTabs.tsx`, thanh đáy 5 tab có `tabBarHideOnKeyboard: true`):
  1. `HomeRecords` (`PatientRecordNavigator` — 6 màn: `MedicalRecordHistory`, `ClassifyStart`, `CreateMedicalRecord`, `MedicalRecordDetail`, `PatientLabResult`, `PatientPrescription`).
  2. `Uas7Tab` (`Uas7Navigator` — 2 màn: `Uas7DailyScore`, `Uas7History`).
  3. `LesionTab` (`LesionNavigator` — 4 màn: `LesionEpisodeList`, `LesionEpisodeForm`, `LesionLocation`, `LesionPhoto`).
  4. `NotificationsTab` (`NotificationNavigator` — 1 màn: `NotificationList`).
  5. `ProfileTab` (`ProfileNavigator` — 3 màn: `ProfileHome`, `NotificationSettings`, `ChangePassword`).
- **Vai trò Bác sĩ (`role === 'DOCTOR'`)** $\rightarrow$ **`DoctorRootStack`** (`DoctorRootStack.tsx`), gồm hai tầng điều hướng:
  1. **`DoctorTabs`** (`DoctorTabs.tsx`): Sử dụng thanh tab tùy biến **`DoctorV3TabBar`** hiển thị đúng **4 tab** (`Trang chủ`, `Bệnh nhân`, `Lịch khám`, `Hồ sơ`, tự ẩn khi mở bàn phím trên Android), đồng thời giữ `DoctorNotificationsTab` mở từ biểu tượng Chuông trên `DoctorHome` hoặc `DoctorQuickActionsSheet`. Bên trong `DoctorWorkspaceTab` là **`DoctorWorkspaceNavigator`** quản lý **24 route** (bao gồm `DoctorHome`, 6 route quản lý bệnh nhân & tạo bệnh án hộ, `DoctorPendingQueue`, `DoctorSchedule`, cầu nối `DoctorCaseDetail` và **14 màn hình chuyên khoa `doctor-clinical`**).
  2. **`ClinicalFlow`** (`ClinicalNavigator.tsx`, `presentation: 'modal'`): Chứa **15 route** (`LabRequest`, `LabResultEntry`, `Prescription` và 12 màn hình lâm sàng V3 được bọc qua `adaptClinicalScreen`) kèm **lớp chốt chặn vai trò thứ hai** (`if (role !== 'DOCTOR')` trả về màn hình từ chối truy cập).

Mọi điều hướng từ Push Notification (cold-start, background hoặc chạm vào `ForegroundNotificationBanner`) và Hộp thư thông báo đều đi qua **`deepLinkRouter.open()`** (`src/features/notifications/services/deepLinkRouter.ts`). Bộ định tuyến suy diễn vai trò đích từ tiền tố `referenceId` và chặn tuyệt đối truy cập chéo vai trò với mã `CROSS_ROLE_DENIED` (hoặc `UNAUTHENTICATED` khi chưa đăng nhập):

**Bảng 2.4. Ma trận phân tuyến Deep-Link cô lập hai chiều (`deepLinkRouter.ts`)**

| Vai trò phiên | Tiền tố / Loại thông báo hợp lệ         | Đích điều hướng thực tế                                       | Tiền tố bị chặn (`CROSS_ROLE_DENIED`)                                 |
| :------------ | :-------------------------------------- | :------------------------------------------------------------ | :-------------------------------------------------------------------- |
| **`PATIENT`** | `lab_result` / `patient_lab:<id>`       | `PatientTabs → HomeRecords → PatientLabResult`                | `doctor_case:*`, `clinical_lab:*`, `clinical_rx:*`                    |
| **`PATIENT`** | `rx:<id>` / `prescription:<id>`         | `PatientTabs → HomeRecords → PatientPrescription`             | _(nt)_                                                                |
| **`PATIENT`** | `uas7:<date>` / `uas7_history:<id>`     | `PatientTabs → Uas7Tab → Uas7DailyScore / Uas7History`        | _(nt)_                                                                |
| **`PATIENT`** | `appointment` / `<recordId>`            | `PatientTabs → HomeRecords → MedicalRecordDetail / History`   | _(nt)_                                                                |
| **`DOCTOR`**  | `doctor_case:<id>` / `<recordId>`       | `DoctorRootStack → DoctorWorkspaceTab → DoctorPreExamSummary` | `patient_lab:*`, `uas7:*`, `uas7_history:*`, `rx:*`, `prescription:*` |
| **`DOCTOR`**  | `clinical_lab:<id>`                     | `DoctorRootStack → DoctorWorkspaceTab → DoctorLabs`           | _(nt)_                                                                |
| **`DOCTOR`**  | `clinical_rx:<id>`                      | `DoctorRootStack → DoctorWorkspaceTab → DoctorTreatment`      | _(nt)_                                                                |
| **`DOCTOR`**  | `appointment` / `lab_result` (không ID) | `DoctorSchedule` / `DoctorHome`                               | _(nt)_                                                                |

![Hình 2: Sơ đồ Cây điều hướng 2 vai trò và Cơ chế Deep-Link cô lập vai trò](./diagrams/02-multi-role-navigation.png)

_Hình 2. Sơ đồ Cây điều hướng 2 vai trò (`Patient` vs `Doctor V3 Clinical Workspace`) và Cơ chế Deep-Link cô lập vai trò._

---

## Chương 3. Hệ thống Thiết kế Warm Paper & Ink V3, Giao diện Chuyên khoa & Thích ứng Đa nền tảng

### 3.1. Triết lý thẩm mỹ Warm Paper & Ink V3 và kiến trúc `tokens.ts`

Trong bối cảnh ứng dụng y tế phục vụ cả bệnh nhân (thường có triệu chứng ngứa, khó chịu, thao tác một tay hoặc phóng to cỡ chữ hệ thống `1.3x–1.5x`) và bác sĩ khám lâm sàng trong phòng khám có ánh sáng mạnh, `DrMayDayMobile` xây dựng hệ ngôn ngữ thiết kế **Warm Paper & Ink V3** tại `src/core/theme/tokens.ts` (292 dòng) và phân phối qua `ThemeProvider.tsx`. Thay vì nền trắng lạnh chói mắt (`#FFFFFF` toàn màn hình), ứng dụng sử dụng bề mặt giấy ấm (`#FDFCFA`) kết hợp màu mực tối có sắc xanh trầm (`#16211F`, độ tương phản cao trên 14:1) và màu nhấn y tế Teal (`#1F7D86`), mang lại cảm giác đọc hồ sơ bệnh án giấy hiện đại, giảm mỏi mắt khi bác sĩ nhập liệu dài qua 9 nhóm lâm sàng.

**Bảng 3.1. Cấu trúc 7 nhóm Design Tokens tại `src/core/theme/tokens.ts`**

| Nhóm Token                                |      Số lượng / Phạm vi      | Giá trị chuẩn thực tế trong `tokens.ts`                                                                                                                                                                                               | Mục đích thiết kế & Khả năng tiếp cận                                                                      |
| :---------------------------------------- | :--------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------- |
| **1. `colors` — Nền & Mực**               |           15 token           | `background: #FDFCFA`, `surface: #FFFFFF`, `surfaceSubtle: #F3F0EA`, `text: #16211F`, `textSecondary: #2A3734`, `textMuted: #6C7673`, `border: #E6E2DA`                                                                               | Tạo chiều sâu bề mặt rõ ràng mà không lạm dụng đổ bóng nặng                                                |
| **2. `colors` — Nhấn & Ngữ nghĩa**        |           27 token           | `primary: #1F7D86` (`primarySoft: #EAF4F4`, `primaryDark: #17666E`); `danger: #C8402F`; `warning: #A66A00`; `success: #2E7D63`; `info: #416C9B`                                                                                       | Phân biệt trực quan hành động chính, cảnh báo dị ứng/phù mạch thanh quản và trạng thái đồng bộ             |
| **3. `colors` — Nguồn dữ liệu & Độ nặng** |           14 token           | Provenance: `hisBg: #FFF7D9` / `hisText: #7A6415`, `patientSourceBg: #EEF4FB` / `patientSourceText: #315B88`, `systemSourceBg: #EDF8F0` / `systemSourceText: #2F6C52`. Severity `0..3`: `#2E7D63` → `#1F7D86` → `#A66A00` → `#C8402F` | Gắn nhãn nguồn dữ liệu (`HIS`, `BN nhập`, `Hệ thống`) và mã hóa thang điểm `HSS7`/`ISS7` (`0–3`) nhất quán |
| **4. `typography`**                       |     7 bậc cỡ + 5 độ đậm      | Cỡ chữ `12 / 13 / 15 / 16 / 16 / 20 / 24 px` kèm `lineHeight: 17..32`; 5 font **`BeVietnamPro-{Regular,Medium,SemiBold,Bold,ExtraBold}.ttf`** (`assets/fonts/`)                                                                       | Tối ưu hiển thị dấu thanh tiếng Việt rõ ràng ở cả cỡ chữ nhỏ (`12px`) lẫn phóng đại `1.5x`                 |
| **5. `spacing` & `radii`**                | 9 bậc khoảng cách, 11 bo góc | `spacing`: `2, 4, 8, 12, 16, 20, 24, 32, 48 dp`; `radii`: `xs=4`, `sm=10`, `input=13`, `button=15`, `metric=17`, `card=19`, `hero=24`, `pill=999`                                                                                     | Giữ nhịp thị giác đồng nhất giữa thẻ tóm tắt, ô KPI và trường nhập liệu                                    |
| **6. `touchTarget`**                      |         2 chuẩn cứng         | `min: 48 dp`, `button: 52 dp`                                                                                                                                                                                                         | Tuân thủ chuẩn vùng chạm thân thiện người bệnh lớn tuổi và thao tác nhanh trong phòng khám                 |
| **7. `shadows` & `icon`**                 |    4 mức bóng, 3 cỡ icon     | `none / sm / md / cta` (màu bóng mực `#16211F` & Teal `#1F7D86`); icon `16 / 20 / 24 dp`, `strokeWidth: 1.5`                                                                                                                          | Phân tầng nút CTA nổi bật và nét vẽ biểu tượng vector mảnh đồng bộ                                         |

### 3.2. Hệ thống 21 thành phần UI lõi (`src/core/ui/`) và thích ứng nền tảng

Toàn bộ 46 màn hình của cả hai vai trò sử dụng chung thư viện **21 tệp giao diện lõi** tại `src/core/ui/`, nổi bật gồm:

- **Khung & Bố cục**: `ScreenContainer` (tự xử lý SafeArea, cuộn, tích hợp `OfflineBanner`), `WarmCard`, `SectionHeader`, `BottomSheetModal` (kèm `grabber` và nền mờ `scrim`), `useKeyboardAvoidance` (`useKeyboardHeight`, `useAutoScrollFocusedInput`, `KeyboardScrollContext` giúp bàn phím không che ô nhập hoặc nút hành động).
- **Trạng thái & Truy xuất nguồn gốc**: `V3Badges` (`StatusBadge` 9 sắc thái ngữ nghĩa, `SourceBadge` gắn nhãn `HIS` / `BN nhập` / `Hệ thống`, `AvatarBadge`), `V3DataDisplay` (`KeyValueRow`, `MetricTile` 2 biến thể `surface`/`subtle`, `ProgressBar`), `StateView` (`loading`/`empty`/`error` kèm retry), `AlertBox`, `ErrorBanner`, `SuccessBanner`, `OfflineBanner`, `ToastBanner`.
- **Điều khiển nhập liệu chuyên biệt**: `LargeButton` (`minHeight: 52dp`), `FormField`, `FilterChip`, `SegmentedControl`, `AppIcon` (vector SVG nhất quán), và đặc biệt là **`DatePickerField`** (hiển thị định dạng `DD/MM/YYYY`, lưu chuẩn ISO `YYYY-MM-DD`, có nút nhanh `Hôm nay`/`Xóa`/`Đóng`, và hỗ trợ **mở rộng nội tuyến (inline)** bên trong `BottomSheetModal` để tránh lỗi lồng 2 `<Modal>` trên iOS).

![Hình 3: Bảng màu Warm Paper & Ink V3, hệ thống thẻ SourceBadge và các thành phần giao diện chuyên khoa](./report-figures/hinh-03-warm-paper-components.png)

_Hình 3. Bảng màu Warm Paper & Ink V3, hệ thống thẻ `SourceBadge` (`HIS` / `BN nhập` / `Hệ thống`) và các thành phần giao diện chuyên khoa (`BodyMapSvg`, `Uas7ChartCard`, `PatientStrip`, `ClinicalStepNavBar`) chụp trên máy ảo `Medium_Phone_API_37.0`._

### 3.3. Các thành phần giao diện chuyên khoa da liễu — mày đay

Bên cạnh UI lõi, ứng dụng phát triển bộ thành phần chuyên khoa phục vụ đặc thù bệnh học mày đay:

1. **Sơ đồ cơ thể tương tác `BodyMapSvg` (`src/features/lesion/components/BodyMapSvg.tsx`)**: Vẽ hoàn toàn bằng `react-native-svg` cho 2 góc nhìn (`Mặt trước` / `Mặt sau`) phủ **10 vùng giải phẫu** (`Đầu / Mặt`, `Cổ`, `Ngực`, `Bụng`, `Lưng trên`, `Thắt lưng`, `Tay trái`, `Tay phải`, `Chân trái`, `Chân phải`), đồng bộ hai chiều với nhóm `FilterChip` chọn nhanh và gắn đủ `accessibilityLabel` / `accessibilityRole`.
2. **Biểu đồ xu hướng `Uas7ChartCard` (`src/features/uas7/components/Uas7ChartCard.tsx`)**: Hỗ trợ 2 chế độ xem (`Theo ngày 0–6` và `Tổng hợp 7 ngày 0–42`) bằng `react-native-gifted-charts` với cơ chế tự động chuyển sang thanh đồ họa thuần (`FallbackChartBars`) nếu môi trường thiếu native chart, kèm số dạng `tabular-nums` và nhãn phân tầng độ nặng tự động từ `uas7Calculator.ts`.
3. **Không gian Khám Lâm sàng Bác sĩ V3 (`src/features/doctor-clinical/`)**:
   - **`PatientStrip`**: Neo cố định đầu mọi màn hình lâm sàng, hiển thị thông tin bệnh nhân, thời điểm tự lưu (`HH:mm`), bộ đếm thay đổi ngoại tuyến (`pendingOps`) và nút **`Đồng bộ ngay`**.
   - **`ClinicalStepNavBar`**: Thanh bước ngang **11 mốc** (`Tổng quan` → `Sẩn phù` → `Phù mạch` → `Bệnh sử` → `Khám` → `CLS` → `Test CIndU` → `Chẩn đoán` → `Điều trị` → `Ảnh` → `Hẹn & Ký`), tự động ẩn bước `Test CIndU` với hồ sơ mày đay cấp (`CAP` — 8 nhóm) và giữ đủ 9 nhóm với mày đay mạn (`MAN`), đồng thời ẩn/hiện động nhóm `Sẩn phù` (`DoctorWheal`) và `Phù mạch` (`DoctorAngioedema`) theo biểu hiện lâm sàng chọn ở Nhóm 2.
   - **Cảnh báo an toàn lâm sàng tức thì**: Tự động kích hoạt dải cảnh báo đỏ cấp cứu đường thở khi bác sĩ chọn vị trí **Lưỡi** hoặc **Thanh quản** trong `DoctorAngioedemaScreen`; cảnh báo đỏ sinh hiệu bất thường khi sốt `>= 38°C`, tụt huyết áp `< 90/60 mmHg` hoặc `SpO2 < 94%` trong `DoctorPhysicalExamScreen`; phân tách trực quan chỉ số `Anti-TPO` và `IgE kháng TPO` trong `DoctorLabsScreen`; và tích hợp **6 Bottom Sheet chuyên khoa** (`DoctorDrugHistorySheet`, `DoctorDrugOrderSheet` có gợi ý tối đa 5 thuốc từ `/api/v1/medicines`, `DoctorStopMedicationSheet`, `DoctorLabEntrySheet`, `DoctorStimulationTestSheet` cho 7 nhóm CIndU, `DoctorPhotoCaptureSheet`).
   - **Quy trình Ký xác nhận điện tử 3 bước (`DoctorRecordReviewSignScreen`)**: Rà soát tỷ lệ hoàn thành (`N/9` hoặc `N/8`) $\rightarrow$ Nhập mã hành nghề, vẽ chữ ký tay trực tiếp và mã PIN 4 số $\rightarrow$ Gọi `POST /api/v1/medical-records/:id/close`, lưu biên nhận `SIGN-<id>` cục bộ và khóa hồ sơ sang chế độ chỉ xem (`completed`).

![Hình 4a: Giao diện thực tế Không gian Bệnh nhân (A1–A4)](./report-figures/hinh-04a-patient-workspace.png)

_Hình 4a. Giao diện thực tế Không gian Bệnh nhân (A1–A4): Đăng nhập, Lịch sử bệnh án, Phiếu khám động, Chi tiết bệnh án và Đơn thuốc điện tử._

![Hình 4b: Giao diện thực tế Không gian Khám Lâm sàng Bác sĩ V3](./report-figures/hinh-04b-doctor-v3-workspace.png)

_Hình 4b. Giao diện thực tế Không gian Khám Lâm sàng Bác sĩ V3: Trang chủ 4 tab, Lịch khám, Danh sách bệnh nhân, Hub 9 nhóm CSU/CIndU, Cảnh báo phù mạch đường thở và Ký chốt 3 bước._

### 3.4. Tổng hợp 7 kỹ thuật xử lý khác biệt nền tảng Android ↔ iOS thực tế trong dự án

Trong phát triển ứng dụng đa nền tảng bằng React Native, chất lượng trải nghiệm thực tế được quyết định bởi cách xử lý triệt để các khác biệt hành vi ở tầng hệ điều hành mà không làm phân mảnh mã nguồn nghiệp vụ. Toàn bộ khác biệt giữa **Android** và **iOS** trong `DrMayDayMobile` được cô lập vào đúng **8 tệp `Platform.*`** trong `src/` và lớp cấu hình `android/`–`ios/`, tổng hợp theo 7 nhóm kỹ thuật cốt lõi dưới đây:

**Bảng 3.2. Tổng hợp 7 kỹ thuật xử lý khác biệt Android ↔ iOS trong `DrMayDayMobile`**

| Nhóm bài toán đa nền tảng                           | Cơ chế xử lý trên Android (`API 24–37`)                                                                                                                                                                                    | Cơ chế xử lý trên iOS (`iOS 15.1+`)                                                                                                                                                                                                                                                                                                                                      | Tệp mã nguồn đối soát                                                                                                                      |
| :-------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Safe Area, Notch & Edge-to-Edge**              | Bật `edgeToEdgeEnabled=true` trong `gradle.properties`; `ScreenContainer` và `DoctorV3TabBar` tính đệm đáy động từ `useSafeAreaInsets()` tránh đè thanh điều hướng hệ thống                                                | Xử lý tự động vùng tai thỏ/Dynamic Island và Home Indicator qua `SafeAreaProvider` (`react-native-safe-area-context`)                                                                                                                                                                                                                                                    | `android/gradle.properties`, `ScreenContainer.tsx`, `DoctorTabs.tsx`                                                                       |
| **2. Bàn phím & Lồng 2 `<Modal>`**                  | Lắng nghe `keyboardDidShow`/`keyboardDidHide`, cộng đệm đáy `keyboardHeight + spacing.lg`, dùng `keyboardDismissMode="on-drag"` và tự ẩn thanh đáy (`DoctorV3TabBar` trả `null`, `PatientTabs` bật `tabBarHideOnKeyboard`) | Lắng nghe `keyboardWillShow`/`keyboardWillHide` đồng bộ animation, bật `KeyboardAvoidingView behavior="padding"` + `automaticallyAdjustKeyboardInsets` + `keyboardDismissMode="interactive"`; riêng **`DatePickerField` mở rộng nội tuyến (inline)** bên trong `BottomSheetModal` để tránh lỗi treo/rớt khi lồng 2 `<Modal>` trên iOS                                    | `useKeyboardAvoidance.ts`, `ScreenContainer.tsx`, `BottomSheetModal.tsx`, `DynamicFormWizard.tsx`, `DatePickerField.tsx`, `DoctorTabs.tsx` |
| **3. Quyền truy cập & Media (Camera / HEIC / URI)** | Chủ động xin quyền runtime qua `PermissionsAndroid` (`CAMERA`, `READ_MEDIA_IMAGES` / `READ_EXTERNAL_STORAGE`); URI chuẩn `file://` hoặc `content://`                                                                       | Camera mở `presentationStyle: 'fullScreen'` kèm mô tả `NSCameraUsageDescription`; thư viện gọi thẳng **`PHPickerViewController`** (`assetRepresentationMode: 'compatible'`, không hiện popup xin quyền); `normalizeLocalMediaUri()` thêm `file://` cho `/var/mobile/...`; `syncCompressedMediaMetadata()` đổi đuôi/MIME `.heic`/`.heif` sang `.jpg`/`image/jpeg` sau nén | `mediaPermissions.ts`, `MediaPickerStrip.tsx`, `DoctorPhotoCaptureSheet.tsx`, `imageValidator.ts`, `imageCompressor.ts`, `Info.plist`      |
| **4. Lưu trữ bảo mật phần cứng & Cache đồng bộ**    | `react-native-keychain` tự ánh xạ lưu cặp JWT xuống **Android Keystore**; MMKV v4 gọi thẳng C++ qua Nitro Modules (AES-128)                                                                                                | `react-native-keychain` ánh xạ xuống **iOS Keychain** với mức `ACCESSIBLE.AFTER_FIRST_UNLOCK`; dùng chung cùng lớp trừu tượng `keychainTokenStore.ts` và `mmkvStorage.ts` không cần rẽ nhánh                                                                                                                                                                             | `keychainTokenStore.ts`, `mmkvStorage.ts`                                                                                                  |
| **5. Mạng cục bộ, Device Token & TLS/ATS**          | Máy ảo ánh xạ host cục bộ qua **`10.0.2.2`** (`mockConfig.ts`); đăng ký FCM `device_type: 'android'`; bản Release khóa `usesCleartextTraffic="false"` + `network_security_config.xml`                                      | Simulator dùng **`localhost`**; đăng ký FCM `device_type: 'ios'`; khóa **App Transport Security (ATS)** với `NSAllowsArbitraryLoads=false` trong `Info.plist`                                                                                                                                                                                                            | `mockConfig.ts`, `usePostLoginDeviceToken.ts`, `android/app/build.gradle`, `network_security_config.xml`, `Info.plist`                     |
| **6. Liên kết Native, Firebase & Font tiếng Việt**  | Gradle autolinking C++; áp dụng plugin `com.google.gms:google-services:4.4.2` có điều kiện khi tồn tại `google-services.json`; tự nhận 5 font `BeVietnamPro-*.ttf` trong `assets/fonts/`                                   | CocoaPods bắt buộc **`use_frameworks! :linkage => :dynamic`** (Firebase 13 SPM), bật `:ccache_enabled => true`, bổ sung linker flags `-framework MobileCoreServices -framework UniformTypeIdentifiers`, guard trong `AppDelegate.swift` khi thiếu `GoogleService-Info.plist`, khai báo 5 font trong `UIAppFonts`                                                         | `android/app/build.gradle`, `ios/Podfile`, `ios/DrMayDayMobile/AppDelegate.swift`, `Info.plist`                                            |
| **7. Đóng gói & Phân phối kiểm thử**                | Biên dịch cục bộ hoặc CI bằng Gradle `9.4.1` (ký số `keystore.properties` / `DRMAYDAY_UPLOAD_*`) ra tệp **Release APK** cài trực tiếp qua ADB/USB                                                                          | Chạy workflow GitHub Actions **`macos-15` + Xcode `26+`** xuất **Unsigned `.ipa`** (nhúng `main.jsbundle`, hỗ trợ cờ `strip_remote_notification_bg_mode`) để cài lên iPhone thật từ Windows bằng **Sideloadly** mà không cần MacBook                                                                                                                                     | `android/app/build.gradle`, `.github/workflows/ios-unsigned-ipa.yml`, `docs/IOS_SIDELOAD_TESTING.md`                                       |

---

## Chương 4. Bốn Giải pháp Kỹ thuật Cốt lõi

Chương này trình bày chi tiết 4 giải pháp kỹ thuật trọng tâm giải quyết các bài toán khó nhất về hiệu năng biểu mẫu, an toàn phiên đăng nhập, tính sẵn sàng khi mất mạng và độ tin cậy của đường ống ảnh y khoa + AI.

![Hình 5: Sơ đồ tuần tự liên thông luồng Dynamic Form 4 tầng, Upload ảnh 2 pha và Single-Flight Silent Refresh Token](./diagrams/03-dynamic-form-upload-refresh-sequence.png)

_Hình 5. Sơ đồ tuần tự (Sequence Diagram) liên thông luồng Khai báo Dynamic Form 4 tầng, Upload ảnh 2 pha (`img01` → `ansimg01`) và Single-Flight Silent Refresh Token._

### 4.1. Giải pháp 1 — Dynamic Form Engine 4 tầng, Zod Coercion và giữ-rồi-lọc câu hỏi ẩn (ADR-0005)

**Vấn đề kỹ thuật**: Đặc tả `Slide APIs` định nghĩa cấu trúc phiếu khám động **4 tầng** (`Template → Section → Question → Option`) với nhiều trường kiểu boolean/số trả về dưới dạng chuỗi (`"0"`, `"1"`, `"true"`, `"false"`, `"5"`), phân quyền theo `filled_by` (`patient | doctor | patdoc`), hỗ trợ **6 loại câu hỏi** (`text`, `number`, `date`, `radio`, `checkbox`, `image_upload`), rẽ nhánh nhiều cấp (`parent_question_id` + `show_if_answer` + `condition_rules` với 4 toán tử `eq`, `neq`, `in`, `contains`) và cơ chế kích hoạt bắt buộc tải ảnh theo đáp án (`trigger_image_upload`). Nếu render toàn bộ 50 câu hỏi trên một màn hình hoặc xóa ngay câu trả lời con khi chạm nhầm đáp án cha, ứng dụng dễ vượt ngưỡng `< 500 ms` và làm mất công nhập liệu của bệnh nhân.

**Thiết kế triển khai (`src/features/dynamic-form/` — 9 tệp)**:

1. **Ép kiểu tập trung tại biên Adapter (`src/core/api/zodCoercion.ts`, `templateRepository.ts`)**: Toàn bộ phản hồi từ `tmpl02`/`tmpl03`/`sec01`/`ques01` đều đi qua `templateSchema` sử dụng 4 helper `zodStringBoolean`, `zodStringNumber`, `zodOptionalStringNumber`, `zodJsonStringArray` để tầng UI làm việc hoàn toàn trên kiểu nguyên thủy chuẩn TypeScript.
2. **Động cơ rẽ nhánh đệ quy chống vòng lặp (`engine/visibilityEngine.ts`)**: Hàm `isQuestionVisible()` duyệt ngược chuỗi câu hỏi cha (`A → B → C`) và toàn bộ `condition_rules`, mang theo tập `visited: Set<string>` để **chặn đệ quy vô hạn (cycle protection)** nếu dữ liệu cấu hình mẫu phiếu trên server có lỗi tham chiếu vòng. Hàm `filterSectionsByRole()` và `isSectionReadOnlyForRole()` phân quyền chuẩn xác (kèm cờ `allowEditPatientSections` cho màn hình `DoctorCreateMedicalRecordScreen` khi bác sĩ tạo và điền thay bệnh án hộ người bệnh).
3. **Chiến lược "Giữ tạm khi ẩn — Lọc sạch khi nộp" (`engine/answerReducer.ts`, `engine/formValidator.ts`)**: Quản lý trạng thái bằng `useReducer` thuần (không chịu overhead đăng ký hàng chục field của `react-hook-form`). Khi đáp án cha đổi làm ẩn câu hỏi con, dữ liệu câu hỏi con vẫn được giữ trong `state.answers` để phục hồi ngay nếu người dùng chạm lại; chỉ khi nhấn nộp, `validateForm()` kiểm tra các câu đang hiển thị (`1002` bắt buộc/thiếu ảnh kích hoạt, `1004` sai số hoặc ngày ISO `YYYY-MM-DD`, `1008` vượt `max_images`) rồi `stripHiddenAnswers()` cắt bỏ hoàn toàn các câu trả lời thuộc nhánh ẩn trước khi gửi `medrec03`/`medrec10`.
4. **Tối ưu render `< 500 ms` (`DynamicFormWizard.tsx`, `QuestionItem.tsx`, `useTemplateCache.ts`)**: Phân trang theo từng `Section` (chỉ mount duy nhất 1 section tại một thời điểm), bọc `React.memo(QuestionItem)`, khử chuỗi gợi ý thừa bằng `sanitizeExampleHint()`, chống xung đột đồng bộ ảnh câu trả lời bằng chuỗi Promise tuần tự `syncRef`, và đọc `Template` đồng bộ từ kho MMKV làm `initialData` cho TanStack Query.
5. **Ranh giới áp dụng rõ ràng**: `DynamicFormWizard` phục vụ đúng 4 màn hình (`CreateMedicalRecordScreen`, `MedicalRecordDetailScreen`, `DoctorCreateMedicalRecordScreen` và cầu nối legacy `DoctorCaseDetailScreen`), trong khi không gian khám chuyên sâu Bác sĩ V3 (`14` màn hình `doctor-clinical`) sử dụng **Structured Clinical Forms** có kiểu tĩnh để tương tác sâu với các bảng chuyên khoa và hỗ trợ Offline Draft Sync.

### 4.2. Giải pháp 2 — Bảo mật Keychain kép, Single-Flight Silent Refresh Token & Chuẩn hóa 30 mã lỗi (ADR-0002 & ADR-0003)

**Vấn đề kỹ thuật**: Khi nhiều truy vấn React Query chạy song song cùng lúc gặp `access_token` hết hạn (`HTTP 401` hoặc mã `3001`/`3002`/`3003`/`9998`), nếu mỗi request tự gọi `/api/v1/auth/refresh` sẽ gây race condition xoay vòng `refresh_token` làm hỏng phiên hợp lệ; ngược lại, nếu mọi phản hồi `HTTP 401` đều xóa phiên thì các lỗi sai mật khẩu/OTP (`3008`/`3021`) sẽ gây đăng xuất nhầm.

**Thiết kế triển khai (`keychainTokenStore.ts`, `interceptors.ts`, `errorCodes.ts`, `sessionStore.ts`)**:

1. **Tách biệt lưu trữ khóa bảo mật (`keychainTokenStore.ts`)**: Cả hai token được lưu trong hai mục độc lập của OS Keychain (iOS) / Android Keystore với mức truy cập `Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK`:
   - Access Token: service `drmayday.auth.token` (username `drmayday-jwt`).
   - Refresh Token: service `drmayday.auth.refresh_token` (username `drmayday-refresh-jwt`).
   - Tuyệt đối không ghi JWT vào MMKV hay AsyncStorage; toàn bộ siêu dữ liệu phiên (`drmayday-session-meta`) chỉ chứa `role` và `user` tóm tắt trong kho MMKV mã hóa.
2. **Cơ chế Single-Flight Silent Refresh Token (`src/core/api/interceptors.ts`)**:
   - Bộ lọc `canAttemptSilentRefresh()` loại trừ các endpoint vòng đời xác thực (`/auth/login`, `/auth/signup`, `/auth/refresh`, `/auth/logout`), các request đã gắn cờ `_retry` hoặc `_skipAuthRefresh`, và các mã lỗi xác thực không phải hết phiên `NON_SESSION_401_RAW_CODES = {'3008', '3021'}` (được `errorCodes.ts` ép `isAuthExpired: false` và ánh xạ sang `1004`).
   - Khi nhận `401`/`9998` hợp lệ và trong Keychain còn `refreshToken`, hàm `executeSingleFlightRefresh()` kiểm tra xem token hiện tại trong `sessionStore` đã mới hơn `Bearer` token của request cũ chưa; nếu chưa, mọi request song song cùng chờ trên **một lời hứa duy nhất (`refreshPromise`)** gọi `POST /api/v1/auth/refresh`, xoay vòng đồng bộ cả `access_token` và `refresh_token` qua `updateSessionTokens()`, rồi tự động gắn `Bearer` mới và gửi lại request gốc (`_retry = true`).
   - Nếu không có `refresh_token` hoặc chính lệnh refresh thất bại, hệ thống mới kích hoạt `clearSessionAndSensitiveCache()` để xóa sạch cả 2 mục Keychain, xóa trắng kho MMKV y tế mã hóa (`drmayday-medical-cache`), xóa `queryClient` và đẩy người dùng về `AuthStack`.
3. **Chuẩn hóa mã lỗi toàn hệ thống (`src/core/api/errorCodes.ts`)**: Ánh xạ đầy đủ **30 mã lỗi nghiệp vụ `2xxx–8xxx`** của `DrMayDayBackend` cùng 12 HTTP Status code về bộ **12 mã chuẩn `Slide APIs`** (`1002`, `1003`, `1004`, `1006`, `1008`, `1009`, `1010`, `9992`, `9994`, `9995`, `9996`, `9998`) và 3 mã tầng mạng (`NETWORK_ERROR`, `TIMEOUT`, `UNKNOWN`), đồng thời coi cả `1000` và `1001` là mã thành công (`isApiSuccessCode`).

### 4.3. Giải pháp 3 — Kiến trúc Lưu trữ 2 Kho MMKV & Mô hình Hybrid Offline Draft Sync (ADR-0004 Amended)

**Vấn đề kỹ thuật**: Lưu trữ dữ liệu y tế ngoại tuyến đòi hỏi cân bằng giữa hai yêu cầu đối lập: (a) phía Bệnh nhân cần đọc tức thì cấu trúc `Template` và lịch sử bệnh án khi mất mạng nhưng phải **khóa ghi** để ngăn xung đột nghiệp vụ (chấm trùng ngày `UAS7` mã `1010`, upload ảnh hỏng, dữ liệu sai lệch); (b) phía Bác sĩ khám chuyên sâu 9 nhóm CSU/CIndU cần bảo vệ công sức nhập liệu dài khi Wi-Fi bệnh viện chập chờn.

**Thiết kế triển khai (`mmkvStorage.ts`, `QueryPersistProvider.tsx`, `clinicalDraftStore.ts`, `clinicalDraftSyncEngine.ts`)**:

**Bảng 4.1. Kiến trúc phân vùng lưu trữ cục bộ trên thiết bị**

| Kho lưu trữ                              | Định danh / Cơ chế bảo vệ                                       | Dữ liệu lưu trữ                                                                                                                                                                                  | Vòng đời khi đăng xuất / đổi tài khoản                                |
| :--------------------------------------- | :-------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------- |
| **OS Keychain / Keystore**               | `drmayday.auth.{token, refresh_token}` (`AFTER_FIRST_UNLOCK`)   | Cặp JWT Access & Refresh Token                                                                                                                                                                   | **Xóa ngay lập tức** (`clearToken` + `clearRefreshToken`)             |
| **MMKV Kho 1 (Y tế nhạy cảm)**           | `drmayday-medical-cache` (**Mã hóa AES-128** qua Nitro Modules) | React Query Persister (`24h`), `drmayday-session-meta`, cache trực tiếp `Template` & Bệnh án, toàn bộ bản nháp/hàng đợi lâm sàng Bác sĩ V3 (`doctor_clinical_v3:draft:*`, `proms`, biên nhận ký) | **Xóa trắng toàn bộ** (`clearMedicalCache()` + `queryClient.clear()`) |
| **MMKV Kho 2 (Tùy chọn không nhạy cảm)** | `drmayday-preferences` (Không mã hóa)                           | Cache cấu hình thông báo cục bộ `drmayday-user-notification-settings`                                                                                                                            | **Giữ lại** qua các phiên đăng nhập                                   |

- **Ranh giới Hybrid Offline**:
  - _Bắt buộc trực tuyến (Read-Only khi offline)_: Toàn bộ thao tác ghi của Bệnh nhân (tạo/cập nhật bệnh án, chấm/sửa UAS7, thêm/sửa Lesion, upload ảnh, đổi cấu hình thông báo) và các tác vụ chốt trạng thái của Bác sĩ (tạo BN, tạo bệnh án hộ, `claim` ca, tải ảnh mới, chỉ định XN, kê đơn mới, và **ký chốt `completed`**).
  - _Cho phép Nháp cục bộ & Tự đồng bộ (`clinicalDraftSyncEngine.ts`)_: Trên 9 nhóm lâm sàng Bác sĩ V3, mọi cập nhật khi mất mạng (hoặc lỗi mạng tạm thời) được `clinicalDraftStore.ts` lưu vào `drmayday-medical-cache` và xếp hàng `pendingOps` **chống trùng theo `opKey`** cho **15 loại thao tác upsert/idempotent**: `update_exam`, `update_record_admin`, `upsert_chronic_diagnosis`, `upsert_acute_diagnosis`, `upsert_chronic_findings`, `upsert_acute_findings`, `add_vital_signs`, `upsert_self_history`, `upsert_allergy_context`, `upsert_previous_episodes`, `upsert_infection_status`, `upsert_lab_results`, `upsert_stimulation_session`, `create_stimulation_results`, `upsert_proms`.
  - Khi bộ dò kết nối `2500 ms` phát hiện mạng chuyển từ `offline → online` (hoặc bác sĩ nhấn **`Đồng bộ ngay`** trên `PatientStrip`), `syncClinicalDraft()` chạy theo cơ chế **single-flight theo từng `medicalRecordId`** (tự giải quyết/tạo `examId` nếu chưa có), tự dừng sớm nếu gặp lỗi phân quyền/khóa hồ sơ (`1009`/`1010`), và tự động làm mới toàn bộ React Query cache liên quan sau khi đồng bộ thành công.

![Hình 6: Minh họa cơ chế Hybrid Offline (ADR-0004) trên hai vai trò Bệnh nhân và Bác sĩ V3](./report-figures/hinh-06-hybrid-offline-adr0004.png)

_Hình 6. Minh họa cơ chế Hybrid Offline (ADR-0004): `OfflineBanner` chỉ đọc phía Bệnh nhân và thanh `PatientStrip` hiển thị đếm `pendingOps` kèm nút `Đồng bộ ngay` phía Bác sĩ V3._

### 4.4. Giải pháp 4 — Đường ống Upload ảnh 2 Pha, Bản vá iOS Media & `AiPredictClient` Fallback 5 giây (ADR-0006)

**Vấn đề kỹ thuật**: Ảnh chụp da liễu trên smartphone hiện đại thường đạt `4–12 MB`, trên iOS lại thường có định dạng **HEIC/HEIF**, MIME không chuẩn (`image/jpg`, `image/heif`), hoặc đường dẫn POSIX trần thiếu `file://`. Gửi đồng thời nhiều ảnh gốc dễ gây timeout và bị Backend từ chối do lệch magic-byte sau khi nén; đồng thời, dịch vụ AI đếm sẩn phù là dịch vụ rời có thể chậm hoặc bảo trì, tuyệt đối không được làm tắc quy trình lưu ảnh tổn thương của người bệnh.

**Thiết kế triển khai (`src/features/media/` & `src/features/ai-predict/`)**:

1. **Kiểm tra, Nén và Đồng bộ siêu dữ liệu đa nền tảng (`imageValidator.ts`, `imageCompressor.ts`, `mediaPermissions.ts`)**:
   - Kiểm tra biên trước khi đưa vào hàng đợi theo đúng mã lỗi chuẩn `Slide APIs`: sai định dạng/tệp rỗng $\rightarrow$ **`1003`** (chấp nhận 4 MIME chính `image/jpeg`, `image/png`, `image/webp`, `image/heic` và tự chuẩn hóa 5 biến thể iOS `image/jpg`, `image/pjpeg`, `image/heif`, `image/heic-sequence`, `image/heif-sequence`), vượt quá `10 MB` $\rightarrow$ **`1006`**, vượt quá `10 ảnh/lần` (hoặc `max_images` câu hỏi) $\rightarrow$ **`1008`**.
   - Nén cục bộ bằng `react-native-compressor` (`compressionMethod: 'auto'`, `output: 'jpg'`, `maxWidth: 1920`, `maxHeight: 1920`, `quality: 0.8`, tự fallback về tệp gốc nếu bộ nén native gặp ảnh ngoại lệ).
   - **Bản vá tương thích iOS**: Hàm `normalizeLocalMediaUri()` tự thêm tiền tố `file://` cho đường dẫn `/var/mobile/...`; hàm `syncCompressedMediaMetadata()` tự động cập nhật phần mở rộng tên tệp và MIME về `.jpg` / `image/jpeg` khớp đúng byte thực tế sau khi nén HEIC/PNG; riêng thư viện ảnh trên iOS gọi thẳng `PHPickerViewController` (`assetRepresentationMode: 'compatible'`, không chèn `Alert` trung gian gây rớt modal), còn camera mở `presentationStyle: 'fullScreen'`.
2. **Hàng đợi Upload 2 Pha song song 3 luồng (`mediaUploadQueue.ts`, `mediaRepository.ts`)**:
   - Quản lý máy trạng thái riêng cho từng ảnh (`pending → uploading → uploaded | failed`) kèm `progress (0–100%)` và retry độc lập từng ảnh lỗi (`retryFailedItem` / `retryAllFailed`) mà không tải lại các ảnh đã thành công.
   - **Pha 1 (`img01`)**: `MediaUploadQueue` giới hạn tối đa **`MAX_CONCURRENCY = 3`** luồng `multipart/form-data` song song tới `POST /api/v1/image-attachments/upload` (`UPLOAD_TIMEOUT_MS = 60.000 ms`) để lấy `attachment_id` và `file_url`.
   - **Pha 2**: Liên kết `attachment_id` vào câu trả lời biểu mẫu động (`ansimg01` — `POST /api/v1/answer-images`, đồng bộ tuần tự qua `syncRef`) hoặc bản ghi tổn thương 3 mốc (`lphoto01` — `POST /api/v1/lesion-photos`).
   - _Nhánh 1 pha của Bác sĩ V3_: `DoctorPhotoCaptureSheet` tái sử dụng toàn bộ pipeline xin quyền, validate, nén và đồng bộ MIME, sau đó tải 1 bước trực tiếp lên `POST /api/v1/attachments` (timeout `60 s`) kèm `record_id`, `purpose_category`, `file_description`.
3. **Cô lập `AiPredictClient` & Fallback cứng sau 5 giây (`aiPredictClient.ts`, `useAiPredict.ts`)**:
   - Tách riêng khỏi `apiClient` (không gửi JWT nội bộ, chỉ gửi trường `image` và tùy chọn `X-API-Key` tới `POST /predict`), cưỡng bức giới hạn thời gian bằng cả Axios `timeout = 5000 ms` lẫn **`AbortController` + `setTimeout(5000)`**.
   - Validate chặt phản hồi bằng `aiPredictResultSchema` (`hives_count >= 0`, `local_auas >= 0`, `annotated_url?`) và quản lý trạng thái tại `useAiPredict` (`idle | predicting | success | fallback_timeout | fallback_error`) kèm biến đếm chống race `requestSeqRef`.
   - Khi dịch vụ AI quá hạn (`> 5 s`) hoặc lỗi mạng/HTTP/payload, giao diện hiển thị thông báo nhẹ nhàng và mở ngay chế độ nhập thủ công (`setManualOverride`) cho cả `hives_count` và `local_auas` (hoặc để trống), đảm bảo bệnh nhân vẫn lưu bản ghi tổn thương bình thường.

![Hình 7: Minh họa luồng chụp/chọn ảnh và Fallback 5 giây của AiPredictClient trên LesionPhotoScreen](./report-figures/hinh-07-lesion-photo-ai-fallback-5s.png)

_Hình 7. Minh họa luồng chụp/chọn ảnh và trạng thái Fallback sau 5 giây của `AiPredictClient` trên `LesionPhotoScreen` cho phép tự nhập `hives_count` & `local_auas` không chặn lưu ảnh._

---

## Chương 5. Kiểm thử Tự động, Benchmark Hiệu năng & Quy trình CI/CD Đóng gói Đa nền tảng

### 5.1. Chiến lược kiểm thử tự động 3 tầng và kết quả thực đo

Dự án áp dụng kỷ luật kiểm thử đa tầng khép kín ngay từ giai đoạn phát triển (kết hợp Husky pre-commit hook `.husky/pre-commit` chạy `lint-staged` Prettier + `npm run typecheck` trước mọi commit) cho tới bộ kiểm thử tự động toàn diện chạy thực tế trên nhánh `main` (đối soát `2026-12-13`):

**Bảng 5.1. Tổng hợp kết quả chạy cổng chất lượng tự động (`main`, commit `e107d69`)**

| Cổng kiểm tra                    | Lệnh thực thi                                                                |                      Kết quả thực đo                      | Ghi chú kỹ thuật                                                                                 |
| :------------------------------- | :--------------------------------------------------------------------------- | :-------------------------------------------------------: | :----------------------------------------------------------------------------------------------- |
| **Tầng 1a — Kiểm tra kiểu tĩnh** | `npm run typecheck` (`tsc --noEmit`)                                         |              **PASS** (`0` errors, `~9.9 s`)              | Toàn bộ 188 tệp nguồn + 86 tệp test đạt strict TypeScript `6.0.3`                                |
| **Tầng 1b — Quy chuẩn mã nguồn** | `npm run lint` (`eslint .`)                                                  |       **PASS** (`0` errors, `1` warning, `~12.1 s`)       | Duy nhất 1 cảnh báo `no-void` không chặn build tại `App.tsx:22:5`                                |
| **Tầng 2a — Toàn bộ Jest Suite** | `npm run test:ci` (`jest --maxWorkers=2 --forceExit`)                        |   **PASS — `86/86` suites, `665/665` tests** (`28.9 s`)   | Bao phủ toàn bộ `core`, 12 `features` và 3 bộ `integration`                                      |
| **Tầng 2b — Độ phủ mã nguồn**    | `npm run test:ci -- --coverage` _(mốc `2026-12-13`)_                         |     **PASS — `100%` đạt `coverageThreshold >= 80%`**      | Tổng thể `All files`: **83.66%** Stmts · **73.38%** Branch · **86.12%** Funcs · **83.83%** Lines |
| **Đối chiếu Backend**            | `.\mvnw.cmd -B test` _(đối chiếu `surefire-reports` trên `DrMayDayBackend`)_ | **BUILD SUCCESS** (`405` suites, `1.289` tests, `0` fail) | Đồng bộ hợp đồng 13/14 module trên Railway HTTPS (`93` tệp `*Test.java`)                         |

**Bảng 5.2. Bảng độ phủ mã nguồn thực đo cho tầng lõi và 9 Pure Engines/Validators (khóa ngưỡng `>= 80%` trong `jest.config.js`)**

| Module / Tệp lõi được khóa ngưỡng                                         |  % Stmts   |  % Branch  |  % Funcs   |  % Lines   | Ngưỡng `>= 80%` |
| :------------------------------------------------------------------------ | :--------: | :--------: | :--------: | :--------: | :-------------: |
| `src/core/api` (`apiClient`, `errorCodes`, `interceptors`, `zodCoercion`) | **94.81**  | **85.87**  | **100.00** | **94.79**  |       Đạt       |
| `src/core/navigation` (7 tệp)                                             | **98.64**  | **90.19**  | **100.00** | **98.59**  |       Đạt       |
| `src/core/session/sessionStore.ts`                                        | **83.60**  | **84.44**  | **100.00** | **83.33**  |       Đạt       |
| `src/core/theme` (`ThemeProvider`, `tokens`)                              | **100.00** | **100.00** | **100.00** | **100.00** |       Đạt       |
| `src/core/ui` (21 tệp UI lõi V3)                                          | **89.30**  | **86.88**  | **84.74**  | **90.63**  |       Đạt       |
| `src/features/ai-predict/api/aiPredictClient.ts`                          | **100.00** | **96.15**  | **100.00** | **100.00** |       Đạt       |
| `src/features/dynamic-form/engine/visibilityEngine.ts`                    | **97.59**  | **93.42**  | **100.00** | **97.40**  |       Đạt       |
| `src/features/dynamic-form/engine/answerReducer.ts`                       | **100.00** | **95.00**  | **100.00** | **100.00** |       Đạt       |
| `src/features/dynamic-form/engine/formValidator.ts`                       | **100.00** | **96.29**  | **100.00** | **100.00** |       Đạt       |
| `src/features/notifications/services/deepLinkRouter.ts`                   | **97.14**  | **94.93**  | **100.00** | **97.05**  |       Đạt       |
| `src/features/lesion/utils/lesionValidator.ts`                            | **99.26**  | **98.38**  | **100.00** | **99.26**  |       Đạt       |
| `src/features/clinical/utils/clinicalValidators.ts`                       | **98.43**  | **89.83**  | **100.00** | **98.43**  |       Đạt       |
| `src/features/media/services/mediaUploadQueue.ts`                         | **100.00** | **88.09**  | **100.00** | **100.00** |       Đạt       |
| `src/features/uas7/utils/uas7Calculator.ts`                               | **100.00** | **93.75**  | **100.00** | **100.00** |       Đạt       |

**Phạm vi 3 bộ Kiểm thử Tích hợp (Integration Suites — `19/19` kịch bản PASS)**:

- `coreFlowsAndBenchmark.test.tsx` (`6/6` PASS): Auth + Keychain/MMKV + Logout, UAS7 + chặn `1010`/offline, Media Queue + Dynamic Form rẽ nhánh 2 cấp, Benchmark 50 câu `< 500 ms`, Deep-link `CROSS_ROLE_DENIED`, luồng Doctor Patients & Clinical (`1009`).
- `patientFlow.test.tsx` (`7/7` PASS — đối chiếu `docs/uat/UAT_PATIENT.md`): Khép kín toàn bộ tuyến A1–A4, Offline Read-only MMKV, Lesion 3 cấp + AI fallback, đọc kết quả XN/Đơn thuốc, Deep-link.
- `doctorFlow.test.tsx` (`6/6` PASS — đối chiếu `docs/uat/UAT_DOCTOR.md`): Cô lập Role 2 chiều, Tìm/Tạo BN + Pending Queue (`1010`), Cầu nối `DoctorCaseDetail` + `ClinicalFlow` + chốt `medrec11`, Thu hồi phiên `401`/`9998`/`3003` & chặn sai bác sĩ `1009`, Thanh đáy 4 tab V3, và **kịch bản E2E toàn tuyến Doctor Clinical V3** (`DoctorHome` → `PreExamSummary` → `DataSource` → `Hub` → 10 màn bước 9 nhóm → `ReviewSign` 3 bước → `DoctorHome`).

### 5.2. Benchmark hiệu năng Dynamic Form `< 500 ms` và tách biệt kiểm chứng thiết bị thật

Để phản ánh trung thực hiệu năng ở cả môi trường giả lập JS và thiết bị thật, dự án tách bạch hai lớp kiểm chứng theo `docs/uat/BENCHMARK_DYNAMIC_FORM.md` và `docs/RELEASE_REPORT.md`:

**Bảng 5.3. Kết quả Benchmark Dynamic Form (`tmpl-benchmark-50`: 50 câu hỏi, 5 sections, rẽ nhánh 2 cấp) & Tình trạng UAT thiết bị thật**

| Lớp kiểm chứng                     | Hạng mục đo / Phạm vi                                                                                           |                                Ngưỡng yêu cầu                                 | Kết quả thực đo                                                              |          Trạng thái           |
| :--------------------------------- | :-------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------: | :--------------------------------------------------------------------------- | :---------------------------: |
| **Lớp 1 (Jest / JS Thread)**       | `coreFlowsAndBenchmark.test.tsx` — Initial render + chọn đáp án + chuyển `Bước 1/4 → 2/4`                       |                               `< 500 ms` / pha                                | **8 ms** (nhanh hơn ngưỡng **62 lần**)                                       |           **PASS**            |
| **Lớp 1 (Jest / JS Thread)**       | `DynamicFormWizard.test.tsx` (`8/8` tests — AC5 benchmark)                                                      |                               `< 500 ms` / pha                                | **17 ms**                                                                    |           **PASS**            |
| **Lớp 1 (Jest / JS Thread)**       | Toàn bộ cụm `__tests__/features/dynamic-form/` (`6` suites)                                                     |                                  `100%` PASS                                  | **`6/6` suites, `21/21` tests**                                              |           **PASS**            |
| **Lớp 2 (Android Emulator Live)**  | Smoke E2E nền tảng pre-V3 trên `Medium_Phone_API_37.0` nối Railway HTTPS (`2026-12-09`)                         |                          Không crash, thông suốt API                          | **`12/12` module nền tảng PASS (`47/47` ảnh chụp)**                          |      **PASS (Nền tảng)**      |
| **Lớp 2 (Thiết bị thật V3 & iOS)** | Checklist `UAT-DOC-01..11` (11 TC) & `NAT-01..04 / E2E-A1..A4` (8 TC) trên Android API 33+ & iOS 15.1+ Sideload | Toàn tuyến V3 + Font Scale `1.3x–1.5x` + `PHPicker`/HEIC + Offline Draft Sync | Chưa thực thi phiên QA tay sau phát hành V3 (đã sẵn sàng bảng kiểm chi tiết) | **Pending manual device run** |

### 5.3. Quy trình đóng gói Native Android APK & CI/CD iOS Unsigned IPA kết nối Railway

Toàn bộ cấu hình bản build phát hành mặc định trỏ thẳng tới **`PRODUCTION_API_BASE_URL = 'https://drmaydaybackend-production.up.railway.app'`** với cơ chế bảo mật vận chuyển nghiêm ngặt (`usesCleartextTraffic="false"` và `network_security_config.xml` trên Android Release; `NSAllowsArbitraryLoads=false` trên iOS).

**Bảng 5.4. Đặc tả cấu hình đóng gói Android APK & CI/CD iOS Unsigned IPA**

| Hạng mục                     | Android (`android/build.gradle`, `android/app/build.gradle`)                                                                                                                                                       | iOS (`.github/workflows/ios-unsigned-ipa.yml`, `ios/Podfile`)                                                                                                                                                                                                                                                                                                                                                              |
| :--------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Định danh & Nền tảng**     | `applicationId = "com.drmaydaymobile"`, `minSdk = 24`, `targetSdk = 36`, `compileSdk = 37`, `edgeToEdgeEnabled = true`                                                                                             | `PRODUCT_BUNDLE_IDENTIFIER = com.drmaydaymobile`, `IPHONEOS_DEPLOYMENT_TARGET = 15.1`                                                                                                                                                                                                                                                                                                                                      |
| **Toolchain biên dịch**      | Gradle `9.4.1`, JDK `17–25` LTS, Kotlin `2.2.0`, NDK `27.1.12297006`, Build-Tools `37.0.0`, New Arch + Hermes                                                                                                      | GitHub Actions runner **`macos-15`**, tự động chọn **Xcode `26+` (Swift `6.2+`)**, Node `22`, Ruby `3.3` + Bundler                                                                                                                                                                                                                                                                                                         |
| **Liên kết Native & Tối ưu** | Tự động autolinking C++ (Nitro/MMKV/Screens); áp dụng plugin `com.google.gms:google-services:4.4.2` có điều kiện khi có `google-services.json`                                                                     | **`use_frameworks! :linkage => :dynamic`** (bắt buộc cho `@react-native-firebase` v27+ / Firebase 13 SPM); bật **`:ccache_enabled => true`** + cache `ios/Pods` (`CCACHE_MAXSIZE=2G`); bổ sung linker flags `-framework MobileCoreServices -framework UniformTypeIdentifiers` cho `react-native-image-picker`                                                                                                              |
| **Ký số & Đóng gói**         | Bản Release đọc khóa ký từ `android/keystore.properties` hoặc biến môi trường `DRMAYDAY_UPLOAD_*`; kiểm chứng `.\android\gradlew.bat assembleDebug --no-daemon`: **BUILD SUCCESSFUL trong `5m 58s`** (`423` tasks) | Chạy `xcodebuild -sdk iphoneos -configuration Release` (`CODE_SIGNING_ALLOWED=NO`), kiểm tra bắt buộc tồn tại `main.jsbundle` bên trong `.app`, nén thành **`DrMayDayMobile-unsigned.ipa`** (artifact lưu 14 ngày) và hỗ trợ cờ `strip_remote_notification_bg_mode` để cài lên iPhone thật từ Windows qua **Sideloadly** bằng Apple ID miễn phí (không cần MacBook, hướng dẫn chi tiết tại `docs/IOS_SIDELOAD_TESTING.md`) |

![Hình 8: Sơ đồ Pipeline Kiểm thử Tự động và Đóng gói Đa nền tảng kết nối Railway HTTPS](./diagrams/04-testing-cicd-pipeline.png)

_Hình 8. Sơ đồ Pipeline Kiểm thử Tự động (`TypeScript` + `ESLint` + `Jest` `86/86` suites, `665/665` tests, Coverage `>= 80%`) và Đóng gói Đa nền tảng (Gradle Release APK + GitHub Actions macOS Unsigned IPA → Sideloadly) kết nối Railway HTTPS._

---

## Chương 6. Kết luận & Hướng phát triển

### 6.1. Tổng kết kết quả đạt được

Đến mốc phát hành nhánh `main` (`e107d69`), phần ứng dụng di động **`DrMayDayMobile`** đã hoàn thiện đầy đủ mục tiêu thiết kế và triển khai kỹ thuật:

- **Hoàn thành 100% phạm vi nghiệp vụ đa nền tảng & đa vai trò**: Đóng gói **46 màn hình**, **188 tệp mã nguồn (`66.270` LOC)**, **11 hợp đồng dữ liệu**, **12 phân hệ tính năng** trên một cơ sở mã nguồn duy nhất cho cả Android và iOS với **tỷ lệ tái sử dụng mã nguồn đạt `99,54%`** (chỉ `8/188` tệp cần rẽ nhánh `Platform.*`), cô lập nghiêm ngặt hai luồng **Bệnh nhân (A1–A4)** và **Bác sĩ V3 (9 nhóm lâm sàng CSU/CIndU, PROMs, Lịch khám, Hồ sơ theo Bệnh nhân, Tạo bệnh án hộ, Ký chốt điện tử 3 bước)**.
- **Vận hành đồng bộ trên hạ tầng thật**: **`13/14` module** đã kết nối trực tiếp với `DrMayDayBackend` trên Railway HTTPS qua bộ chuẩn hóa 30 mã lỗi, Zod coercion, Single-Flight Silent Refresh Token và đồng bộ 2 chiều cấu hình thông báo.
- **Đạt chuẩn chất lượng kiểm định tự động**: `0` lỗi TypeScript, `0` lỗi ESLint, **`86/86` test suites (`665/665` test cases) PASS**, 100% các module lõi và 9 engine/validator vượt ngưỡng độ phủ `>= 80%`, hiệu năng render/chuyển bước Dynamic Form 50 câu đạt **`8–17 ms`** (vượt xa yêu cầu `< 500 ms`), build Android thành công và sẵn sàng quy trình CI/CD đóng gói iOS Unsigned IPA thử nghiệm trên iPhone thật.

### 6.2. Các giới hạn đã biết và hướng phát triển tiếp theo

Trên tinh thần đánh giá khách quan (đối chiếu `docs/RELEASE_REPORT.md` và `docs/adr/0004`), nhóm ghi nhận **5 hạng mục ưu tiên** cho giai đoạn tiếp theo:

1. **Triển khai dịch vụ Python AI Predict thực tế (`USE_MOCK.aiPredict = false`)**: Hiện là module duy nhất (`1/14`) còn chạy mock ở runtime; khi máy chủ AI hoàn thiện và cấu hình `AI_PREDICT_BASE_URL` (HTTPS + `X-API-Key`), ứng dụng sẽ kích hoạt đếm sẩn phù và tính chỉ số `local_auas` trực tuyến mà không cần thay đổi kiến trúc client.
2. **Nâng cấp quản lý khóa mã hóa động cho MMKV (Technical Debt của ADR-0004)**: Hiện `mmkvStorage.ts` đang dùng hằng số mặc định `DEFAULT_MEDICAL_ENCRYPTION_KEY = 'drmayday-aes-128'` do `configureMedicalEncryptionKey()` chưa được gọi lúc khởi động; phiên bản kế tiếp sẽ sinh khóa ngẫu nhiên 256-bit cho từng thiết bị ngay lần chạy đầu và bảo quản khóa này trong OS Keychain/Keystore.
3. **Kích hoạt Firebase Push Notification production & Hoàn tất UAT thiết bị thật cho V3/iOS**: Bổ sung cấu hình `google-services.json` (Android), `GoogleService-Info.plist` (iOS) và bật `FCM_ENABLED=true` trên Railway; thực thi trọn vẹn 19 kịch bản thiết bị thật (11 TC Bác sĩ V3 + 8 TC Bệnh nhân/Native) bao gồm kiểm tra Font Scale `1.3x–1.5x`, upload HEIC qua `PHPicker` và Offline Draft Sync trên Android API 33+ và iPhone thật.
4. **Cập nhật bộ kiểm thử E2E máy ảo Android (`scripts/e2e-android-emulator.mjs`)**: Hiện script 26 hạng mục vẫn bám UI Bác sĩ pre-V3 (3 tab) và chế độ mock toàn phần; cần nâng cấp để phủ luồng Bác sĩ V3 (4 tab, `DoctorHome`, `DoctorPatientRecords`, `DoctorClinicalRecordHub`) và chạy tự động trên môi trường staging.
5. **Tối ưu bảo mật phát hành Store & Trải nghiệm dài hạn**: Bật ProGuard/R8 (`enableProguardInReleaseBuilds = true`) kèm ký số chính thức Google Play / Apple Developer Program (thay thế giới hạn 7 ngày của Sideloadly), bổ sung Certificate Pinning cho Railway API, và mở rộng kiểm thử khử cảnh báo `act(...)` / open handle trên Jest suite.

---

## Tài liệu tham khảo

1. Zuberbier, T., Abdul Latiff, A. H., Abuzakouk, M., et al. (2022). _The international EAACI/GA²LEN/EuroGuiDerm/APAAACI guideline for the definition, classification, diagnosis, and management of urticaria_. Allergy, 77(3), 734–766 (Chuẩn lâm sàng thang điểm `UAS7`, `HSS7`, `ISS7`, `CSU`, `CIndU` và `PROMs`).
2. Meta Platforms, Inc. (2025–2026). _React Native Documentation (v0.88) — New Architecture (JSI, Fabric, TurboModules) & Hermes JavaScript Engine_. https://reactnative.dev/docs/getting-started
3. Margelo GmbH (2025–2026). _react-native-mmkv (v4) & Nitro Modules — High-performance synchronous C++ JSI storage for React Native_. https://github.com/mrousavy/react-native-mmkv
4. React Navigation Contributors (2025–2026). _React Navigation v7 Documentation — Native Stack, Bottom Tabs & Deep Linking_. https://reactnavigation.org/docs/getting-started
5. TanStack (2025–2026). _TanStack Query v5 & PersistQueryClient — Offline-first server-state management_. https://tanstack.com/query/latest
6. Android Developers (2025–2026). _Edge-to-edge display, Network Security Configuration & Android Keystore System_. https://developer.android.com/training/articles/security-config
7. Apple Developer Documentation (2025–2026). _PHPickerViewController, App Transport Security (ATS) & Keychain Services_. https://developer.apple.com/documentation/photokit/phpickerviewcontroller
8. Invertase / Firebase (2025–2026). _React Native Firebase v27 & Firebase Apple SDK 13 (Swift Package Manager & Dynamic Frameworks)_. https://rnfirebase.io
9. Broadcom / Spring Team (2026). _Spring Boot 4.2 Reference Documentation_. https://docs.spring.io/spring-boot/
10. Tài liệu đặc tả kỹ thuật nội bộ dự án **DrMayDay**: Bộ đặc tả `Slide APIs` (`SLIDE 1` – `SLIDE 11`), bảng quản lý 37 đầu việc `Quan_ly_cong_viec_nhom-1.xlsx`, `GLOSSARY.md`, 6 bản ghi Quyết định Kiến trúc (`docs/adr/0001` – `0006`), `docs/RELEASE_REPORT.md` và `docs/IOS_SIDELOAD_TESTING.md`.
