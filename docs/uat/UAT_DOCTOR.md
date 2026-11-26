# Báo cáo Kiểm thử Tích hợp, Cô lập Role & UAT Luồng Bác sĩ (`EPIC-12b3`)

- **Nhánh**: `test/w4-dev3-epic12b3-uat-doctor-flow`
- **Phạm vi**: Toàn tuyến Bác sĩ (**Luồng B** — `EPIC-10a`, `EPIC-10b1`, `EPIC-10b2`, `EPIC-11`, `EPIC-12a`, `EPIC-01a/b/c`)
- **Suite tích hợp**: [`__tests__/integration/doctorFlow.test.tsx`](file:///__tests__/integration/doctorFlow.test.tsx)
- **Thuật ngữ chuẩn**: [`GLOSSARY.md`](file:///GLOSSARY.md)

---

## Phần A — Kết quả chạy thật qua Jest Integration (Mock JS Environment)

> Lưu ý: Tầng kiểm thử này chạy trên môi trường Jest/Node.js với mock repository (`USE_MOCK`) và mock native (`MMKV`, `Keychain`, `NavigationContainer`).

### A.1. Kết quả Gate tổng hợp

| Lệnh kiểm tra | Kết quả quan sát | Trạng thái |
| --- | --- | --- |
| `npm run typecheck` | `tsc --noEmit` — `0` errors | **PASS** |
| `npm run lint` | `eslint .` — `0` errors (`8` warnings có sẵn trong `DoctorCaseDetailScreen.tsx` & `src/features/lesion/**`) | **PASS** |
| `npx jest __tests__/integration/doctorFlow.test.tsx --verbose` | `1/1` suite, `4/4` tests (`5.13 s` khi chạy trong toàn suite) | **PASS** |
| `npm test` | `57/57` suites, `392/392` tests | **PASS** |

### A.2. Chi tiết kịch bản đã kiểm chứng trong `doctorFlow.test.tsx` (4/4 PASS)

| # | Kịch bản tích hợp | Mã lỗi / Hợp đồng kiểm chứng | Trạng thái |
| --- | --- | --- | --- |
| 1 | **Cô lập vai trò 2 chiều (`Doctor` ↔ `Patient`) & Deep-link** | Login `0988776656` (`rawRole: 'BAC_SI'` → `'DOCTOR'`), `mapAuthResponseToSession('DOCTOR' / 'BAC_SI')` → `RootNavigator` mount `DoctorRootStack` (`doctor-pending-pagination-summary`), không lộ `PatientTabs` (`patient-record-history-screen` = `null`). Deep-link `doctor_case:mr-200` hợp lệ; `uas7:daily` & `patient_lab:mr-001` bị chặn `CROSS_ROLE_DENIED`. Đổi sang `PATIENT` (`0912345678`) → mount `PatientTabs`, ẩn `DoctorRootStack`, chặn `doctor_case:mr-200` & `clinical_rx:mr-200` (`CROSS_ROLE_DENIED`). Chưa đăng nhập → `UNAUTHENTICATED`. | **PASS** |
| 2 | **Tìm & Tạo Patient (`docpat01`/`docpat02`) + Hàng đợi Pending (`medrec04`/`06`/`07`)** | `DoctorPatientSearchScreen` lọc từ khóa; `DoctorPatientCreateScreen` tạo mới `Phạm Minh Đức` (`0966554433`) và tìm lại được qua `searchDoctorPatients`. `DoctorPendingQueueScreen` tải `7` hồ sơ `pending`, lọc `status=in_progress` ↔ `pending`, xem tóm tắt `medrec06`, tiếp nhận `mr-101` (`medrec07`) điều hướng sang `DoctorCaseDetail`. Tiếp nhận ca xung đột `mr-conflict-1010` bị chặn và hiển thị `doctor-pending-error-banner` (`1010`). | **PASS** |
| 3 | **Chi tiết Ca khám + Clinical Flow + Chốt & Khóa Bệnh án (`medrec11`)** | `DoctorCaseDetailScreen` (`mr-active-001`) hiển thị tóm tắt, lịch sử `medrec13`, biểu đồ `UAS7` (`doctor-case-uas7-chart`), ảnh `Lesion` (`lesion-photo-card-lphoto-001`). Chuyển bước sang section `patdoc` → `doctor`, cập nhật chẩn đoán (`medrec10`). Điều hướng `ClinicalFlow`: chỉ định XN `lab01` (`LabRequestScreen`), nhập kết quả (`LabResultEntryScreen`), kê đơn `rx01` (`PrescriptionScreen`). Quay lại `DoctorCaseDetailScreen` nhập dặn dò & chốt `medrec11` → ghi nhận `completed_at`, hiện `doctor-case-locked-notice`, ẩn nút chốt và khóa `editable=false`. | **PASS** |
| 4 | **Bảo mật Auth (`401`/`9998`/`3003`) & Chặn sai Bác sĩ (`1009`)** | Giả lập `apiClient` trả HTTP `401`, Slide `9998`, Backend `3003`: mỗi mã đều chuẩn hóa thành `ApiError` (`code: '9998'`) và xóa sạch `Keychain` (`getToken() === null`), `MMKV` (`drmayday-session-meta === undefined`) và `sessionStore` (`token === null`, `role === null`). Trên `mr-other-doc-001` (`assigned_doctor_id: 'doc-999'`), hiển thị `doctor-case-not-assigned-banner`, chặn đóng hồ sơ với mã `1009`, và hiển thị `prescription-unauthorized-banner` trên `PrescriptionScreen`. | **PASS** |

---

## Phần B — Bảng Device Smoke / Manual E2E (Đa thiết bị Android & iOS)

### B.1. Kiểm tra môi trường thiết bị tại thời điểm lập báo cáo

| Thành phần | Lệnh / Cách kiểm tra | Kết quả quan sát | Trạng thái |
| --- | --- | --- | --- |
| Android Device / Emulator | `adb devices` | `List of devices attached` trống (`0` thiết bị) | **Pending manual device run** |
| iOS Simulator / Physical Device | Môi trường Windows (không có Xcode/iOS Simulator) | Không khả dụng trên host hiện tại | **Pending manual device run** |

> Tất cả các test case thiết bị thật dưới đây giữ nguyên trạng thái **`Pending manual device run`** để QA/Dev chạy trực tiếp trên máy thật Android (API 33+) và iOS (iOS 16+) trước Release Gate.

### B.2. Checklist UAT Luồng Bác sĩ trên Thiết bị Thật (Android & iOS)

| ID | Nhóm kiểm thử | Kịch bản thao tác trên thiết bị thật | Kết quả kỳ vọng | Android (API 33+) | iOS (16+) |
| --- | --- | --- | --- | --- | --- |
| **UAT-DOC-01** | **Login & Cô lập Role** | Đăng nhập bằng tài khoản `BAC_SI` / `DOCTOR` trên `LoginScreen`. Kiểm tra toàn bộ tab bar & stack điều hướng. | Vào thẳng `DoctorRootStack` (`DoctorTabs`: Khám bệnh, Thông báo, Hồ sơ); tuyệt đối không hiển thị `PatientTabs` (`UAS7`, `Tổn thương`). | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-02** | **Keychain & MMKV Kill-App** | Sau khi đăng nhập `Doctor`, kill hoàn toàn ứng dụng (swipe-kill khỏi Recents) rồi mở lại. | Khôi phục đúng phiên `DOCTOR` từ Keychain + MMKV mã hóa mà không bắt đăng nhập lại; khi `401`/`9998`/`3003` xảy ra thì xóa sạch và về `AuthStack`. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-03** | **Tìm & Tạo Patient** | Vào danh sách bệnh nhân, tìm kiếm theo SĐT/tên/năm sinh (`docpat01`), tạo mới bệnh nhân (`docpat02`), kiểm tra validate trường bắt buộc. | Tìm kiếm phân trang mượt, tạo mới thành công và bệnh nhân mới xuất hiện ngay trong danh sách. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-04** | **Hàng đợi Pending & Race `1010`** | Lọc hồ sơ `pending` (`medrec04`), xem tóm tắt (`medrec06`), bấm tiếp nhận (`medrec07`). Thử tiếp nhận ca đã bị bác sĩ khác nhận trên thiết bị thứ 2. | Ca `pending` chuyển sang `in_progress` và mở `DoctorCaseDetailScreen`; ca bị trùng trả thông báo lỗi `1010` rõ ràng, không crash. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-05** | **Chi tiết Ca, UAS7 & Lesion** | Mở `DoctorCaseDetailScreen`, kiểm tra lịch sử khám (`medrec13`), biểu đồ `UAS7` 7 ngày, thư viện ảnh `Lesion` và sửa section `doctor`/`patdoc`. | Biểu đồ `UAS7` và ảnh `Lesion` tải đúng; lưu section `doctor`/`patdoc` thành công, giữ nguyên dữ liệu sau khi reload. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-06** | **Clinical Flow & Sai Bác sĩ `1009`** | Mở modal `ClinicalFlow`: tạo `Lab Request` (`lab01`), nhập kết quả XN, kê `Prescription` (`rx01`). Mở ca gán cho bác sĩ khác (`assigned_doctor_id !== currentUser.id`). | Lưu XN & đơn thuốc thành công; ca của bác sĩ khác hiện banner cảnh báo và chặn mọi thao tác ghi (`1009`). | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-07** | **Chốt Bệnh án & Khóa sửa** | Nhập lời dặn bác sĩ và bấm Chốt bệnh án (`medrec11`). Thử quay lại màn hình chi tiết ca sau khi chốt. | Ghi nhận `completed_at`, khóa toàn bộ ô nhập/nút thao tác (`editable=false`), không thể sửa hoặc chốt lại. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-08** | **Offline Guard (ADR-0004)** | Bật Chế độ máy bay (tắt Wi-Fi/4G) khi đang ở `DoctorPendingQueueScreen` hoặc `DoctorCaseDetailScreen`. | Hiện `OfflineBanner`; toàn bộ nút ghi (tiếp nhận ca, lưu form, kê đơn, chỉ định XN, chốt/hủy bệnh án) bị vô hiệu hóa an toàn. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-09** | **Deep-link Cold-start & Background** | Gửi thông báo Push chứa `doctor_case:<id>` và thông báo chéo vai trò `uas7:daily` khi app đang tắt hẳn (cold-start) và khi app chạy nền (background). | `doctor_case:<id>` mở thẳng `DoctorCaseDetailScreen`; `uas7:daily` bị chặn bởi `deepLinkRouter` (`CROSS_ROLE_DENIED`), không nhảy sang màn `Patient`. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-10** | **System Font Scale lớn (`1.3x–1.5x`)** | Chỉnh cỡ chữ hệ thống lên `1.3x–1.5x` (Android Display/Font Size, iOS Dynamic Type) và duyệt qua Hàng đợi, Chi tiết ca, XN, Đơn thuốc. | Chữ không bị cắt xén/chồng đè, các nút chính vẫn chạm được thoải mái (`minHeight >= 44pt`), cuộn dọc mượt. | **Pending manual device run** | **Pending manual device run** |
| **UAT-DOC-11** | **HTTPS/TLS Production Check** | Kiểm tra bản build Release trên thiết bị thật trỏ về endpoint HTTPS. | Giao tiếp qua HTTPS/TLS thành công, không cho phép HTTP cleartext tới domain production. | **Pending manual device run** | **Pending manual device run** |

---

## Phần C — Rà soát Bảo mật & Cô lập Vai trò

1. **Cô lập Navigation theo Role (`src/core/navigation/RootNavigator.tsx`)**:
   - `RootNavigator` chỉ mount `DoctorRootStack` khi `Boolean(token) && role === 'DOCTOR'` và chỉ mount `PatientTabs` khi `Boolean(token) && role === 'PATIENT'`.
   - `authMapper.ts` chuẩn hóa cả `BAC_SI` (`role_id: 2`) và `DOCTOR` về `'DOCTOR'`.
2. **Cô lập Deep-link 2 chiều (`src/features/notifications/services/deepLinkRouter.ts`)**:
   - Prefix của Bác sĩ (`doctor_case:`, `clinical_lab:`, `clinical_rx:`) bị chặn khi phiên là `PATIENT` (`CROSS_ROLE_DENIED`).
   - Prefix của Bệnh nhân (`patient_lab:`, `uas7:`, `uas7_history:`, `rx:`, `prescription:`) bị chặn khi phiên là `DOCTOR` (`CROSS_ROLE_DENIED`).
3. **Thu hồi phiên khi hết hạn/lỗi xác thực (`src/core/api/interceptors.ts` & `errorCodes.ts`)**:
   - HTTP `401`, Slide `9998`, Backend `3003` đều kích hoạt `clearSessionAndSensitiveCache()` → xóa JWT khỏi `Keychain`, xóa `drmayday-session-meta` khỏi `MMKV` mã hóa và reset `sessionStore`.
4. **Chống truy cập chéo bác sĩ & Xung đột tiếp nhận**:
   - `1009` chặn bác sĩ không phụ trách (`assigned_doctor_id !== currentUser.id`) trên cả `DoctorCaseDetailScreen` và `ClinicalFlow`.
   - `1010` chặn tiếp nhận ca đã được bác sĩ khác nhận (`DoctorPendingQueueScreen`).
5. **Cấu hình Native Storage & Transport (kiểm tra tĩnh trên mã nguồn trước khi merge `EPIC-12b1`)**:
   - `android/app/src/main/AndroidManifest.xml`: `android:allowBackup="false"`, `android:usesCleartextTraffic="${usesCleartextTraffic}"`.
   - `ios/DrMayDayMobile/Info.plist`: `NSAllowsArbitraryLoads` = `false`, `NSAllowsLocalNetworking` = `true`.
   - `src/core/config/mockConfig.ts`: `API_BASE_URL` đang trỏ `http://10.0.2.2:8080` / `http://localhost:8080` cho môi trường dev local; bản Release cần cấu hình HTTPS endpoint và `network_security_config` (thuộc phạm vi `EPIC-12b1`).

---

## Phần D — Known Issues (Gắn nhãn theo `docs/TRIAGE.md`)

1. **`[enhancement]` `[blocked]` `[priority/medium]` Chưa thể kiểm chứng live API & Device Smoke cho Luồng Bác sĩ**:
   - **Chi tiết**: Hiện chưa có thiết bị thật/emulator gắn tại máy kiểm thử (`adb devices` trống) và các module `doctor`/`clinical` trong `src/core/config/mockConfig.ts` vẫn bật `USE_MOCK: true` chờ `DrMayDayBackend` hoàn thiện endpoint `GET` đơn thuốc, `POST/PUT` kết quả XN và đồng bộ role `BAC_SI`/`DOCTOR`.
   - **Kế hoạch**: Hoàn tất bảng **Phần B** trên Android/iOS thật và chạy Live-API Smoke Test khi tắt `USE_MOCK` tại Release Gate.
2. **`[bug]` `[priority/low]` Jest open handle warning khi chạy suite tích hợp có `NavigationContainer` / `QueryClient`**:
   - **Repro**: Chạy đơn lẻ `npx jest __tests__/integration/doctorFlow.test.tsx` có thể hiện thông báo `Jest did not exit one second after the test run has completed` do timer nội bộ của `@tanstack/react-query` / `@react-navigation/native` (tương tự ghi nhận tại `docs/uat/BENCHMARK_DYNAMIC_FORM.md`).
