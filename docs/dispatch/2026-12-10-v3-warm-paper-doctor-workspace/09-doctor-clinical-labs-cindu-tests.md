---
id: '09'
title: 'Bệnh án chuyên sâu — Cận lâm sàng & Test kích thích CIndU'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/doctor-labs-cindu-v3
blocked_by:
  - ./01-v3-design-system-foundation.md
  - ./02-clinical-v3-contracts-repositories-adapters.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/doctor-clinical/screens/DoctorLabsScreen.tsx
  - src/features/doctor-clinical/components/DoctorLabEntrySheet.tsx
  - src/features/doctor-clinical/screens/DoctorCinduTestScreen.tsx
  - src/features/doctor-clinical/components/DoctorStimulationTestSheet.tsx
  - __tests__/features/doctor-clinical/DoctorLabsScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorCinduTestScreen.test.tsx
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
  - src/features/doctor-clinical/adapters/hisSourceAdapter.ts
  - src/features/doctor-clinical/adapters/promsLocalAdapter.ts
  - src/features/clinical/api/clinicalRepository.ts
---

# 09: Bệnh án chuyên sâu — Cận lâm sàng & Test kích thích CIndU

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 3 chạy song song với `./07-doctor-clinical-wheal-angioedema.md`, `./08-doctor-clinical-history-physical-exam.md`, `./10-doctor-clinical-diagnosis-treatment.md`, `./11-doctor-clinical-photos-followup-sign.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/doctor-labs-cindu-v3` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi Wave 1–2 đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa Navigator, `routeTypes.ts`, repository, adapter, hay `src/features/clinical/screens/*`.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `09` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xây dựng màn hình Cận lâm sàng (`DoctorLabsScreen` `#labs` + `DoctorLabEntrySheet` `labSheet`) phân tách minh bạch kết quả từ HIS với xét nghiệm đặc hiệu bác sĩ nhập, và màn hình Test kích thích CIndU (`DoctorCinduTestScreen` `#cindu` + `DoctorStimulationTestSheet` `testSheet`) gắn cùng bộ 4 thang điểm PROMS (`UCT`, `AECT`, `DLQI`, `CU-Q2oL`).
- **Yêu cầu gốc từ backlog:** Hoàn thiện nhóm 5 Cận lâm sàng (`#labs` + `labSheet`) và nhóm 6 Test kích thích CIndU (`#cindu` + `testSheet` theo nguyên tắc chỉ hiện test cần thiết thay vì dàn cả 7), nối API thật trên `DrMayDayBackend` và adapter PROMS cục bộ.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `clinicalCatalogRepository` đã có đầy đủ `getLabResults`, `upsertLabResults`, `getTestTypes`, `getStimulationTestSession`, `upsertStimulationTestSession`, `createStimulationTestResults`, `updateStimulationTestResult`, `deleteStimulationTestResult`, và `promsLocalAdapter` đã có CRUD cho 4 thang điểm PROMS, nhưng chưa có màn hình chuyên sâu V3.
- **Mục tiêu (To-Be):**
  1. **`DoctorLabsScreen` (`#labs`) & `DoctorLabEntrySheet` (`labSheet`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorLabs"`) với `DoctorClinicalRouteParams`.
     - **Khối Kết quả từ HIS (`SourceBadge` `HIS`):** đọc từ `getLabResults` (và bổ trợ xem yêu cầu từ `clinicalRepository.getLabRequests` nếu cần) để hiển thị `WBC`, `EOS` (`eo`), `CRP`, `TSH`, `Anti-TPO` (nhấn màu cảnh báo khi tăng), `IgE toàn phần`, `FT3`/`FT4`, `Máu lắng 1h/2h`, `Siêu âm tuyến giáp`; với `CAP` hiển thị thêm `LYM`, `NEU`, `PLT`, `Tryptase cấp/nền`, `NLR`, `PLR`.
     - **Khối Xét nghiệm đặc hiệu (`StatusBadge` `BS nhập`):** hiển thị `ASST` (`test_huyet_thanh_tu_than` + `asst_duong_kinh_mm`), `BAT` (`bat_ket_qua`), `IgE kháng TPO` (`ige_khang_tpo_ket_qua`), `IgE kháng IL-24` (`ige_khang_il24_ket_qua`), `ANA Hep2` (`ana_hep2`), `xet_nghiem_khac`/`can_lam_sang_khac_ghi_chu`.
     - Nút `+ Thêm kết quả bác sĩ nhập` mở `DoctorLabEntrySheet` (`BottomSheetModal`) gọi `upsertLabResults` (validate `record_id`, `phien_kham_id`, phân biệt rõ trong UI trường định lượng `Anti-TPO` và định tính `IgE kháng TPO`). Có nút phụ mở luồng chỉ định XN truyền thống qua `ClinicalFlow` → `LabRequest`.
     - Lưu draft key `'labs'`; CTA `Tiếp: Test CIndU` điều hướng tới `DoctorCinduTest` (với `MAN`) hoặc `Tiếp: Chẩn đoán` điều hướng thẳng `DoctorDiagnosis` (với `CAP`).
  2. **`DoctorCinduTestScreen` (`#cindu`) & `DoctorStimulationTestSheet` (`testSheet`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorCinduTest"`). Nếu mở trên hồ sơ `CAP`, hiển thị `AlertBox` info giải thích test CIndU chỉ áp dụng cho mạn tính kèm nút chuyển thẳng `DoctorDiagnosis`.
     - **Điều kiện ngừng thuốc trước test:** nhập `antihistamine_discontinued` + `antihistamine_discontinuation_days`, `corticosteroid_discontinued` + `corticosteroid_discontinuation_days` → `upsertStimulationTestSession`.
     - **Danh sách test đã thực hiện:** đọc từ `getStimulationTestSession` (chỉ render các test đã chọn, không dàn cả 7), mỗi dòng hiển thị phương pháp, ngưỡng, kết quả (`Dương tính`/`Âm tính`), NRS và hỗ trợ sửa/xóa qua `updateStimulationTestResult` / `deleteStimulationTestResult`.
     - **Thêm test kích thích:** nút `+ Thêm test kích thích` mở `DoctorStimulationTestSheet` (`BottomSheetModal`) nạp danh mục 7 nhóm test từ `getTestTypes()` (Da vẽ nổi, Lạnh, Cholinergic, Nóng, Áp lực chậm, Ánh sáng, Nước), nhập `result` (`Duong tinh`/`Am tinh`), `numeric_threshold`/`text_threshold` + `unit`, và điểm NRS (`itch_nrs_score`, `pain_nrs_score`, `burning_nrs_score` từ 0–10) → `createStimulationTestResults`.
     - **Khối Kiểm soát & Chất lượng sống (PROMS):** hiển thị 4 `MetricTile` (`UCT` 0–16, `AECT` 0–16, `DLQI` 0–30, `CU-Q2oL` 0–100) kèm chế độ chỉnh sửa lưu qua `promsLocalAdapter.saveScores` (hiển thị lỗi tiếng Việt từ `PROMS_SCORE_BOUNDS` khi vượt ngưỡng).
     - Lưu draft key `'cindu'`; CTA `Tiếp: Chẩn đoán` → `DoctorDiagnosis`.
- **Edge cases & Xử lý lỗi:**
  - Offline (ADR-0004): khi `isOfflineReadOnlyMode()`, cho phép xem kết quả đã cache/PROMS cục bộ và lưu bản nháp `local_draft` vào `clinicalDraftStore`, chặn gọi `upsertLabResults` / `createStimulationTestResults` kèm `OfflineBanner`.
  - Thiếu `examId` (`phien_kham_id`): truy vấn `getExamsByRecord` để lấy `exam_id` hiện hoạt hoặc nhắc bác sĩ tạo phiên khám trước khi gửi CLS/Stimulation.
  - Khóa chỉnh sửa khi hồ sơ `completed` hoặc thuộc bác sĩ khác (`1009` / `1010`).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                | Vai trò / Symbol chính               | Quyền thao tác | Ghi chú                                                              |
| :----------------------------------------------------------------------- | :----------------------------------- | :------------- | :------------------------------------------------------------------- |
| `src/features/doctor-clinical/screens/DoctorLabsScreen.tsx`              | `DoctorLabsScreen`                   | Tạo mới        | Khớp màn `#labs`, tách HIS vs BS nhập, hỗ trợ `CAP` & `MAN`          |
| `src/features/doctor-clinical/components/DoctorLabEntrySheet.tsx`        | `DoctorLabEntrySheet`                | Tạo mới        | `BottomSheetModal` nhập ASST, BAT, IgE anti-TPO, IgE anti-IL-24, ANA |
| `src/features/doctor-clinical/screens/DoctorCinduTestScreen.tsx`         | `DoctorCinduTestScreen`              | Tạo mới        | Khớp màn `#cindu`, ngừng thuốc, test đã chọn & 4 PROMS tiles         |
| `src/features/doctor-clinical/components/DoctorStimulationTestSheet.tsx` | `DoctorStimulationTestSheet`         | Tạo mới        | `BottomSheetModal` chọn 7 test từ `getTestTypes()` & nhập ngưỡng/NRS |
| `__tests__/features/doctor-clinical/DoctorLabsScreen.test.tsx`           | Test `DoctorLabsScreen` & sheet      | Tạo mới        | Test render HIS vs BS nhập, `CAP`/`MAN` fields, `upsertLabResults`   |
| `__tests__/features/doctor-clinical/DoctorCinduTestScreen.test.tsx`      | Test `DoctorCinduTestScreen` & sheet | Tạo mới        | Test session ngừng thuốc, CRUD kết quả test, validate biên PROMS     |

- **State / Type / API / Event contract:** Tiêu thụ `LabResultRecord`, `UpsertLabResultsPayload`, `TestTypeItem`, `StimulationTestSessionDetail`, `PROMS_SCORE_BOUNDS` từ `doctorClinicalV3.contract.ts`; ghi draft keys `'labs'` và `'cindu'`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (dòng 26–27, 37, 40).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi Wave 1–2 (`01`, `02`, `06`) đã merge trên `integration/v3-warm-paper-doctor-workspace` trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — `ThemeTokens` V3 & `src/core/ui/index.ts`.
  - [./02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) — `clinicalCatalogRepository`, `hisSourceAdapter`, `promsLocalAdapter`, `clinicalDraftStore`, `routeTypes.ts`.
  - [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) — `PatientStrip`, `ClinicalStepNavBar`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — export `DoctorLabsScreen` và `DoctorCinduTestScreen` để gắn vào Navigator tại Wave 4.
- **Lưu ý chồng lấn (Overlap):** Chỉ sở hữu 4 file mới trong `doctor-clinical` + 2 file test; không sửa `LabRequestScreen.tsx` / `LabResultEntryScreen.tsx` hay `clinicalCatalogRepository.ts`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không triển khai `#wheal`, `#angio`, `#history`, `#exam`, `#diagnosis`, `#treatment`, `#photos`, `#followup`, `#summary`, `#sign` (thuộc `./07`, `./08`, `./10`, `./11`).
- Không sửa `src/features/clinical/screens/*` hoặc `ClinicalNavigator.tsx`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorLabsScreen` phân tách rõ kết quả `HIS` và `BS nhập`, cập nhật được kết quả qua `DoctorLabEntrySheet` → `upsertLabResults`, và ghi draft `'labs'`.
- [ ] `DoctorCinduTestScreen` lưu được điều kiện ngừng thuốc (`upsertStimulationTestSession`), thêm/sửa/xóa test từ danh mục `getTestTypes()`, lưu/validate 4 điểm PROMS qua `promsLocalAdapter`, và ghi draft `'cindu'`.
- [ ] Hồ sơ `CAP` ẩn/bỏ qua luồng `CIndU` khi điều hướng tiếp từ `DoctorLabsScreen`.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor-clinical/DoctorLabsScreen.test.tsx __tests__/features/doctor-clinical/DoctorCinduTestScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Đối chiếu layout với `#labs`, `labSheet`, `#cindu`, `testSheet` trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.

## 7. Điểm mở đầu cho `combo-feature`

- Chốt tại `grilling`: (1) cách hiển thị song song `Anti-TPO` định lượng (`anti_tpo` từ HIS) và `IgE kháng TPO` định tính (`ige_khang_tpo_ket_qua` BS nhập) theo Open Question trên `#labs`, (2) ngưỡng đơn vị mặc định khi chọn từng loại trong 7 test kích thích của `DoctorStimulationTestSheet`.
- Đọc `src/features/doctor-clinical/api/clinicalCatalogRepository.ts` và `adapters/promsLocalAdapter.ts` trước khi viết form validation và unit test.
