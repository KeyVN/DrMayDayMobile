---
id: '09'
title: 'Mapping prefill Bước 3 sang B.3/B.4/B.7 & Nối trọn luồng sàng lọc Bệnh nhân'
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-adjust
supporting_skill: none
suggested_branch: feat/p2-w3-prefill-flow-wiring
blocked_by:
  - ./01-section-visibility-and-chronic-b-template.md
  - ./02-screening-contract-and-allergy-triggers.md
  - ./03-acute-branch-guidance-screen.md
  - ./04-chronic-subgroup-guidance-screen.md
  - ./05-photo-comparison-screening.md
  - ./06-risk-warning-nearest-branches.md
blocks:
  - ./10-ship-patient-screening-phase2.md
files_owned:
  - src/features/patient-screening/mappers/screeningPrefillMapper.ts
  - src/features/patient-screening/screens/AllergyTriggerScreeningScreen.tsx
  - src/features/medical-record/screens/ClassifyStartScreen.tsx
  - src/features/medical-record/screens/CreateMedicalRecordScreen.tsx
  - __tests__/features/patient-screening/screeningPrefillMapper.test.ts
  - __tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx
  - __tests__/features/medical-record/PatientRecordScreens.test.tsx
  - __tests__/integration/patientFlow.test.tsx
files_additive_hub: []
files_readonly:
  - src/contracts/patientScreening.contract.ts
  - src/features/patient-screening/storage/screeningDraftStore.ts
  - src/features/dynamic-form/templates/chronicBTemplateFallback.ts
  - src/features/dynamic-form/components/DynamicFormWizard.tsx
  - src/features/dynamic-form/storage/formDraftStore.ts
  - src/features/patient-screening/screens/PhotoComparisonScreeningScreen.tsx
  - src/features/patient-screening/screens/RiskWarningScreeningScreen.tsx
  - src/features/patient-screening/screens/AcuteGuidanceScreen.tsx
  - src/features/patient-screening/screens/ChronicSubgroupGuidanceScreen.tsx
  - src/core/navigation/routeTypes.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
---

# 09: Mapping prefill Bước 3 sang B.3/B.4/B.7 & Nối trọn luồng sàng lọc Bệnh nhân

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-adjust`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `08` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w3-prefill-flow-wiring` tách từ `feat/sync-team-api-170`** _(sau khi Wave 1–2 đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned`. Tuyệt đối **KHÔNG** sửa `DynamicFormWizard.tsx`, `template.contract.ts` hay `templateRepository.ts` (thuộc `#08`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `09` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xây dựng pure mapper `screeningPrefillMapper.ts` truyền dữ liệu từ Bước 3 sàng lọc sang các mục `B.3`/`B.4`/`B.7` của Dynamic Form (không làm mất bản nháp MMKV người dùng đã sửa), và nối khép kín luồng điều hướng phía Bệnh nhân: `ClassifyStart` → `PhotoComparisonScreening` → `AllergyTriggerScreening` → `RiskWarningScreening` → `AcuteGuidance` / `ChronicSubgroupGuidance` → `CreateMedicalRecord`, đồng thời cập nhật đồng bộ toàn bộ test màn hình và integration test `patientFlow.test.tsx`.
- **Yêu cầu gốc từ backlog (Mục 7 — Slide p6 → B.3/B.4/B.7):** Câu trả lời và ảnh chụp ở Bước 3 (ảnh tổn thương, 4 nhóm dị nguyên, tiền sử phản vệ, bệnh nền) được điền sẵn sang `B.3`, `B.4`, `B.7` để bệnh nhân không phải nhập lại; bảo toàn tuyệt đối luồng phía Bác sĩ (`DoctorCreateMedicalRecord`).

## 2. Hiện trạng & Hành vi mục tiêu

| Khía cạnh                                                        | Hiện trạng (As-Is)                                                                                   | Mục tiêu (To-Be)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| :--------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Điều hướng từ `ClassifyStartScreen.tsx`                          | Sau `classifyMutation.onSuccess`, điều hướng thẳng sang `CreateMedicalRecord` (`{ templateId }`).    | Xác định `branchType: 'acute' \| 'chronic'` từ kết quả phân loại (`template_id` / `template_name`, ví dụ chứa `acute` / `cap` → `'acute'`, mặc định `'chronic'`), lưu `patchScreeningDraft(userId, { templateId, branchType })` (nếu có `userId`), và điều hướng sang `PhotoComparisonScreening` với `{ templateId, branchType }`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Điều hướng từ `AllergyTriggerScreeningScreen.tsx`                | Nút "Tiếp tục" đang điều hướng tạm sang `CreateMedicalRecord` (dòng 183).                            | Đổi nút "Tiếp tục" sang điều hướng `RiskWarningScreening` với `{ templateId, branchType }` để khép kín chuỗi Bước 3 (`PhotoComparisonScreening` → `AllergyTriggerScreening` → `RiskWarningScreening` → `AcuteGuidance` / `ChronicSubgroupGuidance` → `CreateMedicalRecord`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Prefill mapper (`screeningPrefillMapper.ts`)                     | Chưa có.                                                                                             | Xuất `buildScreeningPrefillAnswers(session: PatientScreeningSession \| null, template: Template): ScreeningPrefillResult` (trả về `{ answers: Record<string, DynamicFormAnswerValue>, prefilledQuestionIds: string[], summaryLabels: string[] }`) và `mergePrefillWithDraft(prefillAnswers, draftAnswers)` (trộn 2 tầng: **`draftAnswers` người dùng đã sửa trong MMKV luôn thắng `prefillAnswers`**!). Map chính xác theo `CHRONIC_B_QUESTION_IDS` (chỉ điền các `question_id` thực sự tồn tại trong `template.sections`): ảnh mới Bước 3 → `b3WhealPhoto` / `b4AngioedemaPhoto` (`attachments`), 4 nhóm dị nguyên (thức ăn/thuốc) → `b7DrugFoodAllergy` + `b7DrugFoodAllergyDetail`, tiền sử phản vệ → `b7AnaphylaxisHistory`, bệnh cơ địa (`asthma`, `allergic_rhinitis`, `atopic_dermatitis`) → `b7AtopicDiseases`.                                                                                                              |
| `CreateMedicalRecordScreen.tsx`                                  | Đọc `initialDraft` từ `loadFormDraft(userId, selectedTemplateId)` và truyền vào `DynamicFormWizard`. | Đọc thêm `screeningSession = loadScreeningDraft(userId)`. Khi có `template`, tính `prefill = buildScreeningPrefillAnswers(screeningSession, template)` và trộn `mergedDraft = mergePrefillWithDraft(prefill.answers, initialDraft?.answers)` để truyền vào prop `initialDraft` sẵn có của `DynamicFormWizard` (**không sửa `DynamicFormWizard.tsx`**). Hiển thị `AlertBox` (`tone="info"`) trong `headerContent` khi `prefill.prefilledQuestionIds.length > 0` ("Đã điền sẵn N mục từ Bước 3 — chỉ cần kiểm tra hoặc sửa nếu cần"). Đồng thời truyền `onRedAlertTrigger={() => navigation.navigate('RedAlertScreening', { returnTo: 'ClassifyStart' })}` cho `DynamicFormWizard`. **Quy tắc dọn draft:** Chỉ gọi `clearScreeningDraft(userId)` bên trong `createMutation.onSuccess` (khi nộp chính thức hoặc tạo bản nháp server thành công đã lưu trọn bộ câu trả lời), TUYỆT ĐỐI không xóa khi người dùng rời màn hình giữa chừng. |
| Tests (`PatientRecordScreens.test.tsx` & `patientFlow.test.tsx`) | Đang assert `ClassifyStart` gọi `navigate('CreateMedicalRecord', ...)`.                              | Cập nhật test `ClassifyStartScreen`, `AllergyTriggerScreeningScreen` và `patientFlow.test.tsx` theo luồng mới; bổ sung test chứng minh prefill được trộn vào `CreateMedicalRecordScreen`, **MMKV `initialDraft` luôn thắng `prefillAnswers`**, và `clearScreeningDraft` chỉ chạy khi nộp thành công.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

- **Edge cases & Xử lý lỗi:**
  - `template` từ server có các `question_id` khác với `CHRONIC_B_QUESTION_IDS` (ví dụ template mẫu 3 phần của server hiện tại) → `buildScreeningPrefillAnswers` chỉ map những `question_id` thực sự tồn tại trong `template.sections` (trả về `{ answers: {}, prefilledQuestionIds: [], summaryLabels: [] }` an toàn, không bơm rác vào form).
  - Bệnh nhân chưa đi qua Bước 3 (`loadScreeningDraft(userId)` trả `null`) → `CreateMedicalRecordScreen` hoạt động y hệt trước đây, không hiển thị banner prefill.
  - Bệnh nhân đã sửa câu `b7AnaphylaxisHistory` trong form (được auto-save vào MMKV `formDraftStore`), rời màn hình rồi quay lại → `mergePrefillWithDraft` giữ nguyên giá trị bệnh nhân đã sửa, không bị `prefillAnswers` ghi đè.
  - Luồng `DoctorCreateMedicalRecordScreen` dùng màn hình khác hoàn toàn → không bị ảnh hưởng 100%.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                     | Vai trò / Symbol chính                                                                                                   | Quyền thao tác | Ghi chú                                                                                                                           |
| :---------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| `src/features/patient-screening/mappers/screeningPrefillMapper.ts`            | `buildScreeningPrefillAnswers()`, `mergePrefillWithDraft()`, `resolveBranchTypeFromTemplate()`, `ScreeningPrefillResult` | Tạo mới        | Pure mapper & ưu tiên trộn `draft > prefill`                                                                                      |
| `src/features/patient-screening/screens/AllergyTriggerScreeningScreen.tsx`    | `AllergyTriggerScreeningScreen`                                                                                          | Sửa            | Đổi nút Tiếp tục điều hướng sang `RiskWarningScreening`                                                                           |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx`                 | `ClassifyStartScreen`                                                                                                    | Sửa            | Nối sau phân loại sang `PhotoComparisonScreening` kèm `{ templateId, branchType }`                                                |
| `src/features/medical-record/screens/CreateMedicalRecordScreen.tsx`           | `CreateMedicalRecordScreen`                                                                                              | Sửa            | Trộn prefill với MMKV `initialDraft`, banner `AlertBox`, `clearScreeningDraft` chỉ khi submit thành công, nối `onRedAlertTrigger` |
| `__tests__/features/patient-screening/screeningPrefillMapper.test.ts`         | Unit tests mapping B.3/B.4/B.7 & ưu tiên trộn `initialDraft > prefill`                                                   | Tạo mới        | Test đủ trường hợp có/không khớp question ID, ưu tiên draft                                                                       |
| `__tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx` | Cập nhật assert điều hướng sang `RiskWarningScreening`                                                                   | Sửa            | Giữ xanh toàn bộ test cũ của `#02`                                                                                                |
| `__tests__/features/medical-record/PatientRecordScreens.test.tsx`             | Cập nhật assert `ClassifyStart` + thêm test prefill & `clearScreeningDraft`                                              | Sửa            | Xác nhận không xóa screening draft khi rời màn giữa chừng                                                                         |
| `__tests__/integration/patientFlow.test.tsx`                                  | Cập nhật luồng E2E từ `ClassifyStart` sang `PhotoComparisonScreening`                                                    | Sửa            | Đảm bảo integration test toàn repo xanh 100%                                                                                      |
| `src/features/dynamic-form/components/DynamicFormWizard.tsx`                  | Component Wizard                                                                                                         | Chỉ đọc        | Tuyệt đối không sửa ở `#09`                                                                                                       |
| `src/features/dynamic-form/templates/chronicBTemplateFallback.ts`             | `CHRONIC_B_QUESTION_IDS`                                                                                                 | Chỉ đọc        | Nguồn ID chuẩn cho B.3/B.4/B.7                                                                                                    |

- **State / Type / API / Event contract:**
  - `mergePrefillWithDraft(prefill, draft)` bảo đảm bất biến: mọi key có mặt trong `draft` luôn được giữ nguyên, chỉ bổ sung các key từ `prefill` chưa có trong `draft`.
  - Không thay đổi bất kỳ route param nào trong `routeTypes.ts`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (MMKV mã hóa), Warm Paper & Ink V3 (`StyleSheet.create`, không thêm inline styles mới).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-21` trực tiếp sau khi Wave 1–2 merge (`6fdb1a1`); đối chiếu `git diff` nếu có cập nhật mới trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:**
  - [./01-section-visibility-and-chronic-b-template.md](./01-section-visibility-and-chronic-b-template.md) — `CHRONIC_B_QUESTION_IDS` & `onRedAlertTrigger`.
  - [./03-acute-branch-guidance-screen.md](./03-acute-branch-guidance-screen.md) & [./04-chronic-subgroup-guidance-screen.md](./04-chronic-subgroup-guidance-screen.md) — các route đích `AcuteGuidance`, `ChronicSubgroupGuidance`.
  - [./05-photo-comparison-screening.md](./05-photo-comparison-screening.md) & [./06-risk-warning-nearest-branches.md](./06-risk-warning-nearest-branches.md) — các route `PhotoComparisonScreening`, `RiskWarningScreening` và dữ liệu lưu trong `screeningDraftStore`.
- **Bàn giao cho `blocks`:** [./10-ship-patient-screening-phase2.md](./10-ship-patient-screening-phase2.md) — chốt review & regression gate Wave 4.
- **Lưu ý chồng lấn (Overlap):** `files_owned` tách biệt 100% khỏi [08-acute-organ-3tier-wizard-a1-a9.md](./08-acute-organ-3tier-wizard-a1-a9.md) trong Wave 3.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `DynamicFormWizard.tsx`, `QuestionItem.tsx`, `template.contract.ts` hay `templateRepository.ts` (thuộc [08-acute-organ-3tier-wizard-a1-a9.md](./08-acute-organ-3tier-wizard-a1-a9.md)).
- Không sửa `DoctorCreateMedicalRecordScreen.tsx` hay các màn hình phía Bác sĩ.
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] Luồng Bệnh nhân nối liền mạch: `ClassifyStart` → `PhotoComparisonScreening` → `AllergyTriggerScreening` → `RiskWarningScreening` → `AcuteGuidance` / `ChronicSubgroupGuidance` → `CreateMedicalRecord`.
- [ ] `screeningPrefillMapper.ts` map đúng dữ liệu Bước 3 sang các câu tồn tại trong template (`B.3` ảnh, `B.4` ảnh, `B.7` dị ứng, phản vệ, bệnh nền) và bỏ qua an toàn các câu không có trong template.
- [ ] Có unit test xác nhận rõ thứ tự ưu tiên trộn: câu trả lời bệnh nhân đã sửa trong MMKV `initialDraft` luôn thắng `prefillAnswers` (không bị ghi đè khi quay lại).
- [ ] `clearScreeningDraft()` chỉ được gọi khi `createMutation.onSuccess` (nộp chính thức hoặc lưu bản nháp server thành công), không bị xóa khi người dùng rời màn hình giữa chừng.
- [ ] Không thêm inline styles mới (`npx eslint` đạt `0` errors và không tăng warning `no-inline-styles`); toàn bộ test (`PatientRecordScreens`, `AllergyTriggerScreeningScreen`, `screeningPrefillMapper`, `patientFlow.test.tsx`) và cổng toàn repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/ __tests__/features/medical-record/PatientRecordScreens.test.tsx __tests__/integration/patientFlow.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci -- --coverage
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test tích hợp toàn luồng từ `ClassifyStart` qua Bước 3 vào `CreateMedicalRecordScreen` xác nhận banner prefill xuất hiện đúng số mục đã điền sẵn và tự lưu nháp MMKV vẫn hoạt động.

## 7. Điểm mở đầu cho `combo-adjust`

- Các test dự kiến đổi có chủ đích: `__tests__/features/medical-record/PatientRecordScreens.test.tsx` (dòng ~158), `__tests__/integration/patientFlow.test.tsx` (dòng ~281) và `__tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx` (đích điều hướng `CreateMedicalRecord` → `RiskWarningScreening`).
- Kiểm tra kỹ cách `CreateMedicalRecordScreen` tính `key` cho `DynamicFormWizard` (`${template.id}:${userId}:${draftResetKey}`) để đảm bảo khi `mergedInitialDraft` sẵn sàng từ MMKV đồng bộ, Wizard nhận đúng giá trị ngay lúc mount mà không gây remount thừa.
