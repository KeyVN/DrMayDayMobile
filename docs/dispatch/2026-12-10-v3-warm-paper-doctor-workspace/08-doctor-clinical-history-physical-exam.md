---
id: '08'
title: 'Bệnh án chuyên sâu — Bệnh sử, Tiền sử & Khám thực thể'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/doctor-history-exam-v3
blocked_by:
  - ./01-v3-design-system-foundation.md
  - ./02-clinical-v3-contracts-repositories-adapters.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/doctor-clinical/screens/DoctorHistoryScreen.tsx
  - src/features/doctor-clinical/components/DoctorDrugHistorySheet.tsx
  - src/features/doctor-clinical/screens/DoctorPhysicalExamScreen.tsx
  - __tests__/features/doctor-clinical/DoctorHistoryScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorPhysicalExamScreen.test.tsx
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
  - src/features/doctor-clinical/adapters/clinicalDraftStore.ts
  - src/features/doctor/api/doctorCaseDetailRepository.ts
---

# 08: Bệnh án chuyên sâu — Bệnh sử, Tiền sử & Khám thực thể

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 3 chạy song song với `./07-doctor-clinical-wheal-angioedema.md`, `./09-doctor-clinical-labs-cindu-tests.md`, `./10-doctor-clinical-diagnosis-treatment.md`, `./11-doctor-clinical-photos-followup-sign.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/doctor-history-exam-v3` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi Wave 1–2 đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa Navigator, `routeTypes.ts`, repository, adapter, hay component dùng chung Wave 2 (`PatientStrip`, `ClinicalStepNavBar`).
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `08` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Triển khai màn hình Bệnh sử & Tiền sử (`DoctorHistoryScreen` `#history` cùng bottom sheet `DoctorDrugHistorySheet` cho thuốc đã dùng trước khám) và màn hình Khám thực thể (`DoctorPhysicalExamScreen` `#exam` gồm dấu hiệu sinh tồn, khám da & cơ quan khác), đồng bộ đầy đủ với `examRepository` và `clinicalDraftStore`.
- **Yêu cầu gốc từ backlog:** Hoàn thiện nhóm 3.1–3.4 Bệnh sử/Tiền sử (`#history` + `drugHistorySheet`) và nhóm 4 Khám thực thể (`#exam`) theo mockup V3, nối API thật trên `DrMayDayBackend` và bọc thuốc tiền sử qua `clinicalDraftStore`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `clinicalDraftStore` đã có sẵn CRUD `priorMedications` và `examRepository` đã có đủ `upsertPreviousEpisodes`, `upsertSelfHistory`, `upsertAllergyContext`, `upsertInfectionStatus`, `updateMedicalRecordAdministrative`, `addVitalSigns`, `getVitalSigns`, `updateExam`, `upsertChronicExamFindings`, `upsertAcuteExamFindings`, nhưng chưa có UI màn hình `#history` và `#exam`.
- **Mục tiêu (To-Be):**
  1. **`DoctorHistoryScreen` (`#history`) & `DoctorDrugHistorySheet` (`drugHistorySheet`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorHistory"`) với `DoctorClinicalRouteParams`.
     - **3.1 Các đợt bệnh trước:** `had_similar_previous_episodes` (`Có` / `Không` / `Không rõ`), `age_at_onset`, `previous_episode_count`, `episode_course` (`Từng đợt` / `Liên tục`), `previous_hospitalization` (`Có` / `Không`) kèm `hospitalization_count`, `previous_episode_course` → lưu qua `upsertPreviousEpisodes`.
     - **3.2 Điều trị trước đó:** công tắc `treated_before_first_visit` lưu qua `updateMedicalRecordAdministrative`, danh sách thuốc đã dùng trước khám đọc/thêm/sửa/xóa qua `clinicalDraftStore.{getPriorMedications,addPriorMedication,updatePriorMedication,removePriorMedication}` thông qua `DoctorDrugHistorySheet` (`BottomSheetModal` gồm Tên thuốc, Liều/thời gian, Ghi chú đáp ứng).
     - **3.3 Tiền sử bản thân & Bối cảnh dị ứng/nhiễm trùng:** multi-select `FilterChip` (`Cơ địa`: `atopic_dermatitis` / `asthma` / `allergic_rhinitis`, `Tuyến giáp`: `thyroid_disease_history`, `Tự miễn`: `autoimmune_disease_history`, `Dị ứng`: `drug_allergy` / `food_allergy` / `other_allergen_allergy`, `Phản vệ`: `anaphylaxis_history`, `Viêm nhiễm mạn`: `chronic_infection_history`) kèm trường ghi rõ chi tiết → `upsertSelfHistory`; kèm khối mở rộng `upsertAllergyContext` & `upsertInfectionStatus` khi bác sĩ ghi nhận dị nguyên nghi ngờ hoặc dấu hiệu nhiễm trùng (nhất là ca `CAP`).
     - **3.4 Tiền sử gia đình:** `SegmentedControl` `family_history` (`Có` → `'Co'`, `Không` → `'Khong'`, `Không rõ` → `'Khong ro'`) + ô nhập gộp `family_history_details` (_Thành viên – bệnh lý – diễn biến_) → `updateMedicalRecordAdministrative`.
     - **Đồng bộ draft keys cho Wave 2:** ghi đồng bộ 3 khóa `'history'`, `'selfHistory'`, `'allergyContext'` vào `clinicalDraftStore.saveDraftSection` để `DoctorPreExamSummaryScreen` tự bật banner dị ứng/phản vệ đỏ và `DoctorClinicalRecordHubScreen` đánh dấu xong Nhóm 3; CTA `Tiếp: Khám thực thể` → `DoctorPhysicalExam`.
  2. **`DoctorPhysicalExamScreen` (`#exam`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorPhysicalExam"`).
     - **Dấu hiệu sinh tồn:** Mạch (`heart_rate` l/p), Nhiệt độ (`temperature` °C), HA tâm thu (`systolic_blood_pressure` mmHg), HA tâm trương (`diastolic_blood_pressure` mmHg), cùng phần mở rộng Nhịp thở (`respiratory_rate`), SpO2 (`oxygen_saturation`), Tri giác (`consciousness_level`) → `addVitalSigns` & hiển thị lịch sử lần đo từ `getVitalSigns`; cập nhật `has_fever` / `fever_temperature_c` qua `updateExam`. Hiện `AlertBox` cảnh báo khi chỉ số sinh tồn bất thường (sốt >= 38°C, tụt HA < 90/60, SpO2 < 94%).
     - **Khám da & cơ quan khác:** với `MAN` lưu `other_organ_abnormalities` + `other_organ_abnormality_details` + mô tả da qua `upsertChronicExamFindings`; với `CAP` lưu `skin_symptoms`, `respiratory_symptoms`, `cardiovascular_symptoms`, `gastrointestinal_symptoms`, `vomiting_count` và mức độ so với thường ngày (`*_vs_usual`) qua `upsertAcuteExamFindings`.
     - Lưu draft key `'physicalExam'` vào `clinicalDraftStore`; CTA `Tiếp: Cận lâm sàng` → `DoctorLabs`.
- **Edge cases & Xử lý lỗi:**
  - Offline (ADR-0004): khi `isOfflineReadOnlyMode()`, chặn gọi API ghi ở `examRepository`, nhưng vẫn cho phép lưu thuốc tiền sử + bản nháp `local_draft` vào `clinicalDraftStore` kèm `OfflineBanner`.
  - Validate trường số hợp lệ (tuổi khởi phát, số đợt, mạch, nhiệt độ, huyết áp, SpO2) và chặn sửa nếu hồ sơ `completed` / khác bác sĩ (`1009` / `1010`).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                              | Vai trò / Symbol chính             | Quyền thao tác | Ghi chú                                                                    |
| :--------------------------------------------------------------------- | :--------------------------------- | :------------- | :------------------------------------------------------------------------- |
| `src/features/doctor-clinical/screens/DoctorHistoryScreen.tsx`         | `DoctorHistoryScreen`              | Tạo mới        | Nhóm 3.1–3.4 + khối `allergyContext` / `infectionStatus`                   |
| `src/features/doctor-clinical/components/DoctorDrugHistorySheet.tsx`   | `DoctorDrugHistorySheet`           | Tạo mới        | `BottomSheetModal` thêm/sửa/xóa thuốc đã dùng trước khám                   |
| `src/features/doctor-clinical/screens/DoctorPhysicalExamScreen.tsx`    | `DoctorPhysicalExamScreen`         | Tạo mới        | Dấu hiệu sinh tồn + khám da/cơ quan (`CAP` & `MAN`)                        |
| `__tests__/features/doctor-clinical/DoctorHistoryScreen.test.tsx`      | Test `DoctorHistoryScreen` & sheet | Tạo mới        | Test 3.1–3.4, CRUD thuốc tiền sử, draft `'selfHistory'`/`'allergyContext'` |
| `__tests__/features/doctor-clinical/DoctorPhysicalExamScreen.test.tsx` | Test `DoctorPhysicalExamScreen`    | Tạo mới        | Test lưu sinh hiệu, cảnh báo chỉ số bất thường, rẽ nhánh `CAP`/`MAN`       |

- **State / Type / API / Event contract:** Tiêu thụ `SelfHistoryRecord`, `AllergyContextRecord`, `PreviousEpisodesRecord`, `InfectionStatusRecord`, `VitalSignsEntry`, `PriorMedicationEntry` từ `doctorClinicalV3.contract.ts`; ghi draft keys `'history'`, `'selfHistory'`, `'allergyContext'`, `'physicalExam'`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (dòng 24–25, 39).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi Wave 1–2 (`01`, `02`, `06`) đã merge trên `integration/v3-warm-paper-doctor-workspace` trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — `ThemeTokens` V3 & `src/core/ui/index.ts`.
  - [./02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) — `examRepository`, `clinicalDraftStore`, `routeTypes.ts`.
  - [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) — `PatientStrip`, `ClinicalStepNavBar`, quy ước đọc `'selfHistory'`/`'allergyContext'` ở `DoctorPreExamSummaryScreen`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — export `DoctorHistoryScreen` và `DoctorPhysicalExamScreen` để gắn vào Navigator tại Wave 4.
- **Lưu ý chồng lấn (Overlap):** `files_owned` cô lập hoàn toàn trong 3 file mới của `doctor-clinical` + 2 file test; không chạm file của `07`, `09`, `10`, `11`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không triển khai `#wheal`, `#angio`, `#labs`, `#cindu`, `#diagnosis`, `#treatment`, `#photos`, `#followup`, `#summary`, `#sign` (thuộc `./07`, `./09`–`./11`).
- Không sửa `clinicalDraftStore.ts`, `examRepository.ts`, hay các Navigator.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorHistoryScreen` & `DoctorDrugHistorySheet` lưu đủ 3.1–3.4 qua `examRepository`, quản lý CRUD `priorMedications` qua `clinicalDraftStore`, và ghi 3 draft keys (`history`, `selfHistory`, `allergyContext`).
- [ ] `DoctorPhysicalExamScreen` gửi `addVitalSigns`, đọc `getVitalSigns`, cảnh báo sinh hiệu bất thường, lưu khám da/cơ quan theo đúng `CAP`/`MAN` và ghi draft key `'physicalExam'`.
- [ ] Offline giữ `local_draft` an toàn; hồ sơ `completed` / khác bác sĩ bị khóa chỉnh sửa.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor-clinical/DoctorHistoryScreen.test.tsx __tests__/features/doctor-clinical/DoctorPhysicalExamScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Đối chiếu layout với `#history`, `drugHistorySheet`, `#exam` trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.

## 7. Điểm mở đầu cho `combo-feature`

- Chốt tại `grilling`: (1) tiền sử gia đình (3.4) chỉ giữ trường gộp `family_history_details` theo `MedicalRecordAdministrativeUpdatePayload` hay gợi ý mẫu nhập chuẩn hóa, (2) khi nhập cùng lúc `selfHistory` và `allergyContext` trên hồ sơ `MAN`, có thu gọn `allergyContext` vào accordion tùy chọn hay hiển thị mở sẵn như `CAP`.
- Đọc `src/features/doctor-clinical/adapters/clinicalDraftStore.ts` và `examRepository.ts` để giữ khớp 100% tên trường payload và validation.
