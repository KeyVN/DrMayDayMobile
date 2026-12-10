---
id: '01'
title: 'Design System Warm Paper & Ink V3 Foundation'
type: task-brief
wave: 1
size: M
status: done
primary_skill: combo-adjust
supporting_skill: ui-ux-pro-max
suggested_branch: feat/v3-design-system-foundation
blocked_by: []
blocks:
  - ./03-patient-v3-warm-paper-alignment.md
  - ./04-shared-auth-profile-notifications-v3.md
  - ./05-doctor-home-patients-schedule-v3.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
  - ./07-doctor-clinical-wheal-angioedema.md
  - ./08-doctor-clinical-history-physical-exam.md
  - ./09-doctor-clinical-labs-cindu-tests.md
  - ./10-doctor-clinical-diagnosis-treatment.md
  - ./11-doctor-clinical-photos-followup-sign.md
files_owned:
  - src/core/theme/tokens.ts
  - src/core/theme/ThemeProvider.tsx
  - src/core/navigation/headerOptions.ts
  - src/core/ui/*
  - __tests__/core/ui/CoreUiPrimitives.test.tsx
  - __tests__/core/ui/V3Primitives.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - react-native.config.js
  - assets/fonts/BeVietnamPro-Regular.ttf
---

# 01: Design System Warm Paper & Ink V3 Foundation

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 1 chạy song song với `./02-clinical-v3-contracts-repositories-adapters.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/v3-design-system-foundation` tách từ `integration/v3-warm-paper-doctor-workspace`.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với task Wave 1 còn lại.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `01` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Chuyển toàn bộ tầng Design System (`tokens.ts`, `ThemeProvider.tsx`, `headerOptions.ts`, `src/core/ui/*`) sang chuẩn **Warm Paper & Ink V3** từ `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (kèm font `Be Vietnam Pro` đã liên kết sẵn) và cung cấp đầy đủ bộ UI primitives V3 tái sử dụng cho cả Bác sĩ lẫn Bệnh nhân.
- **Yêu cầu gốc từ backlog:** Chuyển toàn bộ Design System của `DrMayDayMobile` sang chuẩn giao diện Warm Paper & Ink V3 của file HTML (áp đồng nhất cho cả vai trò Bác sĩ lẫn Bệnh nhân, bảo toàn 100% tính năng phía Bệnh nhân).

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - [tokens.ts](../../src/core/theme/tokens.ts) đang dùng bảng màu xanh-xám lạnh (`background: '#F5F7F9'`, `primary: '#0D6E6E'`, `text: '#0F172A'`, `border: '#DCE3EC'`, `danger: '#C62828'`) và chưa khai báo `fontFamily` (5 file `BeVietnamPro-*.ttf` vừa được tải & liên kết native sẵn trước Wave 1).
  - `src/core/ui/` mới có 7 component cơ bản (`AppIcon`, `ErrorBanner`, `FormField`, `LargeButton`, `OfflineBanner`, `ScreenContainer`, `StateView`), thiếu các component V3 dùng chung như `WarmCard`, `StatusBadge`, `SourceBadge`, `FilterChip`, `SegmentedControl`, `BottomSheetModal`, `AlertBox`, `KeyValueRow`, `MetricTile`, `ProgressBar`, `AvatarBadge`, `ToastBanner`, `SectionHeader`.
- **Mục tiêu (To-Be):**
  - Cập nhật `defaultThemeTokens` trong `src/core/theme/tokens.ts` sang bảng màu Warm Paper & Ink V3:
    - Nền & mực: `background: '#FDFCFA'` (`--paper`), `surface: '#FFFFFF'`, `surfaceSubtle: '#F3F0EA'` (`--sand`), `border: '#E6E2DA'` (`--line`), `borderSubtle: '#EFECE6'`, `text: '#16211F'` (`--ink`), `textSecondary: '#2A3734'` (`--ink2`), `textMuted: '#6C7673'` (`--muted`), `textPlaceholder: '#8D9693'`.
    - Primary Teal & Secondary Ink: `primary: '#1F7D86'`, `primaryBorder: '#CCE3E4'`, `primarySoft: '#EAF4F4'`, `primaryDark: '#17666E'`, `secondary: '#16211F'`, `onSecondary: '#FFFFFF'`.
    - Semantic & Provenance badges: `danger: '#C8402F'`, `dangerSurface: '#FDF2F0'`, `dangerBorder: '#F0D2CC'`; `warning: '#A66A00'`, `warningSurface: '#FFF5DF'`, `warningBorder: '#F1DCA8'`; `success: '#2E7D63'`, `successSurface: '#EAF6F1'`, `successBorder: '#C7E6DA'`; `info: '#416C9B'`, `infoSurface: '#EEF4FB'`, `infoBorder: '#CBDDF2'`; nguồn dữ liệu (`hisBg: '#FFF7D9'`, `hisText: '#7A6415'`, `patientSourceBg: '#EEF4FB'`, `patientSourceText: '#315B88'`, `systemSourceBg: '#EDF8F0'`, `systemSourceText: '#2F6C52'`).
    - Font family tokens: `BeVietnamPro-Regular`, `BeVietnamPro-Medium`, `BeVietnamPro-SemiBold`, `BeVietnamPro-Bold`, `BeVietnamPro-ExtraBold` (vẫn giữ `fontWeight` tokens cũ tương thích ngược).
    - Touch target: giữ `touchTarget.min >= 48` và `touchTarget.button >= 52`; cập nhật `radii` theo V3 (`card: 19`, `hero: 24`, `pill: 999`, vẫn giữ các key `xs/sm/md/lg/xl/pill` không gãy code cũ).
  - Cập nhật `LargeButton`, `FormField`, `ErrorBanner`, `OfflineBanner`, `ScreenContainer`, `StateView`, `AppIcon` (thêm các icon V3: `home`, `users`, `clock`, `plus`, `search`, `edit`, `check`, `chevron-left`, `more-vertical`, `shield-alert`, `pen-tool`, `layers`, `menu`) và `headerOptions.ts` (`background: '#FDFCFA'`).
  - Tạo mới các UI primitives V3 chuẩn trong `src/core/ui/` + `src/core/ui/index.ts`.
- **Edge cases & Xử lý lỗi:**
  - Bảo toàn 100% tên key hiện có trên `ThemeTokens` và 100% props/`testID` trên `LargeButton`, `FormField`, `ErrorBanner`, `OfflineBanner`, `ScreenContainer`, `StateView`, `AppIcon` để các màn hình Wave 2 không bị gãy khi tích hợp.
  - Trên Jest environment, đảm bảo không lỗi render khi `fontFamily` được truyền vào `Text` / `TextInput`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                                  | Vai trò / Symbol chính                                                                                                                                                                                | Quyền thao tác | Ghi chú                                                                                                                                                                              |
| :----------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/theme/tokens.ts`                                                                 | `ThemeTokens`, `defaultThemeTokens`                                                                                                                                                                   | Sửa            | Cập nhật Warm Paper & Ink V3 palette, radii, shadows, `fontFamily` (`BeVietnamPro-*`)                                                                                                |
| `src/core/theme/ThemeProvider.tsx`                                                         | `ThemeProvider`, `useTheme`                                                                                                                                                                           | Sửa            | Bổ sung helper/export nhẹ nếu cần, giữ nguyên API `useTheme()`                                                                                                                       |
| `src/core/navigation/headerOptions.ts`                                                     | `createClinicalHeaderOptions`                                                                                                                                                                         | Sửa            | Header nền `#FDFCFA` (`paper`) đồng nhất V3                                                                                                                                          |
| `src/core/ui/AppIcon.tsx`                                                                  | `AppIcon`, `AppIconName`                                                                                                                                                                              | Sửa            | Mở rộng glyph SVG cho Doctor/Patient V3 (`home`, `users`, `clock`, `search`, `plus`, `edit`, `check`, `chevron-left`, `more-vertical`, `shield-alert`, `pen-tool`, `layers`, `menu`) |
| `src/core/ui/LargeButton.tsx`                                                              | `LargeButton`, `LargeButtonVariant`                                                                                                                                                                   | Sửa            | Đồng bộ kiểu dáng `.cta` V3 (`primary` teal, `secondary` ink/outline, `danger`), giữ `minHeight >= 52`                                                                               |
| `src/core/ui/FormField.tsx`                                                                | `FormField`                                                                                                                                                                                           | Sửa            | Đồng bộ `.input`/`.unit`, hỗ trợ `unitLabel` / `prefillBadge` tùy chọn, giữ `minHeight >= 48`                                                                                        |
| `src/core/ui/ErrorBanner.tsx`, `OfflineBanner.tsx`, `ScreenContainer.tsx`, `StateView.tsx` | Shared Core UI                                                                                                                                                                                        | Sửa            | Áp màu/bo góc V3, giữ nguyên `testID` & single-Text contract của `OfflineBanner`                                                                                                     |
| `src/core/ui/V3Primitives.tsx` _(và/hoặc từng file + `index.ts`)_                          | `WarmCard`, `StatusBadge`, `SourceBadge`, `FilterChip`, `SegmentedControl`, `BottomSheetModal`, `AlertBox`, `KeyValueRow`, `MetricTile`, `ProgressBar`, `AvatarBadge`, `ToastBanner`, `SectionHeader` | Tạo mới        | Export tập trung qua `src/core/ui/index.ts`                                                                                                                                          |
| `__tests__/core/ui/CoreUiPrimitives.test.tsx`                                              | Test Core UI cũ                                                                                                                                                                                       | Sửa            | Giữ toàn bộ assertion token-based và kiểm tra tương thích ngược                                                                                                                      |
| `__tests__/core/ui/V3Primitives.test.tsx`                                                  | Test bộ V3 Primitives mới                                                                                                                                                                             | Tạo mới        | Kiểm tra `FilterChip`, `SegmentedControl`, `BottomSheetModal`, `AlertBox`, `SourceBadge`, `StatusBadge`, touch target >= 48dp                                                        |

- **State / Type / API / Event contract:** Không đổi API mạng hay navigation routes; mở rộng theo hướng **backward-compatible** cho `ThemeTokens` và các props của `src/core/ui/*`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (tham chiếu màu & CSS primitives).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:**
  - [./03-patient-v3-warm-paper-alignment.md](./03-patient-v3-warm-paper-alignment.md), [./04-shared-auth-profile-notifications-v3.md](./04-shared-auth-profile-notifications-v3.md), [./05-doctor-home-patients-schedule-v3.md](./05-doctor-home-patients-schedule-v3.md), [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) — bàn giao bảng `ThemeTokens` V3 hoàn chỉnh và bộ primitives xuất tại `src/core/ui/index.ts`.
- **Lưu ý chồng lấn (Overlap):** Không chạm bất kỳ file nào trong `src/contracts/`, `src/core/config/`, `src/core/navigation/routeTypes.ts`, `src/features/`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không thay đổi màn hình feature trong `src/features/` (thuộc Wave 2–3: [03](./03-patient-v3-warm-paper-alignment.md), [04](./04-shared-auth-profile-notifications-v3.md), [05](./05-doctor-home-patients-schedule-v3.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md)).
- Không sửa `src/core/navigation/routeTypes.ts` hoặc tạo repository/API (thuộc [02](./02-clinical-v3-contracts-repositories-adapters.md)).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Toàn bộ màu Warm Paper & Ink V3 trong `tokens.ts` khớp 100% mã màu của `doctor_mobile_mockup_v3_final.html` và khai báo đủ 5 font `BeVietnamPro-*`.
- [ ] Tất cả V3 primitives mới (`WarmCard`, `StatusBadge`, `SourceBadge`, `FilterChip`, `SegmentedControl`, `BottomSheetModal`, `AlertBox`, `KeyValueRow`, `MetricTile`, `ProgressBar`, `AvatarBadge`, `ToastBanner`, `SectionHeader`) có đủ unit test, đạt touch target tối thiểu 48dp / 52dp.
- [ ] Toàn bộ `CoreUiPrimitives.test.tsx`, `V3Primitives.test.tsx`, toàn bộ test suite hiện tại (`npm run test:ci`), `npm run typecheck` và `npm run lint` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/core/ui/CoreUiPrimitives.test.tsx __tests__/core/ui/V3Primitives.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra trên unit test render & đối chiếu palette/spacing trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (kiểm tra trên thiết bị thực hiện ở Wave 4).

## 7. Điểm mở đầu cho `combo-adjust`

- Đọc `src/core/theme/tokens.ts`, `src/core/ui/*`, `__tests__/core/ui/CoreUiPrimitives.test.tsx` và thẻ `<style>` dòng 8–11 của `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.
- Chú ý giữ nguyên behavior `OfflineBanner` (đơn node `<Text>` theo `CoreUiPrimitives.test.tsx`) và bảo toàn assertion của `createClinicalHeaderOptions` bằng cách cập nhật test theo token thay vì hardcode hex.
