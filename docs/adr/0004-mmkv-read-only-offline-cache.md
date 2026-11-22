# 0004. Lưu cache Offline dạng Read-Only bằng `react-native-mmkv` mã hóa

- **Status**: accepted

Sử dụng `react-native-mmkv` (bật mã hóa) kết hợp persister của `@tanstack/react-query` để lưu cục bộ cấu trúc `Template` biểu mẫu động và lịch sử câu trả lời bệnh án nhằm đạt thời gian render form `< 500ms` và cho phép xem lại khi mất mạng. Phạm vi offline được giới hạn ở chế độ **chỉ đọc (Read-only)**: mọi thao tác tạo/cập nhật dữ liệu lâm sàng (nộp bệnh án, upload ảnh, chấm điểm UAS7, kê đơn) đều yêu cầu kết nối mạng.

## Considered Options

- **Offline Write Queue (SQLite / WatermelonDB + đồng bộ nền)**: Cho phép nhập liệu hoàn toàn khi mất mạng nhưng tăng mạnh độ phức tạp xử lý xung đột (ví dụ ràng buộc duy nhất theo ngày của UAS7 và upload nhiều ảnh).
- **MMKV mã hóa + Read-only Offline**: Đáp ứng đúng yêu cầu phi chức năng xem lại Templates và lịch sử khi rớt mạng, tốc độ đọc đồng bộ cực nhanh và giảm rủi ro sai lệch dữ liệu y tế.

## Consequences

- Khi thiết bị mất mạng, ứng dụng hiển thị dữ liệu cache kèm trạng thái offline rõ ràng và vô hiệu hóa/cảnh báo ở các hành động gửi dữ liệu lên server.
- Toàn bộ cache y tế trong MMKV phải được xóa ngay khi người dùng đăng xuất hoặc bị thu hồi token.
