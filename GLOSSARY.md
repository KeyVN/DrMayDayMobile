# DrMayDay Mobile

Ứng dụng di động thuộc hệ thống DrMayDay, kết nối với `DrMayDayBackend` để phục vụ quản lý khám bệnh và theo dõi bệnh mề đay/da liễu trên Android và iOS.

## Language

### Vai trò & Hồ sơ

**Patient**:
Người bệnh sử dụng ứng dụng để khai báo y tế, theo dõi tổn thương da, chấm điểm UAS7 và xem đơn thuốc/kết quả xét nghiệm.
_Avoid_: User, client, customer, benh_nhan (trong tầng domain Mobile)

**Doctor**:
Bác sĩ hoặc nhân viên y tế sử dụng ứng dụng để tìm kiếm bệnh nhân, tiếp nhận hồ sơ chờ xử lý, chỉ định xét nghiệm và kê đơn thuốc.
_Avoid_: Staff, admin, bac_si (trong tầng domain Mobile)

**Medical Record**:
Một hồ sơ/lượt khám bệnh gắn với một `Patient`, một `Template` và một `Doctor` phụ trách (khi đã tiếp nhận), chứa câu trả lời khai báo y tế và tệp đính kèm.
_Avoid_: Ticket, form submission, ho_so

### Biểu mẫu động & Media

**Template**:
Mẫu phiếu khám động 4 tầng (`Template → Section → Question → Option`) do hệ thống cung cấp để ứng dụng render form khai báo y tế và rẽ nhánh câu hỏi con.
_Avoid_: Form config, schema, survey

**Media Attachment**:
Một tệp hình ảnh đã được lưu trên kho tập trung của hệ thống (kèm mã định danh và URL) để tái sử dụng cho câu trả lời phiếu khám hoặc ảnh tổn thương da.
_Avoid_: Local file, raw image, blob

### Theo dõi tổn thương da & AI

**Lesion Episode**:
Một đợt bùng phát tổn thương da của `Patient`, ghi nhận thời điểm, bối cảnh khởi phát (sau ăn, vận động...) và thuốc đã dùng.
_Avoid_: Flare-up, incident, case

**Lesion Location**:
Một vùng vị trí cụ thể trên cơ thể (ví dụ Mặt, Tay, Đùi) thuộc một `Lesion Episode`.
_Avoid_: Body part, area, spot

**Lesion Milestone**:
Giai đoạn tiến triển của ảnh tổn thương tại một `Lesion Location`, nhận một trong ba giá trị: `start` (khởi phát), `peak` (đỉnh điểm), `normal` (hồi phục).
_Avoid_: Stage, phase, status

**AI Predict Service**:
Dịch vụ trí tuệ nhân tạo độc lập do bên thứ ba cung cấp, nhận ảnh tổn thương da và trả về số lượng nốt sẩn cùng chỉ số AUAS cục bộ.
_Avoid_: Backend AI, ML model

### Thang điểm UAS7

**UAS7**:
Thang điểm đánh giá mức độ hoạt động của bệnh mề đay theo chu kỳ 7 ngày, tổng hợp từ điểm hằng ngày gồm `HSS7` và `ISS7`.
_Avoid_: Daily score, allergy score

**HSS7**:
Điểm đánh giá mức độ ngứa trong ngày (thang điểm từ 0 đến 3) dùng trong `UAS7`.
_Avoid_: Itch rating

**ISS7**:
Điểm đánh giá số lượng mảng sẩn phù trong ngày (thang điểm từ 0 đến 3) dùng trong `UAS7`.
_Avoid_: Hives score

### Cận lâm sàng & Điều trị

**Lab Request**:
Yêu cầu xét nghiệm do `Doctor` chỉ định cho một `Medical Record`, gồm một hoặc nhiều hạng mục xét nghiệm (ví dụ IgE, Công thức máu) và kết quả tương ứng.
_Avoid_: Test order, exam request

**Prescription**:
Đơn thuốc điện tử do `Doctor` kê cho một `Medical Record`, gồm ghi chú chỉ dẫn và danh sách thuốc chi tiết (liều dùng, tần suất, thời gian điều trị).
_Avoid_: Medicine list, drug order
