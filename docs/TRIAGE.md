# Quy ước Triage & Nhãn Issue

Mọi issue mới tạo đều mặc định gắn nhãn `triage` để đánh giá trước khi đưa vào sprint.

## Bộ nhãn chuẩn

| Nhãn              | Ý nghĩa                                                             |
| ----------------- | ------------------------------------------------------------------- |
| `triage`          | Issue mới, chưa phân loại mức độ ưu tiên hoặc phạm vi               |
| `bug`             | Lỗi hành vi sai so với thiết kế hoặc crash trên thiết bị            |
| `enhancement`     | Tính năng mới hoặc cải tiến trải nghiệm hiện có                     |
| `blocked`         | Đang bị chặn bởi phụ thuộc (API backend, chứng chỉ, quyền truy cập) |
| `priority/high`   | Ảnh hưởng luồng chính hoặc chặn release, cần xử lý ngay             |
| `priority/medium` | Cần xử lý trong kế hoạch hiện tại                                   |
| `priority/low`    | Cải tiến nhỏ, xử lý khi có thời gian                                |

## Quy trình phân loại

1. Xác nhận thông tin tái hiện (đối với `bug`) hoặc tiêu chí hoàn thành (đối với `enhancement`).
2. Gắn nhãn `priority/*` phù hợp và gỡ `triage`.
3. Nếu phụ thuộc `DrMayDayBackend` chưa sẵn sàng, gắn thêm `blocked` và ghi rõ endpoint/contract còn thiếu.
