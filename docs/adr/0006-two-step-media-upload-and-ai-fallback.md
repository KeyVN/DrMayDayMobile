# 0006. Upload ảnh có hàng đợi song song (2 bước Slide APIs / 1 bước V3) và tách riêng `AiPredictClient` có fallback

- **Status**: accepted (updated with Doctor V3 attachment upload & iOS media hardening)

Theo `SLIDE 8` và `SLIDE 9`, mọi ảnh đính kèm phiếu khám động và ảnh tổn thương da phía Bệnh nhân đều đi qua quy trình 2 bước sử dụng **multipart/form-data trực tiếp** (không dùng presigned URL): tải từng tệp lên `POST /api/v1/image-attachments/upload` (`img01`, `UPLOAD_TIMEOUT_MS = 60_000`) để nhận `attachment_id`, sau đó mới liên kết vào câu trả lời (`ansimg01` — `POST /api/v1/answer-images`) hoặc bản ghi tổn thương (`lphoto01` — `POST /api/v1/lesion-photos`). Client nén ảnh trước khi gửi và chạy hàng đợi tải lên song song tối đa 3 ảnh (`MAX_CONCURRENCY = 3`) trong giới hạn 10 ảnh/lần (`MAX_FILES = 10`, mỗi tệp `<= 10MB`) kèm tiến trình và retry từng ảnh. Đồng thời, `AiPredictClient` được tách thành HTTP client độc lập (`POST /predict`, field `image`, hỗ trợ optional `X-API-Key`, không gắn JWT interceptor nội bộ) với hard timeout 5 giây (`AI_PREDICT_TIMEOUT_MS = 5000` + `AbortController`) và cơ chế fallback cho phép bệnh nhân vẫn lưu ảnh và tự nhập số sẩn phù (`hives_count`) lẫn chỉ số AUAS cục bộ (`local_auas`) nếu dịch vụ AI lỗi hoặc quá hạn.

## Considered Options

- **Gửi cả 10 ảnh gốc trong một request duy nhất**: Dễ timeout trên mạng di động và không khớp thiết kế kho `media_attachments` dùng chung của `Slide APIs`.
- **Chặn lưu ảnh tổn thương nếu AI Predict thất bại**: Làm gãy trải nghiệm ghi nhận đợt bùng phát khi dịch vụ AI bên thứ ba bảo trì hoặc phản hồi chậm.

## Consequences

- Trạng thái upload được quản lý theo từng ảnh (`pending | uploading | uploaded | failed`) để người dùng chỉ cần thử lại ảnh lỗi (`MediaUploadQueue`).
- Bản ghi tổn thương có thể lưu thiếu kết quả AI và vẫn hợp lệ về mặt nghiệp vụ lâm sàng (`useAiPredict` hỗ trợ `setManualOverride` cho cả `hives_count` và `local_auas`).

## Implementation Notes & Evolution

1. **Chuẩn nén, kiểm tra tệp & Bản vá tương thích iOS (`src/features/media/services/`)**:
   - **Nén ảnh (`imageCompressor.ts`)**: dùng `react-native-compressor` (`compressionMethod: 'auto'`, `output: 'jpg'`, `maxWidth: 1920`, `maxHeight: 1920`, `quality: 0.8`), có fallback về tệp gốc nếu native compressor gặp lỗi.
   - **Validate & Chuẩn hóa (`imageValidator.ts`, `src/contracts/media.contract.ts`)**: chấp nhận 4 MIME (`image/jpeg`, `image/png`, `image/webp`, `image/heic`), chuẩn hóa biến thể iOS (`image/jpg`, `image/pjpeg`, `image/heif`, `image/heic-sequence`, `image/heif-sequence`), tự bổ sung tiền tố `file://` cho đường dẫn POSIX trần (`normalizeLocalMediaUri`), đồng bộ đuôi file + MIME sau khi nén sang `.jpg` (`syncCompressedMediaMetadata`) để tránh Backend từ chối do lệch magic-byte. Mã lỗi chuẩn: sai định dạng/rỗng `1003`, vượt `10MB` `1006`, vượt giới hạn số ảnh `1008`.
   - **Quyền & Trình chọn ảnh (`mediaPermissions.ts`, `MediaPickerStrip.tsx`, `DoctorPhotoCaptureSheet.tsx`)**: trên iOS, `requestLibraryAccess()` mở thẳng `PHPickerViewController` (`assetRepresentationMode: 'compatible'`, không chèn `Alert` trung gian làm rớt picker), camera dùng `presentationStyle: 'fullScreen'` với `NSCameraUsageDescription`; `ios/Podfile` gắn thêm `-framework MobileCoreServices -framework UniformTypeIdentifiers`.
2. **Nhánh upload 1 bước của Bác sĩ V3 (`DoctorPhotosScreen`)**:
   - `DoctorPhotoCaptureSheet.tsx` + `clinicalCatalogRepository.uploadRecordAttachment()` tải **1 bước trực tiếp (`multipart/form-data`, 1 ảnh/lần, `timeout: 60_000`)** lên **`POST /api/v1/attachments`** (gửi kèm `record_id`, `purpose_category`, `file_description`), nhưng vẫn tái sử dụng chung toàn bộ pipeline `mediaPermissions`, `validateMediaFile`, `compressImage` và `syncCompressedMediaMetadata`.
3. **Trạng thái thực tế `AiPredictClient` (`src/features/ai-predict/`)**:
   - Hiện `USE_MOCK.aiPredict = true` là **module duy nhất (`1/14`) còn chạy mock ở runtime** trong `src/core/config/mockConfig.ts` cho tới khi dịch vụ Python AI được triển khai; `aiPredictClient.ts` validate phản hồi bằng Zod (`hives_count >= 0`, `local_auas >= 0`, `annotated_url?`) và `aiPredictMock.ts` cung cấp 5 kịch bản kiểm thử (`success`, `timeout`, `http_500`, `network_error`, `invalid_payload`).
