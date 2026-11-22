# 0005. Dynamic Form Engine: ép kiểu Zod ở Adapter, Multi-step theo Section và giữ-rồi-lọc câu hỏi ẩn

- **Status**: accepted

Vì `Slide APIs` trả nhiều trường dữ liệu dưới dạng chuỗi (ví dụ `"true"`, `"false"`, `"5"`, `"0"`, `"1"`) kèm bộ mã phản hồi chuẩn (thành công: `1000`, `1001`; lỗi nghiệp vụ: `1002`, `1003`, `1004`, `1006`, `1008`, `1009`, `1010`, `9992`, `9994`, `9995`, `9996`, `9998`, cùng bộ mã `2xxx/3xxx` của `DrMayDayBackend` thật), mọi phản hồi từ tầng Adapter đều đi qua schema `zod` có coerce kiểu dữ liệu và chuẩn hóa mã lỗi trước khi vào tầng UI. Bộ render biểu mẫu động (`Template → Section → Question → Option`) hiển thị từng `Section` theo dạng nhiều bước (multi-step wizard), lọc/phân quyền hiển thị Section theo `filled_by` (`"patient" | "doctor" | "patdoc"` theo ảnh đặc tả SLIDE 11) và cờ `is_required` (`"0" | "1"`) để đảm bảo thời gian tải và tương tác `< 500ms`. Cấp `Question` hỗ trợ cờ `allow_image` (`"0" | "1"`), `is_required` (`"0" | "1"`), `placeholder`, `help_text`; cấp `Option` hỗ trợ cờ `trigger_image_upload` (`"0" | "1"`) để bật ngay vùng bắt buộc tải ảnh gắn với `option_value` khi người dùng chọn đáp án đó. Khi đáp án câu hỏi cha thay đổi làm ẩn câu hỏi con (`parent_question_id` + `show_if_answer` / `condition_rules`), giá trị câu hỏi con được giữ tạm trong state nhưng tự động loại bỏ (strip) khi validate và submit.

## Considered Options

- **Render toàn bộ câu hỏi trên một màn hình cuộn dài**: Đơn giản hơn nhưng dễ vượt ngưỡng `< 500ms` và gây mỏi cho bệnh nhân khi phiếu khám có nhiều phần.
- **Xóa ngay giá trị câu hỏi con khi vừa ẩn**: Tránh dữ liệu thừa nhưng dễ làm mất công nhập liệu nếu bệnh nhân chạm nhầm đáp án câu hỏi cha.

## Consequences

- Tầng UI không bao giờ phải xử lý chuỗi `"true"`/`"false"` thủ công; mọi quy tắc ép kiểu tập trung tại Adapter.
- Payload gửi lên `medrec03`/`medrec10` luôn chỉ chứa câu trả lời của các câu hỏi đang hợp lệ theo nhánh hiện tại.
