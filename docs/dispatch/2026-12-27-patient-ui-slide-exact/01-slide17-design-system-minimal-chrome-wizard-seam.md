---
id: '01'
title: 'Slide 17 Design System Primitives, Minimal Chrome & Wizard Slide Seam'
type: task-brief
wave: 1
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/slide-exact-w1-design-system
blocked_by: []
blocks:
  - ./02-slide1-3-welcome-red-alert-step0.md
  - ./03-slide4-5-identity-his-step1-classify-step2.md
  - ./04-slide6-photo-compare-allergy-risk-step3.md
  - ./05-slide15-16-previsit-b9-b10-uas7-aas7.md
  - ./06-slide7-8-acute-branch-a0-amap-a1-a9.md
  - ./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md
files_owned:
  - src/features/patient-screening/ui/slideTokens.ts
  - src/features/patient-screening/ui/SlideFlowShell.tsx
  - src/features/patient-screening/ui/SlideOptionCard.tsx
  - src/features/patient-screening/ui/SlideThreeLevelScale.tsx
  - src/features/patient-screening/ui/SlideHeroBanner.tsx
  - src/features/patient-screening/ui/SlideNoteCallout.tsx
  - src/features/patient-screening/ui/SlideDashedButton.tsx
  - src/features/patient-screening/ui/SlidePillBadge.tsx
  - src/features/patient-screening/ui/SlideStepper.tsx
  - src/features/patient-screening/ui/SlideSectionMapView.tsx
  - src/features/patient-screening/ui/index.ts
  - src/core/navigation/PatientTabs.tsx
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
  - src/features/uas7/navigation/Uas7Navigator.tsx
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/components/SectionMapSheet.tsx
  - src/features/dynamic-form/components/AcuteSlideSectionRenderer.tsx
  - src/features/dynamic-form/components/ChronicSlideSectionRenderer.tsx
  - src/features/medical-record/screens/CreateMedicalRecordScreen.tsx
  - __tests__/features/patient-screening/SlidePrimitives.test.tsx
  - __tests__/features/dynamic-form/DynamicFormWizard.test.tsx
  - __tests__/features/dynamic-form/SectionMapSheet.test.tsx
  - __tests__/features/auth/authCoreScreens.test.tsx
  - __tests__/features/auth/SignupScreen.test.tsx
files_additive_hub: []
files_readonly:
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/contracts/template.contract.ts
  - src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx
  - src/features/doctor/patients/screens/DoctorCreateMedicalRecordScreen.tsx
  - GLOSSARY.md
  - jest.config.js
---

# 01: Slide 17 Design System Primitives, Minimal Chrome & Wizard Slide Seam

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. **Đọc ảnh slide bắt buộc trước khi code:** Mở trực tiếp **Slide 2, Slide 7, Slide 10 và Slide 17** trong `D:\DrMayDay\Mobile_app_mockup_slide_deck-2.pptx` bằng `read_file(DocumentOptions: { StartPage, EndPage, ContentLayers: ["page_image"], MediaResolution: "high" })` để đối chiếu từng chi tiết tỷ lệ chữ (`Be Vietnam Pro`), thanh tiến độ mảnh `3–4px`, nút đáy full-width/split `[←] [Tiếp tục]`, bản đồ `A.map`/`B.map` và bộ component dùng lại.
> 2. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 3. **Nhánh & Worktree:** Làm việc trên nhánh `feat/slide-exact-w1-design-system` tách từ `feat/patient-ui-slide-exact`.
> 4. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test trong `files_owned`. Tuyệt đối không chạm `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`. Mọi style dùng `StyleSheet.create` (0 warning `no-inline-styles`).
> 5. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `01` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/patient-ui-slide-exact` sau khi merge** (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Dựng trọn bộ Design System Primitives chuẩn Slide 17 cho phía Bệnh nhân, tối giản chrome điều hướng (ẩn header bar nặng và ẩn bottom tab bar khi đi trong luồng từng bước), tạo sẵn 2 renderer seam cho Nhánh A/Nhánh B trên `DynamicFormWizard` (giữ nguyên 100% Bác sĩ) và tách `SignupScreen.test.tsx` để Wave 2 (4 workers) và Wave 3 (2 workers) chạy song song 0 conflict.
- **Yêu cầu gốc từ backlog:** Wave 1 `#01` — xây bộ component dùng chung đúng chuẩn Slide 17 mà không phá UI Bác sĩ V3 (`SlideFlowShell`, `SlideOptionCard`, `SlideThreeLevelScale`, `SlideHeroBanner`, `SlideNoteCallout`, `SlideDashedButton`, `SlidePillBadge`, `SlideStepper`) cùng Minimal Chrome, Wizard Slide Seam và tách test `SignupScreen`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):**
  - Toàn bộ màn hình Bệnh nhân đang dùng Warm Paper & Ink V3 (`#FDFCFA` nền giấy ấm, header bar chuẩn `createClinicalHeaderOptions`, bottom tab bar hiện liên tục cả trong luồng từng bước, thẻ có đổ bóng và icon trang trí).
  - `DynamicFormWizard.tsx` được dùng chung bởi cả Bệnh nhân (`CreateMedicalRecordScreen`) lẫn Bác sĩ (`DoctorCaseDetailScreen`, `DoctorCreateMedicalRecordScreen`).
  - `authCoreScreens.test.tsx` chứa cả test `AuthNavigator`/`LoginScreen` lẫn 2 test `SignupScreen` → nếu để nguyên sẽ gây Hard Overlap ở Wave 2 giữa `#02` và `#03`.
- **Mục tiêu (To-Be):**
  - Tạo thư mục `src/features/patient-screening/ui/` xuất khẩu đầy đủ bộ token & 10 primitives chuẩn 1:1 Slide 17 (nền `#FFFFFF`, 0 đổ bóng thẻ nội bộ, 0 icon trang trí trong thẻ chọn, `Be Vietnam Pro`, câu hỏi `22–24px`, thân bài `>= 15px` line-height `1.45`, vùng bấm `>= 52px`, 3 tông: `danger` `#C8402F`/`#FDF2F0`, `teal` `#1F7D86`/`#EEF6F7`, `ink` `#16211F` (`#1B2422`) + cát ấm `#EAE7E1`/`#F1EEE8`).
  - **Minimal Chrome:** Trên `PatientTabs`, ẩn bottom tab bar khi màn đang focus bên trong `HomeRecords` thuộc nhóm luồng từng bước (`RedAlertScreening`, `ClassifyStart`, `PhotoComparisonScreening`, `AllergyTriggerScreening`, `RiskWarningScreening`, `AcuteGuidance`, `ChronicSubgroupGuidance`, `CreateMedicalRecord`, `PreVisitReport`) và trên `PatientRecordNavigator`/`Uas7Navigator` ẩn header nặng mặc định cho các màn Slide (giữ header cho `MedicalRecordDetail`, `PatientLabResult`, `PatientPrescription`, `Uas7History`, `MedicalRecordHistory`).
  - **Wizard Slide Seam (Role-gated):** `DynamicFormWizard` chỉ kích hoạt **Slide Mode** khi `role === 'patient'` (tự động hoặc qua prop `slideTone?: 'teal' | 'ink'`, bản đồ toàn màn hình `A.map`/`B.map` qua `SlideSectionMapView`, gọi `AcuteSlideSectionRenderer` hoặc `ChronicSlideSectionRenderer` khi section có custom slide layout). **Khi `role === 'doctor'`, giữ nguyên 100% giao diện & hành vi Warm Paper V3 mặc định** để không ảnh hưởng `DoctorCreateMedicalRecordScreen` và `DoctorCaseDetailScreen`.
  - **Tách test `SignupScreen`:** Di chuyển thuần 2 test `SignupScreen` từ `__tests__/features/auth/authCoreScreens.test.tsx` sang `__tests__/features/auth/SignupScreen.test.tsx`, giữ nguyên toàn bộ assertion pass.
- **Edge cases & Xử lý lỗi:**
  - Safe-area bottom/top insets trên Android gesture bar & iOS notch trong `SlideFlowShell`.
  - Bàn phím mềm (keyboard avoidance) không che nút đáy `Tiếp tục` / `Lưu`.
  - `SectionMapSheet` vẫn hoạt động bình thường cho luồng `doctor` và unit test cũ.
  - `coverageThreshold >= 80%` (`jest.config.js`) không bị tụt.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                  | Vai trò / Symbol chính                                            | Quyền thao tác | Ghi chú                                                                                                                                             |
| :------------------------------------------------------------------------- | :---------------------------------------------------------------- | :------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/patient-screening/ui/slideTokens.ts`                         | `SLIDE_COLORS`, `SLIDE_TYPOGRAPHY`, `SLIDE_TONES`, `SlideTone`    | Tạo mới        | 3 tông `danger \| teal \| ink`, nền `#FFFFFF`, cát ấm `#EAE7E1`/`#F1EEE8`, font `Be Vietnam Pro`                                                    |
| `src/features/patient-screening/ui/SlideFlowShell.tsx`                     | `SlideFlowShell`, `SlideFlowShellProps`                           | Tạo mới        | Nền `#FFFFFF`, header tối giản (eyebrow + badge + back/map), thanh tiến độ mảnh `3–4px` theo `tone`, nút đáy full-width hoặc split `[←] [Tiếp tục]` |
| `src/features/patient-screening/ui/SlideOptionCard.tsx`                    | `SlideOptionCard`, `SlideOptionCardProps`                         | Tạo mới        | Chọn đơn/nhiều `>= 52px`, 0 icon trang trí, checkbox/radio tối giản, hỗ trợ `tone: 'teal' \| 'ink' \| 'danger'`                                     |
| `src/features/patient-screening/ui/SlideThreeLevelScale.tsx`               | `SlideThreeLevelScale`, `SlideThreeLevelScaleProps`               | Tạo mới        | Thang 3 mức ngang phẳng (`Mới \| Tăng nặng \| Không đổi`, `Có \| Không \| Không rõ`)                                                                |
| `src/features/patient-screening/ui/SlideHeroBanner.tsx`                    | `SlideHeroBanner`, `SlideHeroBannerProps`                         | Tạo mới        | Khối hero cảnh báo đỏ `#C8402F` / xanh `#1F7D86` / đen mực `#16211F`                                                                                |
| `src/features/patient-screening/ui/SlideNoteCallout.tsx`                   | `SlideNoteCallout`, `SlideNoteCalloutProps`                       | Tạo mới        | Hộp ghi chú phẳng `#F1EEE8` hoặc `#EEF6F7` (0 đổ bóng, 0 viền nặng)                                                                                 |
| `src/features/patient-screening/ui/SlideDashedButton.tsx`                  | `SlideDashedButton`, `SlideDashedButtonProps`                     | Tạo mới        | Nút nét đứt (`Chụp ảnh`, `+ Thêm thuốc`, `Dùng lại ảnh Bước 3`)                                                                                     |
| `src/features/patient-screening/ui/SlidePillBadge.tsx`                     | `SlidePillBadge`, `SlidePillBadgeProps`                           | Tạo mới        | Nhãn `APP`, `MỚI`, `BA CẤP`, `BA MẠN`, `CHƯA DUYỆT`, `AUTO`                                                                                         |
| `src/features/patient-screening/ui/SlideStepper.tsx`                       | `SlideStepper`, `SlideStepperProps`                               | Tạo mới        | Bộ đếm `[−] [val] [unit] [+]` vùng bấm `>= 52px`                                                                                                    |
| `src/features/patient-screening/ui/SlideSectionMapView.tsx`                | `SlideSectionMapView`, `SlideSectionMapViewProps`                 | Tạo mới        | Bản đồ toàn màn hình `A.map` (9 mục Teal) / `B.map` (10 mục Đen mực) với vòng tròn `✓`/số                                                           |
| `src/features/patient-screening/ui/index.ts`                               | Barrel export toàn bộ `Slide*`                                    | Tạo mới        | Public API duy nhất cho Wave 2 & 3                                                                                                                  |
| `src/core/navigation/PatientTabs.tsx`                                      | `PatientTabs`                                                     | Sửa            | Ẩn bottom tab bar động theo route đang focus trong luồng từng bước                                                                                  |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx`        | `PatientRecordNavigator`                                          | Sửa            | Ẩn header bar nặng cho các màn Slide trong luồng từng bước                                                                                          |
| `src/features/uas7/navigation/Uas7Navigator.tsx`                           | `Uas7Navigator`                                                   | Sửa            | Ẩn header bar nặng cho `Uas7DailyScore` và `Aas7Diary`                                                                                              |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`               | `DynamicFormWizard`                                               | Sửa            | Thêm Slide Mode chỉ khi `role === 'patient'`; giữ nguyên 100% UI Bác sĩ khi `role === 'doctor'`                                                     |
| `src/features/dynamic-form/components/SectionMapSheet.tsx`                 | `SectionMapSheet`                                                 | Sửa            | Tái sử dụng kiểu `SectionMapItem` cho `SlideSectionMapView`, giữ nguyên chế độ Bác sĩ                                                               |
| `src/features/dynamic-form/components/AcuteSlideSectionRenderer.tsx`       | `AcuteSlideSectionRenderer`, `AcuteSlideSectionRendererProps`     | Tạo mới        | Seam mặc định fallback sang render chuẩn; Wave 3 `#06` sẽ hoàn thiện                                                                                |
| `src/features/dynamic-form/components/ChronicSlideSectionRenderer.tsx`     | `ChronicSlideSectionRenderer`, `ChronicSlideSectionRendererProps` | Tạo mới        | Seam mặc định fallback sang render chuẩn; Wave 3 `#07` sẽ hoàn thiện                                                                                |
| `src/features/medical-record/screens/CreateMedicalRecordScreen.tsx`        | `CreateMedicalRecordScreen`                                       | Sửa            | Truyền `slideTone` (`'teal'` / `'ink'` theo template) & bỏ khung padding/card dư bao ngoài `SlideFlowShell`                                         |
| `__tests__/features/patient-screening/SlidePrimitives.test.tsx`            | Unit tests cho toàn bộ 10 primitives                              | Tạo mới        | Bao phủ accessibility, `tone`, `minHeight >= 52`, tương tác                                                                                         |
| `__tests__/features/dynamic-form/DynamicFormWizard.test.tsx`               | Test Slide Mode (`patient`) + regression `doctor`                 | Sửa            | Khẳng định `role='doctor'` giữ nguyên Warm Paper V3                                                                                                 |
| `__tests__/features/dynamic-form/SectionMapSheet.test.tsx`                 | Test bản đồ `SectionMapSheet`                                     | Sửa            | Kiểm chứng tương thích ngược                                                                                                                        |
| `__tests__/features/auth/authCoreScreens.test.tsx`                         | Test `AuthNavigator`/`LoginScreen`                                | Sửa            | Gỡ 2 test `SignupScreen` chuyển sang file riêng                                                                                                     |
| `__tests__/features/auth/SignupScreen.test.tsx`                            | Test riêng cho `SignupScreen`                                     | Tạo mới        | Chuyển nguyên 2 test từ `authCoreScreens.test.tsx`                                                                                                  |
| `src/core/theme/tokens.ts`                                                 | Tokens V3                                                         | Chỉ đọc        | Bảo toàn UI Bác sĩ                                                                                                                                  |
| `src/core/ui/index.ts`                                                     | Primitives V3                                                     | Chỉ đọc        | Bảo toàn UI Bác sĩ                                                                                                                                  |
| `src/contracts/template.contract.ts`                                       | Dynamic Form contracts                                            | Chỉ đọc        | Không đổi contract ngoài                                                                                                                            |
| `src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx`             | Caller phía Bác sĩ                                                | Chỉ đọc        | Kiểm chứng không bị hồi quy                                                                                                                         |
| `src/features/doctor/patients/screens/DoctorCreateMedicalRecordScreen.tsx` | Caller phía Bác sĩ                                                | Chỉ đọc        | Kiểm chứng không bị hồi quy                                                                                                                         |
| `GLOSSARY.md`                                                              | Thuật ngữ miền                                                    | Chỉ đọc        | Quy ước đặt tên                                                                                                                                     |
| `jest.config.js`                                                           | Ngưỡng coverage                                                   | Chỉ đọc        | Đảm bảo `coverageThreshold >= 80%`                                                                                                                  |

- **State / Type / API / Event contract (khóa cho Wave 2 & 3):**
  - `export type SlideTone = 'danger' | 'teal' | 'ink';`
  - `SlideFlowShellProps`: `{ tone: SlideTone; progress?: number; eyebrow?: string; badges?: ReactNode; title?: string; subtitle?: string; onBack?: () => void; onOpenMap?: () => void; primaryLabel?: string; onPrimaryPress?: () => void; primaryDisabled?: boolean; primaryLoading?: boolean; secondaryLabel?: string; onSecondaryPress?: () => void; footerSplitBack?: boolean; footerExtra?: ReactNode; scrollable?: boolean; testID?: string; children: ReactNode; }`
  - `SlideOptionCardProps`: `{ label: string; description?: string; selected: boolean; mode?: 'single' | 'multiple'; tone?: SlideTone; dangerHighlight?: boolean; disabled?: boolean; trailing?: ReactNode; onPress: () => void; testID?: string; }`
  - `SlideThreeLevelScaleProps`: `{ options: ReadonlyArray<{ value: string; label: string }>; value: string | null | undefined; tone?: SlideTone; onChange: (value: string) => void; disabled?: boolean; testID?: string; }`
  - `SlideHeroBannerProps`: `{ tone: SlideTone; eyebrow?: string; title: string; subtitle?: string; badgeLabel?: string; testID?: string; children?: ReactNode; }`
  - `SlideNoteCalloutProps`: `{ variant?: 'sand' | 'teal' | 'danger'; title?: string; body: string; testID?: string; children?: ReactNode; }`
  - `SlideDashedButtonProps`: `{ label: string; subtitle?: string; tone?: SlideTone; onPress: () => void; disabled?: boolean; testID?: string; }`
  - `SlidePillBadgeProps`: `{ label: string; variant: 'app' | 'new' | 'acute' | 'chronic' | 'draft' | 'auto' | 'neutral'; testID?: string; }`
  - `SlideStepperProps`: `{ value: number; min?: number; max?: number; step?: number; unit?: string; label?: string; onChange: (next: number) => void; disabled?: boolean; testID?: string; }`
  - `SlideSectionMapViewProps`: `{ visible: boolean; tone: 'teal' | 'ink'; eyebrow?: string; title: string; subtitle?: string; items: SectionMapItem[]; ctaLabel?: string; onSelect: (index: number) => void; onClose: () => void; testID?: string; }`
  - `AcuteSlideSectionRendererProps` & `ChronicSlideSectionRendererProps`: `{ section: TemplateSection; questions: TemplateQuestion[]; answers: Record<string, DynamicFormAnswerValue>; readOnly: boolean; isOffline: boolean; medicalRecordId?: string; errors: Record<string, string>; onTextChange: (qId: string, val: string) => void; onRadioSelect: (qId: string, optId: string | null, optVal: string) => void; onCheckboxToggle: (qId: string, optVal: string) => void; onAttachmentsChange: (qId: string, attachments: MediaAttachment[]) => void; onRedAlertTrigger?: (reason: string) => void; fallbackRender: () => ReactNode; }`
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `jest.config.js` (`>= 80%`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:**
  - [./02-slide1-3-welcome-red-alert-step0.md](./02-slide1-3-welcome-red-alert-step0.md) — dùng `SlideFlowShell`, `SlideOptionCard`, `SlidePillBadge`, `SlideNoteCallout`, `slideTokens`.
  - [./03-slide4-5-identity-his-step1-classify-step2.md](./03-slide4-5-identity-his-step1-classify-step2.md) — dùng `SlideFlowShell`, `SlideOptionCard`, `SlideNoteCallout`, `SlideDashedButton`, `SlidePillBadge`, và `SignupScreen.test.tsx` đã tách.
  - [./04-slide6-photo-compare-allergy-risk-step3.md](./04-slide6-photo-compare-allergy-risk-step3.md) — dùng `SlideFlowShell`, `SlideOptionCard`, `SlideThreeLevelScale`, `SlideHeroBanner`, `SlideNoteCallout`, `SlidePillBadge`.
  - [./05-slide15-16-previsit-b9-b10-uas7-aas7.md](./05-slide15-16-previsit-b9-b10-uas7-aas7.md) — dùng `SlideFlowShell`, `SlideOptionCard`, `SlideNoteCallout`, `SlideDashedButton`, `SlidePillBadge`, `slideTokens`.
  - [./06-slide7-8-acute-branch-a0-amap-a1-a9.md](./06-slide7-8-acute-branch-a0-amap-a1-a9.md) — dùng `AcuteSlideSectionRenderer` seam, `SlideSectionMapView`, `SlideHeroBanner`, `SlideFlowShell`.
  - [./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md](./07-slide9-14-chronic-branch-ink-bmap-b1-b8.md) — dùng `ChronicSlideSectionRenderer` seam, `SlideSectionMapView`, `SlideHeroBanner`, `SlideStepper`, `SlideDashedButton`, `SlideNoteCallout`.
- **Lưu ý chồng lấn (Overlap):** `DynamicFormWizard.tsx` và `PatientTabs.tsx` là Hard Hub — chỉ sửa trong `#01`; Wave 2 và Wave 3 tuyệt đối không đụng lại.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không dựng nội dung màn hình cụ thể của Slide 1, 3, 4, 5, 6, 7–8, 9–14, 15, 16 (chuyển sang `#02`..`#07`).
- Không sửa `src/features/doctor/**`, `src/features/doctor-clinical/**`, `src/features/clinical/**`.
- Không sửa `src/core/theme/tokens.ts` hay các component V3 cũ của Bác sĩ.
- Không thêm dependency npm mới.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Toàn bộ 10 primitives + `slideTokens` được export qua `src/features/patient-screening/ui/index.ts`, nền `#FFFFFF`, 0 shadow, 0 icon trang trí trong `SlideOptionCard`, `minHeight >= 52`.
- [ ] `PatientTabs` ẩn bottom tab bar khi focus vào màn luồng từng bước; các tab chính (`MedicalRecordHistory`, `Uas7History`, `LesionTab`, `NotificationsTab`, `ProfileTab`) vẫn giữ tab bar.
- [ ] `DynamicFormWizard` với `role="doctor"` giữ nguyên 100% Warm Paper V3 và pass toàn bộ test phía Bác sĩ; với `role="patient"` bật Slide Mode + mở `SlideSectionMapView` + gọi đúng seam `AcuteSlideSectionRenderer` / `ChronicSlideSectionRenderer`.
- [ ] `__tests__/features/auth/SignupScreen.test.tsx` chạy độc lập xanh; `authCoreScreens.test.tsx` không còn chứa test `SignupScreen`.
- [ ] `npm run typecheck`, `npm run lint` (`0` errors, `0` new `no-inline-styles` warnings), `npm run test:ci -- --coverage` (`>= 80%`) pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/SlidePrimitives.test.tsx __tests__/features/dynamic-form/DynamicFormWizard.test.tsx __tests__/features/dynamic-form/SectionMapSheet.test.tsx __tests__/features/auth/authCoreScreens.test.tsx __tests__/features/auth/SignupScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra nhanh trên snapshot/test render đảm bảo `DoctorCreateMedicalRecordScreen` không thay đổi layout hay màu sắc.

## 7. Điểm mở đầu cho `combo-feature`

- Chốt chi tiết mapping `templateId` → `slideTone` (`'teal'` cho Acute A / `'ink'` cho Chronic B) trong `CreateMedicalRecordScreen` và `DynamicFormWizard`.
- Xác nhận tên font `BeVietnamPro-Regular / Medium / SemiBold / Bold / ExtraBold` khớp 100% với `src/core/theme/tokens.ts`.
- Kiểm thử seam `AcuteSlideSectionRenderer` và `ChronicSlideSectionRenderer` mặc định trả về `fallbackRender()` để toàn bộ test hiện có xanh ngay sau Wave 1.
