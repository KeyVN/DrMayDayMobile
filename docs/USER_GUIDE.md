# Hướng dẫn sử dụng DrMayDay Mobile

Tài liệu hướng dẫn sử dụng chi tiết cho **Patient** (Bệnh nhân) và **Doctor** (Bác sĩ) trên ứng dụng **DrMayDay Mobile** (Android & iOS, hệ giao diện **Warm Paper & Ink V3** với phông chữ `Be Vietnam Pro`), khớp 100% với luồng màn hình thực tế và bảng thuật ngữ chuẩn trong [`GLOSSARY.md`](../GLOSSARY.md).

---

## Mục lục

1. [Thuật ngữ chính](#1-thuật-ngữ-chính)
2. [Hướng dẫn cho Patient (Bệnh nhân)](#2-hướng-dẫn-cho-patient-bệnh-nhân)
   - [2.1. Đăng nhập, Đăng ký & Quên mật khẩu (A1)](#21-đăng-nhập-đăng-ký--quên-mật-khẩu-a1)
   - [2.2. Hồ sơ cá nhân, Cấu hình thông báo, Đổi mật khẩu & Đăng xuất (A1)](#22-hồ-sơ-cá-nhân-cấu-hình-thông-báo-đổi-mật-khẩu--đăng-xuất-a1)
   - [2.3. Phân loại triệu chứng & Khai báo Medical Record (A2)](#23-phân-loại-triệu-chứng--khai-báo-medical-record-a2)
   - [2.4. Xem Kết quả Lab Request & Prescription (A2)](#24-xem-kết-quả-lab-request--prescription-a2)
   - [2.5. Theo dõi tổn thương da 3 cấp & AI Predict Service (A3)](#25-theo-dõi-tổn-thương-da-3-cấp--ai-predict-service-a3)
   - [2.6. Chấm điểm & Chỉnh sửa điểm UAS7 hằng ngày, Biểu đồ (A4)](#26-chấm-điểm--chỉnh-sửa-điểm-uas7-hằng-ngày-biểu-đồ-a4)
   - [2.7. Hộp thư Thông báo, Banner Foreground & Deep-link](#27-hộp-thư-thông-báo-banner-foreground--deep-link)
3. [Hướng dẫn cho Doctor (Bác sĩ — Không gian V3)](#3-hướng-dẫn-cho-doctor-bác-sĩ--không-gian-v3)
   - [3.1. Đăng nhập, Thanh điều hướng 4 Tab V3 & Hồ sơ Bác sĩ](#31-đăng-nhập-thanh-điều-hướng-4-tab-v3--hồ-sơ-bác-sĩ)
   - [3.2. Trang chủ Bác sĩ & Tác vụ nhanh](#32-trang-chủ-bác-sĩ--tác-vụ-nhanh)
   - [3.3. Lịch khám & Kiểm tra đồng bộ HIS](#33-lịch-khám--kiểm-tra-đồng-bộ-his)
   - [3.4. Bệnh nhân, Hồ sơ Bệnh nhân (`DoctorPatientRecords`) & Tạo Bệnh án mới](#34-bệnh-nhân-hồ-sơ-bệnh-nhân-doctorpatientrecords--tạo-bệnh-án-mới)
   - [3.5. Hàng đợi khám & Tiếp nhận ca](#35-hàng-đợi-khám--tiếp-nhận-ca)
   - [3.6. Không gian Bệnh án Lâm sàng V3 (14 màn hình / 9 nhóm CSU–CIndU)](#36-không-gian-bệnh-án-lâm-sàng-v3-14-màn-hình--9-nhóm-csucindu)
   - [3.7. Cầu nối Dynamic Form (`DoctorCaseDetail`) & Cận lâm sàng / Kê đơn đầy đủ (`ClinicalFlow`)](#37-cầu-nối-dynamic-form-doctorcasedetail--cận-lâm-sàng--kê-đơn-đầy-đủ-clinicalflow)
4. [Xử lý khi mất mạng (Offline Read-only & Bản nháp Bác sĩ V3 — ADR-0004)](#4-xử-lý-khi-mất-mạng-offline-read-only--bản-nháp-bác-sĩ-v3--adr-0004)
5. [Xử lý khi AI Predict Service quá hạn hoặc lỗi (Fallback — ADR-0006)](#5-xử-lý-khi-ai-predict-service-quá-hạn-hoặc-lỗi-fallback--adr-0006)
6. [Bảng mã lỗi thường gặp](#6-bảng-mã-lỗi-thường-gặp)

---

## 1. Thuật ngữ chính

| Thuật ngữ                                 | Ý nghĩa                                                                                                                                      |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Patient**                               | Người bệnh sử dụng ứng dụng để khai báo y tế, theo dõi tổn thương da, chấm/sửa điểm `UAS7`, cấu hình thông báo và xem kết quả XN/đơn thuốc.  |
| **Doctor**                                | Bác sĩ sử dụng ứng dụng để quản lý lịch khám, bệnh nhân, tạo/tiếp nhận `Medical Record`, khám lâm sàng 9 nhóm CSU/CIndU, kê đơn và ký chốt.  |
| **Medical Record / Exam**                 | Hồ sơ bệnh án (`CAP`: cấp tính; `MAN`: mạn tính) gắn với `Patient` và `Doctor`, có thể chứa nhiều lượt khám (`Exam`).                        |
| **CSU / CIndU**                           | Mày đay tự phát mạn tính (`CSU`: Type I, Type IIb, Chồng lấp) và Mày đay cảm ứng mạn tính (`CIndU`: 7 nhóm tác nhân kích thích).             |
| **PROMs**                                 | Bộ thang điểm người bệnh báo cáo trong bệnh án mạn tính: `UCT` (0–16), `AECT` (0–16), `DLQI` (0–30), `CU-Q2oL` (0–100).                      |
| **HIS (Nguồn dữ liệu)**                   | Nhãn truy xuất nguồn gốc dữ liệu hiển thị trên không gian Bác sĩ V3 (`HIS`, `BN nhập`, `Hệ thống`, `BS nhập`).                               |
| **Template**                              | Mẫu phiếu khám động 4 tầng (`Template → Section → Question → Option`) hỗ trợ rẽ nhánh câu hỏi con.                                           |
| **Media Attachment**                      | Tệp hình ảnh đã nén (`1920px` JPG) và tải lên kho tập trung để gắn vào phiếu khám, tổn thương da 3 mốc hoặc kho ảnh tổn thương của Bác sĩ.   |
| **Lesion Episode / Location / Milestone** | Cấu trúc 3 cấp theo dõi tổn thương da: Đợt bùng phát → Vị trí trên Body Map → 3 mốc tiến triển (`start`, `peak`, `normal`).                  |
| **AI Predict Service**                    | Dịch vụ AI độc lập gợi ý số nốt sẩn (`hives_count`), chỉ số AUAS cục bộ (`local_auas`) và ảnh khoanh vùng (có fallback nhập tay sau 5 giây). |
| **UAS7 / HSS7 / ISS7**                    | Thang điểm 7 ngày (`0–42`), tổng hợp từ điểm ngứa ngày (`HSS7`, 0–3) và điểm số mảng sẩn phù ngày (`ISS7`, 0–3).                             |
| **Lab Request / Prescription**            | Phiếu chỉ định/kết quả xét nghiệm và đơn thuốc điện tử (hỗ trợ **Gợi ý từ danh mục thuốc** và chỉ dẫn ngừng thuốc trước test).               |

---

## 2. Hướng dẫn cho Patient (Bệnh nhân)

Sau khi đăng nhập bằng tài khoản `PATIENT`, ứng dụng mở giao diện 5 tab ở thanh điều hướng dưới cùng (tự động ẩn khi mở bàn phím):

- **Bệnh án** (`MedicalRecordHistory`)
- **UAS7** (`Uas7DailyScore`)
- **Tổn thương** (`LesionEpisodeList`)
- **Thông báo** (`NotificationList`)
- **Hồ sơ** (`ProfileHome`)

### 2.1. Đăng nhập, Đăng ký & Quên mật khẩu (A1)

1. **Đăng nhập**:
   - Nhập **Số điện thoại hoặc Email** và **Mật khẩu** (có biểu tượng mắt để hiện/ẩn mật khẩu), sau đó nhấn **Đăng nhập** (nút tự khóa khi thiết bị ngoại tuyến).
   - Ứng dụng tự động gia hạn phiên ngầm bằng **Silent Refresh Token** (`POST /api/v1/auth/refresh`); chỉ hiển thị thông báo hết phiên và yêu cầu đăng nhập lại khi cả `refresh_token` cũng hết hạn hoặc bị thu hồi.
   - Khi vừa đổi mật khẩu thành công, màn hình hiển thị thanh thông báo xanh (`SuccessBanner`): _"Đổi mật khẩu thành công. Vui lòng đăng nhập lại."_
2. **Đăng ký tài khoản**:
   - Từ màn hình **Đăng nhập**, nhấn **Đăng ký ngay**.
   - Chọn **Vai trò tài khoản \*** (**Bệnh nhân** hoặc **Bác sĩ**).
   - Điền **Họ và tên**, **Số điện thoại**, **Email (tùy chọn)**, **Mật khẩu** (tối thiểu 6 ký tự), **Xác nhận mật khẩu**, rồi nhấn **Đăng ký** để vào thẳng giao diện đúng với vai trò đã chọn.
3. **Quên mật khẩu & Đặt lại mật khẩu**:
   - Từ màn hình **Đăng nhập**, nhấn **Quên mật khẩu**.
   - Nhập **Số điện thoại hoặc Email** rồi nhấn **Gửi mã OTP** (hoặc nhấn **Đã có mã OTP? Đặt lại mật khẩu ngay** nếu đã nhận được mã trước đó).
   - Ở màn hình **Đặt lại mật khẩu**, kiểm tra **Số điện thoại hoặc Email**, nhập **Mã OTP** (tối thiểu 4 ký tự, chuẩn 6 chữ số), **Mật khẩu mới** (tối thiểu 6 ký tự), **Xác nhận mật khẩu mới**, rồi nhấn **Xác nhận đặt lại mật khẩu**.
   - Để hủy giữa chừng, dùng nút quay lại trên thanh tiêu đề; sau khi đặt lại mật khẩu thành công, màn hình hiện nút **Quay lại Đăng nhập**.

### 2.2. Hồ sơ cá nhân, Cấu hình thông báo, Đổi mật khẩu & Đăng xuất (A1)

Mở tab **Hồ sơ** (`ProfileHome`):

- **Cập nhật thông tin cá nhân**: Thẻ tóm tắt đầu màn hình hiển thị ảnh đại diện chữ cái (`AvatarBadge`) và vai trò. Chỉnh sửa **Họ và tên**, giới tính (**Nam** / **Nữ** / **Khác**), **Năm sinh**, **Nghề nghiệp**, **Dân tộc**, **Số nhà / Thôn / Xóm**, **Phường / Xã / Quận**, **Tỉnh / Thành phố**, **Nơi làm việc / Học tập**, **Số thẻ BHYT**, **Hạn sử dụng thẻ BHYT** (chọn trực tiếp qua bộ chọn lịch `DatePickerField` định dạng `DD/MM/YYYY`, có nút **Hôm nay** / **Xóa** / **Đóng**), **Họ tên người thân**, **SĐT người thân**, rồi nhấn **Lưu hồ sơ**.
- **Cấu hình thông báo** (đồng bộ 2 chiều với máy chủ):
  - Nhấn **Cấu hình thông báo** để quản lý 4 công tắc: **Nhắc lịch tái khám**, **Kết quả xét nghiệm**, **Nhắc chấm điểm UAS7 hằng ngày**, **Âm thanh thông báo**, hoặc nhấn **Khôi phục mặc định**.
  - Mọi thay đổi được đồng bộ 2 chiều qua máy chủ (`GET/PUT /api/v1/notification-settings`) và lưu cache cục bộ; khi ngoại tuyến công tắc tự khóa, và nếu máy chủ báo lỗi ứng dụng tự hoàn nguyên trạng thái trước đó kèm thanh thông báo lỗi.
- **Đổi mật khẩu**: Nhấn **Đổi mật khẩu**, nhập **Mật khẩu hiện tại**, **Mật khẩu mới** (tối thiểu 6 ký tự và phải khác mật khẩu hiện tại), **Xác nhận mật khẩu mới**, rồi nhấn **Cập nhật mật khẩu**. Sau khi đổi thành công, ứng dụng **tự động đăng xuất** và chuyển về màn **Đăng nhập** kèm thanh thông báo xanh.
- **Đăng xuất**: Nhấn **Đăng xuất** để gửi yêu cầu thu hồi `refresh_token` lên máy chủ (`POST /api/v1/auth/logout`), xóa token khỏi Keychain và xóa toàn bộ cache dữ liệu y tế nhạy cảm trong MMKV.

### 2.3. Phân loại triệu chứng & Khai báo Medical Record (A2)

Mở tab **Bệnh án**:

1. **Xem lịch sử**: Màn hình **Lịch sử bệnh án** có bộ lọc chip theo trạng thái (**Tất cả**, **Bản nháp**, **Chờ tiếp nhận**, **Đang khám**, **Đã hoàn tất**, **Đã hủy**) và huy hiệu **Bộ nhớ đệm** khi dữ liệu được đọc từ cache cục bộ.
2. **Tạo `Medical Record` mới**:
   - Nhấn **Tạo bệnh án mới** để vào màn hình **Phân loại triệu chứng**.
   - Chọn câu trả lời cho các câu hỏi phân loại, rồi nhấn **Phân loại & Tiếp tục** để hệ thống chọn đúng `Template` (trường hợp vào thẳng màn tạo bệnh án chưa có `templateId`, màn hình cung cấp bộ chọn mẫu `TemplatePickerView`).
3. **Điền biểu mẫu động (`Template → Section → Question → Option`)**:
   - Màn hình **Khai báo bệnh án** hiển thị từng phần (Section) kèm điều hướng **Quay lại** / **Tiếp theo**; câu hỏi kiểu ngày sử dụng bộ chọn lịch `DatePickerField`.
   - Khi đổi đáp án câu hỏi cha làm ẩn câu hỏi con, dữ liệu câu hỏi con được giữ tạm trong lúc thao tác nhưng tự động loại bỏ khi gửi.
   - Với câu hỏi cho phép đính kèm ảnh (`allow_image` / `trigger_image_upload`), nhấn **Thư viện** hoặc **Chụp ảnh** để tải tối đa **10 ảnh** (định dạng JPEG, PNG, WEBP, HEIC; dung lượng tối đa `10MB`/ảnh; nén tự động về `.jpg` `1920px` và tải song song tối đa 3 ảnh/lượt). Trên Android ứng dụng xin quyền máy ảnh/xác nhận thư viện; trên iOS thư viện ảnh mở thẳng `PHPickerViewController`. Ảnh lỗi có thể thử lại riêng từng ảnh hoặc gỡ liên kết.
   - Chọn chế độ nộp ở cuối biểu mẫu: **Nộp chính thức** (nhấn **Nộp bệnh án** → trạng thái `pending`) hoặc **Lưu bản nháp** (nhấn **Lưu bản nháp** → trạng thái `draft`).
4. **Cập nhật câu trả lời**:
   - Với `Medical Record` ở trạng thái `draft`, `pending` hoặc `in_progress`, mở **Chi tiết bệnh án**, chỉnh sửa phần câu hỏi của `Patient` và nhấn **Cập nhật câu trả lời**.
   - Khi `Medical Record` đã `completed` (**Đã hoàn tất**) hoặc `cancelled` (**Đã hủy**), hồ sơ tự chuyển sang chế độ chỉ xem.

### 2.4. Xem Kết quả Lab Request & Prescription (A2)

Trong màn hình **Chi tiết bệnh án**:

- Nhấn **Xét nghiệm** để mở **Kết quả xét nghiệm**, theo dõi từng hạng mục đã có kết quả hoặc đang chờ kết quả do `Doctor` cập nhật.
- Nhấn **Đơn thuốc** để mở **Đơn thuốc điện tử**, xem lời dặn chung và chi tiết từng thuốc (tên thuốc, liều dùng, tần suất, số ngày, cách dùng).

### 2.5. Theo dõi tổn thương da 3 cấp & AI Predict Service (A3)

Mở tab **Tổn thương** theo đúng cấu trúc 3 cấp (`Lesion Episode → Lesion Location → Lesion Milestone`):

1. **Cấp 1 — `Lesion Episode` (Đợt bùng phát)**:
   - Tại **Tổn thương da**, nhấn **+ Ghi nhận đợt bùng phát mới** (hoặc chọn **Sửa** / **Xóa** trên từng đợt đã tạo).
   - Nhập **Tên đợt bùng phát**, **Thời điểm khởi phát** (qua `DatePickerField`, có nút nhanh **Hiện tại**), chọn bối cảnh khởi phát (hoặc **Bối cảnh khác**), nhập **Thuốc đã dùng**, **Đã dùng cách đây** (chọn đơn vị **Giờ (hour)** hoặc **Ngày (day)**), **Mô tả thêm**, rồi nhấn **Tiếp tục chọn vị trí** (hoặc **Lưu thay đổi**).
2. **Cấp 2 — `Lesion Location` (Vị trí tổn thương & Body Map)**:
   - Chạm vùng cơ thể trên **Body Map SVG** (`Mặt trước` / `Mặt sau`), nhập **Mô tả vị trí**, rồi nhấn **Thêm vị trí & Chụp ảnh**.
   - Trên danh sách vị trí đã lưu, nhấn **Ảnh tiến triển (3 mốc)** để xem/thêm ảnh hoặc nhấn nút xóa để gỡ vị trí.
3. **Cấp 3 — `Lesion Milestone` (Ảnh 3 mốc & AI Predict)**:
   - Chọn mốc tiến triển: **Khởi phát** (`start`), **Đỉnh điểm** (`peak`), hoặc **Hồi phục** (`normal`).
   - Tại mục **Ảnh tổn thương (bước 1: tải ảnh lên)**, chọn/chụp ảnh tải lên thành `Media Attachment`.
   - Sau khi tải xong, nhấn **Phân tích AI (Gợi ý số nốt sẩn)** để gọi `AI Predict Service` (hiện đang ở chế độ mock/fallback chờ triển khai dịch vụ AI); kết quả tự điền **Số nốt sẩn (`hives_count`)**, **Chỉ số AUAS cục bộ** và hiển thị **Ảnh khoanh vùng tổn thương** (vẫn sửa thủ công được).
   - Kiểm tra **Thời điểm chụp** (có nút nhanh **Hiện tại**), nhập **Ngứa (0–10)**, **Đau (0–10)**, **Rát (0–10)**, **Số nốt sẩn (tùy chọn)**, **Chỉ số AUAS cục bộ (tùy chọn)**, rồi nhấn **Lưu ảnh tổn thương** (cũng có thể xóa ảnh đã lưu trong danh sách).

### 2.6. Chấm điểm & Chỉnh sửa điểm UAS7 hằng ngày, Biểu đồ (A4)

Mở tab **UAS7**:

1. **Điều kiện chấm điểm**: Cần có ít nhất một bệnh án đang hoạt động (`draft`/`pending`/`in_progress`). Nếu chưa có, màn hình hiển thị hướng dẫn **Chưa đủ điều kiện chấm điểm UAS7**.
2. **Chọn ngày & Chấm điểm mới** (`Uas7DailyScore`):
   - Chọn **Ngày chấm điểm** bằng bộ chọn lịch `DatePickerField` (hôm nay hoặc ngày quá khứ, tối đa đến hôm nay).
   - Chọn mức điểm **HSS7** (mức độ ngứa trong ngày: `0` – Không ngứa đến `3` – Nặng) và **ISS7** (số lượng mảng sẩn phù trong ngày: `0` – Không có sẩn đến `3` – Nặng > 50).
   - Nhập ghi chú (tùy chọn) và nhấn **Gửi điểm UAS7 hôm nay** (hoặc **Gửi điểm UAS7 ngày DD/MM/YYYY**).
   - Mỗi ngày chỉ được tạo **một** bản ghi điểm (gửi trùng ngày bị chặn với mã `1010`).
3. **Chỉnh sửa điểm đã chấm**:
   - Khi ngày đang chọn đã có điểm, nhấn **Chỉnh sửa điểm hôm nay** (hoặc **Chỉnh sửa điểm ngày DD/MM/YYYY**) để bật chế độ chỉnh sửa (_"Đang chỉnh sửa điểm UAS7 ngày..."_).
   - Thay đổi lại mức điểm **HSS7** / **ISS7** rồi nhấn **Lưu thay đổi điểm...** (gọi `PUT /api/v1/uas7-scores/:scoreId`), hoặc nhấn **Hủy chỉnh sửa** để bỏ qua.
   - **Lưu ý**: Trường **Ghi chú** được giữ nguyên khi chỉnh sửa điểm trong ngày, ứng dụng không có nút xóa điểm, và thao tác lưu/sửa bị khóa khi ngoại tuyến.
4. **Xem lịch sử & Biểu đồ** (`Uas7History`):
   - Nhấn **Xem lịch sử & Biểu đồ UAS7** để theo dõi xu hướng 7 ngày và nhật ký điểm từng ngày.

### 2.7. Hộp thư Thông báo, Banner Foreground & Deep-link

- **Banner nổi khi app đang mở (`ForegroundNotificationBanner`)**: Khi nhận thông báo đẩy trong lúc đang sử dụng ứng dụng, banner tự trượt xuống ở đầu màn hình (hiển thị tối đa 5 giây) kèm nút **Đóng**; chạm trực tiếp vào banner để mở màn hình đích và tự làm mới hộp thư.
- **Hộp thư Thông báo**: Mở tab **Thông báo** (hoặc biểu tượng chuông phía Bác sĩ), hỗ trợ **4 chip lọc** (**Tất cả**, **Chưa đọc**, **Lịch khám**, **Xét nghiệm**), phân trang (**Trang trước** / **Trang sau**), chạm để đánh dấu đã đọc & điều hướng (deep-link), hoặc nhấn xóa từng thông báo.
- **Điều hướng Deep-link cô lập vai trò**:
  - **Patient**: `lab_result` / `patient_lab:<id>` → **Kết quả xét nghiệm**; `rx:<id>` / `prescription:<id>` → **Đơn thuốc điện tử**; `uas7:<date>` → **Chấm điểm UAS7**; `uas7_history:<id>` → **Lịch sử UAS7**; `appointment` / mã hồ sơ → **Chi tiết bệnh án**.
  - **Doctor V3**: `doctor_case:<id>` / mã hồ sơ → **Tóm tắt trước khám** (`DoctorPreExamSummary`); `clinical_lab:<id>` → **Cận lâm sàng** (`DoctorLabs`); `clinical_rx:<id>` → **Điều trị** (`DoctorTreatment`); `appointment` → **Lịch khám** (`DoctorSchedule`); `lab_result` → **Trang chủ** (`DoctorHome`).
  - Mọi đường dẫn chéo vai trò giữa `Patient` và `Doctor` đều bị chặn (`CROSS_ROLE_DENIED`).

---

## 3. Hướng dẫn cho Doctor (Bác sĩ — Không gian V3)

### 3.1. Đăng nhập, Thanh điều hướng 4 Tab V3 & Hồ sơ Bác sĩ

- Đăng nhập trên màn hình **Đăng nhập** bằng tài khoản `DOCTOR` (SĐT hoặc Email).
- Hệ thống mở không gian Bác sĩ V3 (`DoctorRootStack`) cô lập hoàn toàn khỏi giao diện Bệnh nhân, với **thanh điều hướng đáy 4 tab** (tự ẩn khi bàn phím mở trên Android):
  1. **Trang chủ** (`DoctorHome` — màn hình mặc định sau đăng nhập)
  2. **Bệnh nhân** (`DoctorPatientsList`)
  3. **Lịch khám** (`DoctorSchedule`)
  4. **Hồ sơ** (`ProfileHome`)
- **Hộp thư Thông báo của Bác sĩ** (`DoctorNotificationsTab`) mở qua **biểu tượng Chuông** (có huy hiệu số chưa đọc) ở góc trên **Trang chủ**, hoặc từ **Tác vụ nhanh**.
- **Hồ sơ Bác sĩ**: Mở tab **Hồ sơ** để cập nhật thông tin cá nhân, xem/đổi **Chi nhánh công tác** (`GET/PUT /api/v1/profile/employee` & `GET /api/v1/branches`), quản lý **Cấu hình thông báo** (đồng bộ 2 chiều), **Đổi mật khẩu** và **Đăng xuất**.

### 3.2. Trang chủ Bác sĩ & Tác vụ nhanh

Tại màn hình **Trang chủ** (`DoctorHome`):

- Hiển thị lời chào (`Chào BS.`), thẻ **PHÒNG KHÁM MÀY ĐAY** (số hồ sơ hôm nay), và **3 ô chỉ số KPI** (**Đang chờ**, **Đang khám / Tái khám**, **Hoàn tất** — chạm vào từng ô để nhảy thẳng tới **Hàng đợi khám** đã lọc sẵn theo trạng thái tương ứng).
- Danh sách **Cần xử lý** (top 3 ca ưu tiên kèm cảnh báo dị ứng nếu có) — chạm vào ca để mở **Tóm tắt trước khám** (`DoctorPreExamSummary`).
- Thanh **Tiến độ hôm nay** và nút **Tác vụ nhanh** mở Bottom Sheet gồm **6 lối tắt**: Danh sách bệnh nhân, Hàng đợi chờ khám, Lịch khám, Hộp thư thông báo, Hồ sơ & Cài đặt, Kiểm tra đồng bộ HIS.

### 3.3. Lịch khám & Kiểm tra đồng bộ HIS

Mở tab **Lịch khám** (`DoctorSchedule`):

- Lọc danh sách lịch hẹn theo 4 chip: **Hôm nay**, **Tuần này**, **Tái khám**, **Tất cả** (`GET /api/v1/doctor/schedule`).
- Chạm vào từng lượt hẹn để mở thẳng **Tóm tắt trước khám** (`DoctorPreExamSummary`).
- Hỗ trợ hiển thị trạng thái đồng bộ nguồn dữ liệu `HIS` và nút thử đồng bộ lại khi gặp lỗi.

### 3.4. Bệnh nhân, Hồ sơ Bệnh nhân (`DoctorPatientRecords`) & Tạo Bệnh án mới

Mở tab **Bệnh nhân** (`DoctorPatientsList`):

1. **Danh sách & Tìm kiếm nâng cao**:
   - Duyệt danh sách bệnh nhân phân trang (5 bản ghi/trang), chạm nút lọc để mở **Tìm kiếm bệnh nhân** (`DoctorPatientSearch`: lọc theo từ khóa Họ tên/SĐT/BHYT, **Giới tính** `Tất cả`/`Nam`/`Nữ`/`Khác`, năm sinh chính xác hoặc khoảng **Năm sinh từ** – **Năm sinh đến**) → xem kết quả ở `DoctorPatientSearchResults`.
2. **Tạo mới bệnh nhân** (`DoctorPatientCreate`):
   - Nhấn **+ Tạo mới bệnh nhân**, điền thông tin bắt buộc (**Họ và tên \***, **Số điện thoại \***, **Giới tính \***, **Năm sinh**...), chọn **Hạn sử dụng BHYT** bằng `DatePickerField`, thông tin người thân, rồi nhấn **Lưu hồ sơ bệnh nhân**.
3. **Hồ sơ theo từng bệnh nhân (`DoctorPatientRecords`)**:
   - Chạm vào một bệnh nhân bất kỳ để mở màn hình **Hồ sơ bệnh nhân** hiển thị thẻ thông tin bệnh nhân và toàn bộ lịch sử bệnh án (có chip lọc trạng thái, nút **Xem tóm tắt**, **Tiếp nhận ca**, **Xem chi tiết ca**).
   - Nhấn **+ Tạo bệnh án mới** để khởi tạo bệnh án hộ bệnh nhân. Hệ thống tự kiểm tra hồ sơ đang hoạt động: nếu bệnh nhân đã có hồ sơ `draft`/`pending`/`in_progress` (hoặc thiết bị đang ngoại tuyến), nút tạo mới tự khóa để tránh lỗi xung đột `1010`.
4. **Tạo bệnh án hộ bệnh nhân (`DoctorCreateMedicalRecord`)**:
   - Chọn 1 trong 2 chế độ: **Phân loại nhanh** (trả lời câu hỏi phân loại để chọn `Template`) hoặc **Chọn mẫu trực tiếp**.
   - Điền biểu mẫu động (Bác sĩ được cấp quyền điền thay cả các section `patient`), sau đó nhấn **Tạo & Tiếp nhận bệnh án**. Hệ thống tự động tạo hồ sơ, liên kết ảnh đính kèm, tự tiếp nhận ca (`claim`) và mở thẳng **Bệnh án lâm sàng V3 (`DoctorClinicalRecordHub`)** (nếu bước tự tiếp nhận gặp lỗi sẽ quay về `DoctorPatientRecords` kèm thông báo hướng dẫn).

### 3.5. Hàng đợi khám & Tiếp nhận ca

Mở **Hàng đợi khám** (`DoctorPendingQueue`) từ các ô KPI trên Trang chủ hoặc Tác vụ nhanh:

- Lọc theo trạng thái (**Chờ tiếp nhận**, **Đang khám**, **Hoàn tất**, **Đã hủy**, **Tất cả**), tìm theo mã/tên bệnh nhân, chọn số lượng hiển thị mỗi trang (**5 hồ sơ** / **10 hồ sơ**), chuyển trang bằng **Trang trước** / **Trang sau**.
- Nhấn **Xem tóm tắt** để xem nhanh thông tin hồ sơ (`medrec06`), nhấn **Tiếp nhận ca** (`medrec07`) với ca `pending` (nếu có bác sĩ khác vừa nhận sẽ báo xung đột **Mã 1010** kèm nút **Tải lại hàng đợi**), hoặc nhấn mở ca — các thao tác mở/nhận ca đều dẫn vào **Tóm tắt trước khám** (`DoctorPreExamSummary`).

### 3.6. Không gian Bệnh án Lâm sàng V3 (14 màn hình / 9 nhóm CSU–CIndU)

Đây là luồng khám chuyên khoa chính của Bác sĩ V3 cho cả bệnh án **Mày đay mạn tính (`MAN` — 9 nhóm)** và **Mày đay cấp tính (`CAP` — 8 nhóm, ẩn Nhóm 6 Test CIndU)**:

1. **Tóm tắt trước khám (`DoctorPreExamSummary`) & Nguồn dữ liệu (`DoctorDataSource`)**:
   - Hiển thị dải cảnh báo đỏ ngay đầu màn hình nếu bệnh nhân có tiền sử dị ứng/phản vệ, nút tiếp nhận ca nếu hồ sơ đang `pending`, 4 ô KPI (**UAS7**, **UCT**, **Phù mạch**, **Tuân thủ**), thanh tiến độ hoàn thành (`N/9` với `MAN` hoặc `N/8` với `CAP`), nút **Dữ liệu đã khai** (mở `DoctorDataSource` xem nguồn gốc `HIS` / `BN nhập` / `Hệ thống`) và nút **Mở bệnh án** (vào `DoctorClinicalRecordHub`).
2. **Trung tâm Bệnh án Lâm sàng (`DoctorClinicalRecordHub`)**:
   - Đầu màn hình gắn cố định **`PatientStrip`** (thông tin bệnh nhân, trạng thái đồng bộ bản nháp ngoại tuyến và nút **Đồng bộ ngay**) cùng thanh bước nhanh **`ClinicalStepNavBar`** (11 bước).
   - Khi ca đang `in_progress`, đúng bác sĩ phụ trách, có mạng và chưa có phiên khám, Hub **tự động khởi tạo lượt khám đầu tiên (`POST /api/v1/exams`)**.
   - Nhập trực tiếp **Nhóm 1 — Phần lưu trữ** (chọn lưu mẫu huyết thanh Có/Không) và **Nhóm 2 — Định hướng chẩn đoán căn nguyên** (số tuần khởi phát; ở bệnh án `MAN` chọn biểu hiện **Chỉ sẩn phù** / **Chỉ phù mạch** / **Cả hai** — hệ thống tự ẩn/hiện mục con tương ứng).
   - Danh sách Checklist điều hướng vào các nhóm tiếp theo:
     - **Nhóm 2a — Đánh giá sẩn phù (`DoctorWheal`)**: Hình thái, đặc điểm sẩn phù, yếu tố khởi phát/làm nặng, đối chiếu KPI UAS7/ISS7/HSS7/Ảnh.
     - **Nhóm 2b — Đánh giá phù mạch (`DoctorAngioedema`)**: 9 vị trí sưng (tự bật **cảnh báo đỏ cấp cứu đường thở** ngay khi chọn **Lưỡi** hoặc **Thanh quản**), tính chất 1 bên/2 bên, tần suất, AAS7/AECT.
     - **Nhóm 3 — Bệnh sử & tiền sử (`DoctorHistory`)**: Các đợt trước, tiền sử thuốc đã dùng (qua `DoctorDrugHistorySheet`), tiền sử bản thân/dị ứng/nhiễm trùng và gia đình.
     - **Nhóm 4 — Khám thực thể (`DoctorPhysicalExam`)**: Sinh hiệu kèm cảnh báo tức thì khi sốt ≥ 38°C, tụt huyết áp < 90/60 hoặc SpO2 < 94%, và các dấu hiệu khám lâm sàng `MAN`/`CAP`.
     - **Nhóm 5 — Cận lâm sàng (`DoctorLabs`)**: Tách bạch kết quả đồng bộ từ `HIS` và xét nghiệm miễn dịch đặc hiệu (`ASST`, `BAT`, `IgE kháng TPO`, `IgE kháng IL-24`, `ANA HEp-2` qua `DoctorLabEntrySheet`), kèm lối mở phiếu chỉ định `ClinicalFlow/LabRequest`.
     - **Nhóm 6 (chỉ `MAN`) — Test CIndU & PROMs (`DoctorCinduTest`)**: Theo dõi ngừng thuốc trước test, 7 nhóm test kích thích (`DoctorStimulationTestSheet` kèm điểm NRS ngứa/đau/rát) và **4 thang điểm PROMs** (`UCT`, `AECT`, `DLQI`, `CU-Q2oL` đồng bộ qua `/api/v1/exams/:examId/proms`).
     - **Nhóm 7 (`6` với `CAP`) — Chẩn đoán xác định (`DoctorDiagnosis`)**: Tổng hợp các chỉ số; chọn chẩn đoán chính (`CSU` Type I/IIb/Chồng lấp, 7 nhóm `CIndU`, phù mạch đơn thuần) hoặc mức độ nặng & yếu tố khởi phát của `CAP`.
     - **Nhóm 8 (`7` với `CAP`) — Điều trị & Gợi ý thuốc (`DoctorTreatment`)**: Phác đồ kháng H1 thế hệ 2 bậc thang, điều trị phối hợp, mở **`DoctorDrugOrderSheet`** để kê thuốc nhanh có **Gợi ý từ danh mục thuốc** (tự gợi ý tối đa 5 thuốc theo tên/hoạt chất/nhóm từ `GET /api/v1/medicines`, tự chuyển nhập tay khi ngoại tuyến), mở **`DoctorStopMedicationSheet`** lập chỉ dẫn ngừng thuốc trước test (có lưu nháp cục bộ khi mất mạng), hoặc bấm **Kê đơn đầy đủ (nhiều thuốc)** sang `ClinicalFlow/Prescription`.
     - **Nhóm 9a (`8` với `CAP`) — Ảnh tổn thương (`DoctorPhotos`)**: Thư viện hợp nhất ảnh bác sĩ và ảnh bệnh nhân (nhóm _Hôm nay_ / _Lần khám trước_), chụp/chọn ảnh qua `DoctorPhotoCaptureSheet` (4 phân loại mục đích: `Sẩn phù`, `Phù mạch`, `Da vẽ nổi`, `Khác`, tải trực tiếp lên `/api/v1/attachments`), phóng to và xóa ảnh.
     - **Nhóm 9b (`9` với `CAP`) — Hẹn khám & tóm tắt (`DoctorFollowUp`)**: Chọn ngày tái khám bằng `DatePickerField`, tóm tắt lần khám, kế hoạch lần sau, dặn dò và xem dòng thời gian lịch sử khám bệnh nhân.
3. **Kiểm tra & Ký xác nhận 3 bước (`DoctorRecordReviewSign`)**:
   - **Bước 1 (`Kiểm tra`)**: Rà soát tỷ lệ hoàn thành các nhóm (`N/9` hoặc `N/8`) và các hạng mục còn thiếu.
   - **Bước 2 (`Ký xác nhận`)**: Nhập **Họ tên bác sĩ**, **Mã hành nghề**, ký tay trực tiếp trên khung **Chạm để ký**, nhập **Mã PIN 4 số**, sau đó xác nhận chốt bệnh án (`POST /api/v1/medical-records/:id/close`).
   - **Bước 3 (`Hoàn tất`)**: Lưu biên nhận ký điện tử cục bộ, chuyển hồ sơ sang trạng thái `completed` (**Chế độ chỉ xem**, khóa mọi chỉnh sửa) và quay về Trang chủ.

### 3.7. Cầu nối Dynamic Form (`DoctorCaseDetail`) & Cận lâm sàng / Kê đơn đầy đủ (`ClinicalFlow`)

- Từ cuối màn hình **Bệnh án lâm sàng** (`DoctorClinicalRecordHub`), bác sĩ có thể nhấn **Phiếu khai báo Dynamic Form** để mở màn hình `DoctorCaseDetail` xem lại toàn bộ phiếu khai báo động, biểu đồ UAS7, ảnh Lesion và chỉnh sửa section `doctor`/`patdoc` (có nút quay ngược lại **Tóm tắt trước khám** hoặc **Mở không gian bệnh án V3**).
- Từ `DoctorCaseDetail` hoặc trực tiếp từ các màn **Cận lâm sàng** / **Điều trị** của V3, mở luồng `ClinicalFlow`:
  1. **Chỉ định xét nghiệm** (`LabRequest` — nhấn **Chỉ định XN**): Nhập **Tên xét nghiệm**, **Mô tả / Ghi chú hạng mục**, nhấn **+ Thêm hạng mục xét nghiệm** nếu cần, điền **Ghi chú chung** rồi nhấn **Gửi chỉ định xét nghiệm**.
  2. **Nhập kết quả xét nghiệm** (`LabResultEntry` — nhấn **Nhập kết quả**): Điền **Kết quả xét nghiệm** và **Ghi chú kết quả** cho từng hạng mục rồi nhấn **Lưu kết quả**.
  3. **Kê đơn thuốc đầy đủ** (`Prescription` — nhấn **Kê đơn thuốc**): Khi nhập **Tên thuốc**, hệ thống hiển thị khối **Gợi ý từ danh mục thuốc** (tối đa 5 gợi ý từ `/api/v1/medicines`, tự fallback nhập tay khi mất mạng); điền **Liều dùng**, **Tần suất**, **Số ngày**, **Cách dùng**, nhấn **+ Thêm thuốc** nếu kê nhiều thuốc, nhập **Ghi chú chung** rồi nhấn **Kê đơn thuốc**.
- **Lưu ý phân quyền**: Chỉ `Doctor` đang phụ trách ca mới có quyền chỉnh sửa, chỉ định cận lâm sàng và chốt/hủy bệnh án; sai bác sĩ hoặc sai trạng thái bị chặn bằng mã lỗi `1009`.

---

## 4. Xử lý khi mất mạng (Offline Read-only & Bản nháp Bác sĩ V3 — ADR-0004)

Ứng dụng kiểm tra kết nối định kỳ (mỗi `2,5` giây và khi mở lại ứng dụng) và dùng **MMKV mã hóa** kết hợp React Query Persister:

1. **Biểu hiện trên giao diện**:
   - Thanh cảnh báo `OfflineBanner` hiển thị ở đầu màn hình:
     > _"Đang ngoại tuyến — Chế độ chỉ đọc. Bạn có thể xem lại dữ liệu đã lưu nhưng không thể gửi thay đổi."_
2. **Chế độ Chỉ đọc (Read-only) — Áp dụng cho toàn bộ Bệnh nhân & các thao tác chốt phía Bác sĩ**:
   - **Vẫn xem được**: Lịch sử & chi tiết `Medical Record`, cấu trúc `Template`, lịch sử & biểu đồ `UAS7`, thông tin & ảnh `Lesion Episode` đã tải trước đó.
   - **Bị chặn khi ngoại tuyến**: Đăng nhập/Đăng ký/Đổi MK, cập nhật **Cấu hình thông báo**, nộp/cập nhật `Medical Record`, tải ảnh lên (`Media Attachment` / ảnh bác sĩ), chấm hoặc sửa điểm `UAS7`, lưu ảnh tổn thương / gọi AI Predict, tạo mới bệnh nhân, tạo bệnh án hộ, tiếp nhận ca (`claim`), chỉ định XN, kê đơn thuốc mới, và ký chốt/hủy bệnh án.
3. **Bản nháp ngoại tuyến & Tự đồng bộ trên Bệnh án Lâm sàng Bác sĩ V3**:
   - Khi đang mở bệnh án trong không gian **Doctor Clinical V3** mà mất mạng, các chỉnh sửa trên 9 nhóm lâm sàng (kể cả chỉ dẫn ngừng thuốc `stop_instructions` và PROMs) **không bị mất** mà được lưu thành **`Nháp cục bộ`** trong kho MMKV mã hóa kèm số lượng thay đổi chờ đồng bộ hiển thị trên **`PatientStrip`**.
   - Ngay khi có kết nối mạng trở lại, hệ thống **tự động đồng bộ** hàng đợi lên máy chủ (hoặc bác sĩ có thể nhấn nút **Đồng bộ ngay** trên `PatientStrip`). Riêng thao tác tải ảnh và ký chốt ca vẫn yêu cầu có mạng và đồng bộ xong trước khi chốt.

---

## 5. Xử lý khi AI Predict Service quá hạn hoặc lỗi (Fallback — ADR-0006)

`AI Predict Service` chạy trên HTTP client độc lập với **thời gian chờ tối đa 5 giây** và áp dụng cơ chế fallback không chặn luồng lưu ảnh:

1. **Trường hợp quá thời gian chờ (> 5 giây — `fallback_timeout`)**:
   - Khung kết quả hiển thị tiêu đề **"AI phản hồi quá thời gian chờ"** và thông báo:
     > _"Dịch vụ AI phản hồi chậm hơn 5 giây. Bạn vẫn có thể tự nhập số nốt sẩn và chỉ số AUAS cục bộ rồi lưu ảnh bình thường."_
2. **Trường hợp dịch vụ AI lỗi hoặc đang ngoại tuyến (`fallback_error`)**:
   - Khung kết quả hiển thị tiêu đề **"AI tạm thời không khả dụng"** và thông báo:
     > _"Không thể nhận gợi ý từ AI lúc này. Bạn vẫn có thể tự nhập số nốt sẩn và chỉ số AUAS cục bộ rồi lưu ảnh bình thường."_
3. **Cách xử lý cho `Patient`**:
   - Nhấn **Thử lại AI** khi mạng ổn định; **HOẶC** tự nhập **Số nốt sẩn (tùy chọn)** và **Chỉ số AUAS cục bộ (tùy chọn)** (hoặc để trống), điền các điểm ngứa/đau/rát và nhấn **Lưu ảnh tổn thương** bình thường.

---

## 6. Bảng mã lỗi thường gặp

| Mã lỗi chuẩn / Backend / HTTP                      | Ý nghĩa                                                                                                                                      | Cách xử lý                                                                                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `401` / `9998` / `3001` / `3002` / `3003`          | Phiên đăng nhập hết hạn hoặc token không hợp lệ.                                                                                             | Ứng dụng tự thử **Silent Refresh Token** trước; nếu refresh token cũng hết hạn sẽ xóa Keychain + cache MMKV nhạy cảm và chuyển về **Đăng nhập**.  |
| `1003` / `2003`                                    | Sai định dạng tệp ảnh (chỉ hỗ trợ JPEG, PNG, WEBP, HEIC) hoặc dữ liệu không hợp lệ.                                                          | Chọn lại ảnh định dạng hợp lệ hoặc kiểm tra lại giá trị vừa nhập.                                                                                 |
| `1004` / `2004` / `3008` / `3021` / `422`          | Lỗi kiểm tra dữ liệu đầu vào hoặc sai SĐT/Email, mật khẩu, mã OTP (`3008`/`3021` không làm mất phiên nếu đang đăng nhập).                    | Kiểm tra lại thông tin đăng nhập, định dạng ngày/số hoặc mã OTP rồi thử lại.                                                                      |
| `1006` / `6003` / `413`                            | Kích thước tệp ảnh vượt quá giới hạn cho phép (`10MB`).                                                                                      | Chọn ảnh dung lượng nhỏ hơn hoặc chụp lại ở độ phân giải tiêu chuẩn.                                                                              |
| `1008`                                             | Vượt quá số lượng ảnh đính kèm cho phép (tối đa `10` ảnh/lượt hoặc giới hạn `max_images` của câu hỏi).                                       | Gỡ bớt ảnh trước khi thêm ảnh mới.                                                                                                                |
| `1009` / `3102` / `3103` / `3106` / `403`          | Không có quyền thực hiện thao tác (ví dụ `Doctor` khác mở ca không phải của mình, hoặc truy cập chéo vai trò).                               | Kiểm tra lại đúng tài khoản phụ trách ca khám.                                                                                                    |
| `1010` / `3006` / `4006` / `5002` / `6007` / `409` | Xung đột dữ liệu: `UAS7` đã có điểm trong ngày, bệnh nhân đang có bệnh án hoạt động, hoặc ca đã được bác sĩ khác tiếp nhận / đã `completed`. | Với `UAS7`, nhấn **Chỉnh sửa điểm** để cập nhật thay vì gửi mới. Với bệnh án/hàng đợi, kiểm tra lại hồ sơ hiện có hoặc nhấn **Tải lại hàng đợi**. |
| `9994` / `2006` / `3007` / `4001` / `404`          | Không tìm thấy bản ghi hoặc bệnh nhân chưa có bệnh án đang hoạt động.                                                                        | Làm mới màn hình hoặc tạo bệnh án mới trước khi thực hiện thao tác phụ thuộc.                                                                     |
| `9995` / `3022` / `429`                            | Gửi yêu cầu quá nhanh (vượt giới hạn tần suất).                                                                                              | Chờ một lát rồi thử lại.                                                                                                                          |
| `9992` / `9996` / `500`–`504`                      | Lỗi máy chủ nội bộ hoặc dịch vụ tạm thời gián đoạn.                                                                                          | Thử lại sau vài giây; trên Bệnh án Bác sĩ V3 dữ liệu được giữ dưới dạng **Nháp cục bộ** để đồng bộ lại.                                           |
| `NETWORK_ERROR` / `TIMEOUT`                        | Mất kết nối mạng hoặc quá thời gian chờ (**15 giây** API chính, **60 giây** tải ảnh, **5 giây** AI Predict).                                 | Kiểm tra kết nối Wi-Fi/4G/5G và thử lại.                                                                                                          |
