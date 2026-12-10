---
id: '11'
title: 'Bệnh án chuyên sâu — Ảnh tổn thương, Hẹn khám & Ký hoàn tất'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/doctor-photos-followup-sign-v3
blocked_by:
  - ./01-v3-design-system-foundation.md
  - ./02-clinical-v3-contracts-repositories-adapters.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/doctor-clinical/screens/DoctorPhotosScreen.tsx
  - src/features/doctor-clinical/components/DoctorPhotoCaptureSheet.tsx
  - src/features/doctor-clinical/screens/DoctorFollowUpScreen.tsx
  - src/features/doctor-clinical/screens/DoctorRecordReviewSignScreen.tsx
  - __tests__/features/doctor-clinical/DoctorPhotosScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorFollowUpScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorRecordReviewSignScreen.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - docs/adr/0006-two-step-media-upload-and-ai-fallback.md
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/core/navigation/routeTypes.ts
  - src/core/session/sessionStore.ts
  - src/contracts/doctorClinicalV3.contract.ts
  - src/features/doctor-clinical/components/PatientStrip.tsx
  - src/features/doctor-clinical/components/ClinicalStepNavBar.tsx
  - src/features/doctor-clinical/api/examRepository.ts
  - src/features/doctor-clinical/api/clinicalCatalogRepository.ts
  - src/features/doctor-clinical/adapters/clinicalDraftStore.ts
  - src/features/doctor-clinical/adapters/doctorSignAdapter.ts
  - src/features/doctor-clinical/adapters/promsLocalAdapter.ts
  - src/features/lesion/api/lesionRepository.ts
  - src/features/media/services/imageValidator.ts
  - src/features/media/services/imageCompressor.ts
  - src/features/clinical/api/clinicalRepository.ts
  - src/features/doctor/api/doctorCaseDetailRepository.ts
  - src/features/uas7/api/uas7Repository.ts
---

# 11: Bệnh án chuyên sâu — Ảnh tổn thương, Hẹn khám & Ký hoàn tất

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 3 chạy song song với `./07-doctor-clinical-wheal-angioedema.md`, `./08-doctor-clinical-history-physical-exam.md`, `./09-doctor-clinical-labs-cindu-tests.md`, `./10-doctor-clinical-diagnosis-treatment.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/doctor-photos-followup-sign-v3` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi Wave 1–2 đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa Navigator, `routeTypes.ts`, repository, `doctorSignAdapter.ts`, hay `src/features/lesion/*`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `11` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện chặng cuối của luồng khám V3 gồm Ảnh tổn thương theo lần khám (`DoctorPhotosScreen` `#photos` + `DoctorPhotoCaptureSheet` `photoSheet`), Hẹn khám & Tóm tắt (`DoctorFollowUpScreen` `#followup`), và màn hình Review → Ký PIN → Hoàn tất (`DoctorRecordReviewSignScreen` gộp state-machine `#summary` → `#sign` → `#done` đúng theo route `DoctorRecordReviewSign` đã chốt ở `#02`).
- **Yêu cầu gốc từ backlog:** Hoàn thiện nhóm 8–9 Ảnh tổn thương (`#photos` + `photoSheet`), Hẹn khám (`#followup`) và Review/Ký PIN/Hoàn tất (`#summary`, `#sign`, `#done`), nối API thật `attachments`, `exams`, `medical-records/{id}/close` cùng `doctorSignAdapter`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `clinicalCatalogRepository` đã có `getRecordAttachments`, `uploadRecordAttachment`, `deleteRecordAttachment`; `examRepository` đã có `updateExam` và `getPatientExamHistory`; `doctorSignAdapter` đã có `signAndCloseRecord` (xác thực PIN 4 số, lưu biên nhận MMKV và gọi `closeDoctorCase` thật). Hiện chưa có màn hình `#photos`, `#followup`, `#summary`/`#sign`/`#done`.
- **Mục tiêu (To-Be):**
  1. **`DoctorPhotosScreen` (`#photos`) & `DoctorPhotoCaptureSheet` (`photoSheet`):**
     - Gắn `PatientStrip` (hiển thị tổng số ảnh qua `statusTextOverride`, ví dụ `"6 ảnh"`) và `ClinicalStepNavBar` (`currentStep="DoctorPhotos"`).
     - Gom ảnh theo nhóm thời điểm (`Hôm nay` vs `Lần khám trước`) tổng hợp từ `getRecordAttachments` và ảnh bệnh nhân gửi từ `lesionRepository` / `doctorCaseDetailRepository`; hỗ trợ xem và xóa ảnh đính kèm của bác sĩ qua `deleteRecordAttachment`.
     - Nút `+ Chụp / tải ảnh` mở `DoctorPhotoCaptureSheet` (`BottomSheetModal` gồm `Chụp ảnh`, `Chọn từ thư viện`, chọn phân loại mục đích Sẩn phù / Phù mạch / Da vẽ nổi / Khác, mô tả) → validate/nén qua `imageValidator` / `imageCompressor` trước khi tải lên qua `uploadRecordAttachment`.
     - Lưu draft key `'photos'`; CTA `Tiếp: Tái khám & tóm tắt` → `DoctorFollowUp`.
  2. **`DoctorFollowUpScreen` (`#followup`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorFollowUp"`).
     - Form Ngày hẹn khám lại (`follow_up_date` định dạng `YYYY-MM-DD`), Tóm tắt sơ bộ buổi khám (`visit_summary`), Hướng xử trí lần sau (`next_visit_plan`), Dặn dò bệnh nhân (`instructions`, kèm ghi chú _"Nội dung này có thể được hiển thị lại cho bệnh nhân."_) → lưu qua `updateExam`.
     - Khối **Lịch sử khám:** render timeline các lần khám từ `getPatientExamHistory` (ngày, `Tái khám #N`, tóm tắt ngắn).
     - Lưu draft key `'followUp'`; CTA `Xem tóm tắt trước khi ký` → `DoctorRecordReviewSign`.
  3. **`DoctorRecordReviewSignScreen` (`#summary` → `#sign` → `#done` trong 1 màn hình state-machine 3 bước):**
     - **Bước 1 (`summary`):** `PatientStrip` gắn `StatusBadge` `Chờ ký` (`tone="wait"`) và `ClinicalStepNavBar` (`currentStep="DoctorRecordReviewSign"`); 3 `WarmCard` tóm tắt `Chẩn đoán` (đọc từ draft `'diagnosis'` / `exam`), `Điều trị` (từ `clinicalRepository.getPrescriptions`), `Theo dõi` (`UAS7`, `UCT`, `follow_up_date`); `AlertBox` thông báo tỷ lệ hoàn tất các nhóm (`X/9 nhóm` cho `MAN`, checklist rút gọn cho `CAP`); 2 CTA `Sửa lại` (→ `DoctorDiagnosis`) và `Tiếp tục ký` (chuyển bước `sign`).
     - **Bước 2 (`sign`):** `AlertBox` warning ghi rõ _Assumption_ chữ ký/PIN chỉ minh họa UX; form Họ tên bác sĩ (prefill từ `useSessionStore`), Mã hành nghề, Vùng chạm ký xác nhận (`signatureData`), nhập 4 chữ số mã PIN (ẩn ký tự, không log ra console); nút `Ký & hoàn tất bệnh án` gọi `doctorSignAdapter.signAndCloseRecord(...)` rồi chuyển bước `done`.
     - **Bước 3 (`done`):** màn hình xác nhận hoàn tất (biểu tượng `✓` xanh lá, tên bệnh nhân, ngày tái khám đã ghi nhận, mã biên nhận ký cục bộ), 2 CTA `Về trang chủ` → `DoctorHome` và `Mở lại hồ sơ` → `DoctorPreExamSummary`.
- **Edge cases & Xử lý lỗi:**
  - Offline (ADR-0004): chặn upload ảnh, `updateExam` và `signAndCloseRecord` khi `isOfflineReadOnlyMode()`, giữ bản nháp `local_draft` cho phần `#followup` và hiển thị lỗi tiếng Việt rõ ràng khi ký offline.
  - Validate mã PIN (đúng 4 chữ số), tên bác sĩ, mã hành nghề; bắt lỗi API `1009` (không phải bác sĩ phụ trách), `1010` (hồ sơ đã đóng/trạng thái không hợp lệ) và lỗi kích thước/định dạng ảnh từ `imageValidator`.
  - Nếu hồ sơ đã có `DoctorSignAuditReceipt` và `status === 'completed'`, mở thẳng trạng thái chỉ đọc / `done` kèm thông tin biên nhận đã ký.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                  | Vai trò / Symbol chính              | Quyền thao tác | Ghi chú                                                                     |
| :------------------------------------------------------------------------- | :---------------------------------- | :------------- | :-------------------------------------------------------------------------- |
| `src/features/doctor-clinical/screens/DoctorPhotosScreen.tsx`              | `DoctorPhotosScreen`                | Tạo mới        | Khớp `#photos`, gom ảnh theo lần khám + xóa ảnh đính kèm                    |
| `src/features/doctor-clinical/components/DoctorPhotoCaptureSheet.tsx`      | `DoctorPhotoCaptureSheet`           | Tạo mới        | `BottomSheetModal` chụp/chọn ảnh, nén & `uploadRecordAttachment`            |
| `src/features/doctor-clinical/screens/DoctorFollowUpScreen.tsx`            | `DoctorFollowUpScreen`              | Tạo mới        | Khớp `#followup`, ngày hẹn/tóm tắt/dặn dò + lịch sử khám                    |
| `src/features/doctor-clinical/screens/DoctorRecordReviewSignScreen.tsx`    | `DoctorRecordReviewSignScreen`      | Tạo mới        | State-machine 3 bước `#summary` → `#sign` → `#done`                         |
| `__tests__/features/doctor-clinical/DoctorPhotosScreen.test.tsx`           | Test `DoctorPhotosScreen` & sheet   | Tạo mới        | Test nhóm ảnh theo ngày, upload/delete attachment, guard offline            |
| `__tests__/features/doctor-clinical/DoctorFollowUpScreen.test.tsx`         | Test `DoctorFollowUpScreen`         | Tạo mới        | Test validate `YYYY-MM-DD`, `updateExam`, timeline `getPatientExamHistory`  |
| `__tests__/features/doctor-clinical/DoctorRecordReviewSignScreen.test.tsx` | Test `DoctorRecordReviewSignScreen` | Tạo mới        | Test 3 bước summary → PIN sign → done, PIN sai, offline & lỗi `1009`/`1010` |

- **State / Type / API / Event contract:** Tiêu thụ `RecordAttachmentItem`, `UploadRecordAttachmentPayload`, `DoctorSignAuditReceipt`, `ExamRecord`, `PatientExamHistoryItem` từ `doctorClinicalV3.contract.ts`; ghi draft keys `'photos'` và `'followUp'`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `docs/adr/0006-two-step-media-upload-and-ai-fallback.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (dòng 30–34, 41).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi Wave 1–2 (`01`, `02`, `06`) đã merge trên `integration/v3-warm-paper-doctor-workspace` trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — `ThemeTokens` V3 & `src/core/ui/index.ts`.
  - [./02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) — `examRepository`, `clinicalCatalogRepository`, `doctorSignAdapter`, `clinicalDraftStore`, `promsLocalAdapter`, `routeTypes.ts`.
  - [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) — `PatientStrip`, `ClinicalStepNavBar`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — export `DoctorPhotosScreen`, `DoctorFollowUpScreen`, `DoctorRecordReviewSignScreen` để gắn vào Navigator tại Wave 4.
- **Lưu ý chồng lấn (Overlap):** Chỉ sở hữu 4 file mới trong `doctor-clinical` + 3 file test; không sửa `doctorSignAdapter.ts`, `lesionRepository.ts`, hay `DoctorCaseDetailScreen.tsx`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không triển khai `#wheal`, `#angio`, `#history`, `#exam`, `#labs`, `#cindu`, `#diagnosis`, `#treatment` (thuộc `./07`–`./10`).
- Không sửa `DoctorWorkspaceNavigator.tsx` hoặc `DoctorTabs.tsx` (thuộc `./12-doctor-v3-navigation-integration-regression.md`).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorPhotosScreen` & `DoctorPhotoCaptureSheet` nhóm ảnh theo lần khám, validate/nén ảnh qua helper chuẩn và gọi `uploadRecordAttachment` / `deleteRecordAttachment`.
- [ ] `DoctorFollowUpScreen` lưu `follow_up_date`, `visit_summary`, `next_visit_plan`, `instructions` qua `updateExam`, hiển thị lịch sử `getPatientExamHistory` và ghi draft `'followUp'`.
- [ ] `DoctorRecordReviewSignScreen` chạy trọn vẹn `#summary` → `#sign` (PIN 4 số + `doctorSignAdapter.signAndCloseRecord`) → `#done` và khóa/báo lỗi đúng khi offline hoặc `1009`/`1010`.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor-clinical/DoctorPhotosScreen.test.tsx __tests__/features/doctor-clinical/DoctorFollowUpScreen.test.tsx __tests__/features/doctor-clinical/DoctorRecordReviewSignScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Đối chiếu layout với `#photos`, `photoSheet`, `#followup`, `#summary`, `#sign`, `#done` trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.

## 7. Điểm mở đầu cho `combo-feature`

- Chốt tại `grilling`: (1) xử lý camera/thư viện ảnh trong Jest & khi thiết bị thiếu native image picker module (fallback chọn URI/mock picker an toàn), (2) ngưỡng tối thiểu cho phép bấm `Tiếp tục ký` tại `#summary` khi có nhóm không bắt buộc (ví dụ `CIndU` ở `CAP` hoặc chưa có ảnh tổn thương) còn trống.
- Đọc `src/features/doctor-clinical/adapters/doctorSignAdapter.ts` và `src/features/media/services/imageValidator.ts` trước khi thiết kế test cases.
