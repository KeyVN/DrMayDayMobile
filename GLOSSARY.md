# DrMayDay Mobile

Ứng dụng di động thuộc hệ thống DrMayDay, kết nối với `DrMayDayBackend` để phục vụ quản lý khám bệnh và theo dõi bệnh mề đay/da liễu trên Android và iOS.

## Language

### Vai trò, Hồ sơ & Lượt khám

**Patient**:
Người bệnh sử dụng ứng dụng để khai báo y tế, theo dõi tổn thương da, chấm và chỉnh sửa điểm `UAS7`, cấu hình thông báo và xem kết quả xét nghiệm/đơn thuốc.
_Avoid_: User, client, customer, benh_nhan (trong tầng domain Mobile)

**Doctor**:
Bác sĩ hoặc nhân viên y tế sử dụng ứng dụng để quản lý lịch khám, tìm/tạo `Patient`, xem lịch sử hồ sơ theo bệnh nhân, tạo mới hoặc tiếp nhận `Medical Record`, thực hiện khám lâm sàng chuyên sâu (9 nhóm CSU/CIndU), chỉ định cận lâm sàng, kê đơn và ký xác nhận hoàn tất bệnh án.
_Avoid_: Staff, admin, bac_si (trong tầng domain Mobile)

**Medical Record**:
Một hồ sơ bệnh án gắn với một `Patient`, một `Template` và một `Doctor` phụ trách (khi đã tiếp nhận), mang phân loại lâm sàng `CAP` (cấp tính) hoặc `MAN` (mạn tính), đi qua vòng đời trạng thái (`draft`, `pending`, `in_progress`, `completed`, `cancelled`) và có thể chứa nhiều `Exam` (lượt khám) cùng câu trả lời và tệp đính kèm.
_Avoid_: Ticket, form submission, ho_so

**Exam**:
Một lượt khám / phiên khám lâm sàng cụ thể thuộc một `Medical Record` (đánh số thứ tự lần khám), ghi nhận sinh hiệu, khám thực thể, đánh giá sẩn phù/phù mạch, test kích thích, `PROMs`, chẩn đoán và kế hoạch điều trị của phiên đó; lượt khám đầu tiên có thể được khởi tạo tự động khi `Doctor` mở trung tâm bệnh án ở trạng thái `in_progress`.
_Avoid_: Visit row, checkup object

### Bệnh học & Khám lâm sàng V3 (CSU / CIndU)

**Clinical Record Type (`CAP` / `MAN`)**:
Phân loại diễn tiến của `Medical Record` trong không gian lâm sàng Bác sĩ V3: `CAP` là mày đay cấp tính (thường dưới 6 tuần, hiển thị 8 nhóm khám và ẩn nhóm Test CIndU); `MAN` là mày đay mạn tính (từ 6 tuần trở lên, hiển thị đầy đủ 9 nhóm khám CSU/CIndU).
_Avoid_: Acute/chronic tag, mode

**CSU (Chronic Spontaneous Urticaria)**:
Mày đay tự phát mạn tính — nhóm chẩn đoán trong bệnh án `MAN`, hỗ trợ phân nhóm miễn dịch (`Type I`, `Type IIb`, hoặc chồng lấp).
_Avoid_: Chronic allergy, idiopathic rash

**CIndU (Chronic Inducible Urticaria)**:
Mày đay cảm ứng mạn tính do tác nhân kích thích vật lý/nhiệt/áp lực gây ra, gồm 7 phân loại (da vẽ nổi, mày đay do lạnh, do áp lực muộn, do ánh nắng, do nhiệt, rung động, cholinergic/tiếp xúc/nước).
_Avoid_: Physical hives, trigger allergy

**Wheal (Sẩn phù)**:
Tổn thương sẩn phù trên da được đánh giá về hình thái, kích thước, thời gian tồn tại, yếu tố khởi phát/làm nặng và liên hệ với điểm `UAS7`.
_Avoid_: Bump, welt, rash spot

**Angioedema (Phù mạch)**:
Tình trạng sưng sâu ở mô dưới da hoặc niêm mạc (9 vị trí đánh giá, đặc biệt gắn cảnh báo đỏ cấp cứu đường thở khi có sưng lưỡi/thanh quản), đi kèm đánh giá theo thang `AAS7` và `AECT`.
_Avoid_: Swelling, edema

**Stimulation Test (Test kích thích CIndU)**:
Phiên thực hiện các nghiệm pháp kích thích chuẩn hóa theo 7 nhóm `CIndU` kèm ghi nhận kết quả dương/âm tính và điểm triệu chứng NRS (ngứa, đau, rát).
_Avoid_: Challenge test, allergy prick

**PROMs (Patient-Reported Outcome Measures)**:
Bộ thang điểm đánh giá kết quả do người bệnh báo cáo dùng để theo dõi mức độ kiểm soát bệnh và chất lượng sống trong mày đay mạn tính, gồm `UCT` (0–16), `AECT` (0–16), `DLQI` (0–30) và `CU-Q2oL` (0–100).
_Avoid_: Questionnaire score, survey index

### Không gian làm việc Bác sĩ V3

**Doctor Schedule**:
Màn hình quản lý lịch khám của `Doctor` theo các khung lọc (`Hôm nay`, `Tuần này`, `Tái khám`, `Tất cả`) gắn trực tiếp vào từng hồ sơ bệnh án và kiểm tra trạng thái đồng bộ nguồn `HIS`.
_Avoid_: Calendar tab, booking list

**Patient Record History (Doctor View)**:
Màn hình hồ sơ theo từng `Patient` phía `Doctor`, cho phép lọc toàn bộ bệnh án của người bệnh đó, kiểm tra hồ sơ đang hoạt động để ngăn tạo trùng và khởi tạo bệnh án mới hộ bệnh nhân (kèm tự động tiếp nhận ca).
_Avoid_: Patient detail queue

**Pre-Exam Summary**:
Màn hình tóm tắt trước khám hiển thị cảnh báo dị ứng/phản vệ, 4 chỉ số nổi bật (`UAS7`, `UCT`, `Phù mạch`, `Tuân thủ`), tiến độ hoàn thành 9 nhóm (`MAN`) hoặc 8 nhóm (`CAP`) và lối vào nguồn dữ liệu trước khi mở bệnh án.
_Avoid_: Intake preview, case overview

**Clinical Record Hub**:
Trung tâm điều phối bệnh án lâm sàng V3 của `Doctor` (gồm thanh thông tin bệnh nhân gắn trạng thái đồng bộ và thanh bước điều hướng nhanh), quản lý trực tiếp Nhóm 1 (Lưu mẫu huyết thanh), Nhóm 2 (Định hướng căn nguyên — tự ẩn/hiện mục Sẩn phù và Phù mạch theo biểu hiện) và danh mục điều hướng sang Nhóm 3–9.
_Avoid_: Doctor form page, case wizard

**Data Provenance / HIS Source**:
Nhãn truy xuất nguồn gốc dữ liệu hiển thị xuyên suốt không gian khám V3 để phân biệt thông tin kéo từ hệ thống bệnh viện (`HIS`), do người bệnh tự khai (`BN nhập`), do hệ thống tự tính (`Hệ thống`) hay do bác sĩ ghi nhận (`BS nhập`).
_Avoid_: Data tag, origin badge

**Electronic Sign & Close**:
Quy trình kiểm tra tổng hợp, ký xác nhận bằng chữ ký tay kèm mã hành nghề và mã PIN 4 số của `Doctor` để chốt hoàn tất (`completed`) và khóa chỉnh sửa một `Medical Record`, đồng thời lưu biên nhận xác nhận cục bộ.
_Avoid_: Submit case, finish button

### Biểu mẫu động & Media

**Template**:
Mẫu phiếu khám động 4 tầng (`Template → Section → Question → Option`) do hệ thống cung cấp để render form khai báo y tế, phân quyền theo `filled_by` (`patient | doctor | patdoc`) và rẽ nhánh câu hỏi con (dùng cho luồng bệnh án của `Patient`, luồng Bác sĩ tạo bệnh án hộ và cầu nối phiếu động legacy).
_Avoid_: Form config, schema, survey

**Media Attachment**:
Một tệp hình ảnh đã được kiểm tra định dạng/dung lượng, nén tối ưu và lưu trên kho tập trung của hệ thống (kèm mã định danh và URL) để gắn vào câu trả lời phiếu khám, ảnh tổn thương da 3 mốc hoặc kho ảnh tổn thương của `Doctor` (luồng đính kèm trực tiếp theo bệnh án).
_Avoid_: Local file, raw image, blob

### Theo dõi tổn thương da & AI

**Lesion Episode**:
Một đợt bùng phát tổn thương da của `Patient`, ghi nhận thời điểm, bối cảnh khởi phát (sau ăn, vận động...) và thuốc đã dùng.
_Avoid_: Flare-up, incident, case

**Lesion Location**:
Một vùng vị trí cụ thể trên cơ thể (ví dụ Mặt, Tay, Đùi) chọn trên sơ đồ cơ thể thuộc một `Lesion Episode`.
_Avoid_: Body part, area, spot

**Lesion Milestone**:
Giai đoạn tiến triển của ảnh tổn thương tại một `Lesion Location`, nhận một trong ba giá trị: `start` (khởi phát), `peak` (đỉnh điểm), `normal` (hồi phục).
_Avoid_: Stage, phase, status

**AI Predict Service**:
Dịch vụ trí tuệ nhân tạo độc lập do bên thứ ba cung cấp, nhận ảnh tổn thương da và trả về số lượng nốt sẩn (`hives_count`), chỉ số AUAS cục bộ (`local_auas`) cùng ảnh khoanh vùng, kèm cơ chế fallback nhập tay khi quá hạn hoặc không khả dụng.
_Avoid_: Backend AI, ML model

### Thang điểm UAS7, AAS7 & Sàng lọc Báo động đỏ

**UAS7**:
Thang điểm đánh giá mức độ hoạt động của bệnh mề đay theo chu kỳ 7 ngày (tổng điểm ngày `0–6`, tổng 7 ngày `0–42`), tổng hợp từ điểm hằng ngày gồm `HSS7` và `ISS7` kèm dải 7 ngày chu kỳ (`N1–N7`); mỗi ngày chỉ tạo 1 bản ghi (chặn tạo trùng `1005`), đồng thời hỗ trợ chọn ngày quá khứ và chỉnh sửa lại điểm đã chấm.
_Avoid_: Daily score, allergy score

**HSS7**:
Điểm đánh giá số lượng mảng sẩn phù trong ngày (Hives Severity Score, thang `0–3`, ánh xạ `hss7_wheal_*` trong OpenAPI `160.191.46.107:8090`).
_Avoid_: Hives score, rash count

**ISS7**:
Điểm đánh giá mức độ ngứa trong ngày (Itch Severity Score, thang `0–3`, ánh xạ `iss7_itch_*` trong OpenAPI `160.191.46.107:8090`).
_Avoid_: Itch rating

**AAS7**:
Nhật ký đánh giá hoạt động phù mạch hằng ngày (Angioedema Activity Score, tổng ngày `0–12` từ 4 tiêu chí `0–3`: khó chịu, hạn chế sinh hoạt, ảnh hưởng thẩm mỹ, mức độ chung) qua `/api/v1/aas7-scores*`.
_Avoid_: Swelling diary score

**Triage Red-Alert**:
Luồng sàng lọc báo động đỏ nguy cơ phản vệ gồm 4 câu hỏi triệu chứng cấp cứu (`/api/v1/triage/red-alert*`), kích hoạt nút gọi cấp cứu `115` đã được kiểm tra chặt định dạng số `tel:` và tự động gắn kết quả vào hồ sơ bệnh nhân nếu đã đăng nhập.
_Avoid_: Emergency popup

**Pre-Visit Report (B.9)**:
Báo cáo trước tái khám do `Patient` điền trước ngày hẹn tái khám (`GET/PUT /api/v1/exams/{exam_id}/pre-visit-report`) gồm mức độ tuân thủ thuốc, tác dụng phụ, đáp ứng điều trị và câu hỏi gửi `Doctor`; tự khóa chỉnh sửa (`1005`) khi bác sĩ đã mở phiên tái khám.
_Avoid_: Follow-up form

### Cận lâm sàng & Điều trị

**Lab Request**:
Phiếu yêu cầu xét nghiệm do `Doctor` chỉ định cho một `Medical Record`, gồm một hoặc nhiều hạng mục xét nghiệm (ví dụ IgE, Công thức máu) và kết quả tương ứng.
_Avoid_: Test order, exam request

**Lab Result (V3)**:
Bộ chỉ số cận lâm sàng cấu trúc trong không gian khám V3, tách bạch giữa kết quả tổng quát đồng bộ từ `HIS` và các xét nghiệm miễn dịch/chuyên sâu do `Doctor` nhập (như `ASST`, `BAT`, `IgE kháng TPO`, `IgE kháng IL-24`, `ANA HEp-2`, `Tryptase`).
_Avoid_: Lab sheet, test numbers

**Prescription**:
Đơn thuốc điện tử do `Doctor` kê cho một `Medical Record`, gồm ghi chú chỉ dẫn và danh sách thuốc chi tiết (tên thuốc, liều dùng, tần suất, số ngày, cách dùng), được hỗ trợ bởi `Medication Suggestions`.
_Avoid_: Medicine list, drug order

**Medication Suggestions**:
Tính năng gợi ý tự động tối đa 5 thuốc từ danh mục thuốc chuẩn hóa của hệ thống theo tên thuốc, hoạt chất và 5 nhóm điều trị khi `Doctor` kê đơn (tự fallback về nhập tay khi ngoại tuyến hoặc mất kết nối).
_Avoid_: Drug search dropdown

**Stop Medication Instruction**:
Kế hoạch chỉ dẫn người bệnh tạm ngừng các nhóm thuốc ảnh hưởng kết quả (như kháng H1, corticosteroid) trước khi thực hiện `ASST` hoặc `Stimulation Test`, có cơ chế lưu nháp cục bộ khi mất mạng.
_Avoid_: Washout note

### Nền tảng, Đồng bộ & Giao diện

**Warm Paper & Ink V3**:
Hệ ngôn ngữ thiết kế thống nhất trên toàn ứng dụng lấy cảm hứng từ giấy ấm (`#FDFCFA`) và mực tối (`#16211F`) kết hợp điểm nhấn Teal y tế (`#1F7D86`), phông chữ `Be Vietnam Pro` và chuẩn vùng chạm tối thiểu `48dp`.
_Avoid_: New UI, beige theme

**Notification Settings**:
Cấu hình 4 nhóm thông báo cá nhân (nhắc lịch tái khám, kết quả xét nghiệm, nhắc chấm điểm `UAS7` hằng ngày, âm thanh thông báo) được đồng bộ 2 chiều giữa máy chủ và bộ nhớ cục bộ của thiết bị.
_Avoid_: Push toggle

**Silent Refresh Token**:
Cơ chế gia hạn phiên đăng nhập ngầm đơn luồng (single-flight) khi access token hết hạn nhằm tự động xoay vòng cặp access/refresh token và gửi lại yêu cầu gốc mà không làm gián đoạn người dùng; chỉ đăng xuất và xóa cache y tế khi refresh token cũng hết hiệu lực.
_Avoid_: Auto relogin

**Offline Draft Sync**:
Cơ chế lưu nháp cục bộ các thay đổi lâm sàng của `Doctor` vào kho mã hóa khi thiết bị mất mạng (bổ sung cho chế độ chỉ đọc ngoại tuyến phía `Patient`) và tự động đồng bộ lại hàng đợi thao tác khi có kết nối trở lại hoặc khi bấm đồng bộ thủ công.
_Avoid_: Local cache write
