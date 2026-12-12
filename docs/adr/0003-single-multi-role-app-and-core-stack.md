# 0003. Kiến trúc 1 ứng dụng đa Role, thư mục Feature-First và bộ thư viện lõi

- **Status**: accepted (updated with Warm Paper & Ink V3 and Doctor V3 workspace)

Xây dựng `DrMayDayMobile` thành **một ứng dụng duy nhất** điều hướng theo vai trò sau đăng nhập (`PATIENT` vào luồng Bệnh nhân A1–A4, `DOCTOR` vào không gian khám Bác sĩ V3), tổ chức mã nguồn theo kiến trúc 3 tầng **feature-first**: `src/contracts/` (11 contract), `src/core/` (hạ tầng lõi) và `src/features/` (12 feature độc lập: `ai-predict`, `auth`, `clinical`, `doctor`, `doctor-clinical`, `dynamic-form`, `lesion`, `media`, `medical-record`, `notifications`, `profile`, `uas7`).

## Considered Options

- **Tách 2 ứng dụng riêng (App Bệnh nhân và App Bác sĩ)**: Tách biệt bundle nhưng nhân đôi công sức bảo trì Auth, Network, Media, FCM và hệ thống giao diện.
- **1 ứng dụng đa Role**: Dùng chung toàn bộ hạ tầng bảo mật, mạng, cache và UI kit; tách rạch ròi điều hướng và quyền truy cập ở tầng Root Navigator.

## Core Stack & Design System

- **Bộ thư viện lõi (`package.json`)**:
  - Điều hướng: `@react-navigation/native@^7.5.2`, `@react-navigation/native-stack@^7.21.1`, `@react-navigation/bottom-tabs@^7.22.0`, `react-native-screens`, `react-native-safe-area-context`.
  - Dữ liệu & Trạng thái: `@tanstack/react-query@^5.108.3`, `@tanstack/react-query-persist-client`, `zustand@^5.1.0`, `axios@^1.21.1`.
  - Biểu mẫu & Validate: `react-hook-form@^7.92.0`, `@hookform/resolvers`, `zod@^4.6.7`.
  - Lưu trữ & Bảo mật: `react-native-keychain@^11.0.0` (lưu riêng access token & refresh token), `react-native-mmkv@^4.3.2` + `react-native-nitro-modules`.
  - Media, Biểu đồ & Thông báo: `react-native-image-picker@^8.3.0`, `react-native-compressor@^2.0.6`, `react-native-svg`, `react-native-gifted-charts`, `@react-native-firebase/app` & `messaging@^27.2.0` (qua adapter có fallback `noopMessagingAdapter`).
- **Hệ giao diện Warm Paper & Ink V3 (`src/core/theme/`, `src/core/ui/`, `assets/fonts/`)**:
  - Bảng màu giấy ấm & mực tối tại `src/core/theme/tokens.ts` (`background: #FDFCFA`, `surface: #FFFFFF`, `surfaceSubtle: #F3F0EA`, `text: #16211F`, `primary: #1F7D86` Teal, bộ màu provenance HIS/BN/Hệ thống và severity `0..3`), font **`Be Vietnam Pro`** 5 độ đậm (`assets/fonts/BeVietnamPro-*.ttf`), vùng chạm chuẩn `touchTarget.min = 48dp` / `button = 52dp`.
  - 21 tệp UI dùng chung trong `src/core/ui/` (`WarmCard`, `StatusBadge`, `SourceBadge`, `AvatarBadge`, `FilterChip`, `SegmentedControl`, `BottomSheetModal`, `DatePickerField`, `ScreenContainer`, `useKeyboardAvoidance`, `SuccessBanner`, `ErrorBanner`, `OfflineBanner`, `AlertBox`, `ToastBanner`, `KeyValueRow`, `MetricTile`, `ProgressBar`, `SectionHeader`, `AppIcon`, `LargeButton`, `FormField`, `StateView`).

## Multi-Role Navigation Topology

- **`RootNavigator` (`src/core/navigation/RootNavigator.tsx`)**:
  - Chưa đăng nhập → `AuthStack` (4 màn: `Login`, `Signup`, `ForgotPassword`, `OtpResetPassword`).
  - `PATIENT` → `PatientTabs` (5 tab: `Bệnh án`, `UAS7`, `Tổn thương`, `Thông báo`, `Hồ sơ`).
  - `DOCTOR` → `DoctorRootStack` gồm `DoctorTabs` + modal `ClinicalFlow` (`ClinicalNavigator` 15 route có role guard `role !== 'DOCTOR'`).
- **Không gian Bác sĩ V3 (`DoctorTabs.tsx`, `DoctorWorkspaceNavigator.tsx`)**:
  - Thanh tab tùy biến `DoctorV3TabBar` hiển thị **4 tab** (`Trang chủ`, `Bệnh nhân`, `Lịch khám`, `Hồ sơ`); riêng `DoctorNotificationsTab` mở từ biểu tượng chuông trên `DoctorHome`, `DoctorQuickActionsSheet` hoặc deep-link.
  - `DoctorWorkspaceNavigator` gồm **24 route**: `DoctorHome`, cụm Bệnh nhân (`DoctorPatientsList`, `DoctorPatientSearch`, `DoctorPatientSearchResults`, `DoctorPatientCreate`, `DoctorPatientRecords`, `DoctorCreateMedicalRecord`), `DoctorPendingQueue`, `DoctorSchedule`, cầu nối legacy `DoctorCaseDetail`, và **14 màn hình `doctor-clinical`** (`DoctorPreExamSummary`, `DoctorDataSource`, `DoctorClinicalRecordHub` quản lý **9 nhóm CSU/CIndU** cho `MAN` / **8 nhóm** cho `CAP` cùng 10 màn bước `DoctorWheal` → `DoctorFollowUp`, và `DoctorRecordReviewSign`).

## Consequences

- Khi nhận `401 Unauthorized` hoặc mã hết phiên `9998` (`3001`/`3002`/`3003`, loại trừ `3008`/`3021`), Axios interceptor **thử Single-Flight Silent Refresh Token trước** (`POST /api/v1/auth/refresh`); chỉ gọi `clearSessionAndSensitiveCache()` (xóa access + refresh token Keychain, xóa MMKV y tế mã hóa, xóa React Query cache và chuyển về `AuthStack`) khi không có refresh token hoặc refresh thất bại. Ngoài ra `useSessionStore.setSession()` tự động xóa cache y tế nếu đổi sang tài khoản/vai trò khác.
- Mọi màn hình và `deepLinkRouter` đều kiểm tra vai trò để cô lập hoàn toàn luồng nghiệp vụ giữa `PATIENT` và `DOCTOR` (`CROSS_ROLE_DENIED`).
