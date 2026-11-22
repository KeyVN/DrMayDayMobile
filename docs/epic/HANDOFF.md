# Handoff — Bắt đầu triển khai Epic `DrMayDayMobile`

## Ngữ cảnh cốt lõi

- **Dự án**: `DrMayDayMobile` (React Native CLI `0.88.1` + TypeScript) nằm ngang hàng với `DrMayDayBackend` (Spring Boot 4.1.2, Java 25) trong workspace `d:\DrMayDay`.
- **Trạng thái hiện tại**: Đã hoàn tất `combo-repo-init` (commit `6ff3bf5`) và hoàn tất toàn bộ quy trình lập kế hoạch `combo-epic` (kiến trúc, ADR, Glossary, danh sách 12 tracer-bullet tickets). **Chưa viết code tính năng trong `src/`.**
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

## Ticket đầu tiên cần làm ngay

- **`EPIC-01` — Khung ứng dụng lõi, Theme, Network & Mock Switch** (xem chi tiết & Acceptance Criteria trong `docs/epic/TICKETS.md`).
- **Quy trình đề xuất**: Mở phiên chat mới sạch context, dán prompt khởi động bên dưới để triển khai `EPIC-01` bằng `combo-feature`.

## Prompt gợi ý cho phiên chat mới

> Hãy đọc `d:\DrMayDay\DrMayDayMobile\docs\epic\HANDOFF.md`, `docs/epic/TICKETS.md`, `GLOSSARY.md` và các ADR trong `docs/adr/`. Sau đó sử dụng `combo-feature` để triển khai ticket **EPIC-01** (Khung ứng dụng lõi, Theme, Network & Mock Switch).
