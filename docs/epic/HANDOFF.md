# Handoff — Bắt đầu triển khai Epic `DrMayDayMobile`

## Ngữ cảnh cốt lõi

- **Dự án**: `DrMayDayMobile` (React Native CLI `0.88.1` + TypeScript) nằm ngang hàng với `DrMayDayBackend` (Spring Boot 4.1.2, Java 25) trong workspace `d:\DrMayDay`.
- **Trạng thái hiện tại**: Đã hoàn tất thiết lập repo chuẩn (commit `6ff3bf5`) và hoàn tất toàn bộ kế hoạch triển khai (kiến trúc, ADR, Glossary, danh sách 12 tracer-bullet tickets và bảng chia việc 5 Dev × 5 Wave).
- **Lưu ý quan trọng về Backend**: `DrMayDayBackend` mới có Controller thật cho `Auth` (thiếu `signup`), `Profile`, `Admin/Facility` và `MedicalRecord` bảng cứng; tên Role trong `@PreAuthorize` đang lệch (`BAC_SI`/`DOCTOR`, `BENH_NHAN`/`PATIENT`). Do đó Mobile lấy `Slide APIs` (SLIDE 1–11) làm chuẩn contract và dùng cờ `USE_MOCK` theo từng module (ADR-0002).

## Tài liệu tham chiếu bắt buộc đọc trước khi code

- Thuật ngữ miền: `d:\DrMayDay\DrMayDayMobile\GLOSSARY.md`
- Danh sách 12 tickets & thứ tự phụ thuộc: `d:\DrMayDay\DrMayDayMobile\docs\epic\TICKETS.md`
- Các ADR đã chốt:
  - `d:\DrMayDay\DrMayDayMobile\docs\adr\0001-react-native-cli-typescript.md`
  - `d:\DrMayDay\DrMayDayMobile\docs\adr\0002-slide-apis-contract-with-per-module-mock.md`
  - `d:\DrMayDay\DrMayDayMobile\docs\adr\0003-single-multi-role-app-and-core-stack.md`
  - `d:\DrMayDay\DrMayDayMobile\docs\adr\0004-mmkv-read-only-offline-cache.md`
  - `d:\DrMayDay\DrMayDayMobile\docs\adr\0005-dynamic-form-engine-and-zod-coercion.md`
  - `d:\DrMayDay\DrMayDayMobile\docs\adr\0006-two-step-media-upload-and-ai-fallback.md`
- Danh sách yêu cầu gốc & mẫu API Backend:
  - `d:\DrMayDay\Quan_ly_cong_viec_nhom-1.xlsx`
  - `d:\DrMayDay\DrMayDayBackend\api-requests.http`

## Lộ trình triển khai tiếp theo

- Xem bảng phân công chi tiết cho 5 thành viên theo từng đợt tại `docs/epic/dispatch/README.md` và `docs/epic/dispatch/WAVE-0.md` → `WAVE-4.md`.
