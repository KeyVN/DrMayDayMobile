# Wave 2 — Standalone AI Predict (`EPIC-09a`), Dynamic Form (`EPIC-05`), Notifications (`EPIC-12a`), Lesion 3 cấp (`EPIC-08`) & Doctor Lab/Rx (`EPIC-11`)

> **Điều kiện mở Wave 2**: Toàn bộ **Wave 1 (`#5`–`#9`)** đã merge vào `main` và `main` pass `npm run typecheck && npm run lint && npm test`.
>
> **Bước đệm Test Infra khuyến nghị trước khi cắt nhánh Wave 2**: Dev 1 mở 1 PR nhỏ (`chore/w1-gate-test-infra`) để cài `@testing-library/react-native`, thêm auto-reset state cho mock MMKV/Keychain trong `jest.setup.js` và (tùy chọn) thêm GitHub Actions CI chạy `typecheck + lint + test`. Nhờ đó cả 5 nhánh Wave 2 giữ nguyên khóa `package.json` mà vẫn viết Component Test mượt mà.
>
> **Chuẩn kiểm thử chung Wave 2**: Mọi file test phải đảm bảo **Test Isolation** (reset MMKV/Keychain/`sessionStore`/`QueryClient` trong `beforeEach`/`afterEach`), hướng tới **≥ 80% coverage** cho các pure engines/validators (`aiPredictClient`, `visibilityEngine`, `answerReducer`, `formValidator`, `deepLinkRouter`, `lesionValidator`, `clinicalValidators`).
>
> **Chống xung đột Wave 2**: 5 Dev sở hữu 5 cây thư mục hoàn toàn tách biệt (`ai-predict`, `dynamic-form`, `notifications`, `lesion`, `clinical`).
>
> - `EPIC-05` và `EPIC-08` chỉ import dùng lại `src/features/media/**` (đã merge ở Wave 1) — **không sửa** file trong `media/`.
> - `EPIC-09a` chỉ dùng `AiPredictPort` / `AiPredictResult` từ `src/contracts/lesion.contract.ts` (Wave 0) — **tuyệt đối không chạm `src/features/lesion/**`** (phần nối vào `LesionPhotoScreen.tsx`thực hiện ở Wave 3`#16b`).
> - `EPIC-11` nối độc lập qua route `ClinicalFlow` ở `DoctorRootStack` (Wave 0) — **không sửa `src/features/doctor/**`\*\*.
>
> **Wave 2 Gate**: Cả 5 PR (`#16a`, `#10`, `#11`, `#12`, `#15`) merge vào `main` và pass full test suite trước khi mở **Wave 3**.

---

## Wave 2 — Dev 1 (`#16a` / `EPIC-09a`): A3 — Standalone `AiPredictClient` (Timeout 5s), Fallback Hook & Result Panel

- **Người phụ trách**: **Dev 1**
- **Nhánh Git**: `feat/w2-dev1-epic09a-ai-predict-standalone` (tạo từ `main` sau Wave 1)
- **Cỡ**: **S**
- **Phụ thuộc (Blocked by)**: Wave 0 (`#2` `mockConfig.ts`, `#4` `lesion.contract.ts`)

### Phạm vi file sở hữu (0% trùng với Dev 2, 3, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/ai-predict/**`:
    - `api/aiPredictClient.ts` (HTTP client tách riêng hoàn toàn khỏi `apiClient` chính, base URL riêng `AI_PREDICT_BASE_URL`, **timeout cứng 5000ms**, không gửi nhầm JWT nội bộ nếu không cấu hình, parse response qua Zod sang `AiPredictResult` triển khai `AiPredictPort` từ `src/contracts/lesion.contract.ts`)
    - `api/aiPredictMock.ts` (mock hỗ trợ giả lập 3 kịch bản: thành công, timeout `> 5s`, lỗi mạng/500)
    - `hooks/useAiPredict.ts` (state machine `idle | predicting | success | fallback_timeout | fallback_error`, cung cấp helper reset/override để bệnh nhân tự nhập `hives_count` và `local_auas` bất kỳ lúc nào — **tuyệt đối không chặn luồng lưu `lphoto01`** theo ADR-0006)
    - `components/AiPredictResultPanel.tsx` (hiển thị kết quả gợi ý AI + ảnh khoanh vùng `annotated_url` nếu có, hoặc thông báo fallback nhẹ nhàng khi AI timeout/lỗi)
  - `__tests__/features/ai-predict/**`
- **CẤM sửa**: `src/features/lesion/**` (Dev 4 đang làm `EPIC-08` trong Wave 2), `src/core/**`, `src/contracts/**`, `src/features/{dynamic-form,notifications,clinical}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng đủ **3 nhánh** của `AiPredictClient` & `useAiPredict`:
  1. AI thành công: trả về `hives_count`, `local_auas`, `annotated_url` chuẩn schema Zod.
  2. AI timeout (`> 5000ms`): hủy request đúng hạn, chuyển trạng thái `fallback_timeout` kèm thông báo nhẹ nhàng.
  3. AI trả lỗi (HTTP 500 / network error / payload sai schema): chuyển trạng thái `fallback_error`, không ném ngoại lệ chặn UI.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 2 — Dev 2 (`#10` / `EPIC-05`): A2 — Dynamic Form Engine (4 tầng + Rẽ nhánh + `< 500ms`) & Offline Cache

- **Người phụ trách**: **Dev 2**
- **Nhánh Git**: `feat/w2-dev2-epic05-dynamic-form-engine` (tạo từ `main` sau Wave 1)
- **Cỡ**: **L**
- **Phụ thuộc (Blocked by)**: Wave 1 (`#6` — `EPIC-04`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 3, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/dynamic-form/**`:
    - `api/templateRepository.ts` (`tmpl02`, `tmpl03`, cấu trúc `sec01`/`ques01`, `ansimg01`, `ansimg03`, `ansimg04`) & `api/templateMock.ts` (fixture template nhiều section/câu hỏi rẽ nhánh nhiều cấp để benchmark `< 500ms`)
    - `engine/visibilityEngine.ts` (lọc Section theo `filled_by`: `'patient' | 'doctor' | 'patdoc'` theo role hiện tại; đánh giá rẽ nhánh realtime nhiều cấp dựa trên `parent_question_id` + `show_if_answer` / `condition_rules`)
    - `engine/answerReducer.ts` (**giữ tạm giá trị câu hỏi con khi ẩn**, và hàm `stripHiddenAnswers()` tự động loại bỏ câu hỏi ẩn trước khi validate & submit theo ADR-0005)
    - `engine/formValidator.ts` (validate client đủ các kiểu `Text`, `Number`, `Date`, `Radio`, `Checkbox`, `Image Upload`, kiểm tra `is_required`, kiểm tra bắt buộc ảnh khi chọn option có `trigger_image_upload === true`, xử lý giới hạn ảnh mã `1008`)
    - `hooks/useTemplateCache.ts` (lưu & đọc cache Template từ MMKV qua React Query persister để mở lại tức thì khi mất mạng — ADR-0004)
    - `components/DynamicFormWizard.tsx` (multi-step wizard theo `Section` `order`, render `placeholder`, `help_text`, `allow_image`, bật vùng tải ảnh gắn `option_value` khi chọn option có `trigger_image_upload`, nối `MediaPickerStrip` từ `src/features/media/` + `ansimg01` và gỡ liên kết `ansimg04` không xóa ảnh vật lý)
    - `components/TemplatePickerView.tsx`
  - `__tests__/features/dynamic-form/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{media,ai-predict,notifications,lesion,clinical}/**`, `package.json`.

### Yêu cầu hiệu năng & kiến trúc trọng tâm

1. **Multi-step theo `Section`** + `React.memo` theo từng câu hỏi để đảm bảo thời gian chuyển section/render đạt **`< 500ms`** với template mẫu 40–60 câu hỏi.
2. **Giao diện public ổn định** (`DynamicFormWizard` khớp `DynamicFormWizardProps` trong `src/contracts/template.contract.ts`): hỗ trợ cả `mode: 'patient'` (`EPIC-06`) lẫn `mode: 'doctor'` (`EPIC-10b2`, hiển thị section `doctor`/`patdoc` và chế độ read-only cho phần `patient`).
3. Toàn bộ cờ chuỗi `"0"/"1"` của SLIDE 11 được coerce bằng Zod tại `templateRepository.ts` — tầng UI chỉ làm việc với `boolean`/`number` sạch.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test chứng minh đầy đủ:
  1. Lọc Section đúng theo `filled_by` (`patient` / `doctor` / `patdoc`).
  2. Chọn option có `trigger_image_upload === "1"` bật ngay vùng tải ảnh gắn với `option_value` (`ansimg01`), chặn quá số lượng ảnh (`1008`), và gỡ liên kết (`ansimg04`) giữ nguyên ảnh vật lý.
  3. Logic rẽ nhánh nhiều cấp (`A -> B -> C`): ẩn `B` làm ẩn luôn `C`, giữ tạm giá trị khi ẩn, khôi phục nếu chọn lại, và strip sạch trước khi validate/submit.
  4. Validate client cho `Date`, `Number`, `is_required`, và đọc lại Template từ MMKV cache khi offline.
  5. Benchmark test chuyển section/render `< 500ms` với fixture nhiều câu hỏi (lưu ý: benchmark trong Jest đóng vai trò **regression guard** trên JS runtime; việc đo thực tế trên emulator/device sẽ được tổng hợp tiếp ở Wave 3 `EPIC-12b0`).
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 2 — Dev 3 (`#11` / `EPIC-12a`): D — Notification Inbox, Device Token & Deep-link Core

- **Người phụ trách**: **Dev 3**
- **Nhánh Git**: `feat/w2-dev3-epic12a-notifications-deeplink` (tạo từ `main` sau Wave 1)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 1 (`#5` — `EPIC-02`, `#8` — `EPIC-03`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/notifications/**`:
    - `navigation/NotificationNavigator.tsx` (thay thế stub Wave 0)
    - `adapters/noopMessagingAdapter.ts` (triển khai `PushMessagingAdapter` từ `src/contracts/notification.contract.ts` ở chế độ No-op/Mock an toàn, không phụ thuộc SDK Firebase native)
    - `adapters/messagingAdapter.ts` (export mặc định `noopMessagingAdapter` làm điểm tráo duy nhất để Wave 4 `EPIC-12b1` chuyển sang `firebaseMessagingAdapter` mà không sửa logic khác)
    - `hooks/usePushNotificationListener.ts` (lắng nghe sự kiện mở thông báo từ `messagingAdapter` và gọi `deepLinkRouter.open()`, sẵn sàng gắn vào `App.tsx` ở Wave 4)
    - `api/notificationRepository.ts` (`token01` đăng ký `fcm_token` + `device_type: 'android' | 'ios'`, `notif01` danh sách phân trang `page/limit` với `is_read` coerce từ `"0"|"1"`, `notif02` đánh dấu đã đọc, `notif04` xóa thông báo) & `api/notificationMock.ts`
    - `services/deepLinkRouter.ts` (ánh xạ cặp `type: 'appointment' | 'lab_result' | 'general'` + `reference_id` + `role` hiện tại → điều hướng qua `navigationRef` theo các nested ParamList đã khai báo sẵn ở `src/core/navigation/routeTypes.ts` tới đúng màn UAS7 / Kết quả Xét nghiệm / Đơn thuốc / Chi tiết Bệnh án; chặn điều hướng chéo vai trò theo ADR-0003)
    - `screens/NotificationListScreen.tsx` (danh sách thông báo phân trang, badge chưa đọc, chạm vào thông báo tự gọi `notif02` + `deepLinkRouter.open()`, hỗ trợ xóa `notif04`, kiểm tra offline Read-only)
  - `__tests__/features/notifications/**`
- **CẤM sửa**: `package.json`, `android/**`, `ios/**`, `src/core/**`, `src/contracts/**`, `src/features/{ai-predict,dynamic-form,lesion,clinical}/**`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng `deepLinkRouter.ts` điều hướng đúng màn cho từng cặp `(type, reference_id, role)` và từ chối mở route của `Doctor` khi session là `Patient` (và ngược lại).
- Unit test kiểm chứng coerce `is_read` từ `"0"/"1"`, đánh dấu đã đọc (`notif02`), xóa thông báo (`notif04`) và đăng ký `token01` với `device_type` chuẩn.
- `npm run typecheck && npm run lint && npm test` pass mà **không cần** cài Firebase SDK hay file config native.

---

## Wave 2 — Dev 4 (`#12` / `EPIC-08`): A3 — Theo dõi tổn thương da 3 cấp & Body Map SVG

- **Người phụ trách**: **Dev 4**
- **Nhánh Git**: `feat/w2-dev4-epic08-lesion-bodymap` (tạo từ `main` sau Wave 1)
- **Cỡ**: **L**
- **Phụ thuộc (Blocked by)**: Wave 1 (`#5` — `EPIC-02`, `#6` — `EPIC-04`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3, 5)

- **Được phép sửa/tạo**:
  - `src/features/lesion/**`:
    - `navigation/LesionNavigator.tsx` (thay thế stub Wave 0)
    - `api/lesionRepository.ts` (`lesion01/02/03/04/06` — lưu ý không có `lesion05`; `loc01/03/04/05`; `lphoto01–04`, dùng mock endpoint `/api/v1/lesion-photos/location/:location_id` cho `lphoto02` theo ADR-0002) & `api/lesionMock.ts`
    - `utils/lesionValidator.ts` (validate điểm `itch_score`, `pain_score`, `burn_score` trong `"0".."10"`, `milestone` thuộc `start | peak | normal`, `medication_unit` thuộc `hour | day`, serialize `context_tags` chuỗi JSON mảng)
    - `components/BodyMapSvg.tsx` (sơ đồ SVG mặt trước/sau đơn giản bằng `react-native-svg`, chạm vùng cơ thể đồng bộ hai chiều với danh sách chip chọn nhanh `BODY_PARTS`)
    - `components/LesionProgressGallery.tsx` (hiển thị tiến triển ảnh theo 3 mốc `start / peak / normal` kèm `attachment.file_url` và `annotated_url` nếu có — **tách gọn để Bác sĩ ở `EPIC-10b2` Wave 3 tái sử dụng chế độ chỉ đọc**)
    - `screens/LesionEpisodeListScreen.tsx` (lọc theo `medical_record_id`, xử lý lỗi chưa có bệnh án active `9994` và khóa sửa khi `completed` `1010`)
    - `screens/LesionEpisodeFormScreen.tsx` (`lesion02`)
    - `screens/LesionLocationScreen.tsx` (`loc01`, tích hợp `BodyMapSvg` + chip chọn nhanh)
    - `screens/LesionPhotoScreen.tsx` (`lphoto01`, dùng `MediaPickerStrip`/`useMediaUploadQueue` từ `src/features/media/` để lấy `attachment_id`, nhập `taken_at`, điểm 0–10, `hives_count`, `local_auas`, chừa prop/hook `aiPredictPort?: AiPredictPort` để Wave 3 `EPIC-09b` cắm thẳng `useAiPredict`)
  - `__tests__/features/lesion/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{media,ai-predict,dynamic-form,notifications,clinical}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng `lesionValidator.ts`: chặn điểm ngoài `0..10`, chặn milestone ngoài `start | peak | normal`, serialize/parse đúng `context_tags` JSON.
- Component test chứng minh chạm vùng trên `BodyMapSvg` hoặc chạm chip đều đồng bộ chọn đúng `Lesion Location`, đồng thời gắn `accessibilityLabel` / `accessibilityRole` rõ ràng cho từng vùng/chip theo ADR-0003.
- Xử lý đúng trạng thái `9994` (chưa có bệnh án active) và `1010` (bệnh án đã `completed` → khóa chỉnh sửa).
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 2 — Dev 5 (`#15` / `EPIC-11`): B — Luồng Bác sĩ: Chỉ định Xét nghiệm & Kê đơn thuốc

- **Người phụ trách**: **Dev 5**
- **Nhánh Git**: `feat/w2-dev5-epic11-doctor-lab-prescription` (tạo từ `main` sau Wave 1)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 1 (`#9` — `EPIC-10a`), Wave 0 (`#4` — `clinical.contract.ts`) _(nối route độc lập với `#13b` qua `ClinicalFlow` ở `DoctorRootStack`)_

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3, 4)

- **Được phép sửa/tạo**:
  - `src/features/clinical/**`:
    - `navigation/ClinicalNavigator.tsx` (thay thế stub Wave 0, khớp chính xác 3 màn hình `LabRequest`, `LabResultEntry`, `Prescription` trong `DoctorRootStackParamList.ClinicalFlow`)
    - `api/clinicalRepository.ts` (`lab01` tạo phiếu nhiều hạng mục, `lab02` xem danh sách & kết quả, mock/contract nhập kết quả xét nghiệm theo ADR-0002, `rx01` kê đơn thuốc nhiều dòng `items[]`) & `api/clinicalMock.ts`
    - `utils/clinicalValidators.ts` (Zod schema validate từng dòng xét nghiệm `test_name` không rỗng, từng dòng thuốc `medicine_name`, `dosage`, `frequency`, `duration` không rỗng; kiểm tra quyền `assigned_doctor_id` / xử lý mã lỗi `1009`)
    - `screens/LabRequestScreen.tsx` (thêm/xóa động nhiều hạng mục `items[]`, nhập `note` chung, gửi `lab01`, hiển thị lại danh sách phiếu từ `lab02`)
    - `screens/LabResultEntryScreen.tsx` (nhập `result_value`, `result_note` cho từng hạng mục đang chờ kết quả — mock/contract nội bộ)
    - `screens/PrescriptionScreen.tsx` (thêm/xóa động nhiều dòng thuốc `items[]` gồm `medicine_name`, `dosage`, `frequency`, `duration`, `instruction`, nhập `note` chung, gửi `rx01`, chặn rõ ràng nếu không phải `assigned_doctor_id` — `1009`)
  - `__tests__/features/clinical/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{doctor,ai-predict,dynamic-form,notifications,lesion}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng validation từng dòng thuốc (`items[]`) và từng hạng mục xét nghiệm (`items[]`) trước khi gửi; từ chối mảng rỗng hoặc dòng thiếu trường bắt buộc.
- Unit test kiểm chứng chặn thao tác kê đơn/chỉ định khi không phải `assigned_doctor_id` (client guard + xử lý mã lỗi server `1009`).
- Dữ liệu vừa tạo (`lab01`, nhập kết quả, `rx01`) cập nhật vào React Query cache (`lab02` / `prescription`) để hiển thị lại ngay.
- `npm run typecheck && npm run lint && npm test` pass.
