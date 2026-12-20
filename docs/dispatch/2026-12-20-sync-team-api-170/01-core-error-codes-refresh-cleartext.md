---
id: '01'
title: 'Core API Contract, 13 mã lỗi 1000–1012, Silent Refresh /refresh-token & Cleartext 160.191.46.107'
type: task-brief
wave: 1
size: M
status: done
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/sync-w1-core-errors-cleartext
blocked_by: []
blocks:
  - ./02-sync-auth-profile-avatar-notifications.md
  - ./03-sync-media-attachments-lesion.md
  - ./04-sync-dynamic-form-patient-records.md
  - ./05-sync-uas7-scores-cycles.md
  - ./06-sync-doctor-patients-clinical-proms-activity.md
  - ./07-triage-red-alert-screening.md
  - ./13-fix-legacy-error-codes-and-flaky-ui-tests.md
files_owned:
  - src/contracts/api.contract.ts
  - src/core/api/errorCodes.ts
  - src/core/api/interceptors.ts
  - src/core/config/mockConfig.ts
  - android/app/src/main/res/xml/network_security_config.xml
  - ios/DrMayDayMobile/Info.plist
  - __tests__/core/api/errorCodes.test.ts
  - __tests__/core/api/interceptors.test.ts
  - __tests__/core/config/mockConfig.test.ts
files_additive_hub: []
files_readonly:
  - src/core/api/apiClient.ts
  - src/core/session/sessionStore.ts
  - src/features/auth/api/authMapper.ts
  - GLOSSARY.md
---

# 01: Core API Contract, 13 mã lỗi 1000–1012, Silent Refresh `/refresh-token` & Cleartext `160.191.46.107`

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Làm việc trên nhánh `feat/sync-w1-core-errors-cleartext` tách từ `feat/sync-team-api-170`.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `01` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Đồng bộ tầng Core HTTP/Error/Config của ứng dụng sang đúng 13 mã chuẩn `1000–1012` của backend nhóm, chuyển silent refresh sang `/api/v1/auth/refresh-token` và mở kết nối cleartext HTTP hẹp đúng IP `160.191.46.107` trên Android & iOS.
- **Yêu cầu gốc từ backlog:** Cập nhật `errorCodes.ts` & `interceptors.ts` theo bảng 13 mã chuẩn `1000–1012` (`1002` = 401 token hết hạn kích hoạt silent refresh qua `/api/v1/auth/refresh-token`, `1007` = 401 sai mật khẩu không đá logout, `1003` = 403, `1004` = 404, `1005` = 409, `1009` = 413, `1010` = 415) + mở cấu hình cleartext HTTP cho `160.191.46.107`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - `src/contracts/api.contract.ts`: `API_SUCCESS_CODES = ['1000', '1001']` (xem `1001` là success), `SLIDE_ERROR_CODES` dùng hệ mã Slide cũ (`1002..1010`, `9992..9998`).
  - `src/core/api/errorCodes.ts`: map `401` → `9998`, `403` → `1009`, `404` → `9994`, `409` → `1010`, `413` → `1006`; chặn non-session 401 theo mã cũ `['3008', '3021']`.
  - `src/core/api/interceptors.ts`: `AUTH_REFRESH_EXCLUDED_PATHS` loại trừ `/auth/signup`, `/auth/refresh`; gọi silent refresh tới `POST /api/v1/auth/refresh`.
  - `src/core/config/mockConfig.ts`: `API_BASE_URL = PRODUCTION_API_BASE_URL` (Railway).
  - `android/app/src/main/res/xml/network_security_config.xml`: `cleartextTrafficPermitted="false"`, chưa có `<domain-config>` cho `160.191.46.107`.
  - `ios/DrMayDayMobile/Info.plist`: `NSAllowsArbitraryLoads = false`, chưa có `NSExceptionDomains` cho `160.191.46.107`.
- **Mục tiêu (To-Be):**
  - **Mã thành công duy nhất:** `API_SUCCESS_CODES = ['1000']` (`isApiSuccessCode` chỉ trả `true` cho `1000` / `'1000'`).
  - **12 mã lỗi chuẩn (`1001–1012`):**
    - `1001` (`400` `INVALID_REQUEST`, kèm `data.errors[] = { field, reason }`)
    - `1002` (`401` `AUTHENTICATION_REQUIRED` — `TOKEN_INVALID` / `TOKEN_EXPIRED` / `USER_NOT_AUTHENTICATED` → `isAuthExpired: true`, kích hoạt silent refresh)
    - `1003` (`403` `ACCESS_DENIED`)
    - `1004` (`404` `RESOURCE_NOT_FOUND`)
    - `1005` (`409` `CONFLICT`)
    - `1006` (`429` `RATE_LIMITED`, `retryable: true`)
    - `1007` (`401` `INVALID_CREDENTIALS` — `PASSWORD_INCORRECT` → `isAuthExpired: false`, KHÔNG refresh, KHÔNG đá logout)
    - `1008` (`400`/`401` `VERIFICATION_FAILED` — `CODE_VERIFY_INCORRECT` / `PASSWORD_RESET_TOKEN_INVALID` / `REFRESH_TOKEN_INVALID` → `isAuthExpired: false` trên luồng OTP/reset, nhưng khi chính `/api/v1/auth/refresh-token` thất bại với `1008` thì clear session)
    - `1009` (`413` `FILE_TOO_LARGE`)
    - `1010` (`415` `UNSUPPORTED_MEDIA_TYPE`)
    - `1011` (`503` `SERVICE_UNAVAILABLE`, `retryable: true`)
    - `1012` (`500` `INTERNAL_ERROR`)
  - **Interceptors:** cập nhật `AUTH_REFRESH_EXCLUDED_PATHS` gồm `/auth/login`, `/auth/register`, `/auth/signup`, `/auth/refresh-token`, `/auth/refresh`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`; gọi `POST /api/v1/auth/refresh-token` với `{ refresh_token }`.
  - **Cleartext & Base URL:** thêm `TEAM_API_BASE_URL = 'http://160.191.46.107:8090'` trong `mockConfig.ts` (trỏ `API_BASE_URL = TEAM_API_BASE_URL`, giữ nguyên hằng `PRODUCTION_API_BASE_URL` cho `main`), mở `<domain-config cleartextTrafficPermitted="true">` chỉ cho `160.191.46.107` trên Android và `NSExceptionDomains` chỉ cho `160.191.46.107` trên iOS.
- **Edge cases & Xử lý lỗi:**
  - Response HTTP 200 nhưng body `BaseResponse.code === '1001'` (hoặc `1002`–`1012`) phải bị `interceptors.ts` bắt như lỗi, không lọt qua thành công.
  - Response HTTP 401 kèm `code: '1007'` tại `/auth/login` hoặc `/auth/change-password` tuyệt đối không gọi `clearSessionAndSensitiveCache()` và không kích hoạt silent refresh.
  - Nhiều request đồng thời dính `401 / 1002` chỉ kích hoạt duy nhất 1 request `POST /api/v1/auth/refresh-token` (single-flight).
  - `data.errors` từ lỗi `1001` có thể nằm ở `response.data.data.errors` hoặc `response.data.errors` → `normalizeApiError` phải trích được cả hai vào `details`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                  | Vai trò / Symbol chính                                                             | Quyền thao tác | Ghi chú                                                                |
| :--------------------------------------------------------- | :--------------------------------------------------------------------------------- | :------------- | :--------------------------------------------------------------------- |
| `src/contracts/api.contract.ts`                            | `API_SUCCESS_CODES`, `SLIDE_ERROR_CODES`, `isApiSuccessCode`, `NormalizedApiError` | Sửa            | Chuyển sang 13 mã `1000–1012`                                          |
| `src/core/api/errorCodes.ts`                               | `mapBackendErrorCode`, `isAuthExpiredError`, `normalizeApiError`                   | Sửa            | Bảng HTTP/Code mới, `1002` vs `1007`/`1008`                            |
| `src/core/api/interceptors.ts`                             | `attachApiInterceptors`, `AUTH_REFRESH_EXCLUDED_PATHS`                             | Sửa            | Refresh qua `/api/v1/auth/refresh-token`, xử lý `1002`                 |
| `src/core/config/mockConfig.ts`                            | `TEAM_API_BASE_URL`, `API_BASE_URL`, `PRODUCTION_API_BASE_URL`                     | Sửa            | Giữ hằng Railway, trỏ `API_BASE_URL` sang `160.191.46.107:8090`        |
| `android/app/src/main/res/xml/network_security_config.xml` | `<domain-config>`                                                                  | Sửa            | Chỉ mở cleartext cho `160.191.46.107`, giữ base `false`                |
| `ios/DrMayDayMobile/Info.plist`                            | `NSAppTransportSecurity.NSExceptionDomains`                                        | Sửa            | Chỉ mở HTTP cho `160.191.46.107`, giữ `NSAllowsArbitraryLoads = false` |
| `__tests__/core/api/errorCodes.test.ts`                    | Unit tests bảng mã lỗi                                                             | Test (sửa)     | Cập nhật full 13 mã `1000–1012`                                        |
| `__tests__/core/api/interceptors.test.ts`                  | Unit tests silent refresh & 401                                                    | Test (sửa)     | Test `1002` refresh `/refresh-token`, `1007` không logout              |
| `__tests__/core/config/mockConfig.test.ts`                 | Unit tests config URL/mock                                                         | Test (sửa)     | Xác minh `TEAM_API_BASE_URL` & `API_BASE_URL`                          |
| `src/core/api/apiClient.ts`                                | `createApiClient`, `apiClient`                                                     | Chỉ đọc        | Tham chiếu cách gắn interceptor                                        |
| `src/core/session/sessionStore.ts`                         | `updateSessionTokens`, `clearSessionAndSensitiveCache`                             | Chỉ đọc        | Tham chiếu contract session                                            |
| `src/features/auth/api/authMapper.ts`                      | `mapAuthResponseToSession`                                                         | Chỉ đọc        | Kiểm tra format token sau refresh                                      |

- **State / Type / API / Event contract:** `API_SUCCESS_CODES = ['1000']`, `SLIDE_ERROR_CODES` (hoặc alias `STANDARD_ERROR_CODES`) gồm `'1001'..'1012'`; `NormalizedApiError.isAuthExpired` chỉ `true` cho `1002` hoặc HTTP 401 không thuộc `{1007, 1008}`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** [./02-sync-auth-profile-avatar-notifications.md](./02-sync-auth-profile-avatar-notifications.md), [./03-sync-media-attachments-lesion.md](./03-sync-media-attachments-lesion.md), [./04-sync-dynamic-form-patient-records.md](./04-sync-dynamic-form-patient-records.md), [./05-sync-uas7-scores-cycles.md](./05-sync-uas7-scores-cycles.md), [./06-sync-doctor-patients-clinical-proms-activity.md](./06-sync-doctor-patients-clinical-proms-activity.md), `07-triage-red-alert-screening (planned)` — mọi repository Wave 2+ phụ thuộc `isApiSuccessCode('1000')`, mã lỗi `1001–1012` và `API_BASE_URL`.
- **Lưu ý chồng lấn (Overlap):** Hard Overlap với toàn bộ repo nên chạy riêng ở Wave 1.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa bất kỳ Repository/Mapper nào trong `src/features/*` (thuộc `#02`–`#06` ở Wave 2).
- Không mở `cleartextTrafficPermitted="true"` toàn cục hoặc `NSAllowsArbitraryLoads = true` (vi phạm bảo mật).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `isApiSuccessCode(1000)` và `isApiSuccessCode('1000')` trả `true`; `isApiSuccessCode('1001')` trả `false`.
- [ ] `normalizeApiError` ánh xạ chính xác đủ 12 mã lỗi `1001–1012` theo cả `code` lẫn HTTP status fallback (`400→1001`, `401→1002`, `403→1003`, `404→1004`, `409→1005`, `413→1009`, `415→1010`, `429→1006`, `500→1012`, `503→1011`).
- [ ] `1002` kích hoạt single-flight `POST /api/v1/auth/refresh-token`; `1007` (401 sai mật khẩu) không refresh và không gọi `clearSessionAndSensitiveCache`.
- [ ] Android `network_security_config.xml` và iOS `Info.plist` chỉ cho phép HTTP cleartext tới `160.191.46.107`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/core/api/errorCodes.test.ts __tests__/core/api/interceptors.test.ts __tests__/core/config/mockConfig.test.ts

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Không áp dụng.

## 7. Điểm mở đầu cho `combo-adjust`

- Rà nhanh các chỗ đang assert cứng mã lỗi cũ (`'1002'` validation, `'9994'`, `'9998'`) trong 3 file test core để cập nhật có chủ đích theo bảng 13 mã mới; lưu ý giữ tên type export `StandardSlideErrorCode` / `SLIDE_ERROR_CODES` (hoặc re-export alias) để không làm vỡ compile ở các feature chưa vào Wave 2.
- Chốt rõ ở Checkpoint của `combo-adjust`: có giữ fallback đọc `response.data.data?.errors` song song `response.data.errors` cho mã `1001` không (khuyến nghị Có vì Tab 1 Sheet ghi `code 1001, data.errors[] = { field, reason }`).
