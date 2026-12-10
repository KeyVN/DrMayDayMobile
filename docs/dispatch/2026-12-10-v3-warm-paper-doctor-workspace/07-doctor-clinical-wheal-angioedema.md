---
id: '07'
title: 'Bệnh án chuyên sâu CSU/CIndU — Sẩn phù & Phù mạch'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/doctor-wheal-angio-v3
blocked_by:
  - ./01-v3-design-system-foundation.md
  - ./02-clinical-v3-contracts-repositories-adapters.md
  - ./06-doctor-pre-exam-source-patient-strip-record-hub.md
blocks:
  - ./12-doctor-v3-navigation-integration-regression.md
files_owned:
  - src/features/doctor-clinical/screens/DoctorWhealScreen.tsx
  - src/features/doctor-clinical/screens/DoctorAngioedemaScreen.tsx
  - __tests__/features/doctor-clinical/DoctorWhealScreen.test.tsx
  - __tests__/features/doctor-clinical/DoctorAngioedemaScreen.test.tsx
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
  - src/features/doctor/api/doctorCaseDetailRepository.ts
  - src/features/uas7/api/uas7Repository.ts
  - src/features/lesion/api/lesionRepository.ts
---

# 07: Bệnh án chuyên sâu CSU/CIndU — Sẩn phù & Phù mạch

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** Wave 3 chạy song song với `./08-doctor-clinical-history-physical-exam.md`, `./09-doctor-clinical-labs-cindu-tests.md`, `./10-doctor-clinical-diagnosis-treatment.md`, `./11-doctor-clinical-photos-followup-sign.md` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/doctor-wheal-angio-v3` tách từ `integration/v3-warm-paper-doctor-workspace` (chỉ chạy sau khi Wave 1–2 đã merge).
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Không sửa Navigator, `routeTypes.ts`, repository, adapter, hay component dùng chung Wave 2 (`PatientStrip`, `ClinicalStepNavBar`).
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `07` trong [00-INDEX.md](./00-INDEX.md) **trên `integration/v3-warm-paper-doctor-workspace` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện hai màn hình khám chuyên sâu Sẩn phù (`DoctorWhealScreen` `#wheal`) và Phù mạch (`DoctorAngioedemaScreen` `#angio`) bám sát chuẩn Warm Paper & Ink V3, nối dữ liệu thật vào `examRepository` (`ChronicExamFindings` / `AcuteExamFindings` / `LesionDetail`) và tổng hợp chỉ số hoạt động bệnh (`UAS7`, `ISS7`, `HSS7`, `AAS7`, `AECT`).
- **Yêu cầu gốc từ backlog:** Triển khai bệnh án chuyên sâu CSU/CIndU cho phần Sẩn phù (`#wheal`) và Phù mạch (`#angio`), nối API thật `DrMayDayBackend` và giữ khả năng rẽ nhánh theo phân loại `CAP` / `MAN`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** [06](./06-doctor-pre-exam-source-patient-strip-record-hub.md) đã cung cấp `PatientStrip`, `ClinicalStepNavBar` và `DoctorClinicalRecordHubScreen` (có nút mở nhanh `DoctorWheal` và `DoctorAngioedema`), nhưng hai màn hình đích chưa được triển khai.
- **Mục tiêu (To-Be):**
  1. **`DoctorWhealScreen` (`#wheal`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorWheal"`) ở chế độ chỉ đọc; mọi điều hướng sang bước khác truyền nguyên vẹn `DoctorClinicalRouteParams` (`{ medicalRecordId, patientId, examId, assignedDoctorId, labRequestId }`).
     - **Hoàn cảnh xuất hiện:** `SegmentedControl` 3 lựa chọn (`Tự phát` / `Kích thích` / `Cả hai`) ánh xạ sang `spontaneous_urticaria_predominant`, `inducible_urticaria_predominant`, `equivalent_urticaria_pattern`; dải multi-select `FilterChip` cho yếu tố kích thích (`Cọ xát`, `Lạnh`, `Nóng`, `Áp lực`, `Vận động`) và yếu tố làm nặng (`NSAIDs`, `Stress`, `Nóng`, `Rượu` → `wheal_exacerbating_factors`).
     - **Đặc điểm tổn thương:** `SegmentedControl` `Hiện tại có sẩn phù?` (`currently_has_wheals`); ô nhập mô tả khi không dùng thuốc kèm `SourceBadge` `BN nhập` prefill từ câu trả lời bệnh nhân & ô nhập khi có dùng thuốc; chọn `wheal_characteristic_id` tải từ `getWhealCharacteristics` và tạo/cập nhật chi tiết tổn thương qua `addLesionDetailsBulk` / `updateLesionDetail`.
     - **Hoạt động bệnh:** 4 `MetricTile` (`UAS7`, `ISS7`, `HSS7`, `Ảnh`) đọc từ `getUas7History`, `listLesionEpisodes` và `getDoctorCaseDetail`.
     - **Rẽ nhánh `MAN` vs `CAP`:** hồ sơ `MAN` gọi `upsertChronicExamFindings`; hồ sơ `CAP` gọi `upsertAcuteExamFindings` (`has_wheals`, `has_wheal_photos`, `skin_symptoms`).
     - **Autosave & Điều hướng:** lưu khóa `'wheal'` (`{ triggers, wheal_exacerbating_factors, ... }`) qua `clinicalDraftStore.saveDraftSection(medicalRecordId, 'wheal', data, { syncState })` để `DoctorPreExamSummaryScreen` đọc được; CTA `Tiếp: Phù mạch` điều hướng tới `DoctorAngioedema` (hoặc `DoctorHistory` nếu là `CAP` / chỉ sẩn phù).
  2. **`DoctorAngioedemaScreen` (`#angio`):**
     - Gắn `PatientStrip` và `ClinicalStepNavBar` (`currentStep="DoctorAngioedema"`).
     - **Hiện tại & vị trí:** `currently_has_angioedema`, `angioedema_during_episode`, `angioedema_within_last_week`; multi-select `FilterChip` vị trí (`Môi` / `lip_swelling`, `Mi mắt` / `eyelid_swelling`, `Lưỡi` / `tongue_swelling`, `Thanh quản` / `laryngeal_swelling`, `Tay` / `hand_swelling`, `Chân` / `foot_swelling`, `Sinh dục` / `genital_swelling`, `Vùng mặt khác` / `other_facial_swelling`, `Khác` / `swelling_at_other_sites` + `other_swelling_site_details`); Bên tổn thương (`angioedema_side`: `Một bên` / `Hai bên`).
     - **Cảnh báo cấp cứu đường thở:** Hiển thị `AlertBox` tone `danger` ngay khi người dùng chọn `Lưỡi` hoặc `Thanh quản`.
     - **Tần suất, mức độ & liên quan sẩn phù:** `angioedema_episode_count`, `severe_angioedema_hospitalization_count`, `angioedema_duration_without_medication`, `angioedema_duration_with_medication`, `onset_order_relative_to_wheals` (`Sẩn phù` / `Phù mạch` / `Cùng lúc`), `occurrence_interval` (giờ).
     - **Thang điểm `AAS7` & `AECT`:** Nhập/lưu `aas7_score` vào `upsertChronicExamFindings` và điểm `AECT` (0..16) qua `promsLocalAdapter.getScores` / `saveScores`.
     - **Autosave & Điều hướng:** lưu khóa `'angioedema'` qua `clinicalDraftStore.saveDraftSection(medicalRecordId, 'angioedema', data, { syncState })`; CTA `Tiếp: Bệnh sử & tiền sử` điều hướng tới `DoctorHistory`.
- **Edge cases & Xử lý lỗi:**
  - Offline (ADR-0004): khi `isOfflineReadOnlyMode()`, chặn lời gọi API ghi từ `examRepository` / `clinicalCatalogRepository`, nhưng vẫn lưu bản nháp `syncState: 'local_draft'` vào `clinicalDraftStore` kèm `OfflineBanner` để bác sĩ không mất dữ liệu đang nhập.
  - Quyền hồ sơ: chặn ghi và khóa form chỉ đọc nếu hồ sơ `completed` hoặc `assignedDoctorId` khác bác sĩ hiện tại (hiển thị cảnh báo lỗi `1009` / `1010`).
  - Lỗi tải danh mục `getWhealCharacteristics` hoặc chưa có `examId`: cho phép hiển thị fallback an toàn / gợi ý tạo hoặc chọn exam từ `getExamsByRecord` trước khi lưu findings.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                            | Vai trò / Symbol chính                    | Quyền thao tác | Ghi chú                                                                       |
| :------------------------------------------------------------------- | :---------------------------------------- | :------------- | :---------------------------------------------------------------------------- |
| `src/features/doctor-clinical/screens/DoctorWhealScreen.tsx`         | `DoctorWhealScreen`                       | Tạo mới        | Khớp màn `#wheal`, dùng V3 primitives + `PatientStrip` + `ClinicalStepNavBar` |
| `src/features/doctor-clinical/screens/DoctorAngioedemaScreen.tsx`    | `DoctorAngioedemaScreen`                  | Tạo mới        | Khớp màn `#angio`, cảnh báo phù lưỡi/thanh quản + `AAS7`/`AECT`               |
| `__tests__/features/doctor-clinical/DoctorWhealScreen.test.tsx`      | Unit/Screen test `DoctorWhealScreen`      | Tạo mới        | Test prefill, multi-select, `CAP` vs `MAN`, offline draft & API save          |
| `__tests__/features/doctor-clinical/DoctorAngioedemaScreen.test.tsx` | Unit/Screen test `DoctorAngioedemaScreen` | Tạo mới        | Test vị trí phù, cảnh báo thanh quản, `AAS7`/`AECT`, guard quyền              |

- **State / Type / API / Event contract:** Tiêu thụ `DoctorClinicalRouteParams`, `ChronicExamFindings`, `AcuteExamFindings`, `LesionDetailItemInput` từ `doctorClinicalV3.contract.ts`; ghi draft key `'wheal'` và `'angioedema'` trong `clinicalDraftStore`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/0003-single-multi-role-app-and-core-stack.md`, `docs/adr/0004-mmkv-read-only-offline-cache.md`, `D:\DrMayDay\doctor_mobile_mockup_v3_final.html` (dòng 22–23).
- **Độ tươi ngữ cảnh:** Khảo sát ngày 2026-12-10; đối chiếu `git diff` sau khi Wave 1–2 (`01`, `02`, `06`) đã merge trên `integration/v3-warm-paper-doctor-workspace` trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-v3-design-system-foundation.md](./01-v3-design-system-foundation.md) — `ThemeTokens` V3 & `src/core/ui/index.ts`.
  - [./02-clinical-v3-contracts-repositories-adapters.md](./02-clinical-v3-contracts-repositories-adapters.md) — `doctorClinicalV3.contract.ts`, `routeTypes.ts`, `examRepository`, `clinicalCatalogRepository`, `clinicalDraftStore`, `promsLocalAdapter`.
  - [./06-doctor-pre-exam-source-patient-strip-record-hub.md](./06-doctor-pre-exam-source-patient-strip-record-hub.md) — `PatientStrip`, `ClinicalStepNavBar`, quy ước draft key `'wheal'` trong `DoctorPreExamSummaryScreen`.
- **Bàn giao cho `blocks`:** [./12-doctor-v3-navigation-integration-regression.md](./12-doctor-v3-navigation-integration-regression.md) — export `DoctorWhealScreen` và `DoctorAngioedemaScreen` để gắn vào `DoctorWorkspaceNavigator` và `ClinicalNavigator` tại Wave 4.
- **Lưu ý chồng lấn (Overlap):** `files_owned` chỉ nằm trong 2 file screen + 2 file test riêng; không sửa `PatientStrip.tsx`, `ClinicalStepNavBar.tsx`, hay bất kỳ file nào của `08`–`11`.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không triển khai các màn `#history`, `#exam`, `#labs`, `#cindu`, `#diagnosis`, `#treatment`, `#photos`, `#followup`, `#summary`, `#sign` (thuộc `./08`–`./11`).
- Không đăng ký screen vào `DoctorWorkspaceNavigator.tsx` hoặc `ClinicalNavigator.tsx` (thuộc `./12-doctor-v3-navigation-integration-regression.md`).

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `DoctorWhealScreen` lưu thành công `upsertChronicExamFindings` (`MAN`) / `upsertAcuteExamFindings` (`CAP`), `lesion-details`, hiển thị 4 `MetricTile` (`UAS7`, `ISS7`, `HSS7`, `Ảnh`) và ghi draft `'wheal'`.
- [ ] `DoctorAngioedemaScreen` bật cảnh báo đỏ khi chọn phù lưỡi/thanh quản, lưu đầy đủ vị trí/tần suất/`aas7_score` qua `examRepository`, lưu `AECT` qua `promsLocalAdapter` và ghi draft `'angioedema'`.
- [ ] Chế độ offline vẫn giữ bản nháp cục bộ (`local_draft`) mà không gọi API ghi; hồ sơ `completed` / khác bác sĩ bị khóa chỉ đọc.
- [ ] Toàn bộ test targeted, `npm run typecheck`, `npm run lint` và `npm run test:ci` pass 100%.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/doctor-clinical/DoctorWhealScreen.test.tsx __tests__/features/doctor-clinical/DoctorAngioedemaScreen.test.tsx

# Full verification của repo
npm run typecheck && npm run lint && npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Đối chiếu layout với `#wheal` và `#angio` trong `D:\DrMayDay\doctor_mobile_mockup_v3_final.html`.

## 7. Điểm mở đầu cho `combo-feature`

- Chốt tại `grilling`: (1) hành vi nút `Tiếp: Phù mạch` khi hồ sơ chỉ có sẩn phù hoặc thuộc nhánh `CAP` (hiển thị hay nhảy thẳng sang `DoctorHistory`), (2) quy ước chọn/tạo `LesionDetailItemInput` khi nhập nhanh ở `#wheal` so với tab ảnh tổn thương.
- Đọc `src/features/doctor-clinical/components/PatientStrip.tsx`, `ClinicalStepNavBar.tsx`, và `examRepository.ts` trước khi dựng seam test cho `DoctorWhealScreen.test.tsx` và `DoctorAngioedemaScreen.test.tsx`.
