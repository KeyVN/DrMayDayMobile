---
id: '03'
title: 'Áp chuẩn Warm Paper & Ink V3 cho toàn bộ vai trò Bệnh nhân'
type: task-brief
wave: 2
size: M
status: done
primary_skill: combo-adjust
supporting_skill: unslop
suggested_branch: feat/patient-v3-warm-paper
blocked_by:
  - ./01-v3-design-system-foundation.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/core/navigation/PatientTabs.tsx
  - src/features/medical-record/components/*
  - src/features/medical-record/screens/*
  - src/features/uas7/components/*
  - src/features/uas7/screens/*
  - src/features/lesion/components/*
  - src/features/lesion/screens/*
  - src/features/dynamic-form/components/*
  - src/features/ai-predict/components/*
  - __tests__/features/medical-record/PatientRecordScreens.test.tsx
  - __tests__/features/uas7/Uas7ChartCard.test.tsx
  - __tests__/features/uas7/Uas7DailyScoreScreen.test.tsx
  - __tests__/features/lesion/LesionScreens.test.tsx
  - __tests__/features/lesion/LesionPhotoScreen.test.tsx
  - __tests__/integration/patientFlow.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/features/medical-record/api/patientRecordRepository.ts
  - src/features/uas7/api/uas7Repository.ts
  - src/features/lesion/api/lesionRepository.ts
---

# 03: Áp chuẩn Warm Paper & Ink V3 cho toàn bộ vai trò Bệnh nhân

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust` kết hợp `unslop`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `./04-shared-auth-profile-notifications-v3.md`, `./05-doctor-home-patients-schedule-v3.md`, `./06-doctor-pre-exam-source-patient-strip-record-hub.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/patient-v3-warm-paper` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi `./01-v3-design-system-foundation.md` đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Tuyệt đối không sửa logic API repository, `tokens.ts`, hay các file phía Bác sĩ.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `03` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Đồng bộ toàn bộ giao diện phía Bệnh nhân (`PatientTabs`, hồ sơ bệnh án, khai báo Dynamic Form, chấm điểm & biểu đồ UAS7, theo dõi tổn thương 3 cấp & AI Predict, xem đơn thuốc & kết quả XN) sang ngôn ngữ **Warm Paper & Ink V3**, giữ nguyên **100% tính năng, API, validation, chế độ ngoại tuyến và testID hiện có**.
- **Yêu cầu gốc từ backlog:** Chuyển toàn bộ Design System của `DrMayDayMobile` sang chuẩn giao diện Warm Paper & Ink V3 của file HTML (áp đồng nhất cho cả vai trò Bác sĩ lẫn Bệnh nhân, bảo toàn 100% tính năng phía Bệnh nhân).

## 2. Hiện trạng & Hành vi mục tiêu

| Hạng mục                                                              | Hiện trạng (As-Is)                                        | Mục tiêu (To-Be)                                                                                                                                                |
| :-------------------------------------------------------------------- | :-------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PatientTabs`                                                         | Tab bar nền `#FFFFFF`, viền mỏng, label mặc định          | Bottom bar nền `#FDFCFA` (`paper`), viền `#E6E2DA` (`line`), màu active `#1F7D86` (`teal`), font `BeVietnamPro`, giữ nguyên 5 tab & icon                        |
| Hồ sơ Bệnh án (`medical-record`)                                      | Card cũ theo spacing/border xanh xám, badge status cơ bản | Thay bằng `WarmCard`, `StatusBadge`, `SectionHeader`, `KeyValueRow`, `FilterChip` V3; giữ nguyên filter status, nút tạo hồ sơ, xem chi tiết, xem đơn thuốc & XN |
| `DynamicFormWizard` & `QuestionItem`                                  | Stepper và form card theo palette cũ                      | Áp card bo 19px nền `#FFFFFF` viền `#E6E2DA`, chip/option selector chuẩn V3 (`#EAF4F4` khi chọn), giữ nguyên rẽ nhánh `visibilityEngine` & ảnh đính kèm         |
| `UAS7` (`Uas7DailyScoreScreen`, `Uas7HistoryScreen`, `Uas7ChartCard`) | Selector 0–3, biểu đồ line/bar theo màu cũ                | Áp Warm Paper surface, `MetricTile`/`WarmCard`, giữ nguyên tính điểm `HSS7`/`ISS7`, logic sửa điểm hôm nay (commit `644993b`) và chart                          |
| `Lesion` 3 cấp & `AiPredictResultPanel`                               | Danh sách đợt/vị trí/ảnh + BodyMapSvg theo palette cũ     | Áp `WarmCard`, `FilterChip`, `AlertBox`, nút chạm tối thiểu 48–52dp; giữ nguyên `BodyMapSvg`, upload ảnh 2 bước & AI fallback                                   |

- **Edge cases & Xử lý lỗi:**
  - Không đổi bất kỳ `testID`, `accessibilityLabel`, route param hay tên sự kiện nào đang được `__tests__/integration/patientFlow.test.tsx`, `PatientRecordScreens.test.tsx`, `Uas7DailyScoreScreen.test.tsx`, `LesionScreens.test.tsx`, `DynamicFormWizard.test.tsx` kiểm tra.
  - Không làm suy giảm độ tương phản ở trạng thái ngoại tuyến (`OfflineBanner`) và trạng thái khóa chỉnh sửa hồ sơ đã hoàn tất.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                                         | Vai trò / Symbol chính                                                                                                                                                             | Quyền thao tác | Ghi chú                                                                              |
| :------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------- | :----------------------------------------------------------------------------------- |
| `src/core/navigation/PatientTabs.tsx`                                                             | `PatientTabs`                                                                                                                                                                      | Sửa            | Áp style Warm Paper & Ink V3 cho bottom tab bar, giữ nguyên 5 tab                    |
| `src/features/medical-record/{components,screens}/*`                                              | `MedicalRecordHistoryScreen`, `ClassifyStartScreen`, `CreateMedicalRecordScreen`, `MedicalRecordDetailScreen`, `PatientLabResultScreen`, `PatientPrescriptionScreen`, badges/cards | Sửa            | Dùng `WarmCard`, `StatusBadge`, `FilterChip`, `KeyValueRow`, `AlertBox` từ `core/ui` |
| `src/features/uas7/{components,screens}/*`                                                        | `Uas7DailyScoreScreen`, `Uas7HistoryScreen`, `Uas7ChartCard`                                                                                                                       | Sửa            | Áp V3 surfaces, `BeVietnamPro` typography, giữ logic sửa điểm hôm nay                |
| `src/features/lesion/{components,screens}/*`                                                      | `LesionEpisodeListScreen`, `LesionEpisodeFormScreen`, `LesionLocationScreen`, `LesionPhotoScreen`, `BodyMapSvg`, `LesionProgressGallery`                                           | Sửa            | Áp V3 surfaces & chip/card, bảo toàn luồng 3 cấp                                     |
| `src/features/dynamic-form/components/*`, `src/features/ai-predict/components/*`                  | `DynamicFormWizard`, `QuestionItem`, `TemplatePickerView`, `AiPredictResultPanel`                                                                                                  | Sửa            | Áp V3 card/option/alert styling, giữ nguyên engine & testID                          |
| `__tests__/features/{medical-record,uas7,lesion}/*`, `__tests__/integration/patientFlow.test.tsx` | Patient unit & integration tests                                                                                                                                                   | Sửa (nếu cần)  | Đảm bảo toàn bộ luồng Bệnh nhân pass 100%                                            |

- **State / Type / API / Event contract:** Không thay đổi contract API, Zod schema, hoặc route params phía Bệnh nhân.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi `./01-v3-design-system-foundation.md` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — sử dụng `defaultThemeTokens` (Warm Paper & Ink V3 + `BeVietnamPro`) và bộ component trong `src/core/ui/index.ts`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — kiểm tra hồi quy toàn app (`patientFlow.test.tsx` + `RootNavigator.test.tsx`).
- **Lưu ý chồng lấn (Overlap):** Chỉ chạm `PatientTabs` và các module của Bệnh nhân (`medical-record`, `uas7`, `lesion`, `dynamic-form`, `ai-predict`); không chạm `auth`, `profile`, `notifications`, `doctor`, `doctor-clinical`, `clinical`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không thay đổi màn hình Auth, Profile, Notifications (thuộc [04](./04-shared-auth-profile-notifications-v3.md)).
- Không thay đổi màn hình Bác sĩ hay Clinical (thuộc [05](./05-doctor-home-patients-schedule-v3.md), [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md) và Wave 3).
- Không sửa `src/core/ui/*` hoặc `src/core/theme/*` (nếu thiếu token, báo dừng trước khi sửa ngoài phạm vi).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Toàn bộ 5 tab Bệnh nhân và 15 màn hình/component phía Bệnh nhân hiển thị đồng bộ bảng màu Warm Paper & Ink V3 và font `BeVietnamPro`.
- [ ] Toàn bộ tính năng Bệnh nhân (phân loại template, tạo/xem bệnh án, sửa điểm UAS7 hôm nay, theo dõi tổn thương 3 cấp, AI Predict, xem XN & đơn thuốc, chế độ offline) hoạt động nguyên vẹn.
- [ ] Toàn bộ test phía Bệnh nhân, `patientFlow.test.tsx`, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/medical-record/ __tests__/features/uas7/ __tests__/features/lesion/ __tests__/features/dynamic-form/ __tests__/features/ai-predict/ __tests__/integration/patientFlow.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra trực quan từng màn hình Bệnh nhân không bị tràn chữ khi dùng `BeVietnamPro`, không có màu xanh-xám lạnh sót lại từ bảng cũ.

## 7. Điểm mở đầu cho `combo-adjust`

- Rà soát nhanh `git diff` của `#01` sau khi merge để nắm chính xác tên token và export trong `src/core/ui/index.ts`.
- Kiểm tra `PatientRecordScreens.test.tsx`, `Uas7DailyScoreScreen.test.tsx`, `LesionScreens.test.tsx`, `patientFlow.test.tsx` trước khi chỉnh UI để khóa danh sách `testID` không được phép đổi.
