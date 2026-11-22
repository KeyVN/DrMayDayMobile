# 0002. Lấy `Slide APIs` làm chuẩn Contract kèm cờ `USE_MOCK` theo từng module

- **Status**: accepted

`DrMayDayMobile` lấy bộ tài liệu `Slide APIs` (SLIDE 2–11) làm hợp đồng API chính thức thay vì chỉ bám theo các controller hiện có của `DrMayDayBackend`. Mỗi feature truy cập dữ liệu qua tầng `Repository` có cờ `USE_MOCK` độc lập (kết nối API thật ngay cho `Auth/Profile`, chạy Mock JSON chuẩn `Slide APIs` cho các module Backend chưa triển khai như Dynamic Form, UAS7, Lesion 3 cấp, Prescription/Lab, FCM), đồng thời chuẩn hóa các biến thể tên Role từ Backend (`BAC_SI`/`DOCTOR`, `BENH_NHAN`/`PATIENT`) về một enum thống nhất tại tầng Auth adapter.

## Considered Options

- **Bám sát `DrMayDayBackend` hiện tại**: Chạy được API thật sớm hơn cho phần bảng cứng nhưng không đáp ứng yêu cầu Dynamic Form, UAS7, Lesion 3 cấp và phải viết lại toàn bộ tầng dữ liệu khi Backend cập nhật theo spec.
- **Lấy `Slide APIs` làm chuẩn + Mock theo module**: Cho phép nhóm Mobile phát triển song song không bị chặn, chỉ cần tắt cờ mock hoặc đổi adapter khi Backend hoàn thiện từng endpoint.

## Consequences

- Mỗi module đều có bộ mock fixture theo đúng schema `Slide APIs` (kèm các mã lỗi tiêu chuẩn) để test và demo độc lập.
- Khi `DrMayDayBackend` bổ sung endpoint mới (ví dụ `signup` hoặc `uas7`), cần đối chiếu lại schema thực tế và cập nhật adapter tương ứng trước khi tắt `USE_MOCK`.
- Đối với các module nối trực tiếp `DrMayDayBackend` thật (`Auth` và `Profile`), tầng Adapter phải có **mapper hai chiều** để hòa giải độ lệch schema và mã phản hồi giữa bảng đặc tả ảnh của `Slide APIs` và `api-requests.http` hiện tại:
  - Mã phản hồi: coi cả `1000` (OK) và `1001` (Created successfully trong bảng đặc tả ảnh) là thành công; đồng thời map bộ mã lỗi `2xxx/3xxx` của Backend thật (`2001/2003/2004/2006/3003/3006/3007/3102`) sang bộ mã chuẩn `Slide APIs` (`1002..9998`).
  - `PUT /api/v1/auth/change-password`: map `old_password` (ảnh SLIDE 2) / `oldPassword` (text SLIDE 2) $\leftrightarrow$ `current_password` (Backend thật).
  - `GET/PUT /api/v1/profile`: map giữa schema đầy đủ của ảnh SLIDE 2 (`career`, `hamlet_address`, `commune_address`, `city_address`, `work_place`, `health_insurance_number`, `health_insurance_validate`, `next_of_kin_name`, `next_of_kin_phone`, `first_visit`, `gender: "male"|"female"|"other"`) và schema rút gọn hiện tại của Backend thật (`occupation`, `address`, `bhyt_code`, `gender: "Nam"`).
- Các khoảng trống / điểm bất nhất trong chính `Slide APIs` được ghi nhận rõ để Mobile dùng mock/contract nội bộ tạm thời và chốt lại với Backend khi tích hợp:
  - `reset-password` (có ở `DrMayDayBackend`, chưa có trong SLIDE 2); `login` ở SLIDE 1 ghi SĐT/email nhưng SLIDE 2 chỉ nhận `phone`.
  - `user_notification_settings` (có bảng ở SLIDE 1, chưa có API ở SLIDE 10).
  - `GET` danh sách/chi tiết đơn thuốc và `POST/PUT` nhập kết quả xét nghiệm (SLIDE 7 chỉ định nghĩa `rx01` với mảng `items[]`, `lab01`, và `lab02` trả gộp cả phiếu yêu cầu lẫn kết quả).
  - `lphoto02` trong SLIDE 9 ghi nhầm endpoint của `loc03` (`/api/v1/lesion-locations/episode/:episode_id`) → Mobile tạm dùng `/api/v1/lesion-photos/location/:location_id` trong mock adapter.
