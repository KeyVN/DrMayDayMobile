---
id: '02'
title: 'Contract & MMKV mã hóa sàng lọc + Bước khai báo 4 nhóm dị nguyên, phản vệ & bệnh nền'
type: task-brief
wave: 1
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p2-w1-screening-allergy
blocked_by: []
blocks:
  - '05-photo-comparison-screening (planned)'
  - '06-risk-warning-nearest-branches (planned)'
  - '09-screening-prefill-and-flow-wiring (planned)'
files_owned:
  - src/contracts/patientScreening.contract.ts
  - src/features/patient-screening/storage/screeningDraftStore.ts
  - src/features/patient-screening/api/allergyContextMapper.ts
  - src/features/patient-screening/screens/AllergyTriggerScreeningScreen.tsx
  - __tests__/features/patient-screening/screeningDraftStore.test.ts
  - __tests__/features/patient-screening/allergyContextMapper.test.ts
  - __tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx
files_additive_hub:
  - src/core/navigation/routeTypes.ts
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
files_readonly:
  - src/core/storage/mmkvStorage.ts
  - src/features/dynamic-form/storage/formDraftStore.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/core/session/sessionStore.ts
  - GLOSSARY.md
---

# 02: Contract & MMKV mã hóa sàng lọc + Bước khai báo 4 nhóm dị nguyên, phản vệ & bệnh nền

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 1 chạy song song với `01`, `03`, `04` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w1-screening-allergy` tách từ `feat/sync-team-api-170`.**
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký route độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `02` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Tạo nền tảng contract (`patientScreening.contract.ts`) và bộ lưu nháp MMKV mã hóa (`screeningDraftStore.ts` trên `drmayday-medical-cache`) cho toàn bộ Bước 3 sàng lọc Bệnh nhân, đồng thời xây dựng hoàn chỉnh màn hình khai báo **4 nhóm dị nguyên, tiền sử tái phản ứng, tiền sử phản vệ & bệnh nền** (Slide p6 — 3.2) kèm mapper tương thích ngược với `PUT /api/v1/allergy-context`.
- **Yêu cầu gốc từ backlog (Mục 5 — Slide p6):** Khai báo 4 nhóm dị nguyên (Thức ăn, Thuốc, Côn trùng đốt/chích, Yếu tố khác — mỗi nhóm nhập tác nhân và thời gian từ lúc tiếp xúc/dùng), câu hỏi "Bạn đã từng phản ứng tương tự với yếu tố này chưa?" (`Có` / `Không` / `Không rõ`), tiền sử phản vệ / dị ứng (ghi rõ tác nhân), và danh sách bệnh nền (hen phế quản, COPD, viêm mũi dị ứng, tim mạch, ngất tái diễn, rối loạn tế bào mast, viêm da cơ địa).

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Phía Bệnh nhân chưa có module sàng lọc Bước 3; dữ liệu 4 nhóm dị nguyên/phản vệ/bệnh nền mới có phía Bác sĩ (`DoctorHistoryScreen`), chưa có màn hình tự khai thân thiện cho Bệnh nhân trước khi vào Dynamic Form. Server `http://160.191.46.107:8090` đã có `PUT /api/v1/allergy-context` (`UpsertAllergyContextRequest`) nhưng yêu cầu `record_id` (chỉ có sau khi tạo bệnh án).
- **Mục tiêu (To-Be):**
  - Định nghĩa đủ schema nền trong `src/contracts/patientScreening.contract.ts` cho toàn bộ Bước 3 để Wave 2–3 dùng lại mà không phải sửa lại contract:
    - `PhotoComparisonDraft` (cho `#05`: ảnh cũ tham chiếu, ảnh mới chụp `attachmentId`/`uri`, đánh giá so sánh `'better' | 'unchanged' | 'worsening_rapidly'`, `comparedAt`).
    - `AllergyTriggerGroupDraft` & `AllergyTriggersDraft` (4 nhóm: `food`, `medication`, `insect`, `other`; mỗi nhóm gồm `suspectedAgent`, `exposureDuration`, `previousSimilarReaction: 'yes' | 'no' | 'unknown'`; kèm `hasAnaphylaxisHistory: 'yes' | 'no' | 'unknown'`, `anaphylaxisTriggerDetail`, `comorbidities: ScreeningComorbidityKey[]`, `otherComorbidityDetail`).
    - `RiskAssessmentResult` & `RiskReason` (cho `#06`: `level: 'high' | 'standard'`, `recommendHospital: boolean`, `reasons: RiskReason[]`, `evaluatedAt`).
    - `PatientScreeningSession` (gồm `userId`, `branchType?: 'acute' | 'chronic'`, `templateId?: string`, `photoComparison?`, `allergyTriggers?`, `riskAssessment?`, `updatedAt`).
  - `screeningDraftStore.ts`: Lưu/đọc/cập nhật từng phần/xóa `PatientScreeningSession` trên **MMKV mã hóa `getMedicalMmkv()` (`drmayday-medical-cache`, ADR-0004)** — tuyệt đối không dùng `getPreferencesMmkv()` (`drmayday-preferences`). Do lưu trong `drmayday-medical-cache`, dữ liệu tự động được dọn sạch khi `clearMedicalCache()` chạy lúc đăng xuất; đồng thời xuất hàm `clearScreeningDraft(userId)` để dọn sau khi nộp bệnh án. Validate bằng Zod schema tương tự `formDraftStore.ts`.
  - `allergyContextMapper.ts`: Pure mapper chuyển `AllergyTriggersDraft` + `recordId` thành payload `UpsertAllergyContextRequest` chuẩn OpenAPI (`suspected_food`, `food_exposure_duration`, `previous_food_reaction`, `suspected_medication`, `suspected_insect`, `other_suspected_trigger`, ...) để sẵn sàng đồng bộ khi cần.
  - `AllergyTriggerScreeningScreen.tsx`: Giao diện chuẩn **Warm Paper & Ink V3** (`ScreenContainer`, `WarmCard`, `FormField`, `FilterChip`, `LargeButton`, `AlertBox`), sử dụng `StyleSheet.create` (không inline styles mới):
    - 4 thẻ nhóm dị nguyên (Thức ăn, Thuốc, Côn trùng đốt/chích, Yếu tố khác), cho phép bỏ trống nhóm không nghi ngờ.
    - Chọn "Đã từng phản ứng tương tự?" (`Có` / `Không` / `Không rõ`).
    - Khối Tiền sử phản vệ / dị ứng (khi chọn `Có` hiện ô ghi rõ tác nhân) & chọn nhiều Bệnh nền bằng chip dễ chạm (≥ 44px touch target).
    - Nút "Tiếp tục" lưu vào `screeningDraftStore` và gọi callback/điều hướng bước tiếp theo (hỗ trợ prop/route param `templateId`, `branchType`).
- **Edge cases & Xử lý lỗi:**
  - Người dùng không nghi ngờ yếu tố dị nguyên nào (để trống cả 4 nhóm) → vẫn cho phép tiếp tục (không bắt buộc nhập giả).
  - Chọn tiền sử phản vệ = `Có` nhưng chưa nhập tác nhân → hiển thị gợi ý nhẹ hoặc cho phép tiếp tục kèm lưu `anaphylaxisTriggerDetail: ''` (không chặn cứng nếu bệnh nhân không nhớ rõ tên tác nhân).
  - Dữ liệu MMKV bị corrupt hoặc sai `userId` → tự dọn key hỏng và trả về `null` an toàn (không crash).

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                     | Vai trò / Symbol chính                                                                                                       | Quyền thao tác | Ghi chú                                                          |
| :---------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- | :------------- | :--------------------------------------------------------------- |
| `src/contracts/patientScreening.contract.ts`                                  | `PatientScreeningSession`, `PhotoComparisonDraft`, `AllergyTriggersDraft`, `RiskAssessmentResult`, `SCREENING_COMORBIDITIES` | Tạo mới        | Schema nền cho `#02`, `#05`, `#06`, `#09`                        |
| `src/features/patient-screening/storage/screeningDraftStore.ts`               | `saveScreeningDraft()`, `patchScreeningDraft()`, `loadScreeningDraft()`, `clearScreeningDraft()`                             | Tạo mới        | Dùng `getMedicalMmkv()` (`drmayday-medical-cache`), Zod validate |
| `src/features/patient-screening/api/allergyContextMapper.ts`                  | `mapAllergyDraftToUpsertRequest()`                                                                                           | Tạo mới        | Tương thích ngược `PUT /api/v1/allergy-context`                  |
| `src/features/patient-screening/screens/AllergyTriggerScreeningScreen.tsx`    | `AllergyTriggerScreeningScreen`                                                                                              | Tạo mới        | Warm Paper & Ink V3, `StyleSheet.create`                         |
| `__tests__/features/patient-screening/screeningDraftStore.test.ts`            | Unit test MMKV mã hóa & dọn khi `clearMedicalCache()`                                                                        | Tạo mới        | Xác nhận không ghi vào `drmayday-preferences`                    |
| `__tests__/features/patient-screening/allergyContextMapper.test.ts`           | Unit test mapping 4 nhóm dị nguyên                                                                                           | Tạo mới        | Test cả đủ 4 nhóm và bỏ trống                                    |
| `__tests__/features/patient-screening/AllergyTriggerScreeningScreen.test.tsx` | Component test màn khai báo dị nguyên                                                                                        | Tạo mới        | Test nhập liệu, chọn chip bệnh nền, lưu draft                    |
| `src/core/navigation/routeTypes.ts`                                           | `PatientRecordStackParamList`                                                                                                | Additive hub   | Chỉ thêm route `AllergyTriggerScreening`                         |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx`           | `<Stack.Screen name="AllergyTriggerScreening" />`                                                                            | Additive hub   | Chỉ thêm 1 `<Stack.Screen>` độc lập                              |
| `src/core/storage/mmkvStorage.ts`                                             | `getMedicalMmkv()`, `clearMedicalCache()`                                                                                    | Chỉ đọc        | Tham chiếu ADR-0004                                              |
| `src/features/dynamic-form/storage/formDraftStore.ts`                         | Mẫu lưu draft MMKV + Zod                                                                                                     | Chỉ đọc        | Tham chiếu pattern chuẩn của repo                                |

- **State / Type / API / Event contract:**
  - `AllergyTriggerScreening` route params: `{ templateId?: string; branchType?: 'acute' | 'chronic' } | undefined`.
  - Key prefix MMKV: `'patient-screening-draft:' + userId` trong `getMedicalMmkv()`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (`drmayday-medical-cache` mã hóa, dọn khi logout), Warm Paper & Ink V3 (`src/core/theme/tokens.ts`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** Không có — sẵn sàng chạy ngay ở Wave 1.
- **Bàn giao cho `blocks`:**
  - `05-photo-comparison-screening (planned)` — sử dụng `PhotoComparisonDraft` & `patchScreeningDraft()`.
  - `06-risk-warning-nearest-branches (planned)` — sử dụng `PatientScreeningSession`, `RiskAssessmentResult`, `loadScreeningDraft()`, `patchScreeningDraft()`.
  - `09-screening-prefill-and-flow-wiring (planned)` — đọc `PatientScreeningSession` để prefill sang `B.3`/`B.4`/`B.7` và nối luồng.
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` và `PatientRecordNavigator.tsx` là `files_additive_hub` dùng chung với `03` và `04` trong Wave 1 — chỉ thêm dòng khai báo mới ở cuối danh sách `PatientRecordStackParamList` / `<Stack.Navigator>`, không chỉnh sửa các route hiện có.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không làm bước chụp & so sánh ảnh (thuộc `05-photo-comparison-screening (planned)`).
- Không làm rule engine đánh giá nguy cơ nhập viện & cơ sở y tế gần nhất (thuộc `06-risk-warning-nearest-branches (planned)`).
- Không sửa `ClassifyStartScreen.tsx` hay `CreateMedicalRecordScreen.tsx` để nối luồng (thuộc `09-screening-prefill-and-flow-wiring (planned)`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `patientScreening.contract.ts` có đủ type nền cho `#02`, `#05`, `#06`, `#09` (typecheck sạch).
- [ ] `screeningDraftStore.ts` lưu dữ liệu trên `getMedicalMmkv()` (`drmayday-medical-cache`), có test xác nhận `clearMedicalCache()` xóa sạch bản nháp và không ghi dữ liệu nhạy cảm vào `getPreferencesMmkv()`.
- [ ] `AllergyTriggerScreeningScreen` hiển thị đủ 4 nhóm dị nguyên, câu hỏi tái phản ứng, tiền sử phản vệ/dị ứng (kèm ô chi tiết khi chọn Có) và 7 bệnh nền theo Slide p6.
- [ ] Giao diện đúng chuẩn Warm Paper & Ink V3, sử dụng `StyleSheet.create`, không phát sinh lỗi hay warning ESLint `no-inline-styles`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra trên test render luồng nhập 4 nhóm dị nguyên + bật phản vệ = Có + chọn 2 bệnh nền → bấm Tiếp tục → xác nhận draft được lưu đúng trong MMKV mã hóa.

## 7. Điểm mở đầu cho `combo-feature`

- 2 điểm cần chốt nhanh trong `grilling`: (a) Khi bấm "Tiếp tục" trên `AllergyTriggerScreeningScreen` ở Wave 1 (trước khi `#06` và `#09` tồn tại), hành vi điều hướng tạm thời là gọi `navigation.goBack()` hay điều hướng sang `CreateMedicalRecord` nếu có `templateId`? (Khuyến nghị: nếu có `route.params?.onCompleted` hoặc tạm đi `CreateMedicalRecord` khi có `templateId`, fallback `goBack()`, để `#09` nối mượt sang `RiskWarningScreening`). (b) Có cần thu gọn/mở rộng (accordion) cho 4 thẻ nhóm dị nguyên để giảm cuộn trên màn hình nhỏ không?
- Seam kiểm thử cho `tdd`: test pure `screeningDraftStore` + `allergyContextMapper` trước, sau đó test component `AllergyTriggerScreeningScreen`.
