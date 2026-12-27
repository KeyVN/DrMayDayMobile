---
id: '03'
title: 'Slide 4 & 5: Bước 1 Định danh (HIS + MMKV) & Bước 2 Phân nhánh (2.1–2.3)'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/slide-exact-w2-step1-step2
blocked_by:
  - ./01-slide17-design-system-minimal-chrome-wizard-seam.md
blocks:
  - ./08-ship-patient-ui-slide-exact-visual-qa.md
files_owned:
  - src/features/profile/storage/patientLocalBiometricsStore.ts
  - src/features/auth/screens/SignupScreen.tsx
  - src/features/profile/screens/ProfileScreen.tsx
  - src/features/medical-record/screens/ClassifyStartScreen.tsx
  - __tests__/features/profile/patientLocalBiometricsStore.test.ts
  - __tests__/features/auth/SignupScreen.test.tsx
  - __tests__/features/profile/ProfileScreen.test.tsx
  - __tests__/features/medical-record/ClassifyStartScreen.test.tsx
  - __tests__/features/medical-record/PatientRecordScreens.test.tsx
  - __tests__/integration/patientFlow.test.tsx
files_additive_hub: []
files_readonly:
  - src/features/patient-screening/ui/index.ts
  - src/core/storage/mmkvStorage.ts
  - src/contracts/auth.contract.ts
  - src/features/auth/api/authMapper.ts
  - src/contracts/profile.contract.ts
  - src/features/profile/api/profileMapper.ts
  - src/features/media/components/MediaPickerStrip.tsx
---

# 03: Slide 4 & 5: Bước 1 Định danh (HIS + MMKV) & Bước 2 Phân nhánh (2.1–2.3)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. **Đọc ảnh slide bắt buộc trước khi code:** Mở trực tiếp **Slide 4 và Slide 5** trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` bằng `read_file(DocumentOptions: { StartPage: 4, EndPage: 5, ContentLayers: ["page_image"], MediaResolution: "high" })` để đối chiếu chi tiết form `1.1–1.2` (2 cột, ghi chú HIS `#EEF6F7`) và trải nghiệm 3 bước `2.1–2.2–2.3`.
> 2. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 3. **Nhánh & Worktree:** Wave 2 chạy song song với `02`, `04`, `05` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` để làm việc trên nhánh `feat/slide-exact-w2-step1-step2` tách từ `feat/patient-ui-slide-exact` (chỉ chạy sau khi `01` đã merge).
> 4. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file trong `files_owned`. Giữ nền `#FFFFFF`, tông Teal `#1F7D86` / `#EEF6F7`, 0 warning `no-inline-styles`. **Gate chặt `role === 'PATIENT'` trên `ProfileScreen.tsx`** (giữ nguyên 100% UI Bác sĩ). Không chạm `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.
> 5. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `03` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact` sau khi merge** và dọn worktree (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện Bước 1 (`1.1` chọn đã khám có mã HIS / lần đầu, `1.2` form 2 cột gồm năm sinh/giới tính, chiều cao/cân nặng cục bộ MMKV mã hóa, 5 nghề nghiệp, ghi chú HIS `#EEF6F7`) mà không phá hợp đồng API server; đồng thời tách `ClassifyStartScreen` thành luồng 3 bước mượt khớp 1:1 Slide 5 (`2.1` → `2.2` → `2.3`).
- **Yêu cầu gốc từ backlog:** Wave 2 `#03` — Slide 4 & 5 (Bước 1 Định danh `1.1–1.2` + Bước 2 Phân nhánh `2.1–2.2–2.3`).

## 2. Hiện trạng & Hành vi mục tiêu

| Màn / Luồng                                     | Hiện trạng (As-Is)                                                            | Mục tiêu 1:1 Slide (To-Be)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| :---------------------------------------------- | :---------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `patientLocalBiometricsStore`                   | Chưa có kho lưu cục bộ cho chiều cao/cân nặng/mã HIS                          | Store mới đọc/ghi `hisCode`, `heightCm`, `weightKg`, `visitType` (`'returning' \| 'first_time'`) vào **MMKV mã hóa `drmayday-medical-cache`** qua `getMedicalMmkv()` (ADR-0004 — tự dọn sạch khi đăng xuất qua `clearMedicalCache()`).                                                                                                                                                                                                                                    |
| `SignupScreen` (Slide 4 `1.1–1.2`)              | Form đăng ký dọc cơ bản, chưa chọn đã khám/mã HIS, chưa có chiều cao/cân nặng | Thêm lựa chọn `Đã khám — tôi có mã bệnh nhân His` / `Lần đầu — tạo hồ sơ mới`, ô `MÃ BỆNH NHÂN HIS`, 2 cột `NĂM SINH \| GIỚI TÍNH`, 2 cột `CHIỀU CAO (cm) \| CÂN NẶNG (kg)`, dropdown/selector 5 nghề nghiệp (`Công nhân`, `Nông dân`, `HS-SV`, `Cán bộ công chức`, `Khác`), hộp ghi chú HIS phẳng `#EEF6F7`. Gửi `his_code` thẳng vào field `his_code` sẵn có của `POST /api/v1/auth/register`; lưu `hisCode`, `heightCm`, `weightKg` vào `patientLocalBiometricsStore`. |
| `ProfileScreen` (Slide 4 `1.2`, gate `PATIENT`) | Màn hồ sơ chung V3                                                            | Khi `role === 'PATIENT'`, hiển thị & cho cập nhật cục bộ `hisCode`, `heightCm`, `weightKg` từ `patientLocalBiometricsStore` + giao diện phẳng 2 cột Slide 4, **không gửi trường lạ lên `PUT /api/v1/profile`**. Khi `role === 'DOCTOR'`, giữ nguyên 100% UI & hành vi hiện có.                                                                                                                                                                                            |
| `ClassifyStartScreen` (Slide 5 `2.1–2.3`)       | Gộp chung trên 1 màn dài                                                      | Tách trải nghiệm 3 bước mượt với `SlideFlowShell` tông Teal `#1F7D86` (progress `2/4`): **`2.1`** 3 thẻ chọn kèm ảnh minh họa `52×52` (`Mày đay` / `Phù mạch` / `Cả hai`); **`2.2`** dropzone chụp ảnh nét đứt Teal (`SlideDashedButton`) + chọn từ thư viện + dải thumbnail `48×48`; **`2.3`** 2 thẻ lớn `Rồi ≥ 6 tuần` \| `Chưa < 6 tuần` + 3 hàng thời gian biến mất (`Dưới 1 giờ`, `1 – 24 giờ`, `Trên 24 giờ`) + banner ghi nhận nhánh phẳng `#EEF6F7`.              |

- **Edge cases & Xử lý lỗi:**
  - Người dùng bỏ trống `his_code` khi chọn `Lần đầu` → không gửi chuỗi rỗng lên API.
  - Giá trị `heightCm` / `weightKg` âm hoặc không phải số → chặn validation tiếng Việt ngắn gọn, không lưu rác vào MMKV.
  - Đăng xuất (`clearMedicalCache()`) tự động xóa sạch `patientLocalBiometricsStore` (tuân thủ ADR-0004).
  - Bảo toàn logic `resolvePreviewBranch` và truyền ảnh Bước 2 sang `pendingLocalUploads` / Bước 3.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                         | Vai trò / Symbol chính                                                                                              | Quyền thao tác | Ghi chú                                                              |
| :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ | :------------- | :------------------------------------------------------------------- |
| `src/features/profile/storage/patientLocalBiometricsStore.ts`     | `loadPatientLocalBiometrics`, `savePatientLocalBiometrics`, `clearPatientLocalBiometrics`, `PatientLocalBiometrics` | Tạo mới        | Lưu trong `getMedicalMmkv()` (`drmayday-medical-cache`)              |
| `src/features/auth/screens/SignupScreen.tsx`                      | `SignupScreen`                                                                                                      | Sửa            | Bố cục 2 cột Slide 4, gửi `his_code` vào register + lưu MMKV         |
| `src/features/profile/screens/ProfileScreen.tsx`                  | `ProfileScreen`                                                                                                     | Sửa            | Gate `role === 'PATIENT'` cho khối Slide 4; giữ nguyên Bác sĩ        |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx`     | `ClassifyStartScreen`                                                                                               | Sửa            | 3 bước mượt `2.1 -> 2.2 -> 2.3` bằng `Slide*` primitives             |
| `__tests__/features/profile/patientLocalBiometricsStore.test.ts`  | Unit test store MMKV                                                                                                | Tạo mới        | Bao gồm cả case `clearMedicalCache()` dọn sạch                       |
| `__tests__/features/auth/SignupScreen.test.tsx`                   | Test `SignupScreen` Slide 4                                                                                         | Sửa            | Đã được `#01` tách riêng khỏi `authCoreScreens.test.tsx`             |
| `__tests__/features/profile/ProfileScreen.test.tsx`               | Test `PATIENT` Slide 4 & regression `DOCTOR`                                                                        | Sửa            | Khẳng định không gửi `heightCm`/`weightKg` lên `PUT /api/v1/profile` |
| `__tests__/features/medical-record/ClassifyStartScreen.test.tsx`  | Test 3 bước `2.1 / 2.2 / 2.3`                                                                                       | Sửa            | Kiểm chứng điều hướng & banner nhánh                                 |
| `__tests__/features/medical-record/PatientRecordScreens.test.tsx` | Test màn hồ sơ bệnh án                                                                                              | Sửa            | Đồng bộ assertion bước mới trên `ClassifyStartScreen` nếu đổi        |
| `__tests__/integration/patientFlow.test.tsx`                      | Test tích hợp E2E phía Bệnh nhân                                                                                    | Sửa            | Đi qua đúng 3 bước `ClassifyStartScreen` mới                         |
| `src/features/patient-screening/ui/index.ts`                      | Bộ `Slide*` primitives                                                                                              | Chỉ đọc        | Import từ Wave 1                                                     |
| `src/core/storage/mmkvStorage.ts`                                 | `getMedicalMmkv`, `clearMedicalCache`                                                                               | Chỉ đọc        | Dùng lại nguyên bản                                                  |
| `src/contracts/auth.contract.ts`                                  | `RegisterPatientRequest` (`his_code`)                                                                               | Chỉ đọc        | Đã có sẵn `his_code?: string`                                        |
| `src/features/auth/api/authMapper.ts`                             | `mapRegisterRequestToBackendPayload`                                                                                | Chỉ đọc        | Đã map sẵn `his_code`                                                |
| `src/contracts/profile.contract.ts`                               | `PatientProfile`                                                                                                    | Chỉ đọc        | Không đổi contract server                                            |
| `src/features/profile/api/profileMapper.ts`                       | Profile mapper                                                                                                      | Chỉ đọc        | Không đổi payload `PUT /api/v1/profile`                              |
| `src/features/media/components/MediaPickerStrip.tsx`              | Picker ảnh                                                                                                          | Chỉ đọc        | Tái sử dụng upload queue sẵn có                                      |

- **State / Type / API / Event contract:**
  - `PatientLocalBiometrics`: `{ visitType?: 'returning' | 'first_time'; hisCode?: string | null; heightCm?: number | null; weightKg?: number | null; updatedAt: string; }` (key: `patient-local-biometrics:<userId>` hoặc `pending` khi vừa đăng ký chưa có session id).
  - Không thay đổi contract `POST /api/v1/auth/register` (chỉ truyền `his_code` sẵn có) và không thay đổi `PUT /api/v1/profile`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (MMKV mã hóa `drmayday-medical-cache`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-27; đối chiếu `git diff` sau khi `01` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-slide17-design-system-minimal-chrome-wizard-seam.md](./01-slide17-design-system-minimal-chrome-wizard-seam.md) — sử dụng `Slide*` primitives và file `SignupScreen.test.tsx` đã tách.
- **Bàn giao cho `blocks`:** [./08-ship-patient-ui-slide-exact-visual-qa.md](./08-ship-patient-ui-slide-exact-visual-qa.md) — đối chiếu trực quan 1:1 Slide 4 & Slide 5 trên Android Emulator.
- **Lưu ý chồng lấn (Overlap):** Không overlap với `02`, `04`, `05`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `authCoreScreens.test.tsx`, `WelcomeScreen.tsx`, `RedAlertScreeningScreen.tsx` (thuộc [./02-slide1-3-welcome-red-alert-step0.md](./02-slide1-3-welcome-red-alert-step0.md)).
- Không sửa `src/features/auth/api/authMapper.ts`, `src/features/profile/api/profileMapper.ts` hay backend API.
- Không sửa `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `SignupScreen` có đủ lựa chọn Đã khám/Lần đầu, `MÃ BỆNH NHÂN HIS` (gửi thẳng `his_code` vào `POST /api/v1/auth/register`), 2 cột `NĂM SINH | GIỚI TÍNH`, 2 cột `CHIỀU CAO | CÂN NẶNG`, 5 nghề nghiệp và ghi chú HIS `#EEF6F7`.
- [ ] `heightCm`, `weightKg`, `hisCode` lưu vào `drmayday-medical-cache` và bị dọn sạch bởi `clearMedicalCache()`; `PUT /api/v1/profile` giữ nguyên payload hợp lệ của server.
- [ ] `ProfileScreen` khi đăng nhập bằng `DOCTOR` không thay đổi bất kỳ UI hay trường nào.
- [ ] `ClassifyStartScreen` chạy mượt 3 bước `2.1 -> 2.2 -> 2.3` khớp 1:1 Slide 5 (ảnh minh họa `52×52`, dropzone nét đứt Teal + thumbnail `48×48`, 2 thẻ `>= 6 tuần` / `< 6 tuần`, banner `#EEF6F7`).
- [ ] Toàn bộ test targeted, `typecheck`, `lint` (`0` new `no-inline-styles` warnings) pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/profile/patientLocalBiometricsStore.test.ts __tests__/features/auth/SignupScreen.test.tsx __tests__/features/profile/ProfileScreen.test.tsx __tests__/features/medical-record/ClassifyStartScreen.test.tsx __tests__/features/medical-record/PatientRecordScreens.test.tsx __tests__/integration/patientFlow.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra bàn phím mềm không che 2 cột `CHIỀU CAO | CÂN NẶNG` và ảnh minh họa `52×52` cân đối trên Android Emulator ở `#08`.

## 7. Điểm mở đầu cho `combo-adjust`

- Đọc `patientFlow.test.tsx` và `PatientRecordScreens.test.tsx` trước khi đổi luồng `ClassifyStartScreen` để cập nhật thao tác bấm qua 3 bước đúng chuẩn.
- Kiểm tra xem `SignupScreen` chuyển dữ liệu `patientLocalBiometricsStore` từ key tạm (`pending`) sang `userId` ngay sau khi đăng ký/đăng nhập thành công hay không.
