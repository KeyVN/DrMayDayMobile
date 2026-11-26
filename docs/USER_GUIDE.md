# Hướng dẫn sử dụng DrMayDay Mobile

Tài liệu hướng dẫn sử dụng chi tiết cho **Patient** (Bệnh nhân) và **Doctor** (Bác sĩ) trên ứng dụng **DrMayDay Mobile** (Android & iOS), khớp với luồng màn hình thực tế và hệ thống thuật ngữ chuẩn trong `GLOSSARY.md`.

---

## Mục lục

1. [Thuật ngữ chính](#1-thuật-ngữ-chính)
2. [Hướng dẫn cho Patient (Bệnh nhân)](#2-hướng-dẫn-cho-patient-bệnh-nhân)
   - [2.1. Đăng nhập, Đăng ký & Quên mật khẩu (A1)](#21-đăng-nhập-đăng-ký--quên-mật-khẩu-a1)
   - [2.2. Hồ sơ cá nhân & Cấu hình thông báo (A1)](#22-hồ-sơ-cá-nhân--cấu-hình-thông-báo-a1)
   - [2.3. Phân loại triệu chứng & Khai báo Medical Record (A2)](#23-phân-loại-triệu-chứng--khai-báo-medical-record-a2)
   - [2.4. Xem Kết quả Lab Request & Prescription (A2)](#24-xem-kết-quả-lab-request--prescription-a2)
   - [2.5. Theo dõi tổn thương da 3 cấp & AI Predict Service (A3)](#25-theo-dõi-tổn-thương-da-3-cấp--ai-predict-service-a3)
   - [2.6. Chấm điểm UAS7 hằng ngày & Biểu đồ (A4)](#26-chấm-điểm-uas7-hằng-ngày--biểu-đồ-a4)
   - [2.7. Hộp thư Thông báo & Deep-link](#27-hộp-thư-thông-báo--deep-link)
3. [Hướng dẫn cho Doctor (Bác sĩ)](#3-hướng-dẫn-cho-doctor-bác-sĩ)
   - [3.1. Đăng nhập & Cô lập vai trò](#31-đăng-nhập--cô-lập-vai-trò)
   - [3.2. Hàng đợi khám & Tiếp nhận ca](#32-hàng-đợi-khám--tiếp-nhận-ca)
   - [3.3. Tìm kiếm & Tạo mới Patient](#33-tìm-kiếm--tạo-mới-patient)
   - [3.4. Chi tiết ca khám & Chỉnh sửa section Doctor/PatDoc](#34-chi-tiết-ca-khám--chỉnh-sửa-section-doctorpatdoc)
   - [3.5. Chỉ định Lab Request, Nhập kết quả & Kê Prescription](#35-chỉ-định-lab-request-nhập-kết-quả--kê-prescription)
   - [3.6. Chốt hoặc Hủy Medical Record](#36-chốt-hoặc-hủy-medical-record)
4. [Xử lý khi mất mạng (Offline Read-only — ADR-0004)](#4-xử-lý-khi-mất-mạng-offline-read-only--adr-0004)
5. [Xử lý khi AI Predict Service quá hạn hoặc lỗi (Fallback — ADR-0006)](#5-xử-lý-khi-ai-predict-service-quá-hạn-hoặc-lỗi-fallback--adr-0006)
6. [Bảng mã lỗi thường gặp](#6-bảng-mã-lỗi-thường-gặp)

---

## 1. Thuật ngữ chính

| Thuật ngữ              | Ý nghĩa                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Patient**            | Người bệnh sử dụng ứng dụng để khai báo y tế, theo dõi tổn thương da, chấm điểm `UAS7`, xem `Lab Request` và `Prescription`.         |
| **Doctor**             | Bác sĩ sử dụng ứng dụng để tìm/tạo `Patient`, tiếp nhận `Medical Record` chờ xử lý, chỉ định `Lab Request` và kê `Prescription`.     |
| **Medical Record**     | Hồ sơ/lượt khám bệnh gắn với một `Patient`, một `Template` và một `Doctor` phụ trách (khi đã tiếp nhận).                             |
| **Template**           | Mẫu phiếu khám động 4 tầng (`Template → Section → Question → Option`) hỗ trợ rẽ nhánh câu hỏi con.                                   |
| **Media Attachment**   | Tệp hình ảnh đã được tải lên kho tập trung để gắn vào câu trả lời `Medical Record` hoặc ảnh tổn thương da.                           |
| **Lesion Episode**     | Một đợt bùng phát tổn thương da của `Patient`, ghi nhận thời điểm, bối cảnh khởi phát và thuốc đã dùng.                              |
| **Lesion Location**    | Vùng vị trí cụ thể trên cơ thể (chọn trên Body Map) thuộc một `Lesion Episode`.                                                      |
| **Lesion Milestone**   | Giai đoạn tiến triển ảnh tại một `Lesion Location`: `start` (**Khởi phát**), `peak` (**Đỉnh điểm**), `normal` (**Hồi phục**).        |
| **AI Predict Service** | Dịch vụ AI độc lập nhận ảnh tổn thương da để gợi ý số nốt sẩn (`hives_count`), chỉ số AUAS cục bộ (`local_auas`) và ảnh khoanh vùng. |
| **UAS7 / HSS7 / ISS7** | Thang điểm hoạt động bệnh mề đay 7 ngày (`UAS7`), tổng hợp từ điểm ngứa ngày (`HSS7`, 0–3) và điểm mảng sẩn phù ngày (`ISS7`, 0–3).  |
| **Lab Request**        | Yêu cầu xét nghiệm do `Doctor` chỉ định cho một `Medical Record`.                                                                    |
| **Prescription**       | Đơn thuốc điện tử do `Doctor` kê cho một `Medical Record`.                                                                           |

---

## 2. Hướng dẫn cho Patient (Bệnh nhân)

Sau khi đăng nhập bằng tài khoản `PATIENT`, ứng dụng mở giao diện 5 tab ở thanh điều hướng dưới cùng:

- **Bệnh án** (`MedicalRecordHistory`)
- **UAS7** (`Uas7DailyScore`)
- **Tổn thương** (`LesionEpisodeList`)
- **Thông báo** (`NotificationList`)
- **Hồ sơ** (`ProfileHome`)

### 2.1. Đăng nhập, Đăng ký & Quên mật khẩu (A1)

1. **Đăng nhập**:
   - Nhập **Số điện thoại hoặc Email** và **Mật khẩu**, sau đó nhấn **Đăng nhập**.
   - Nếu phiên trước đó hết hạn (`401` / `9998` / `3003`), màn hình hiển thị thông báo hết phiên để bạn đăng nhập lại.
2. **Đăng ký tài khoản**:
   - Từ màn hình **Đăng nhập**, chuyển sang màn hình **Đăng ký**.
   - Điền **Họ và tên**, **Số điện thoại**, **Email (tùy chọn)**, **Mật khẩu** (tối thiểu 6 ký tự), **Xác nhận mật khẩu**, rồi nhấn **Đăng ký**.
3. **Quên mật khẩu & Đặt lại mật khẩu**:
   - Từ màn hình **Đăng nhập**, chọn luồng **Quên mật khẩu**.
   - Nhập **Số điện thoại hoặc Email** rồi nhấn **Gửi mã OTP**.
   - Ở màn hình **Đặt lại mật khẩu**, nhập **Mã OTP** (6 chữ số), **Mật khẩu mới** (tối thiểu 6 ký tự), **Xác nhận mật khẩu mới**, rồi nhấn **Xác nhận đặt lại mật khẩu** (hoặc nhấn **Quay lại Đăng nhập** nếu muốn hủy).

### 2.2. Hồ sơ cá nhân & Cấu hình thông báo (A1)

Mở tab **Hồ sơ** (`ProfileHome`):

- **Cập nhật thông tin cá nhân**: Chỉnh sửa **Họ và tên**, giới tính (**Nam** / **Nữ** / **Khác**), **Năm sinh**, **Nghề nghiệp**, **Dân tộc**, **Số nhà / Thôn / Xóm**, **Phường / Xã / Quận**, **Tỉnh / Thành phố**, **Nơi làm việc / học tập**, **Số thẻ BHYT**, **Hạn sử dụng thẻ BHYT**, **Họ tên người thân**, **SĐT người thân**, sau đó nhấn **Lưu hồ sơ**.
- **Cấu hình thông báo**: Nhấn **Cấu hình thông báo** để bật/tắt các loại thông báo theo nhu cầu, hoặc nhấn **Khôi phục mặc định**.
- **Đổi mật khẩu**: Nhấn **Đổi mật khẩu**, nhập **Mật khẩu hiện tại**, **Mật khẩu mới** (tối thiểu 6 ký tự), **Xác nhận mật khẩu mới**, rồi nhấn **Cập nhật mật khẩu**.
- **Đăng xuất**: Nhấn **Đăng xuất** để xóa token khỏi Keychain và xóa toàn bộ cache dữ liệu y tế nhạy cảm trong MMKV.

### 2.3. Phân loại triệu chứng & Khai báo Medical Record (A2)

Mở tab **Bệnh án**:

1. **Xem lịch sử**: Màn hình **Lịch sử bệnh án** liệt kê các `Medical Record` kèm trạng thái:
   - `draft` (**Bản nháp**)
   - `pending` (**Chờ tiếp nhận**)
   - `in_progress` (**Đang khám**)
   - `completed` (**Đã hoàn tất**)
   - `cancelled` (**Đã hủy**)
2. **Tạo `Medical Record` mới**:
   - Nhấn **Tạo bệnh án mới** để vào màn hình **Phân loại triệu chứng**.
   - Chọn câu trả lời cho tất cả câu hỏi phân loại, sau đó nhấn **Phân loại & Tiếp tục** để hệ thống chọn đúng `Template`.
3. **Điền biểu mẫu động (`Template → Section → Question → Option`)**:
   - Màn hình **Khai báo bệnh án** hiển thị từng phần (Section) kèm thanh điều hướng **Quay lại** / **Tiếp theo**.
   - Khi bạn chọn một phương án có câu hỏi rẽ nhánh con, câu hỏi con tự động hiển thị; nếu đổi sang phương án khác, dữ liệu câu hỏi con không còn hiệu lực sẽ được tự động loại bỏ khi gửi.
   - Với câu hỏi có `trigger_image_upload`, bạn có thể đính kèm tối đa **10 ảnh** (hệ thống nén ảnh trước khi tải lên qua hàng đợi song song tối đa 3 ảnh/lượt để tạo `Media Attachment`). Nếu có ảnh tải lỗi, bạn có thể thử lại từng ảnh lỗi hoặc gỡ liên kết ảnh.
   - Nhấn nút nộp ở cuối form để gửi `Medical Record` (trạng thái chuyển sang `pending` — **Chờ tiếp nhận**).
4. **Cập nhật câu trả lời**:
   - Với `Medical Record` ở trạng thái `draft`, `pending` hoặc `in_progress`, bạn có thể mở **Chi tiết bệnh án**, chỉnh sửa câu trả lời thuộc phần của `Patient` và nhấn **Cập nhật câu trả lời**.
   - Khi `Medical Record` đã `completed` (**Đã hoàn tất**) hoặc `cancelled` (**Đã hủy**), hồ sơ bị khóa chỉnh sửa đối với `Patient`.

### 2.4. Xem Kết quả Lab Request & Prescription (A2)

Trong màn hình **Chi tiết bệnh án**:

- Nhấn **Xét nghiệm** để mở màn hình **Kết quả xét nghiệm**, xem danh sách `Lab Request`, từng hạng mục xét nghiệm và kết quả do `Doctor` cập nhật.
- Nhấn **Đơn thuốc** để mở màn hình **Đơn thuốc điện tử**, xem ghi chú chung và danh sách thuốc chi tiết (tên thuốc, liều dùng, tần suất, thời gian điều trị, hướng dẫn sử dụng).

### 2.5. Theo dõi tổn thương da 3 cấp & AI Predict Service (A3)

Mở tab **Tổn thương** theo đúng cấu trúc 3 cấp (`Lesion Episode → Lesion Location → Lesion Milestone`):

1. **Cấp 1 — `Lesion Episode` (Đợt bùng phát)**:
   - Tại **Tổn thương da**, nhấn **+ Ghi nhận đợt bùng phát mới**.
   - Nhập **Tên đợt bùng phát**, **Thời điểm khởi phát**, chọn bối cảnh khởi phát (hoặc nhập **Bối cảnh khác**), nhập **Thuốc đã dùng**, **Đã dùng cách đây** (chọn đơn vị **giờ** hoặc **ngày**), **Mô tả thêm**, rồi nhấn **Tiếp tục chọn vị trí** (hoặc **Lưu thay đổi** khi chỉnh sửa).
2. **Cấp 2 — `Lesion Location` (Vị trí tổn thương & Body Map)**:
   - Chọn vùng cơ thể trực tiếp trên **Body Map SVG**, nhập **Mô tả vị trí**, rồi nhấn **Thêm vị trí & Chụp ảnh**.
   - Từ danh sách vị trí đã lưu, nhấn vào từng vị trí để xem hoặc thêm ảnh tiến triển.
3. **Cấp 3 — `Lesion Milestone` (Ảnh 3 mốc & AI Predict)**:
   - Chọn mốc tiến triển: **Khởi phát** (`start`), **Đỉnh điểm** (`peak`), hoặc **Hồi phục** (`normal`).
   - Tại mục **Ảnh tổn thương (bước 1: tải ảnh lên)**, chọn/chụp ảnh để tải lên thành `Media Attachment`.
   - Sau khi ảnh tải lên xong, nhấn **Phân tích AI (Gợi ý số nốt sẩn)** để gọi `AI Predict Service`.
   - Kết quả AI gợi ý hiển thị **Số nốt sẩn (`hives_count`)**, **Chỉ số AUAS cục bộ** và **Ảnh khoanh vùng tổn thương** (nếu có), đồng thời tự điền vào ô nhập liệu (bạn vẫn có thể sửa lại thủ công).
   - Nhập/kiểm tra **Thời điểm chụp**, **Điểm ngứa (0–10)**, **Điểm đau (0–10)**, **Điểm rát (0–10)**, **Số nốt sẩn (tùy chọn)**, **Chỉ số AUAS cục bộ (tùy chọn)**, rồi nhấn **Lưu ảnh tổn thương**.

### 2.6. Chấm điểm UAS7 hằng ngày & Biểu đồ (A4)

Mở tab **UAS7**:

1. **Chấm điểm hằng ngày** (`Uas7DailyScore`):
   - Chọn mức điểm **HSS7** (mức độ ngứa trong ngày, từ `0` – Không ngứa đến `3` – Nặng).
   - Chọn mức điểm **ISS7** (số lượng mảng sẩn phù trong ngày, từ `0` – Không có sẩn đến `3` – Nặng > 50).
   - Nhập ghi chú (nếu có) và nhấn nút lưu điểm trong ngày.
   - **Lưu ý quy tắc chống trùng**: Mỗi ngày chỉ được chấm `UAS7` một lần. Nếu đã chấm trong ngày, hệ thống chặn gửi trùng (mã lỗi `1010`).
2. **Xem lịch sử & Biểu đồ** (`Uas7History`):
   - Nhấn **Xem lịch sử & Biểu đồ UAS7** để theo dõi điểm từng ngày và biểu đồ xu hướng `UAS7`.

### 2.7. Hộp thư Thông báo & Deep-link

Mở tab **Thông báo**:

- Danh sách hiển thị thông báo đã đọc / chưa đọc.
- Nhấn vào một thông báo để đánh dấu đã đọc và tự động điều hướng (deep-link) tới đúng màn hình đích (ví dụ: kết quả xét nghiệm `lab_result` → **Kết quả xét nghiệm**; đơn thuốc `rx:` / `prescription:` → **Đơn thuốc điện tử**; lịch sử/chấm điểm `uas7:` → tab **UAS7**; hoặc **Chi tiết bệnh án**).
- Nhấn nút xóa trên từng dòng thông báo để xóa khỏi hộp thư.
- Cơ chế bảo vệ cô lập vai trò chặn mọi điều hướng chéo vai trò giữa `Patient` và `Doctor`.

---

## 3. Hướng dẫn cho Doctor (Bác sĩ)

### 3.1. Đăng nhập & Cô lập vai trò

- Đăng nhập trên màn hình **Đăng nhập** bằng tài khoản `DOCTOR`.
- Hệ thống tự động mở không gian dành riêng cho `Doctor` (`DoctorRootStack`) gồm 3 tab:
  - **Khám bệnh** (`DoctorWorkspaceTab` — mặc định mở **Hàng đợi khám**)
  - **Thông báo** (`DoctorNotificationsTab`)
  - **Hồ sơ** (`DoctorProfileTab`)
- Màn hình của `Patient` được cô lập hoàn toàn và không hiển thị trong phiên làm việc của `Doctor`.

### 3.2. Hàng đợi khám & Tiếp nhận ca

Tại màn hình **Hàng đợi khám** (`DoctorPendingQueue`):

1. **Lọc danh sách `Medical Record`**:
   - Chọn bộ lọc trạng thái: **Chờ tiếp nhận** (`pending`), **Đang khám** (`in_progress`), **Hoàn tất** (`completed`), **Đã hủy** (`cancelled`), hoặc **Tất cả**.
   - Có thể nhập **Lọc theo mã hoặc tên bệnh nhân** rồi nhấn **Áp dụng lọc** (hoặc **Đặt lại** để xóa bộ lọc).
   - Điều hướng giữa các trang bằng nút **Trang trước** / **Trang sau**.
2. **Xem tóm tắt & Tiếp nhận ca**:
   - Nhấn **Xem tóm tắt** để xem nhanh thông tin hồ sơ trước khi nhận.
   - Với hồ sơ đang **Chờ tiếp nhận** (`pending`), nhấn **Tiếp nhận ca** để nhận phụ trách ca khám (chuyển sang `in_progress`).
   - Nếu ca vừa được `Doctor` khác tiếp nhận trước đó, hệ thống báo lỗi xung đột **Mã 1010** kèm nút **Tải lại hàng đợi**.
   - Nhấn **Xem chi tiết ca** để mở màn hình **Chi tiết ca khám**.

### 3.3. Tìm kiếm & Tạo mới Patient

Từ **Hàng đợi khám**, nhấn **Tìm bệnh nhân** hoặc **+ Tạo bệnh nhân** (hoặc nút **+ Tạo mới bệnh nhân** trong màn hình tìm kiếm):

1. **Tìm kiếm `Patient`** (`DoctorPatientsList`):
   - Nhập từ khóa vào ô **Tìm kiếm (Họ tên, SĐT, BHYT)**, có thể lọc thêm **Năm sinh từ** / **Năm sinh đến**, rồi nhấn **Áp dụng lọc** (hoặc **Đặt lại**).
   - Dùng **Trang trước** / **Trang sau** để duyệt danh sách kết quả.
2. **Tạo mới `Patient`** (`DoctorPatientCreate`):
   - Nhập **Họ và tên**, **Số điện thoại**, **Năm sinh**, **Nghề nghiệp**, **Dân tộc**, **Số nhà / Thôn / Xóm**, **Phường / Xã**, **Tỉnh / Thành phố**, **Nơi làm việc / học tập**, **Số thẻ BHYT**, **Hạn sử dụng BHYT**, **Họ tên người thân**, **SĐT người thân**.
   - Nhấn **Lưu hồ sơ bệnh nhân** để tạo mới.

### 3.4. Chi tiết ca khám & Chỉnh sửa section Doctor/PatDoc

Tại màn hình **Chi tiết ca khám** (`DoctorCaseDetail`):

- **Thông tin tổng hợp của `Patient`**: Xem lịch sử `Medical Record` trước đây của bệnh nhân, **Biểu đồ UAS7**, và thư viện ảnh tổn thương da (`Lesion`).
- **Đánh giá lâm sàng (section `doctor` / `patdoc`)**: Chỉnh sửa các câu hỏi thuộc quyền `Doctor` trong biểu mẫu động và nhấn **Lưu đánh giá bác sĩ**.
- **Lưu ý phân quyền**: Chỉ `Doctor` đang phụ trách ca mới có quyền chỉnh sửa, chỉ định cận lâm sàng và chốt/hủy bệnh án. Nếu thao tác trên ca không thuộc quyền phụ trách hoặc sai trạng thái, hệ thống chặn với mã lỗi `1009`. Khi ca đã `completed` hoặc `cancelled`, màn hình chuyển sang **Chế độ chỉ xem**.

### 3.5. Chỉ định Lab Request, Nhập kết quả & Kê Prescription

Từ **Chi tiết ca khám**, mở luồng cận lâm sàng (`ClinicalFlow`):

1. **Chỉ định xét nghiệm** (`LabRequest`):
   - Nhấn **Chỉ định xét nghiệm**.
   - Nhập **Tên xét nghiệm** và **Mô tả / Ghi chú hạng mục**; nhấn **+ Thêm hạng mục xét nghiệm** nếu cần nhiều xét nghiệm, điền **Ghi chú chung**, rồi nhấn **Gửi chỉ định xét nghiệm**.
2. **Nhập kết quả xét nghiệm** (`LabResultEntry`):
   - Nhấn **Nhập kết quả** (từ màn hình chỉ định hoặc luồng cận lâm sàng).
   - Điền **Kết quả xét nghiệm** và **Ghi chú kết quả** cho từng hạng mục, rồi nhấn **Lưu kết quả**.
3. **Kê đơn thuốc** (`Prescription`):
   - Nhấn **Kê đơn thuốc** (từ **Chi tiết ca khám** hoặc từ màn hình xét nghiệm).
   - Nhập thông tin từng thuốc: **Tên thuốc**, **Liều dùng**, **Tần suất**, **Thời gian điều trị**, **Hướng dẫn sử dụng**; nhấn **+ Thêm thuốc** để thêm thuốc mới.
   - Nhập **Ghi chú chung** (lời dặn bác sĩ) và nhấn **Kê đơn thuốc**.

### 3.6. Chốt hoặc Hủy Medical Record

Tại cuối màn hình **Chi tiết ca khám**:

1. Nhập **Chỉ dẫn y tế cho bệnh nhân** (dặn dò điều trị, tái khám, kiêng cữ).
2. Nhấn **Chốt bệnh án** để hoàn tất ca khám (trạng thái chuyển sang `completed`), hoặc nhấn **Hủy bệnh án** nếu cần hủy ca (trạng thái chuyển sang `cancelled`).
3. Sau khi chốt hoặc hủy, ca khám chuyển sang **Chế độ chỉ xem** và khóa mọi chỉnh sửa tiếp theo.

---

## 4. Xử lý khi mất mạng (Offline Read-only — ADR-0004)

Ứng dụng sử dụng **MMKV mã hóa** kết hợp React Query Persister để hỗ trợ xem lại dữ liệu khi thiết bị mất kết nối mạng:

1. **Biểu hiện trên giao diện**:
   - Thanh cảnh báo `OfflineBanner` hiển thị ở đầu màn hình với nội dung:
     > _"Đang ngoại tuyến — Chế độ chỉ đọc. Bạn có thể xem lại dữ liệu đã lưu nhưng không thể gửi thay đổi."_
2. **Những thao tác VẪN dùng được khi ngoại tuyến**:
   - Xem lại danh sách và chi tiết `Medical Record` đã tải trước đó.
   - Xem cấu trúc `Template` biểu mẫu động đã cache.
   - Xem lịch sử và biểu đồ `UAS7` đã lưu.
   - Xem lại ảnh và thông tin `Lesion Episode` đã cache.
3. **Những thao tác BỊ CHẶN khi ngoại tuyến**:
   - Phân loại và nộp/cập nhật `Medical Record`.
   - Tải ảnh lên (`Media Attachment`).
   - Lưu điểm `UAS7` hằng ngày.
   - Lưu ảnh tổn thương mới hoặc gọi `AI Predict Service`.
   - Tiếp nhận ca, chỉ định `Lab Request`, nhập kết quả XN, kê `Prescription`, chốt/hủy `Medical Record`.
4. **Cách xử lý**: Kiểm tra lại Wi-Fi hoặc dữ liệu di động 4G/5G. Ngay khi có mạng trở lại, thông báo ngoại tuyến biến mất và bạn có thể thực hiện lại thao tác gửi dữ liệu.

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
   - Nhấn **Thử lại AI** nếu muốn gọi phân tích lại khi mạng ổn định; **HOẶC**
   - Tự nhập **Số nốt sẩn (tùy chọn)** và **Chỉ số AUAS cục bộ (tùy chọn)** (hoặc để trống), điền các điểm ngứa/đau/rát và nhấn **Lưu ảnh tổn thương** bình thường. Bản ghi ảnh tổn thương vẫn hợp lệ về mặt lâm sàng.

---

## 6. Bảng mã lỗi thường gặp

| Mã lỗi / Trạng thái         | Ý nghĩa                                                                                                   | Cách xử lý                                                                                                  |
| --------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `401` / `9998` / `3003`     | Phiên đăng nhập hết hạn hoặc token không hợp lệ.                                                          | Ứng dụng tự động xóa Keychain + cache MMKV nhạy cảm và chuyển về màn hình **Đăng nhập**. Hãy đăng nhập lại. |
| `1006` / `2006`             | Kích thước tệp ảnh vượt quá giới hạn cho phép (`10MB`).                                                   | Chọn ảnh dung lượng nhỏ hơn hoặc chụp lại ở độ phân giải tiêu chuẩn.                                        |
| `1008`                      | Vượt quá số lượng ảnh đính kèm cho phép (tối đa `10` ảnh/lượt).                                           | Gỡ bớt ảnh trước khi thêm ảnh mới.                                                                          |
| `1009` / `3006` / `403`     | Không có quyền thực hiện thao tác (ví dụ `Doctor` khác mở ca không phải của mình, hoặc sai vai trò).      | Kiểm tra lại đúng tài khoản phụ trách ca khám.                                                              |
| `1010` / `3102` / `409`     | Xung đột dữ liệu: `UAS7` đã chấm trong ngày, hoặc hồ sơ đã được `Doctor` khác tiếp nhận / đã `completed`. | Với `UAS7`, mỗi ngày chỉ chấm 1 lần. Với hàng đợi `Doctor`, nhấn **Tải lại hàng đợi**.                      |
| `NETWORK_ERROR` / `TIMEOUT` | Mất kết nối mạng hoặc máy chủ phản hồi chậm (timeout API chính `15 giây`).                                | Kiểm tra kết nối mạng và thử lại.                                                                           |
