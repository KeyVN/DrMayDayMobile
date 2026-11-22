# 0003. Kiến trúc 1 ứng dụng đa Role, thư mục Feature-First và bộ thư viện lõi

- **Status**: accepted

Xây dựng `DrMayDayMobile` thành **một ứng dụng duy nhất** điều hướng theo vai trò sau đăng nhập (`Patient` vào luồng A1–A4, `Doctor` vào luồng B), tổ chức mã nguồn theo hướng **feature-first** (`src/core/` và `src/features/`). Bộ thư viện nền tảng gồm `@react-navigation/native`, `@tanstack/react-query`, `zustand`, `axios`, `react-hook-form` + `zod`, và `react-native-keychain` cho lưu trữ JWT.

## Considered Options

- **Tách 2 ứng dụng riêng (App Bệnh nhân và App Bác sĩ)**: Tách biệt bundle nhưng nhân đôi công sức bảo trì Auth, Network, Media, FCM và hệ thống giao diện.
- **1 ứng dụng đa Role**: Dùng chung toàn bộ hạ tầng bảo mật, mạng, cache và UI kit; tách rạch ròi điều hướng và quyền truy cập ở tầng Root Navigator.

## Consequences

- Khi nhận `401 Unauthorized` (JWT hết hạn hoặc nằm trong `token_blacklist`), Axios interceptor phải dọn sạch phiên, xóa cache dữ liệu y tế nhạy cảm và đưa người dùng về màn hình đăng nhập.
- Mọi màn hình phải kiểm tra vai trò ở tầng điều hướng để tránh lộ luồng nghiệp vụ chéo giữa Bệnh nhân và Bác sĩ.
