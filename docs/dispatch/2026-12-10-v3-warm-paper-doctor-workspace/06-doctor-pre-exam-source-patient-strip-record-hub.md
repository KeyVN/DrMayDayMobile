---
id: '06'
title: 'Doctor Pre-Exam Summary, Nguồn dữ liệu, PatientStrip & Hub Bệnh án'
type: task-brief
wave: 2
size: M
status: done
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/doctor-pre-exam-record-hub
blocked_by:
  - ./01-v3-design-system-foundation.md
  - ./02-clinical-v3-contracts-repositories-adapters.md
blocks:
  - ./07-doctor-clinical-wheal-angioedema.md
  - ./08-doctor-clinical-history-physical-exam.md
  - ./09-doctor-clinical-labs-cindu-tests.md
  - ./10-doctor-clinical-diagnosis-treatment.md
  - ./11-doctor-clinical-photos-followup-sign.md
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/doctor-clinical/components/PatientStrip.tsx
  - src/features/doctor-clinical/components/ClinicalStepNavBar.tsx
  - src/features/doctor-clinical/screens/DoctorPreExamSummaryScreen.tsx
  - src/features/doctor-clinical/screens/DoctorDataSourceScreen.tsx
  - src/features/doctor-clinical/screens/DoctorClinicalRecordHubScreen.tsx
  - src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx
  - __tests__/features/doctor-clinical/DoctorPreExamSummaryScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorClinicalRecordHubScreen.test.tsx
  - __tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx
files_additive_hub: []
files_readonly:
  - GLOSSARY.md
  - docs/adr/0003-single-multi-role-app-and-core-stack.md
  - docs/adr/0004-mmkv-read-only-offline-cache.md
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/core/navigation/routeTypes.ts
  - src/contracts/doctorClinicalV3.contract.ts
  - src/features/doctor/api/doctorCaseDetailRepository.ts
  - src/features/doctor-clinical/api/examRepository.ts
  - src/features/doctor-clinical/api/clinicalCatalogRepository.ts
  - src/features/doctor-clinical/adapters/clinicalDraftStore.ts
  - src/features/doctor-clinical/adapters/promsLocalAdapter.ts
  - src/features/doctor-clinical/adapters/hisSourceAdapter.ts
---

# 06: Doctor Pre-Exam Summary, Nguồn dữ liệu, PatientStrip & Hub Bệnh án

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 2 chạy song song với `./03-patient-v3-warm-paper-alignment.md`, `./04-shared-auth-profile-notifications-v3.md`, `./05-doctor-home-patients-schedule-v3.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/doctor-pre-exam-record-hub` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi `./01-v3-design-system-foundation.md` và `./02-clinical-v3-contracts-repositories-adapters.md` đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa `DoctorPendingQueueScreen.tsx`, navigator, hay repository.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `06` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Tạo 2 component khung dùng chung cho toàn bộ Wave 3 (`PatientStrip` và `ClinicalStepNavBar`), 3 màn hình lõi của luồng khám Bác sĩ V3 (`DoctorPreExamSummaryScreen` `#patient`, `DoctorDataSourceScreen` `#source`, `DoctorClinicalRecordHubScreen` `#record`), đồng thời nâng cấp giao diện `DoctorCaseDetailScreen` sang Warm Paper & Ink V3 và nối sang Hub Bệnh án V3 mà không làm mất tính năng Dynamic Form / UAS7 / Lesion / ClinicalFlow hiện tại.
- **Yêu cầu gốc từ backlog:** Xây dựng Tóm tắt trước khám + cảnh báo dị ứng (`#patient`), bảng nguồn dữ liệu (`#source`), thanh `PatientStrip` và Hub Bệnh án (`#record`), nối API thật `DrMayDayBackend` và giữ khả năng mở luồng bệnh án cũ.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** `DoctorCaseDetailScreen` hiện gom chung Tóm tắt + Chart UAS7 + Gallery Lesion + `DynamicFormWizard` + nút đóng bệnh án trong 1 màn dài; chưa có màn Tóm tắt trước khám kèm cảnh báo dị ứng nổi bật (`#patient`), chưa có màn minh bạch nguồn dữ liệu (`#source`), chưa có `PatientStrip` autosave hay Hub 9 nhóm chuyên sâu CSU/CIndU (`#record`).
- **Mục tiêu (To-Be):**
  1. **`PatientStrip.tsx` & `ClinicalStepNavBar.tsx`:**
     - `PatientStrip`: `AvatarBadge` Teal + tên BN + mã/tuổi/giới (hoặc số lần tái khám) + badge trạng thái autosave từ `clinicalDraftStore` (`✓ Đã lưu HH:mm` màu xanh lá hoặc `⚠ Nháp cục bộ` màu vàng khi offline).
     - `ClinicalStepNavBar`: thanh cuộn ngang các bước bệnh án (`Tổng quan`, `Sẩn phù`, `Phù mạch`, `Bệnh sử`, `Khám`, `CLS`, `Test CIndU`, `Chẩn đoán`, `Điều trị`, `Ảnh`, `Hẹn & Ký`) đánh dấu bước đang mở / đã xong.
  2. **`DoctorPreExamSummaryScreen` (`#patient`):**
     - Banner cảnh báo đỏ nổi bật (`AlertBox` red) nếu bệnh nhân có tiền sử dị ứng/phản vệ (đọc từ `allergyContext` / `selfHistory` / câu trả lời bệnh nhân).
     - Thẻ hồ sơ lần khám (`Tái khám #N`, ngày giờ, bác sĩ phụ trách, badge `CSU + CIndU` / `CAP` / `MAN`).
     - Lưới 4 chỉ số (`MetricTile` 2x2 nền `#F3F0EA`): `UAS7`, `UCT` (từ `promsLocalAdapter`), `Phù mạch`, `Tuân thủ`.
     - Thẻ `Tóm tắt trước khám` (khởi phát, biểu hiện, yếu tố gợi ý, số ảnh BN gửi).
     - 2 nút CTA: `Dữ liệu đã khai` (→ `DoctorDataSource`) và `Mở bệnh án` (→ `DoctorClinicalRecordHub`).
     - Khối `Tiến độ bệnh án` (`X/9 nhóm` cho `MAN` hoặc checklist rút gọn cho `CAP`).
  3. **`DoctorDataSourceScreen` (`#source`):**
     - Hiển thị 3 thẻ provenance dùng `SourceBadge` (`HIS`, `BN nhập`, `Hệ thống`) qua `hisSourceAdapter`, nêu rõ phần nào đã có dữ liệu thật vs phần nào chưa liên kết HIS, kèm `AlertBox` nguyên tắc UX prefill.
  4. **`DoctorClinicalRecordHubScreen` (`#record`):**
     - Gắn `PatientStrip` ở đầu màn hình.
     - Thẻ tóm tắt mã hồ sơ & phân loại (`CAP` / `MAN` hoặc `CSU + CIndU`).
     - **Nhóm 1 (Lưu trữ):** `SegmentedControl` `Lưu huyết thanh (Có / Không)` nối `PUT /api/v1/exams/{exam_id}`.
     - **Nhóm 2 (Định hướng căn nguyên):** Số tuần khởi phát (`FormField` prefill `BN nhập`, nối `PUT /api/v1/medical-records/{id}`), `Biểu hiện` (`Chỉ sẩn phù / Chỉ phù mạch / Cả hai`, nối `PUT /api/v1/chronic-diagnosis`), kèm 2 nút mở nhanh `Đặc điểm sẩn phù` (`DoctorWheal`) & `Đặc điểm phù mạch` (`DoctorAngioedema`).
     - **Nhóm 3–9 Checklist:** Chạm vào từng dòng điều hướng tới màn Wave 3 tương ứng (`DoctorHistory`, `DoctorPhysicalExam`, `DoctorLabs`, `DoctorCinduTest`, `DoctorDiagnosis`, `DoctorTreatment`, `DoctorPhotos`, `DoctorFollowUp`); tự động ẩn/điều chỉnh các mục chỉ dành cho `MAN` khi hồ sơ là `CAP`, đồng thời có nút phụ mở `Phiếu khai báo Dynamic Form` (`DoctorCaseDetail`) để bảo toàn 100% tương thích template cũ.
  5. **`DoctorCaseDetailScreen`:** Cập nhật visual sang Warm Paper & Ink V3 và thêm nút `Mở không gian bệnh án V3`, **giữ nguyên toàn bộ `testID` và hành vi hiện có** (`doctor-case-summary-card`, `doctor-case-uas7-chart`, `doctor-case-lesion-gallery`, `doctor-case-history-item-*`, `doctor-case-open-lab-button`, `doctor-case-open-rx-button`, `doctor-case-instructions-input`, `doctor-case-complete-button`, guard `1009` / `1010`).
- **Edge cases & Xử lý lỗi:**
  - Khi hồ sơ đang ở trạng thái `pending` (chưa claim), nhắc bác sĩ hoặc hỗ trợ nhận ca (`claimDoctorMedicalRecord`) trước khi cho phép ghi các mục lâm sàng; khi `assigned_doctor_id !== currentDoctorId` hoặc `status === 'completed'`, khóa chỉnh sửa và hiển thị cảnh báo `1009`/`1010`.
  - Khi hồ sơ chưa có `MedicalVisit`/`Exam` nào, tự tạo hoặc lấy `exam_id` đầu tiên qua `examRepository` trước khi lưu Nhóm 1.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                   | Vai trò / Symbol chính              | Quyền thao tác | Ghi chú                                                        |
| :-------------------------------------------------------------------------- | :---------------------------------- | :------------- | :------------------------------------------------------------- |
| `src/features/doctor-clinical/components/PatientStrip.tsx`                  | `PatientStrip`                      | Tạo mới        | Thanh tóm tắt BN + badge autosave dùng chung cho Wave 3        |
| `src/features/doctor-clinical/components/ClinicalStepNavBar.tsx`            | `ClinicalStepNavBar`                | Tạo mới        | Thanh điều hướng nhanh các bước bệnh án cho Wave 3             |
| `src/features/doctor-clinical/screens/DoctorPreExamSummaryScreen.tsx`       | `DoctorPreExamSummaryScreen`        | Tạo mới        | Khớp màn `#patient` trong mockup V3                            |
| `src/features/doctor-clinical/screens/DoctorDataSourceScreen.tsx`           | `DoctorDataSourceScreen`            | Tạo mới        | Khớp màn `#source` trong mockup V3                             |
| `src/features/doctor-clinical/screens/DoctorClinicalRecordHubScreen.tsx`    | `DoctorClinicalRecordHubScreen`     | Tạo mới        | Khớp màn `#record` trong mockup V3 (Nhóm 1, 2 & danh mục 3–9)  |
| `src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx`              | `DoctorCaseDetailScreen`            | Sửa            | Làm mới giao diện V3 + nút mở `#record`, giữ 100% `testID` cũ  |
| `__tests__/features/doctor-clinical/DoctorPreExamSummaryScreen.test.tsx`    | Test màn `#patient` & `#source`     | Tạo mới        | Kiểm tra cảnh báo dị ứng, 4 stat tiles, chuyển màn hình        |
| `__tests__/features/doctor-clinical/DoctorClinicalRecordHubScreen.test.tsx` | Test màn `#record` & `PatientStrip` | Tạo mới        | Kiểm tra Nhóm 1/2 API save, `CAP` vs `MAN`, autosave indicator |
| `__tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx`           | Test `DoctorCaseDetailScreen`       | Sửa (nếu cần)  | Đảm bảo toàn bộ assertion cũ pass                              |

- **State / Type / API / Event contract:** Xuất `PatientStrip` và `ClinicalStepNavBar` với props ổn định để toàn bộ Wave 3 ([07](./07-doctor-clinical-wheal-angioedema.md), [08](./08-doctor-clinical-history-physical-exam.md), [09](./09-doctor-clinical-labs-cindu-tests.md), [10](./10-doctor-clinical-diagnosis-treatment.md), [11](./11-doctor-clinical-photos-followup-sign.md)) import trực tiếp.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (`#patient`, `#source`, `#record`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi `./01-v3-design-system-foundation.md` và `./02-clinical-v3-contracts-repositories-adapters.md` merge trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — `ThemeTokens` V3 & `src/core/ui/index.ts`.
  - [./02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) — `examRepository`, `clinicalDraftStore`, `promsLocalAdapter`, `hisSourceAdapter`, `routeTypes.ts`.
- **Bàn giao cho `blocks`:**
  - [./07-doctor-clinical-wheal-angioedema.md](./07-doctor-clinical-wheal-angioedema.md), [./08-doctor-clinical-history-physical-exam.md](./08-doctor-clinical-history-physical-exam.md), [./09-doctor-clinical-labs-cindu-tests.md](./09-doctor-clinical-labs-cindu-tests.md), [./10-doctor-clinical-diagnosis-treatment.md](./10-doctor-clinical-diagnosis-treatment.md), [./11-doctor-clinical-photos-followup-sign.md](./11-doctor-clinical-photos-followup-sign.md), [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — bàn giao `PatientStrip`, `ClinicalStepNavBar` và luồng mở từ `#patient` → `#record`.
- **Lưu ý chồng lấn (Overlap):** Không sửa `DoctorPendingQueueScreen.tsx` (thuộc [05](./05-doctor-home-patients-schedule-v3.md)) và không sửa Navigator (thuộc Wave 4).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không triển khai các màn hình chi tiết Nhóm 3–9 (`#wheal`, `#angio`, `#history`, `#exam`, `#labs`, `#cindu`, `#diagnosis`, `#treatment`, `#photos`, `#followup`, `#summary`, `#sign`, `#done`) — thuộc Wave 3 (`07`–`11`).
- Không sửa `DoctorWorkspaceNavigator.tsx` hoặc `doctorFlow.test.tsx` (thuộc Wave 4).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorPreExamSummaryScreen` hiển thị cảnh báo dị ứng đỏ, 4 chỉ số, tóm tắt trước khám và tiến độ nhóm bệnh án.
- [ ] `DoctorDataSourceScreen` phân tách rõ 3 nguồn (`HIS`, `BN nhập`, `Hệ thống`).
- [ ] `DoctorClinicalRecordHubScreen` gắn `PatientStrip`, lưu được Nhóm 1 (lưu huyết thanh) & Nhóm 2 (tuần khởi phát + biểu hiện) qua repository thật, hỗ trợ rẽ nhánh `CAP`/`MAN`.
- [ ] `DoctorCaseDetailScreen` giữ nguyên toàn bộ chức năng & `testID` cũ.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor-clinical/ __tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Đối chiếu layout với `#patient`, `#source`, `#record` trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.

## 7. Điểm mở đầu cho `combo-feature`

- Đọc `src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx`, `__tests__/features/doctor/cases/DoctorCaseDetailScreen.test.tsx`, và các dòng 19–21 của `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.
- Thiết kế prop interface của `PatientStrip` và `ClinicalStepNavBar` thật gọn, rõ ràng để 5 màn Wave 3 tái sử dụng không cần sửa lại.
