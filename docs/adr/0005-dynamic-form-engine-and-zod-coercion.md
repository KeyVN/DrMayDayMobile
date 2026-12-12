# 0005. Dynamic Form Engine: ép kiểu Zod ở Adapter, Multi-step theo Section và giữ-rồi-lọc câu hỏi ẩn

- **Status**: accepted (updated with Doctor V3 scope boundary)

Vì `Slide APIs` trả nhiều trường dữ liệu dưới dạng chuỗi (ví dụ `"true"`, `"false"`, `"5"`, `"0"`, `"1"`) kèm bộ mã phản hồi chuẩn (thành công: `1000`, `1001`; lỗi nghiệp vụ: `1002`, `1003`, `1004`, `1006`, `1008`, `1009`, `1010`, `9992`, `9994`, `9995`, `9996`, `9998`, cùng bộ mã `2xxx–8xxx` của `DrMayDayBackend` thật), mọi phản hồi từ tầng Adapter đều đi qua schema `zod` có coerce kiểu dữ liệu (`src/core/api/zodCoercion.ts`: `zodStringBoolean`, `zodStringNumber`, `zodOptionalStringNumber`, `zodJsonStringArray`) và chuẩn hóa mã lỗi trước khi vào tầng UI. Bộ render biểu mẫu động (`Template → Section → Question → Option`) hiển thị từng `Section` theo dạng nhiều bước (multi-step wizard), lọc/phân quyền hiển thị Section theo `filled_by` (`"patient" | "doctor" | "patdoc"`) và cờ `is_required` (`"0" | "1"`) để đảm bảo thời gian tải và tương tác `< 500ms`. Cấp `Question` hỗ trợ 6 `QuestionType` (`text | number | date | radio | checkbox | image_upload`), các cờ `allow_image`, `is_required`, `placeholder`, `help_text`; cấp `Option` hỗ trợ `trigger_image_upload` (`"0" | "1"`) để bật ngay vùng bắt buộc tải ảnh gắn với `option_value` khi người dùng chọn đáp án đó. Khi đáp án câu hỏi cha thay đổi làm ẩn câu hỏi con (`parent_question_id` + `show_if_answer` / `condition_rules`), giá trị câu hỏi con được giữ tạm trong state nhưng tự động loại bỏ (strip) khi validate và submit.

## Considered Options

- **Render toàn bộ câu hỏi trên một màn hình cuộn dài**: Đơn giản hơn nhưng dễ vượt ngưỡng `< 500ms` và gây mỏi cho bệnh nhân khi phiếu khám có nhiều phần.
- **Xóa ngay giá trị câu hỏi con khi vừa ẩn**: Tránh dữ liệu thừa nhưng dễ làm mất công nhập liệu nếu bệnh nhân chạm nhầm đáp án câu hỏi cha.

## Consequences

- Tầng UI không bao giờ phải xử lý chuỗi `"true"`/`"false"` thủ công; mọi quy tắc ép kiểu tập trung tại Adapter.
- Payload gửi lên `medrec03`/`medrec10` luôn chỉ chứa câu trả lời của các câu hỏi đang hợp lệ theo nhánh hiện tại.

## Scope & Implementation Notes

- **Cấu trúc Engine (`src/features/dynamic-form/`)**:
  - `engine/visibilityEngine.ts`: rẽ nhánh đệ quy đa cấp có **cycle protection** (`visited: Set<string>`), lọc section theo role (`filterSectionsByRole`) và kiểm soát quyền chỉnh sửa (`isSectionReadOnlyForRole` có cờ `allowEditPatientSections = false`).
  - `engine/answerReducer.ts` (`useReducer`, không dùng `react-hook-form` trong wizard) + `engine/formValidator.ts` (validate `is_required`, `trigger_image_upload`, `max_images` → `1008`, `number`/`date` ISO `YYYY-MM-DD` → `1004`) + `components/DynamicFormWizard.tsx` (`ScrollView` chỉ mount 1 section tại một thời điểm) + `React.memo(QuestionItem)` (tích hợp `DatePickerField`, `MediaPickerStrip`, `sanitizeExampleHint`).
- **Ranh giới áp dụng thực tế giữa Dynamic Form và Doctor Clinical V3**:
  - **`DynamicFormWizard` phục vụ đúng 4 màn hình**:
    1. `CreateMedicalRecordScreen` (`role="patient"`, tạo `draft`/`pending` qua `medrec03`).
    2. `MedicalRecordDetailScreen` (`role="patient"`, xem & cập nhật qua `medrec10`).
    3. `DoctorCreateMedicalRecordScreen` (`role="doctor" allowEditPatientSections`, cho phép Bác sĩ tạo và điền thay phần bệnh nhân, tự động liên kết ảnh và tự claim sang Hub).
    4. `DoctorCaseDetailScreen` (`role="doctor"`, cầu nối tương thích phiếu khai báo động legacy từ nút `"Phiếu khai báo Dynamic Form"` trên Hub).
  - **Không gian khám chuyên sâu Bác sĩ V3 (`src/features/doctor-clinical/*` — 9 nhóm CSU/CIndU)** **không sử dụng `DynamicFormWizard`**; thay vào đó sử dụng các màn hình **Structured Clinical Forms** có kiểu tĩnh (`doctorClinicalV3.contract.ts`) gọi trực tiếp REST API chuyên khoa (`examRepository.ts`, `clinicalCatalogRepository.ts`) và hỗ trợ Offline Draft Sync (ADR-0004).
