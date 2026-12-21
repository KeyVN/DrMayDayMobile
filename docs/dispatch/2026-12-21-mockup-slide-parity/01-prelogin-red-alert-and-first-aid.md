---
id: '01'
title: 'Bước 0 trước đăng nhập, auto-attach sau login & Màn 0.3 hướng dẫn sơ cứu chờ 115'
type: task-brief
wave: 1
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p3-w1-prelogin-red-alert
blocked_by: []
blocks:
  - ./06-ship-mockup-slide-parity.md
files_owned:
  - src/core/navigation/routeTypes.ts
  - src/features/auth/navigation/AuthNavigator.tsx
  - src/features/auth/screens/LoginScreen.tsx
  - src/features/auth/hooks/useAuthActions.ts
  - src/features/triage/storage/pendingRedAlertStore.ts
  - src/features/triage/screens/RedAlertScreeningScreen.tsx
  - __tests__/features/triage/pendingRedAlertStore.test.ts
  - __tests__/features/triage/RedAlertScreeningScreen.test.tsx
  - __tests__/features/auth/authCoreScreens.test.tsx
files_additive_hub: []
files_readonly:
  - src/contracts/triage.contract.ts
  - src/features/triage/api/triageRepository.ts
  - src/core/storage/mmkvStorage.ts
  - src/features/patient-screening/utils/safeMapUrl.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - __tests__/integration/patientFlow.test.tsx
---

# 01: Bước 0 trước đăng nhập, auto-attach sau login & Màn 0.3 hướng dẫn sơ cứu chờ 115

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `02`, `03`, `05` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p3-w1-prelogin-red-alert` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `01` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Mở lối vào **Bước 0 Sàng lọc báo động đỏ không cần đăng nhập** ngay trên `LoginScreen`, lưu tạm `application_session_id` trên MMKV mã hóa (`drmayday-medical-cache`) để tự động `attachRedAlertPatient` best-effort sau khi đăng nhập/đăng ký thành công, đồng thời bổ sung **Màn/Chế độ 0.3 Hướng dẫn sơ cứu trong lúc chờ 115** trên `RedAlertScreeningScreen.tsx` đúng Slide 1 & Slide 3.
- **Yêu cầu gốc từ backlog (Slide 1 & 3):**
  - Slide 1: Người dùng mở app có thể bấm **"Kiểm tra dấu hiệu nguy hiểm"** ngay mà chưa cần đăng nhập.
  - Slide 3 (0.2 & 0.3): Khi có `>= 1` dấu hiệu báo động đỏ, hiển thị cảnh báo nguy cơ phản vệ với nút **"GỌI CẤP CỨU 115"** và **"Tôi đã có người hỗ trợ"**. Khi bấm gọi 115 (hoặc chuyển sang chế độ 0.3), hiển thị màn hướng dẫn sơ cứu trong lúc chờ: _nằm đầu thấp, kê cao chân, không đứng lên đột ngột; nếu có bút Adrenalin, tiêm mặt ngoài giữa đùi_, kèm nút **"Gửi vị trí / Mở bản đồ cấp cứu"** an toàn (không đòi thêm quyền native GPS).

## 2. Hiện trạng & Hành vi mục tiêu

| Khía cạnh                              | Hiện trạng (As-Is)                                                                                                                                                    | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| :------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lối vào trước đăng nhập                | `RedAlertScreening` chỉ đăng ký trong `PatientRecordNavigator` (sau khi đã đăng nhập).                                                                                | Thêm `RedAlertScreening: { returnTo?: 'Login' \| 'ClassifyStart' \| 'MedicalRecordHistory' } \| undefined` vào `AuthStackParamList` trong `routeTypes.ts`, đăng ký `<Stack.Screen name="RedAlertScreening" />` trong `AuthNavigator.tsx`, và thêm nút nổi bật **"Kiểm tra dấu hiệu nguy hiểm"** (testID `login-red-alert-btn`) trên `LoginScreen.tsx` (giữ nguyên toàn bộ `testID` đăng nhập hiện có để không làm vỡ `patientFlow.test.tsx`).                                                                                                                                                                               |
| Lưu tạm & Auto-attach sau login/signup | `RedAlertScreeningScreen` chỉ gọi `attachRedAlertPatient` nếu `sessionUser` đang tồn tại; nếu chưa đăng nhập thì `application_session_id` bị mất.                     | Tạo `src/features/triage/storage/pendingRedAlertStore.ts` lưu `application_session_id` trên **MMKV mã hóa `getMedicalMmkv()` (`drmayday-medical-cache`, ADR-0004)** — tự dọn khi `clearMedicalCache()` chạy lúc logout. Trong `useAuthActions.ts` (`useLoginMutation` & `useSignupMutation`), sau khi `setSession(...)` thành công, best-effort đọc pending session id → gọi `triageRepository.attachRedAlertPatient(sessionId)` trong `try/catch` (tuyệt đối không chặn login/signup nếu lỗi mạng/1005) và xóa key sau khi attach thành công.                                                                              |
| Màn/Chế độ 0.3 sơ cứu chờ 115          | `RedAlertScreeningScreen` khi có nguy cơ phản vệ mới có nút gọi 115 và quay lại, chưa có hướng dẫn sơ cứu 0.3, nút "Tôi đã có người hỗ trợ" và nút mở bản đồ an toàn. | Bổ sung đầy đủ khối **0.2** (nút **"GỌI CẤP CỨU 115"** + nút **"Tôi đã có người hỗ trợ"**) và chế độ **0.3 Hướng dẫn sơ cứu trong lúc chờ 115** (tư thế nằm đầu thấp, kê cao chân, không đứng lên đột ngột, hướng dẫn tiêm bút Adrenalin mặt ngoài giữa đùi) + nút **"Xem bản đồ / Chia sẻ vị trí cơ sở y tế"** tái sử dụng `openSafeMapUrl(buildGoogleMapsSearchUrl('cơ sở y tế cấp cứu gần nhất'))` từ `safeMapUrl.ts` (không cài thêm thư viện GPS native). Khi ở chế độ pre-login (`returnTo === 'Login'` hoặc không có `sessionUser`), nút tiếp tục sau sàng lọc an toàn sẽ quay về `Login` (thay vì `ClassifyStart`). |

- **Edge cases & Xử lý lỗi:**
  - Gọi `attachRedAlertPatient` sau login trả lỗi mạng hoặc HTTP 4xx/5xx → bỏ qua êm dịu (không hiện lỗi chặn đăng nhập, giữ trải nghiệm login mượt mà).
  - Người dùng gọi `RedAlertScreeningScreen` từ `AuthNavigator` (type `NativeStackScreenProps`) lẫn từ `PatientRecordNavigator` → mở rộng kiểu props của `RedAlertScreeningScreen` tương thích cả 2 stack mà không dùng `any`.
  - Thiết bị không mở được `tel:115` hoặc bản đồ ngoài → vẫn hiển thị màn hướng dẫn sơ cứu 0.3 và thông báo lỗi êm dịu qua `ErrorBanner`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                    | Vai trò / Symbol chính                                                                          | Quyền thao tác | Ghi chú                                                                                                                   |
| :----------------------------------------------------------- | :---------------------------------------------------------------------------------------------- | :------------- | :------------------------------------------------------------------------------------------------------------------------ |
| `src/core/navigation/routeTypes.ts`                          | `AuthStackParamList['RedAlertScreening']`                                                       | Sửa            | Thêm route `RedAlertScreening` cho `AuthStackParamList`                                                                   |
| `src/features/auth/navigation/AuthNavigator.tsx`             | `<Stack.Screen name="RedAlertScreening" />`                                                     | Sửa            | Đăng ký màn sàng lọc báo động đỏ trước đăng nhập                                                                          |
| `src/features/auth/screens/LoginScreen.tsx`                  | `LoginScreen`                                                                                   | Sửa            | Thêm nút "Kiểm tra dấu hiệu nguy hiểm" (`login-red-alert-btn`), giữ nguyên `testID` cũ                                    |
| `src/features/auth/hooks/useAuthActions.ts`                  | `useLoginMutation()`, `useSignupMutation()`                                                     | Sửa            | Best-effort attach pending red-alert session sau `setSession`                                                             |
| `src/features/triage/storage/pendingRedAlertStore.ts`        | `savePendingRedAlertSession()`, `loadPendingRedAlertSession()`, `clearPendingRedAlertSession()` | Tạo mới        | Lưu trên `getMedicalMmkv()` (`drmayday-medical-cache`, ADR-0004)                                                          |
| `src/features/triage/screens/RedAlertScreeningScreen.tsx`    | `RedAlertScreeningScreen`                                                                       | Sửa            | Hỗ trợ pre-login, nút "Tôi đã có người hỗ trợ", màn 0.3 sơ cứu + mở bản đồ an toàn (`safeMapUrl.ts`), `StyleSheet.create` |
| `__tests__/features/triage/pendingRedAlertStore.test.ts`     | Unit tests MMKV mã hóa & dọn khi `clearMedicalCache()`                                          | Tạo mới        | Xác nhận không ghi vào `drmayday-preferences`                                                                             |
| `__tests__/features/triage/RedAlertScreeningScreen.test.tsx` | Component tests pre-login, 0.2, 0.3 sơ cứu & bản đồ                                             | Sửa            | Giữ xanh toàn bộ test cũ + thêm test mới                                                                                  |
| `__tests__/features/auth/authCoreScreens.test.tsx`           | Test nút lối vào Bước 0 trên `LoginScreen` & best-effort attach                                 | Sửa            | Xác nhận attach lỗi không chặn login                                                                                      |
| `src/features/patient-screening/utils/safeMapUrl.ts`         | `buildGoogleMapsSearchUrl()`, `openSafeMapUrl()`                                                | Chỉ đọc        | Tái sử dụng trực tiếp                                                                                                     |

- **State / Type / API / Event contract:**
  - Key MMKV: `'pending-red-alert-session'` trong `getMedicalMmkv()` (`drmayday-medical-cache`).
  - Không đổi payload API `/api/v1/triage/red-alert*`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (MMKV mã hóa), Warm Paper & Ink V3 (`StyleSheet.create`, 0 inline styles mới).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:** [./06-ship-mockup-slide-parity.md](./06-ship-mockup-slide-parity.md) — chốt review & regression gate Wave 3.
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt 100% khỏi `02`, `03`, `05` trong Wave 1; không sửa `patientFlow.test.tsx`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không cài thêm thư viện GPS/geolocation native (không chạm `package.json`, `android/`, `ios/`).
- Không sửa `PatientRecordNavigator.tsx` hay `ClassifyStartScreen.tsx`.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `LoginScreen` có nút "Kiểm tra dấu hiệu nguy hiểm" mở `RedAlertScreening` không cần đăng nhập; khi sàng lọc an toàn ở trạng thái chưa đăng nhập thì quay về `Login`.
- [ ] `pendingRedAlertStore.ts` lưu trên `drmayday-medical-cache`, tự dọn khi `clearMedicalCache()` chạy lúc logout; sau login/signup gọi best-effort `attachRedAlertPatient` không chặn đăng nhập khi lỗi.
- [ ] Khi có nguy cơ phản vệ, hiển thị nút "GỌI CẤP CỨU 115", nút "Tôi đã có người hỗ trợ", và chế độ **0.3 Hướng dẫn sơ cứu** (nằm đầu thấp, kê cao chân, không đứng đột ngột, tiêm Adrenalin mặt ngoài giữa đùi) + nút mở bản đồ an toàn dùng `safeMapUrl.ts`.
- [ ] UI chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và `0` warnings mới.
- [ ] Toàn bộ test targeted và full repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/triage/ __tests__/features/auth/authCoreScreens.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render luồng chưa đăng nhập → chọn 1 dấu hiệu đỏ → gọi 115 → hiện hướng dẫn sơ cứu 0.3 → bấm mở bản đồ an toàn; và luồng bấm "Tôi đã có người hỗ trợ".

## 7. Điểm mở đầu cho `combo-adjust`

- Xem kỹ `RedAlertScreeningScreen.tsx` hiện tại để tái sử dụng `handleEmergencyCall` và giữ nguyên mọi `testID` đang được `__tests__/features/triage/RedAlertScreeningScreen.test.tsx` assert.
- Tách helper `attachPendingRedAlertBestEffort()` gọi chung trong cả `useLoginMutation` và `useSignupMutation` (tránh lặp code).
