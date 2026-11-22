# Wave 0 — Bootstrap, Hạ tầng Lõi (`src/core/`) & Shared Contracts (`src/contracts/`)

> **Mục tiêu Wave 0**: Tách `EPIC-01` thành 1 bước đệm **Wave 0.0** (Dev 1 cài thư viện + tạo stub mỏng, merge trước trong ~30 phút) và **4 PR Wave 0 chạy song song** để hoàn thiện toàn bộ hạ tầng dùng chung (`navigation`, `api`, `storage/session`, `theme/ui`) cùng **9 file contracts/types/schemas**.
>
> **Wave 0 Gate**: Cả 4 PR (`#1`–`#4`) phải merge vào `main` và pass `npm run typecheck && npm run lint && npm test` trước khi bắt đầu **Wave 1**.

---

## Wave 0.0 (Merge trước) — Dev 1: Bootstrap Thư viện, Cấu hình & Stubs Mỏng

- **Ticket gốc**: `EPIC-01` (Bước đệm `0.0`)
- **Người phụ trách**: **Dev 1**
- **Nhánh Git**: `chore/w0-dev1-epic01-bootstrap` (tạo từ `main`, merge vào `main` **trước khi Dev 1–4 cắt nhánh Wave 0**)
- **Cỡ**: **S**
- **Phụ thuộc (Blocked by)**: _(Không có — bắt đầu ngay)_

### Phạm vi file sở hữu

- `package.json`, `package-lock.json`
- `tsconfig.json`, `jest.config.js`, `jest.setup.js` (nếu cần)
- 4 file stub mỏng có chữ ký export cố định để cả 4 nhánh Wave 0 đều compile sạch song song:
  - `src/core/api/apiClient.ts` (stub exports: `apiClient`, `ApiError`, `isApiSuccessCode`)
  - `src/core/session/sessionStore.ts` (stub exports: `UserRole`, `SessionUser`, `SessionState`, `useSessionStore`, `getSessionState`, `clearSessionAndSensitiveCache`)
  - `src/core/storage/QueryPersistProvider.tsx` (stub exports: `queryClient`, `QueryPersistProvider`, `useNetworkStatus`)
  - `src/core/theme/ThemeProvider.tsx` (stub exports: `ThemeProvider`, `useTheme`, `ThemeTokens`)

### Yêu cầu kỹ thuật trọng tâm

1. Cài toàn bộ dependencies dùng chung cho Waves 0–3:
   - `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`, `react-native-screens`
   - `@tanstack/react-query`, `@tanstack/react-query-persist-client`, `zustand`, `axios`
   - `react-hook-form`, `@hookform/resolvers`, `zod`
   - `react-native-keychain`, `react-native-mmkv`
   - `react-native-image-picker`, `react-native-compressor`, `react-native-svg`, `react-native-gifted-charts`
2. **Chưa cài** `@react-native-firebase/*` ở bước này (dành cho Wave 4 / `EPIC-12b1` để giữ build ổn định suốt Waves 0–3).
3. Cấu hình Jest mocks tối thiểu cho native modules (`react-native-mmkv`, `react-native-keychain`, `react-native-screens`, `react-native-svg`, `react-native-image-picker`, `react-native-compressor`) trong `jest.config.js` / `jest.setup.js` để mọi unit test Waves 0–3 chạy mượt.
4. Viết đúng 4 file stub mỏng nêu trên với kiểu TypeScript tối thiểu, **không viết logic nghiệp vụ**.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- `npm run typecheck && npm run lint && npm test` pass trên `main` ngay sau khi merge.

---

## Wave 0 — Dev 1 (`#1` / `EPIC-01a`): Navigation Shell & Contracts Auth/Profile/Notification

- **Người phụ trách**: **Dev 1**
- **Nhánh Git**: `feat/w0-dev1-epic01a-navigation-contracts` (tạo từ `main` sau khi Wave 0.0 đã merge)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: `#0.0` (Wave 0.0)

### Phạm vi file sở hữu (0% trùng với Dev 2, 3, 4)

- **Được phép sửa/tạo**:
  - `App.tsx`
  - `src/core/navigation/routeTypes.ts`
  - `src/core/navigation/navigationRef.ts`
  - `src/core/navigation/RootNavigator.tsx`
  - `src/core/navigation/PatientTabs.tsx`
  - `src/core/navigation/DoctorTabs.tsx`
  - `src/core/navigation/DoctorRootStack.tsx` (mount `DoctorTabs` + modal/stack `ClinicalFlow` cho `EPIC-11` để Wave 3 Dev 1 và Dev 3 không chạm chung file)
  - 8 Feature Navigator stub tối giản (sẽ được từng chủ feature thay thế ở Waves 1–3):
    - `src/features/auth/navigation/AuthNavigator.tsx`
    - `src/features/profile/navigation/ProfileNavigator.tsx`
    - `src/features/uas7/navigation/Uas7Navigator.tsx`
    - `src/features/lesion/navigation/LesionNavigator.tsx`
    - `src/features/notifications/navigation/NotificationNavigator.tsx`
    - `src/features/medical-record/navigation/PatientRecordNavigator.tsx`
    - `src/features/doctor/navigation/DoctorWorkspaceNavigator.tsx`
    - `src/features/clinical/navigation/ClinicalNavigator.tsx`
  - 1 Screen stub để mở luồng Đổi mật khẩu từ `ProfileNavigator` mà không xung đột Wave 1:
    - `src/features/auth/screens/ChangePasswordScreen.tsx`
  - Contracts:
    - `src/contracts/auth.contract.ts`
    - `src/contracts/profile.contract.ts`
    - `src/contracts/notification.contract.ts`
  - Tests: `__tests__/core/navigation/RootNavigator.test.tsx`, `__tests__/App.test.tsx`
- **CẤM sửa**: `package.json`, `src/core/api/**`, `src/core/config/**`, `src/core/storage/**`, `src/core/session/**`, `src/core/theme/**`, `src/core/ui/**`, và các file `src/contracts/*.contract.ts` của Dev 2–4.

### Đặc tả Contracts & Kiến trúc cần chốt

1. `RootNavigator`: đọc `useSessionStore` (từ stub Wave 0.0) để chuyển rạch ròi giữa `AuthStack` (chưa đăng nhập), `PatientTabs` (vai trò `PATIENT`) và `DoctorRootStack` (vai trò `DOCTOR`), đảm bảo cô lập vai trò theo ADR-0003.
2. `navigationRef`: export `navigationRef = createNavigationContainerRef<RootParamList>()` và helper `navigateSafe(...)` phục vụ Deep-link ở `EPIC-12a`.
3. `routeTypes.ts`: khai báo sẵn toàn bộ ParamList (cả tầng ngoài lẫn nested stack để `deepLinkRouter` ở Wave 2 và các Navigator ở Wave 1–3 dùng chung mà không phải sửa `src/core/**`):
   - `AuthStackParamList` (`Login`, `Signup`, `ForgotPassword`, `OtpResetPassword`)
   - `PatientTabsParamList` (`HomeRecords`, `Uas7Tab`, `LesionTab`, `NotificationsTab`, `ProfileTab`)
   - `DoctorRootStackParamList` (`DoctorTabs`, `ClinicalFlow` nhận `{ screen: 'LabRequest' | 'LabResultEntry' | 'Prescription'; params: { medicalRecordId: string; assignedDoctorId: string; labRequestId?: string } }`)
   - `DoctorTabsParamList` (`DoctorWorkspaceTab`, `DoctorNotificationsTab`, `DoctorProfileTab`)
   - `ProfileStackParamList` (`ProfileHome`, `NotificationSettings`, `ChangePassword` — gắn stub `ChangePasswordScreen.tsx` để user đã đăng nhập đổi mật khẩu được ở cả Patient & Doctor)
   - `PatientRecordStackParamList` (`MedicalRecordHistory`, `ClassifyStart`, `CreateMedicalRecord`, `MedicalRecordDetail`, `PatientLabResult`, `PatientPrescription`)
   - `Uas7StackParamList` (`Uas7DailyScore`, `Uas7History`)
   - `LesionStackParamList` (`LesionEpisodeList`, `LesionEpisodeForm`, `LesionLocation`, `LesionPhoto`)
   - `DoctorWorkspaceStackParamList` (`DoctorPatientsList`, `DoctorPatientCreate`, `DoctorPendingQueue`, `DoctorCaseDetail`)
4. `src/contracts/auth.contract.ts`: DTO cho `login` (`phone`/`email`), `signup`, `forgot-password`, `reset-password`, `change-password` (có cả field `old_password` SLIDE 2 và `current_password` Backend), `AuthSessionPayload`, hàm/schema `normalizeUserRole` (`BAC_SI`/`DOCTOR`/`doctor` → `'DOCTOR'`, `BENH_NHAN`/`PATIENT`/`patient` → `'PATIENT'`).
5. `src/contracts/profile.contract.ts`: `SlideProfileDto` (đủ 12 trường ảnh SLIDE 2: `full_name`, `gender: 'male'|'female'|'other'`, `year_of_birth`, `career`, `ethnic`, `hamlet_address`, `commune_address`, `city_address`, `work_place`, `health_insurance_number`, `health_insurance_validate`, `next_of_kin_name`, `next_of_kin_phone`, `first_visit`), `BackendProfileDto` (`occupation`, `address`, `bhyt_code`, `gender: 'Nam'|...`), `PatientProfile` (domain model thống nhất), `UserNotificationSettings`.
6. `src/contracts/notification.contract.ts`: `DeviceTokenPayload` (`fcm_token`, `device_type: 'android' | 'ios'`), `NotificationType` (`'appointment' | 'lab_result' | 'general'`), `NotificationItem` (`is_read: boolean`), `DeepLinkTarget`, interface `PushMessagingAdapter`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test `RootNavigator.test.tsx` chứng minh chuyển đúng `AuthStack` ↔ `PatientTabs` ↔ `DoctorRootStack` khi trạng thái session thay đổi.
- `App.tsx` bọc đủ `SafeAreaProvider` → `ThemeProvider` → `QueryPersistProvider` → `NavigationContainer(ref={navigationRef})`.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 0 — Dev 2 (`#2` / `EPIC-01b`): Axios Client, Error Mapper, Zod Coercion, `USE_MOCK` & Contracts API/Media/Template

- **Người phụ trách**: **Dev 2**
- **Nhánh Git**: `feat/w0-dev2-epic01b-api-zod-contracts` (tạo từ `main` sau khi Wave 0.0 đã merge)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: `#0.0` (Wave 0.0)

### Phạm vi file sở hữu (0% trùng với Dev 1, 3, 4)

- **Được phép sửa/tạo**:
  - `src/core/api/apiClient.ts` (thay thế stub Wave 0.0, giữ nguyên tên exports đã chốt)
  - `src/core/api/interceptors.ts` (gắn `Authorization: Bearer`, bắt `401` / `9998` / `3003` gọi `clearSessionAndSensitiveCache()` từ `src/core/session/sessionStore.ts`)
  - `src/core/api/errorCodes.ts` (bộ mã thành công `1000`, `1001`; chuẩn hóa đầy đủ `1002`, `1003`, `1004`, `1006`, `1008`, `1009`, `1010`, `9992`, `9994`, `9995`, `9996`, `9998` kèm bảng ánh xạ từ mã Backend thật `2001/2003/2004/2006/3003/3006/3007/3102`)
  - `src/core/api/zodCoercion.ts` (helper Zod: `zodStringBoolean` nhận `"true"/"false"/"1"/"0"/true/false/1/0`, `zodStringNumber` nhận `"5"/5`, `zodOptionalStringNumber`, `zodJsonStringArray`)
  - `src/core/config/mockConfig.ts` (cờ `USE_MOCK` độc lập theo từng module: `auth`, `signup`, `profile`, `notificationSettings`, `media`, `template`, `medicalRecord`, `uas7`, `lesion`, `aiPredict`, `doctor`, `clinical`, `notifications`; mặc định `auth: false`, `profile: false`, các module còn lại `true` theo ADR-0002; kèm `API_BASE_URL` & `AI_PREDICT_BASE_URL`)
  - Contracts:
    - `src/contracts/api.contract.ts`
    - `src/contracts/media.contract.ts`
    - `src/contracts/template.contract.ts`
  - Tests:
    - `__tests__/core/api/zodCoercion.test.ts`
    - `__tests__/core/api/errorCodes.test.ts`
    - `__tests__/core/api/interceptors.test.ts`
- **CẤM sửa**: `package.json`, `App.tsx`, `src/core/{navigation,storage,session,theme,ui}/**`, và contracts của Dev 1, 3, 4.

### Đặc tả Contracts cần chốt

1. `src/contracts/api.contract.ts`: `SlideApiEnvelope<T>`, `PaginatedResponse<T>`, `StandardErrorCode`, `NormalizedApiError`, `isApiSuccessCode(code)`.
2. `src/contracts/media.contract.ts`: `MediaAttachment` (`id`, `file_url`, `media_type`, `category`, `description`, `size_bytes`, `mime_type`), `MediaUploadParams` (`medical_record_id?`, `question_id?`, `media_type?`, `category?`, `description?`), `MediaUploadStatus` (`'pending' | 'uploading' | 'uploaded' | 'failed'`), `MediaQueueItem`, `MEDIA_UPLOAD_CONSTRAINTS` (`MAX_FILES = 10`, `MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024`, `MAX_CONCURRENCY = 3`, `ALLOWED_MIME_TYPES`).
3. `src/contracts/template.contract.ts`: Schema & Type 4 tầng `Template → Section → Question → Option` theo SLIDE 11 & ADR-0005:
   - `Section.filled_by`: `'patient' | 'doctor' | 'patdoc'`, `Section.order: number`, `Section.is_required: boolean` (coerce từ `"0"|"1"`)
   - `Question`: `question_type` (`'text' | 'number' | 'date' | 'radio' | 'checkbox' | 'image_upload'`), `allow_image: boolean`, `is_required: boolean`, `placeholder?`, `help_text?`, `parent_question_id?`, `show_if_answer?`, `condition_rules?`, `max_images?`
   - `Option`: `id`, `option_value`, `option_label`, `trigger_image_upload: boolean`
   - `DynamicFormWizardProps` (giao diện chuẩn để `EPIC-06` và `EPIC-10b` gọi dùng lại mà không phụ thuộc nội bộ).

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test chứng minh Zod coerce xử lý đúng `"true"`, `"false"`, `"0"`, `"1"`, `"5"` và từ chối giá trị rác.
- Unit test chứng minh coi cả `1000` và `1001` là thành công, map đủ `1002..9998` và `2xxx/3xxx` (`2001/2003/2004/2006/3003/3006/3007/3102`).
- Unit test chứng minh interceptor gắn `Authorization: Bearer` và gọi `clearSessionAndSensitiveCache()` khi nhận HTTP `401`, mã `9998` hoặc `3003`.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 0 — Dev 3 (`#3` / `EPIC-01c`): MMKV Encrypted Cache, Keychain, Session Store & Contracts MedicalRecord/UAS7

- **Người phụ trách**: **Dev 3**
- **Nhánh Git**: `feat/w0-dev3-epic01c-storage-session-contracts` (tạo từ `main` sau khi Wave 0.0 đã merge)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: `#0.0` (Wave 0.0)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 4)

- **Được phép sửa/tạo**:
  - `src/core/storage/mmkvStorage.ts` (khởi tạo `MMKV` bật mã hóa, quản lý khóa mã hóa qua Keychain hoặc fallback an toàn trên môi trường test, cung cấp `clearMedicalCache()` tách riêng với preference không nhạy cảm nếu cần)
  - `src/core/storage/keychainTokenStore.ts` (`saveToken`, `getToken`, `clearToken` bằng `react-native-keychain`)
  - `src/core/storage/QueryPersistProvider.tsx` (thay thế stub Wave 0.0: `QueryClient` + `PersistQueryClientProvider` dùng MMKV persister **Read-only** theo ADR-0004, kèm hook/state theo dõi trạng thái online/offline `useNetworkStatus` với fallback an toàn)
  - `src/core/session/sessionStore.ts` (thay thế stub Wave 0.0: Zustand store lưu `token`, `role: 'PATIENT' | 'DOCTOR'`, `user`, `isHydrated`, `sessionExpiredMessage`; hành động `hydrateSession()`, `setSession()`, `clearSessionAndSensitiveCache()` — xóa đồng thời Keychain token + MMKV medical cache + `queryClient.clear()` theo ADR-0003 & ADR-0004)
  - Contracts:
    - `src/contracts/medicalRecord.contract.ts`
    - `src/contracts/uas7.contract.ts`
  - Tests:
    - `__tests__/core/storage/mmkvStorage.test.ts`
    - `__tests__/core/session/sessionStore.test.ts`
- **CẤM sửa**: `package.json`, `App.tsx`, `src/core/{navigation,api,config,theme,ui}/**`, và contracts của Dev 1, 2, 4.

### Đặc tả Contracts cần chốt

1. `src/contracts/medicalRecord.contract.ts`:
   - `MedicalRecordStatus`: `'draft' | 'pending' | 'in_progress' | 'completed' | 'cancelled'`
   - `RecordAnswerInput`: `{ question_id: string; question_option_id?: string | null; answer_text?: string | null; answer_value?: string | null }`
   - `MedicalRecordCreatePayload` (`medrec03`), `MedicalRecordSummary` (`medrec06`), `MedicalRecordDetail` (`medrec05`/`medrec08`), `MedicalRecordListParams` (`medrec04`/`medrec13`), `MedicalRecordClosePayload` (`medrec11`: `status: 'completed' | 'cancelled'`, `instructions?`), `ClassifyQuestion`, `DoctorPatientSummary` & `DoctorPatientSearchParams` (`docpat01`: `keyword`, `page`, `limit`, `gender`, `min_year`, `max_year`), `DoctorPatientCreatePayload` (`docpat02`).
2. `src/contracts/uas7.contract.ts`:
   - `Uas7EligibilityResponse` (`uas701`: `eligible: boolean`, `medical_record_id?: string | null`, `reason?: string`)
   - `Uas7SubmitPayload` (`uas702`: `medical_record_id`, `score_date: string` định dạng `YYYY-MM-DD`, `hss7: 0 | 1 | 2 | 3`, `iss7: 0 | 1 | 2 | 3`, `note?: string`)
   - `Uas7HistoryEntry` (`uas704`: `id`, `score_date`, `hss7`, `iss7`, `daily_total`, `note?`) & `Uas7WeeklyRollup` (`week_start`, `week_end`, `weekly_total`, `entries`).

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test xác nhận `clearSessionAndSensitiveCache()` xóa sạch Keychain token, MMKV cache y tế và React Query cache.
- Unit test xác nhận MMKV persister đọc/ghi/xóa được cache template & medical record.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 0 — Dev 4 (`#4` / `EPIC-01d`): Design System, UI Primitives & Contracts Lesion/Clinical

- **Người phụ trách**: **Dev 4**
- **Nhánh Git**: `feat/w0-dev4-epic01d-design-system-contracts` (tạo từ `main` sau khi Wave 0.0 đã merge)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: `#0.0` (Wave 0.0)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3)

- **Được phép sửa/tạo**:
  - `src/core/theme/tokens.ts` (bảng màu y tế độ tương phản cao, spacing, typography dễ đọc cho bệnh nhân lớn tuổi, minimum touch target `>= 48dp`)
  - `src/core/theme/ThemeProvider.tsx` (thay thế stub Wave 0.0, giữ nguyên tên exports)
  - `src/core/ui/LargeButton.tsx` (nút bấm lớn `>= 52dp`, hỗ trợ `primary | secondary | danger | outline`, trạng thái `loading` và `disabled`)
  - `src/core/ui/ErrorBanner.tsx` (thông báo lỗi rõ ràng tiếng Việt, kèm nút Retry tùy chọn)
  - `src/core/ui/OfflineBanner.tsx` (banner cảnh báo chế độ Read-only khi mất mạng theo ADR-0004; nhận prop `isOffline?: boolean` và fallback đọc `useNetworkStatus` từ stub Wave 0.0)
  - `src/core/ui/FormField.tsx` (label, helper text, error message, `TextInput` chuẩn accessible)
  - `src/core/ui/ScreenContainer.tsx` & `src/core/ui/StateView.tsx` (loading / empty / error states dùng chung)
  - Contracts:
    - `src/contracts/lesion.contract.ts`
    - `src/contracts/clinical.contract.ts`
  - Tests: `__tests__/core/ui/CoreUiPrimitives.test.tsx`
- **CẤM sửa**: `package.json`, `App.tsx`, `src/core/{navigation,api,config,storage,session}/**`, và contracts của Dev 1, 2, 3.

### Đặc tả Contracts cần chốt

1. `src/contracts/lesion.contract.ts`:
   - `LesionMilestone`: `'start' | 'peak' | 'normal'`
   - `LesionMedicationUnit`: `'hour' | 'day'`
   - `LesionEpisode` & `LesionEpisodeCreatePayload` (`lesion02`: `medical_record_id`, `name`, `occurred_at`, `context_tags: string[]` serialize JSON, `context_other?`, `medication_name?`, `medication_taken_ago?`, `medication_unit?`, `description?`)
   - `LesionLocation` & `LesionLocationCreatePayload` (`loc01`: `episode_id`, `body_part`, bối cảnh/thuốc tại vị trí nếu có)
   - `LesionPhoto` & `LesionPhotoCreatePayload` (`lphoto01`: `location_id`, `attachment_id`, `milestone`, `taken_at`, `itch_score`, `pain_score`, `burn_score` trong `0..10`, `hives_count?`, `local_auas?`, `annotated_url?`)
   - `AiPredictResult` (`hives_count: number`, `local_auas: number`, `annotated_url?: string | null`) & interface `AiPredictPort` (`predict(imageUri: string): Promise<AiPredictResult>`) để `EPIC-08` và `EPIC-09` tách biệt hoàn toàn.
2. `src/contracts/clinical.contract.ts`:
   - `LabRequestItemInput` (`test_name`, `description?`), `LabRequestCreatePayload` (`lab01`: `medical_record_id`, `note?`, `items: LabRequestItemInput[]`)
   - `LabRequestItemResult` (`id`, `test_name`, `description?`, `result_id?: string | null`, `result_value?: string | null`, `result_note?: string | null`)
   - `LabRequestRecord` (`lab02`: `id`, `medical_record_id`, `note?`, `created_at`, `items: LabRequestItemResult[]`)
   - `LabResultUpdatePayload` (mock/contract nội bộ cho nhập kết quả xét nghiệm: `lab_request_item_id`, `result_value`, `result_note?`)
   - `PrescriptionItemInput` (`medicine_name`, `dosage`, `frequency`, `duration`, `instruction?`), `PrescriptionCreatePayload` (`rx01`: `medical_record_id`, `note?`, `items: PrescriptionItemInput[]`), `PrescriptionRecord` (kèm mock/contract tạm cho `GET` đơn thuốc theo ADR-0002).

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test render sạch `LargeButton`, `ErrorBanner`, `OfflineBanner`, `FormField`, xác nhận hiển thị thông báo lỗi/offline và trạng thái disabled khi mất mạng.
- Contracts `lesion.contract.ts` và `clinical.contract.ts` bao phủ đủ trường của SLIDE 7 & SLIDE 9, đúng thuật ngữ `GLOSSARY.md`.
- `npm run typecheck && npm run lint && npm test` pass.
