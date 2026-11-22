# 0006. Upload ảnh 2 bước có hàng đợi song song và tách riêng `AiPredictClient` có fallback

- **Status**: accepted

Theo `SLIDE 8` và `SLIDE 9`, mọi ảnh đính kèm phiếu khám và ảnh tổn thương da đều đi qua quy trình 2 bước: tải từng tệp lên `POST /api/v1/image-attachments/upload` (`img01`) để nhận `attachment_id`, sau đó mới liên kết vào câu trả lời (`ansimg01`) hoặc bản ghi tổn thương (`lphoto01`). Client nén ảnh trước khi gửi và chạy hàng đợi tải lên song song tối đa 3 ảnh (trong giới hạn 10 ảnh/lần) kèm tiến trình và retry từng ảnh. Đồng thời, `AiPredictClient` được tách thành HTTP client độc lập với timeout 5 giây và cơ chế fallback cho phép bệnh nhân vẫn lưu ảnh và tự nhập số sẩn phù nếu dịch vụ AI lỗi hoặc quá hạn.

## Considered Options

- **Gửi cả 10 ảnh gốc trong một request duy nhất**: Dễ timeout trên mạng di động và không khớp thiết kế kho `media_attachments` dùng chung của `Slide APIs`.
- **Chặn lưu ảnh tổn thương nếu AI Predict thất bại**: Làm gãy trải nghiệm ghi nhận đợt bùng phát khi dịch vụ AI bên thứ ba bảo trì hoặc phản hồi chậm.

## Consequences

- Trạng thái upload được quản lý theo từng ảnh (`pending | uploading | uploaded | failed`) để người dùng chỉ cần thử lại ảnh lỗi.
- Bản ghi tổn thương có thể lưu thiếu kết quả AI và vẫn hợp lệ về mặt nghiệp vụ lâm sàng.
