---
id: '01'
title: 'Việt hóa tập trung lỗi HTTP/API trong errorCodes.ts (cụm #05)'
type: task-brief
wave: 1
size: S
status: pending
primary_skill: combo-adjust
supporting_skill: verification-before-completion
suggested_branch: fix/qa-w1-error-codes-vi
blocked_by: []
blocks:
  - ./02-medical-record-prescription-lab-previsit.md
  - ./03-photo-screening-and-lesion-3tier.md
  - ./04-form-safety-a3-and-screening-ui.md
  - ./05-auth-recovery-logout-login-signup.md
  - ./06-profile-avatar-and-address-mapper.md
  - ./07-notifications-deeplink-and-uas7-aas7.md
files_owned:
  - src/core/api/errorCodes.ts
  - __tests__/core/api/errorCodes.test.ts
files_additive_hub: []
files_readonly:
  - src/contracts/api.contract.ts
  - src/core/api/interceptors.ts
  - __tests__/features/liveContractRegressions.test.ts
  - __tests__/features/doctor/schedule/DoctorScheduleScreen.test.tsx
---

# 01: Việt hóa tập trung lỗi HTTP/API trong errorCodes.ts (cụm #05)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `verification-before-completion`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc trên nhánh `fix/qa-w1-error-codes-vi` tách từ `feat/sync-team-api-170` (Wave 1 chỉ có 1 brief sửa repo, không bắt buộc mở nhiều worktree).
> 3. **Ràng buộc phạm vi:** Chỉ sửa đúng `src/core/api/errorCodes.ts` và `__tests__/core/api/errorCodes.test.ts`. Không sửa `src/contracts/api.contract.ts`, `src/core/api/interceptors.ts`, hay bất kỳ file màn hình/repository nào khác.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `01` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và giữ nguyên 5 mục untracked nền ngoài commit (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Mọi thông báo lỗi tiếng Anh mặc định/kỹ thuật từ server được Việt hóa nhất quán ngay tại `normalizeApiError()`, kèm trích chi tiết `field_errors` dễ hiểu cho người dùng cuối mà không làm mất thông báo tiếng Việt chi tiết từ server hay thông tin phân loại `code`/`rawCode`.
- **Yêu cầu gốc từ backlog:** Cụm `#05` — Việt hóa toàn bộ thông báo lỗi tiếng Anh thô từ server (`"Request contains invalid fields"`, `"Request conflicts with the current resource state"`, `"Resource was not found"`, `"Verification failed or expired"`, `"An unexpected error occurred"`) kèm trích thông tin `field_errors` dễ hiểu; ẩn mã kỹ thuật nội bộ trên UI; **giữ nguyên các thông báo tiếng Việt chi tiết từ server** và giữ nguyên `code`/`rawCode` để các classifier ở Wave 2 phân biệt chính xác từng case `1005`.

## 2. Hiện trạng & Hành vi mục tiêu

| Hạng mục                                                                | Hành vi cũ (`As-Is`)                                                                                                                                  | Hành vi mới (`To-Be`)                                                                                                                                                                                                                                                                                     |
| :---------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chuỗi tiếng Anh mặc định từ server (`errorCodes.ts` L181–L190)          | `serverMessage ?? DEFAULT_ERROR_MESSAGES[mappedCode]` nên 5 chuỗi tiếng Anh thô ghi đè mất thông điệp tiếng Việt mặc định                             | Chỉ ánh xạ/thay thế các thông báo tiếng Anh kỹ thuật/mặc định đã biết (`Request contains invalid fields`, `Request conflicts with the current resource state`, `Resource was not found`, `Verification failed or expired`, `An unexpected error occurred`) sang tiếng Việt thân thiện, không lộ mã nội bộ |
| Chi tiết validation (`field_errors` / `errors` lồng nhau)               | `nestedErrors` chỉ gắn vào `normalized.details` nhưng chưa được trích gọn vào `message` dễ đọc khi server chỉ trả `"Request contains invalid fields"` | Khi gặp lỗi `1001` kèm `response.data.data.errors` hoặc `response.data.errors` (mảng `{ field, reason/message }`), trích gọn nội dung dễ hiểu nối vào `message` tiếng Việt (ẩn tên kỹ thuật thô nếu không cần, tránh in JSON raw)                                                                         |
| Thông báo tiếng Việt chi tiết từ server                                 | Trả nguyên chuỗi `serverMessage`                                                                                                                      | **Bắt buộc giữ nguyên** chuỗi tiếng Việt chi tiết từ server (ví dụ `"Đợt tổn thương vẫn còn vị trí hoặc hình ảnh đính kèm"`), kể cả khi `code` là `1005` hay `409`                                                                                                                                        |
| Phân loại `code`, `rawCode`, `httpStatus`, `isAuthExpired`, `retryable` | Trả theo `mapBackendErrorCode` & `HTTP_STATUS_TO_SLIDE_CODE`                                                                                          | **Giữ nguyên 100%** `code`, `rawCode`, `httpStatus`, `isAuthExpired`, `retryable`, `details` để các classifier Wave 2 (`isDuplicateUas7Error`, `isCompletedMedicalRecordError`, `PreVisitReportScreen`, `interceptors`) phân biệt chính xác từng trường hợp                                               |

- **Luồng cũ bị ảnh hưởng:** `interceptors.ts`, `useAuthActions.ts`, `authMock.ts`, `profileRepository.ts`, `clinicalValidators.ts`, `uas7Repository.ts`, `lesionRepository.ts`, `patientRecordRepository.ts`, `preVisitReportRepository.ts`.
- **Edge cases & Xử lý lỗi:**
  - Server trả `401` kèm `"Verification failed or expired"` và `code: '1007'`/`'3008'` (sai mật khẩu đăng nhập) vs `code: '1002'` (hết phiên) → giữ nguyên `DEFAULT_ERROR_MESSAGES['1007']` vs `DEFAULT_ERROR_MESSAGES['1002']`, **không** làm sai `isAuthExpired`.
  - So khớp chuỗi tiếng Anh không phân biệt hoa/thường và `.trim()`, có thể có hoặc không có dấu chấm cuối câu.
  - Payload `errors` có thể là mảng string, mảng object `{ field?, message?, reason?, msg? }`, hoặc object map `{ [field]: string | string[] }` — xử lý an toàn không throw khi `null`/kiểu lạ.
  - Không thêm chuỗi `(Mã 1001)` / `(Mã 1005)` vào `DEFAULT_ERROR_MESSAGES` hay thông điệp trả về.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                          | Vai trò / Symbol chính                                                                                                   | Quyền thao tác | Ghi chú                                                                                                |
| :----------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :------------- | :----------------------------------------------------------------------------------------------------- |
| `src/core/api/errorCodes.ts`                                       | `normalizeApiError()`, `DEFAULT_ERROR_MESSAGES`, `mapBackendErrorCode()`, `isAuthExpiredError()`, `isNotFoundApiError()` | Sửa            | Bổ sung ánh xạ chuỗi tiếng Anh thô & formatter `field_errors`; giữ nguyên chữ ký & metadata            |
| `__tests__/core/api/errorCodes.test.ts`                            | Test contract & normalization                                                                                            | Test (sửa)     | Cập nhật/bổ sung case cho 5 chuỗi tiếng Anh, `field_errors`, và bảo toàn thông báo tiếng Việt chi tiết |
| `src/contracts/api.contract.ts`                                    | `NormalizedApiError`, `StandardSlideErrorCode`                                                                           | Chỉ đọc        | Không đổi contract                                                                                     |
| `src/core/api/interceptors.ts`                                     | Caller của `normalizeApiError()`                                                                                         | Chỉ đọc        | Sẽ được sửa riêng ở [05](./05-auth-recovery-logout-login-signup.md) (Wave 2)                           |
| `__tests__/features/liveContractRegressions.test.ts`               | Regression test tạo `new ApiError(...)` trực tiếp                                                                        | Chỉ đọc        | Xác minh không hồi quy                                                                                 |
| `__tests__/features/doctor/schedule/DoctorScheduleScreen.test.tsx` | Assert `not.toContain('An unexpected error occurred')`                                                                   | Chỉ đọc        | Xác minh vẫn xanh                                                                                      |

- **State / Type / API / Event contract:** Giữ nguyên hoàn toàn chữ ký `normalizeApiError(error: unknown): NormalizedApiError` và shape `NormalizedApiError`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0002-slide-apis-contract-with-per-module-mock.md`.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** [02](./02-medical-record-prescription-lab-previsit.md), [03](./03-photo-screening-and-lesion-3tier.md), [04](./04-form-safety-a3-and-screening-ui.md), [05](./05-auth-recovery-logout-login-signup.md), [06](./06-profile-avatar-and-address-mapper.md), [07](./07-notifications-deeplink-and-uas7-aas7.md) — bàn giao `normalizeApiError().message` đã Việt hóa cho 5 chuỗi tiếng Anh mặc định, trích gọn `field_errors`, giữ nguyên tiếng Việt chi tiết từ server và giữ nguyên `code`/`rawCode`/`httpStatus`.
- **Lưu ý chồng lấn (Overlap):** `errorCodes.ts` là Hard Semantic Dependency của Wave 2; bắt buộc merge xong trước khi mở 6 nhánh Wave 2.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa logic interceptor logout 401 (`interceptors.ts` — thuộc [05](./05-auth-recovery-logout-login-signup.md)).
- Không sửa `isDuplicateUas7Error()` ([07](./07-notifications-deeplink-and-uas7-aas7.md)), `isCompletedMedicalRecordError()` ([03](./03-photo-screening-and-lesion-3tier.md)), hay chuỗi `(Mã 1005)` ở `preVisitReportRepository.ts` / `MedicalRecordDetailScreen.tsx` ([02](./02-medical-record-prescription-lab-previsit.md)).
- Không sửa `src/contracts/api.contract.ts` và không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] 5 chuỗi tiếng Anh mặc định (`Request contains invalid fields`, `Request conflicts with the current resource state`, `Resource was not found`, `Verification failed or expired`, `An unexpected error occurred`) đều được trả về tiếng Việt thân thiện, không chứa mã kỹ thuật nội bộ.
- [ ] Lỗi `1001` có `errors`/`field_errors` hiển thị thông tin trường bị lỗi dễ hiểu thay vì chỉ thông điệp chung chung hoặc JSON thô.
- [ ] Thông báo tiếng Việt chi tiết từ server (như `"Đợt tổn thương vẫn còn vị trí hoặc hình ảnh đính kèm"`) được giữ nguyên 100% cùng `code`/`rawCode`.
- [ ] Toàn bộ test liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/core/api/errorCodes.test.ts __tests__/core/api/interceptors.test.ts __tests__/features/liveContractRegressions.test.ts __tests__/features/doctor/schedule/DoctorScheduleScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng ở Wave 1 (sẽ kiểm tra end-to-end trên Android Emulator sau khi Wave 2 merge tại [08](./08-ship-patient-deep-qa-fixes.md)).

## 7. Điểm mở đầu cho `combo-adjust`

- Rà nhanh các test hiện có trong `__tests__/core/api/errorCodes.test.ts` (dòng 158–383) để xem case nào đang kỳ vọng trả nguyên `serverMessage` tiếng Anh (có chủ đích đổi nếu đúng 1 trong 5 chuỗi mặc định).
- Xác nhận định dạng `field_errors` thật từ payload OpenAPI/team server (ví dụ `response.data.data.errors` vs `response.data.errors` vs `field_errors`).
