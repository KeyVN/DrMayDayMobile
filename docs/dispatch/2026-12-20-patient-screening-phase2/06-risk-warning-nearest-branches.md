---
id: '06'
title: 'Rule đánh giá nguy cơ nhập viện + Màn cảnh báo nêu căn cứ & Cơ sở y tế gần nhất'
type: task-brief
wave: 2
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/p2-w2-risk-warning-branches
blocked_by:
  - ./02-screening-contract-and-allergy-triggers.md
blocks:
  - '09-screening-prefill-and-flow-wiring (planned)'
files_owned:
  - src/features/patient-screening/engine/riskAssessmentEngine.ts
  - src/features/patient-screening/utils/safeMapUrl.ts
  - src/features/patient-screening/components/NearestBranchSheet.tsx
  - src/features/patient-screening/screens/RiskWarningScreeningScreen.tsx
  - __tests__/features/patient-screening/riskAssessmentEngine.test.ts
  - __tests__/features/patient-screening/safeMapUrl.test.ts
  - __tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx
files_additive_hub:
  - src/core/navigation/routeTypes.ts
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
files_readonly:
  - src/contracts/patientScreening.contract.ts
  - src/features/patient-screening/storage/screeningDraftStore.ts
  - src/contracts/profile.contract.ts
  - src/features/profile/api/profileRepository.ts
  - src/core/theme/tokens.ts
  - src/core/ui/index.ts
  - src/core/session/sessionStore.ts
---

# 06: Rule đánh giá nguy cơ nhập viện + Màn cảnh báo nêu căn cứ & Cơ sở y tế gần nhất

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
>
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` kết hợp `ui-ux-pro-max`; dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 2 chạy song song với `05`, `07` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/p2-w2-risk-warning-branches` tách từ `feat/sync-team-api-170`** _(sau khi `02` đã merge)_.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký route độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `06` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi; YAML `status` sẽ được đồng bộ khi Resume Dispatch).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Xây dựng bộ rule thuần đánh giá nguy cơ (`riskAssessmentEngine.ts`), tiện ích mở bản đồ an toàn (`safeMapUrl.ts`), bảng chọn cơ sở y tế (`NearestBranchSheet.tsx` dùng `/api/v1/branches`) và màn hình kết luận/cảnh báo **"nên đến cơ sở y tế / nhập viện"** nêu rõ từng căn cứ (`RiskWarningScreeningScreen.tsx`, Slide p6 — 3.3).
- **Yêu cầu gốc từ backlog (Mục 6 — Slide p6):** Hệ thống tự động đánh giá nguy cơ từ dữ liệu Bước 3 (`photoComparison` + `allergyTriggers`); nếu có yếu tố nguy cơ cao, hiển thị cảnh báo "Bạn có yếu tố nguy cơ cao — Nên đến cơ sở y tế / nhập viện để được đánh giá ngay, không tự theo dõi tại nhà", liệt kê rõ từng **Căn cứ cảnh báo** (không phải hộp đen), kèm disclaimer "Ngưỡng cảnh báo cụ thể đang chờ bác sĩ lâm sàng chốt", nút **"Xem cơ sở y tế gần nhất"** và nút **"Tiếp tục khai báo bệnh án"**.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Backend chưa có endpoint đánh giá nguy cơ nhập viện hay tìm cơ sở y tế theo GPS, nhưng đã có `GET /api/v1/branches` được tích hợp sẵn qua `listBranches()` trong `profileRepository.ts` (trả về `BranchSummary[]`: `branchId`, `branchName`, `address`, `phoneNumber`, `isActive`). `patientScreening.contract.ts` đã định nghĩa sẵn `RiskAssessmentResult`, `RiskReason`, `RiskReasonSource`, `RiskLevel` từ `#02`.
- **Mục tiêu (To-Be):**
  - `riskAssessmentEngine.ts` (pure function, dễ chỉnh ngưỡng khi bác sĩ duyệt):
    - Xuất `RISK_ASSESSMENT_DISCLAIMER` ("Ngưỡng cảnh báo cụ thể đang chờ bác sĩ lâm sàng chốt.") và `HIGH_RISK_COMORBIDITIES` (`asthma`, `copd`, `cardiovascular`, `recurrent_syncope`, `mast_cell_disorder`).
    - Hàm `evaluateScreeningRisk(session: Pick<PatientScreeningSession, 'photoComparison' | 'allergyTriggers'>, evaluatedAt?: string): RiskAssessmentResult`:
      - Căn cứ 1 (`anaphylaxis_history`): `allergyTriggers?.hasAnaphylaxisHistory === 'yes'` → nêu rõ tác nhân nếu có (`anaphylaxisTriggerDetail`).
      - Căn cứ 2 (`comorbidity`): có bất kỳ bệnh nền nguy cơ cao nào trong `HIGH_RISK_COMORBIDITIES` (ví dụ: Hen phế quản, COPD, Bệnh tim mạch, Ngất tái diễn, Rối loạn tế bào mast) → nêu rõ tên từng bệnh nền đã chọn.
      - Căn cứ 3 (`photo_comparison`): `photoComparison?.outcome === 'worsening_rapidly'` → "Tổn thương lan rộng / nặng lên nhanh so với ảnh trước".
      - Căn cứ 4 (`allergy_trigger`): có nhóm dị nguyên nghi ngờ (`suspectedAgent` khác rỗng) kèm `previousSimilarReaction === 'yes'` → nêu rõ tác nhân tái phản ứng (ví dụ thuốc/thức ăn/côn trùng).
      - Khi `reasons.length > 0` → `level: 'high'`, `recommendHospital: true`; ngược lại → `level: 'standard'`, `recommendHospital: false`.
  - `safeMapUrl.ts`:
    - `buildGoogleMapsSearchUrl(query: string): string` (encode query an toàn với `encodeURIComponent`, fallback `"cơ sở y tế gần nhất"` nếu rỗng).
    - `isAllowedExternalMapUrl(url: string): boolean`: chỉ cho phép scheme `https:`, `geo:`, `maps:` (từ chối tuyệt đối `javascript:`, `file:`, `http:`, `tel:` hoặc URL hỏng).
    - `openSafeMapUrl(url: string): Promise<{ opened: boolean; errorMessage?: string }>`: kiểm tra whitelist trước, gọi `Linking.openURL(url)` trong `try/catch` và trả lỗi êm dịu nếu thiết bị không có ứng dụng bản đồ.
  - `NearestBranchSheet.tsx` (dùng `BottomSheetModal`, Warm Paper & Ink V3, `StyleSheet.create`):
    - Gọi `listBranches()` (lọc `isActive !== false`), hiển thị danh sách cơ sở y tế (`branchName`, `address`, `phoneNumber`).
    - Mỗi cơ sở có nút **"Mở bản đồ"** (gọi `openSafeMapUrl(buildGoogleMapsSearchUrl(address || branchName))`) và nút **"Tìm cơ sở y tế gần nhất trên bản đồ"** ở cuối danh sách.
    - Xử lý trạng thái loading, error (vẫn cho bấm nút mở bản đồ tìm cơ sở y tế gần nhất khi offline/API lỗi!), và empty.
  - `RiskWarningScreeningScreen.tsx` (Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles):
    - Đọc `PatientScreeningSession` từ `loadScreeningDraft(userId)`, chạy `evaluateScreeningRisk()`, lưu kết quả vào `patchScreeningDraft(userId, { riskAssessment })`.
    - Nếu `recommendHospital === true`: hiển thị thẻ cảnh báo tông `danger`, danh sách từng **Căn cứ cảnh báo**, `AlertBox` disclaimer chờ bác sĩ duyệt, CTA chính **"Xem cơ sở y tế gần nhất"** (mở `NearestBranchSheet`) và CTA phụ **"Tiếp tục khai báo bệnh án"**.
    - Nếu `recommendHospital === false`: hiển thị thẻ trạng thái an toàn (`tone="ok"` — "Chưa ghi nhận yếu tố nguy cơ cao"), vẫn cung cấp nút phụ xem cơ sở y tế khi cần và CTA chính **"Tiếp tục khai báo bệnh án"**.
    - Khi bấm **"Tiếp tục khai báo bệnh án"**: điều hướng theo `branchType` (`'acute'` → `AcuteGuidance` với `{ templateId, hasHighRiskNotice: result.recommendHospital }`; `'chronic'` → `ChronicSubgroupGuidance` với `{ templateId }`; mặc định → `CreateMedicalRecord` với `{ templateId }`).
- **Edge cases & Xử lý lỗi:**
  - `loadScreeningDraft(userId)` trả về `null` (người dùng mở trực tiếp màn cảnh báo) → vẫn chạy `evaluateScreeningRisk({})` ra `level: 'standard'`, không crash.
  - `Linking.openURL` reject trên máy ảo không có Google Maps → hiển thị `ErrorBanner` êm dịu trong sheet/screen, không unhandled rejection.
  - `listBranches()` lỗi mạng / offline → hiển thị thông báo nhẹ và giữ nút "Tìm cơ sở y tế gần nhất trên bản đồ" hoạt động.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn                                                                  | Vai trò / Symbol chính                                                                     | Quyền thao tác | Ghi chú                                                                       |
| :------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------- | :------------- | :---------------------------------------------------------------------------- |
| `src/features/patient-screening/engine/riskAssessmentEngine.ts`            | `evaluateScreeningRisk()`, `HIGH_RISK_COMORBIDITIES`, `RISK_ASSESSMENT_DISCLAIMER`         | Tạo mới        | Pure engine đánh giá nguy cơ kèm căn cứ rõ ràng                               |
| `src/features/patient-screening/utils/safeMapUrl.ts`                       | `buildGoogleMapsSearchUrl()`, `isAllowedExternalMapUrl()`, `openSafeMapUrl()`              | Tạo mới        | Whitelist `https:`/`geo:`/`maps:` + bắt lỗi `Linking.openURL` êm dịu          |
| `src/features/patient-screening/components/NearestBranchSheet.tsx`         | `NearestBranchSheet`                                                                       | Tạo mới        | Bottom sheet liệt kê `/api/v1/branches` + mở bản đồ ngoài an toàn             |
| `src/features/patient-screening/screens/RiskWarningScreeningScreen.tsx`    | `RiskWarningScreeningScreen`, `RiskWarningScreeningScreenProps`                            | Tạo mới        | Warm Paper & Ink V3, `StyleSheet.create`, 0 inline styles                     |
| `__tests__/features/patient-screening/riskAssessmentEngine.test.ts`        | Unit tests đủ các nhánh rule nguy cơ cao & chuẩn                                           | Tạo mới        | Test từng căn cứ đơn lẻ, kết hợp nhiều căn cứ, input rỗng                     |
| `__tests__/features/patient-screening/safeMapUrl.test.ts`                  | Unit tests whitelist scheme & lỗi `Linking.openURL`                                        | Tạo mới        | Test chặn `javascript:`/`http:`/`file:`, chấp nhận `https:`/`geo:`/`maps:`    |
| `__tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx` | Component tests cảnh báo nguy cơ cao/chuẩn & mở `NearestBranchSheet`                       | Tạo mới        | Test render căn cứ, disclaimer, mở sheet chi nhánh, điều hướng đúng nhánh A/B |
| `src/core/navigation/routeTypes.ts`                                        | `PatientRecordStackParamList['RiskWarningScreening']`                                      | Additive hub   | Chỉ thêm 1 khai báo route độc lập cuối danh sách                              |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx`        | `<Stack.Screen name="RiskWarningScreening" />`                                             | Additive hub   | Chỉ thêm 1 `<Stack.Screen>` độc lập                                           |
| `src/contracts/patientScreening.contract.ts`                               | `PatientScreeningSession`, `RiskAssessmentResult`, `RiskReason`, `SCREENING_COMORBIDITIES` | Chỉ đọc        | Đã chốt ở `#02`                                                               |
| `src/features/patient-screening/storage/screeningDraftStore.ts`            | `loadScreeningDraft()`, `patchScreeningDraft()`                                            | Chỉ đọc        | Đã chốt ở `#02`                                                               |
| `src/features/profile/api/profileRepository.ts`                            | `listBranches()`                                                                           | Chỉ đọc        | Tái sử dụng `/api/v1/branches`                                                |

- **State / Type / API / Event contract:**
  - `RiskWarningScreening` route params trong `PatientRecordStackParamList`: `{ templateId?: string; branchType?: 'acute' | 'chronic' } | undefined`.
  - Kết quả lưu qua `patchScreeningDraft(userId, { riskAssessment })` khớp 100% `riskAssessmentResultSchema`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, ADR-0004 (MMKV mã hóa), Warm Paper & Ink V3 (`src/core/theme/tokens.ts`, `src/core/ui/index.ts`).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trực tiếp sau khi `#02` merge (`41a64cd`); đối chiếu `git diff` nếu có cập nhật mới trước khi sửa.

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./02-screening-contract-and-allergy-triggers.md](./02-screening-contract-and-allergy-triggers.md) — `PatientScreeningSession`, `RiskAssessmentResult`, `RiskReason`, `loadScreeningDraft()`, `patchScreeningDraft()`.
- **Bàn giao cho `blocks`:** `09-screening-prefill-and-flow-wiring (planned)` — `#09` sẽ nối `AllergyTriggerScreening` → `RiskWarningScreening` → `AcuteGuidance` / `ChronicSubgroupGuidance`.
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` và `PatientRecordNavigator.tsx` là `files_additive_hub` dùng chung với [05-photo-comparison-screening.md](./05-photo-comparison-screening.md) trong Wave 2 — chỉ thêm khai báo `RiskWarningScreening` độc lập, không sửa các route khác.

## 5. Phạm vi Loại trừ (Out of Scope)

- Không cài thêm thư viện GPS/bản đồ native mới (không chạm `package.json`, `android/`, `ios/`).
- Không sửa `profileRepository.ts` hay `RedAlertScreeningScreen.tsx` (chỉ tái sử dụng `listBranches`).
- Không sửa `ClassifyStartScreen.tsx` hay `AllergyTriggerScreeningScreen.tsx` (thuộc `09-screening-prefill-and-flow-wiring (planned)`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] `evaluateScreeningRisk()` đánh giá chính xác cả 4 nhóm căn cứ (phản vệ, bệnh nền nguy cơ cao, ảnh nặng lên nhanh, tái phản ứng dị nguyên), trả `reasons[]` minh bạch và `level: 'standard'` khi không có yếu tố nguy cơ.
- [ ] `safeMapUrl.ts` chỉ cho phép `https:`/`geo:`/`maps:` và xử lý lỗi `Linking.openURL` êm dịu.
- [ ] `NearestBranchSheet` tải danh sách từ `listBranches()`, cho mở bản đồ từng cơ sở và nút tìm cơ sở y tế gần nhất (vẫn dùng được khi API lỗi/offline).
- [ ] `RiskWarningScreeningScreen` hiển thị đầy đủ căn cứ cảnh báo + disclaimer chờ bác sĩ duyệt + lưu `riskAssessment` vào `screeningDraftStore` + điều hướng đúng theo `branchType`.
- [ ] Giao diện chuẩn Warm Paper & Ink V3, chỉ dùng `StyleSheet.create`, `npx eslint` đạt `0` errors và không tăng warning `no-inline-styles`.
- [ ] Toàn bộ test mới/liên quan và lệnh kiểm chứng repo pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/patient-screening/riskAssessmentEngine.test.ts __tests__/features/patient-screening/safeMapUrl.test.ts __tests__/features/patient-screening/RiskWarningScreeningScreen.test.tsx

# Full verification của repo
npm run typecheck
npm run lint
npm run test:ci
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra qua test render cả 2 trạng thái (`level: 'high'` có ≥ 2 căn cứ + mở `NearestBranchSheet`, và `level: 'standard'`), xác nhận không có inline styles mới.

## 7. Điểm mở đầu cho `combo-feature`

- 2 điểm chốt gọn: (a) Viêm mũi dị ứng (`allergic_rhinitis`) và viêm da cơ địa (`atopic_dermatitis`) thuộc nhóm cơ địa thường gặp — giữ ngoài `HIGH_RISK_COMORBIDITIES` (chỉ kích hoạt nguy cơ cao cho 5 bệnh nền nặng: `asthma`, `copd`, `cardiovascular`, `recurrent_syncope`, `mast_cell_disorder`) để tránh cảnh báo giả. (b) Khi `branchType` không truyền trên `route.params`, lấy fallback từ `session?.branchType` trước khi rơi về `CreateMedicalRecord`.
- Seam kiểm thử cho `tdd`: viết unit test cho `riskAssessmentEngine.ts` và `safeMapUrl.ts` trước, rồi test tích hợp `RiskWarningScreeningScreen` + `NearestBranchSheet`.
