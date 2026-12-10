---
id: '10'
title: 'Bệnh án chuyên sâu — Chẩn đoán xác định & Điều trị bậc thang'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/doctor-diagnosis-treatment-v3
blocked_by:
  - ./01-v3-design-system-foundation.md
  - ./02-clinical-v3-contracts-repositories-adapters.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/doctor-clinical/screens/DoctorDiagnosisScreen.tsx
  - src/features/doctor-clinical/screens/DoctorTreatmentScreen.tsx
  - src/features/doctor-clinical/components/DoctorDrugOrderSheet.tsx
  - src/features/doctor-clinical/components/DoctorStopMedicationSheet.tsx
  - __tests__/features/doctor-clinical/DoctorDiagnosisScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorTreatmentScreen.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/core/navigation/routeTypes.ts
  - src/contracts/doctorClinicalV3.contract.ts
  - src/features/doctor-clinical/components/PatientStrip.tsx
  - src/features/doctor-clinical/components/ClinicalStepNavBar.tsx
  - src/features/doctor-clinical/api/examRepository.ts
  - src/features/doctor-clinical/api/clinicalCatalogRepository.ts
  - src/features/doctor-clinical/adapters/clinicalDraftStore.ts
  - src/features/doctor-clinical/adapters/promsLocalAdapter.ts
  - src/features/clinical/api/clinicalRepository.ts
  - src/features/uas7/api/uas7Repository.ts
---

# 10: Bệnh án chuyên sâu — Chẩn đoán xác định & Điều trị bậc thang

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 3 chạy song song với `./07-doctor-clinical-wheal-angioedema.md`, `./08-doctor-clinical-history-physical-exam.md`, `./09-doctor-clinical-labs-cindu-tests.md`, `./11-doctor-clinical-photos-followup-sign.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/doctor-diagnosis-treatment-v3` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi Wave 1–2 đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa Navigator, `routeTypes.ts`, repository, adapter, hay `src/features/clinical/screens/PrescriptionScreen.tsx`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `10` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện màn hình Chẩn đoán xác định (`DoctorDiagnosisScreen` `#diagnosis`) kèm thẻ tóm tắt dữ liệu hỗ trợ quyết định và rẽ nhánh `MAN`/`CAP`, cùng màn hình Điều trị bậc thang (`DoctorTreatmentScreen` `#treatment`) với `DoctorDrugOrderSheet` (`drugSheet`) và `DoctorStopMedicationSheet` nối trực tiếp vào đơn thuốc & chỉ dẫn ngừng thuốc trên Backend.
- **Yêu cầu gốc từ backlog:** Hoàn thiện nhóm 7 Chẩn đoán xác định (`#diagnosis`) và nhóm 8 Điều trị bậc thang + Ngừng thuốc trước lần khám sau (`#treatment` + sheets), nối API thật `DrMayDayBackend` và xử lý fallback `local_draft` cho `stop-instructions`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `examRepository` đã có `upsertChronicDiagnosis` và `upsertAcuteDiagnosis`; `clinicalCatalogRepository` đã có `getLegacyPrescriptions`, `getStopMedicationInstructions`, `upsertStopMedicationInstructions` (kèm fallback `is_local_draft`); `clinicalRepository` đã có `getPrescriptions`, `createPrescription`, `getMedicines`. Hiện mới chỉ có `PrescriptionScreen` cũ trong `src/features/clinical/screens/`.
- **Mục tiêu (To-Be):**
  1. **`DoctorDiagnosisScreen` (`#diagnosis`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorDiagnosis"`) với `DoctorClinicalRouteParams`.
     - **Thẻ Tóm tắt dữ liệu hỗ trợ quyết định (`WarmCard` + `KeyValueRow`):** tổng hợp `UAS7 / UCT` (từ `getUas7History` & `promsLocalAdapter`), `ASST` & `Anti-TPO` (từ `getLabResults`), `CIndU` dương tính (từ `getStimulationTestSession`); kèm `AlertBox` tone `info`: _"Hệ thống chỉ tóm tắt dữ liệu. Chẩn đoán cuối cùng do bác sĩ xác nhận."_
     - **Nhánh `MAN`:** chọn `primary_diagnosis` từ `CHRONIC_PRIMARY_DIAGNOSES` (`CSU`, `CIndU`, `CSU + CIndU`, `Phu mach don thuan`), chọn `csu_subtype` từ `CSU_SUBTYPES` (`CSU Type I`, `CSU Type IIb`, `Chong lap Type I + Type IIb`, `Khong xac dinh` — bật khi chẩn đoán có CSU), multi-select 7 cờ `CINDU_FLAG_KEYS` + `other_inducible_urticaria_details` → gọi `upsertChronicDiagnosis`.
     - **Nhánh `CAP`:** chọn các cờ chẩn đoán cấp (`diagnosed_anaphylactic_shock`, `diagnosed_anaphylaxis`, `diagnosed_severe_acute_urticaria`, `diagnosed_common_acute_urticaria`, `hospitalized`), yếu tố khởi phát nghi ngờ (`suspected_trigger_group`, `suspected_trigger_this_episode`, `suspected_trigger_name`) và tiền sử phản ứng → gọi `upsertAcuteDiagnosis`.
     - **Autosave & Đồng bộ:** lưu draft key `'diagnosis'` khớp shape `Partial<ChronicDiagnosis>` (hoặc `AcuteDiagnosis`) qua `clinicalDraftStore.saveDraftSection(medicalRecordId, 'diagnosis', data, { syncState })` để `DoctorPreExamSummaryScreen` tự cập nhật badge chẩn đoán và `DoctorRecordReviewSignScreen` đọc lại; CTA `Tiếp: Điều trị` → `DoctorTreatment`.
  2. **`DoctorTreatmentScreen` (`#treatment`), `DoctorDrugOrderSheet` (`drugSheet`) & `DoctorStopMedicationSheet`:**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorTreatment"`).
     - **Bậc 1 (Kháng Histamine H1 thế hệ 2) & Điều trị khác:** hiển thị các đơn thuốc hiện tại đọc từ `clinicalRepository.getPrescriptions` và `clinicalCatalogRepository.getLegacyPrescriptions`; dải `FilterChip` phân nhóm (`Sinh học/đích`, `Ức chế miễn dịch`, `Corticosteroid`, `Khác`).
     - Nút `+ Thêm thuốc / điều trị` mở `DoctorDrugOrderSheet` (`BottomSheetModal`) có tìm kiếm thuốc autocomplete qua `clinicalRepository.getMedicines` + cho phép nhập tay liều/thời gian và lưu qua `clinicalRepository.createPrescription`; có nút phụ mở màn kê đơn truyền thống (`ClinicalFlow` → `Prescription`).
     - **Ngừng thuốc trước lần khám sau?:** `SegmentedControl` (`Không` / `Có`), hiển thị danh sách chỉ dẫn đọc từ `getStopMedicationInstructions`; nút `+ Thêm thuốc cần ngừng` mở `DoctorStopMedicationSheet` (`BottomSheetModal` nhập `thuoc_can_ngung`, `ngung_tu_ngay`, `thoi_gian_ngung_ngay`, `muc_dich` từ `STOP_MEDICATION_PURPOSES` + `muc_dich_khac_ghi_ro`) → gọi `upsertStopMedicationInstructions`. Khi kết quả trả về `is_local_draft: true`, hiển thị `AlertBox` cảnh báo đã lưu nháp cục bộ.
     - Lưu draft key `'treatment'` vào `clinicalDraftStore`; CTA `Tiếp: Ảnh tổn thương` → `DoctorPhotos`.
- **Edge cases & Xử lý lỗi:**
  - Offline (ADR-0004): chặn gọi `upsertChronicDiagnosis` / `upsertAcuteDiagnosis` / `createPrescription` và giữ bản nháp `local_draft` vào `clinicalDraftStore` kèm `OfflineBanner`; riêng `stop-instructions` xử lý sạch thông báo fallback khi server/mạng lỗi tạm thời.
  - Khi chưa có `don_thuoc_id` (chưa kê đơn trước đó) nhưng bác sĩ cần ghi chỉ dẫn ngừng thuốc đang dùng trước khám: nhắc tạo/chọn đơn hoặc lưu vào `clinicalDraftStore` kèm cảnh báo rõ ràng thay vì gửi ID rỗng.
  - Khóa chỉnh sửa khi hồ sơ `completed` hoặc thuộc bác sĩ khác (`1009` / `1010`).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                               | Vai trò / Symbol chính                  | Quyền thao tác | Ghi chú                                                                 |
| :---------------------------------------------------------------------- | :-------------------------------------- | :------------- | :---------------------------------------------------------------------- |
| `src/features/doctor-clinical/screens/DoctorDiagnosisScreen.tsx`        | `DoctorDiagnosisScreen`                 | Tạo mới        | Khớp `#diagnosis`, bảng tóm tắt hỗ trợ + nhánh `MAN`/`CAP`              |
| `src/features/doctor-clinical/screens/DoctorTreatmentScreen.tsx`        | `DoctorTreatmentScreen`                 | Tạo mới        | Khớp `#treatment`, đơn thuốc bậc thang + ngừng thuốc                    |
| `src/features/doctor-clinical/components/DoctorDrugOrderSheet.tsx`      | `DoctorDrugOrderSheet`                  | Tạo mới        | `BottomSheetModal` tìm `getMedicines` / nhập tay & `createPrescription` |
| `src/features/doctor-clinical/components/DoctorStopMedicationSheet.tsx` | `DoctorStopMedicationSheet`             | Tạo mới        | `BottomSheetModal` nhập chỉ dẫn ngừng thuốc trước test                  |
| `__tests__/features/doctor-clinical/DoctorDiagnosisScreen.test.tsx`     | Test `DoctorDiagnosisScreen`            | Tạo mới        | Test tóm tắt hỗ trợ, `MAN` CSU/CIndU, `CAP` acute, draft `'diagnosis'`  |
| `__tests__/features/doctor-clinical/DoctorTreatmentScreen.test.tsx`     | Test `DoctorTreatmentScreen` & 2 sheets | Tạo mới        | Test đơn thuốc, ngừng thuốc, `is_local_draft` fallback & guard          |

- **State / Type / API / Event contract:** Tiêu thụ `ChronicDiagnosis`, `AcuteDiagnosis`, `CHRONIC_PRIMARY_DIAGNOSES`, `CSU_SUBTYPES`, `CINDU_FLAG_KEYS`, `STOP_MEDICATION_PURPOSES`, `StopMedicationPlan` từ `doctorClinicalV3.contract.ts`; ghi draft keys `'diagnosis'` và `'treatment'`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (dòng 28–29, 38).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi Wave 1–2 (`01`, `02`, `06`) đã merge trên `integration/v3-warm-paper-doctor-workspace` trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — `ThemeTokens` V3 & `src/core/ui/index.ts`.
  - [./02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) — `examRepository`, `clinicalCatalogRepository`, `promsLocalAdapter`, `clinicalDraftStore`, `routeTypes.ts`.
  - [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) — `PatientStrip`, `ClinicalStepNavBar`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — export `DoctorDiagnosisScreen` và `DoctorTreatmentScreen` để gắn vào Navigator tại Wave 4.
- **Lưu ý chồng lấn (Overlap):** Chỉ sở hữu 4 file mới trong `doctor-clinical` + 2 file test; không sửa `PrescriptionScreen.tsx`, `clinicalRepository.ts`, hay `clinicalCatalogRepository.ts`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không triển khai `#wheal`, `#angio`, `#history`, `#exam`, `#labs`, `#cindu`, `#photos`, `#followup`, `#summary`, `#sign` (thuộc `./07`–`./09`, `./11`).
- Không sửa `src/features/clinical/screens/PrescriptionScreen.tsx` hoặc `ClinicalNavigator.tsx`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorDiagnosisScreen` hiển thị thẻ tóm tắt dữ liệu hỗ trợ quyết định, lưu `upsertChronicDiagnosis` (`MAN`) và `upsertAcuteDiagnosis` (`CAP`), đồng bộ draft key `'diagnosis'`.
- [ ] `DoctorTreatmentScreen` & 2 sheets thêm được thuốc qua `createPrescription` và lưu chỉ dẫn ngừng thuốc qua `upsertStopMedicationInstructions` (hiển thị badge nháp cục bộ khi `is_local_draft: true`).
- [ ] Offline giữ `local_draft` an toàn; hồ sơ `completed` / khác bác sĩ bị khóa chỉ đọc.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor-clinical/DoctorDiagnosisScreen.test.tsx __tests__/features/doctor-clinical/DoctorTreatmentScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Đối chiếu layout với `#diagnosis`, `#treatment`, `drugSheet` trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.

## 7. Điểm mở đầu cho `combo-feature`

- Chốt tại `grilling`: (1) quy ước xử lý `stop-instructions` khi bệnh nhân chưa có `don_thuoc_id` trên Backend (tạo đơn nháp hoặc lưu ở `clinicalDraftStore` kèm cảnh báo), (2) hành vi tự động ẩn/khóa `csu_subtype` khi bác sĩ chọn `CIndU` đơn thuần hoặc `Phù mạch đơn thuần`.
- Đọc `src/features/clinical/api/clinicalRepository.ts` và `src/features/doctor-clinical/api/clinicalCatalogRepository.ts` để thống nhất query keys và cache invalidation.
