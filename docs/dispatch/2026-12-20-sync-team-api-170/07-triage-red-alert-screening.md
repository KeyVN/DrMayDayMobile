---
id: "07"
title: "Chặng 2 — Màn Sàng lọc Báo động đỏ (/api/v1/triage/red-alert*)"
type: task-brief
wave: 3
size: M
status: pending
primary_skill: combo-feature
supporting_skill: ui-ux-pro-max
suggested_branch: feat/sync-w3-triage-red-alert
blocked_by:
  - ./01-core-error-codes-refresh-cleartext.md
blocks:
  - ./12-ship-sync-team-api-170.md
files_owned:
  - src/contracts/triage.contract.ts
  - src/features/triage/api/triageMock.ts
  - src/features/triage/api/triageRepository.ts
  - src/features/triage/components/RedAlertBanner.tsx
  - src/features/triage/screens/RedAlertScreeningScreen.tsx
  - src/features/medical-record/screens/MedicalRecordHistoryScreen.tsx
  - src/features/medical-record/screens/ClassifyStartScreen.tsx
  - __tests__/features/triage/triageRepository.test.ts
  - __tests__/features/triage/RedAlertScreeningScreen.test.tsx
files_additive_hub:
  - src/core/navigation/routeTypes.ts
  - src/features/medical-record/navigation/PatientRecordNavigator.tsx
files_readonly:
  - src/contracts/api.contract.ts
  - src/core/session/sessionStore.ts
  - src/core/ui/index.ts
  - src/features/medical-record/components/MedicalRecordSummaryCard.tsx
---

# 07: Chặng 2 — Màn Sàng lọc Báo động đỏ (`/api/v1/triage/red-alert*`)

> **Chỉ thị kích hoạt Agent (Bắt buộc):**
> 1. Kích hoạt và chạy trọn vẹn `combo-feature` (kết hợp `ui-ux-pro-max`); dừng tại mọi Checkpoint của combo.
> 2. **Nhánh & Worktree:** **Wave 3 chạy song song với `08`, `09`, `10`, `11`, `13` — trước khi sửa code, bắt buộc kích hoạt `using-git-worktrees` (ưu tiên native worktree tool nếu harness hỗ trợ) để làm việc trên nhánh `feat/sync-w3-triage-red-alert` tách từ `feat/sync-team-api-170`** *(chỉ chạy sau khi `#01` đã merge)*.
> 3. **Ràng buộc phạm vi:** Chỉ tạo/sửa đúng các file nguồn và file test đã liệt kê trong `files_owned` (và thêm dòng đăng ký độc lập tại `files_additive_hub`). Nếu phát sinh cần sửa file ngoài danh sách, dừng báo người dùng kiểm tra overlap với các task cùng Wave.
> 4. Khi hoàn tất, nhắc người dùng đánh dấu `[x]` cho mục `07` trong [00-INDEX.md](./00-INDEX.md) **trên `feat/sync-team-api-170` sau khi merge** và dọn worktree nếu đã mở (không sửa `00-INDEX.md` hay YAML `status` trong nhánh thực thi).

## 1. Mục tiêu & Yêu cầu gốc

- **Giá trị đầu ra:** Hoàn thiện luồng Sàng lọc Báo động đỏ phản vệ cho Bệnh nhân với đầy đủ 5 API `/api/v1/triage/red-alert*`, cảnh báo khẩn cấp rõ ràng, nút gọi cấp cứu `115` (`Linking.openURL('tel:115')`) và gắn `patient_id` khi đã đăng nhập.
- **Yêu cầu gốc từ backlog:** Màn Sàng lọc Báo động đỏ (`/api/v1/triage/red-alert*`) với điểm vào trên `MedicalRecordHistoryScreen` + trước luồng `ClassifyStart`.

## 2. Hiện trạng & Hành vi mục tiêu

- **Hiện trạng (As-Is):** Chưa có module `src/features/triage/` và chưa có nút/banner sàng lọc báo động đỏ trên `MedicalRecordHistoryScreen` hay `ClassifyStartScreen`.
- **Mục tiêu (To-Be) — Đối chiếu OpenAPI `160.191.46.107:8090`:**
  - `GET /api/v1/triage/red-alert/config` → `RedAlertConfigResponse { questionnaire_version, default_emergency_phone, emergency_warning_message, questions[] }`.
  - `POST /api/v1/triage/red-alert`: `SubmitRedAlertRequest { application_session_id, questionnaire_version, has_breathing_difficulty, has_dizziness_or_chest_tightness, has_lip_tongue_or_throat_swelling, has_abdominal_pain_or_persistent_vomiting, confirmed_emergency_call?, emergency_call_button_pressed?, emergency_phone_number?, emergency_call_pressed_at?, started_at?, completed_at? }` → `RedAlertScreeningResponse` (`screening_id`, `has_anaphylaxis_risk`, `routing_result`, `recommended_emergency_phone`).
  - `GET /api/v1/triage/red-alert?patient_id=&has_anaphylaxis_risk=` → `RedAlertScreeningResponse[]`.
  - `POST /api/v1/triage/red-alert/{session_id}/attach-patient` → gắn phiên sàng lọc cho bệnh nhân đã đăng nhập.
  - `PUT /api/v1/triage/red-alert/{session_id}/emergency-call`: `UpdateEmergencyCallRequest { confirmed_emergency_call, emergency_call_button_pressed, emergency_phone_number, emergency_call_pressed_at }` (chỉ gọi khi `has_anaphylaxis_risk === true`).
  - **UI & Điểm vào:**
    - `RedAlertBanner.tsx` đặt ở đầu `MedicalRecordHistoryScreen` (dẫn tới `RedAlertScreening`).
    - `ClassifyStartScreen`: đặt nút/card kiểm tra dấu hiệu báo động đỏ trước khi bắt đầu phân loại.
    - `RedAlertScreeningScreen`: tải câu hỏi từ config, 4 cờ triệu chứng rõ ràng, nếu `has_anaphylaxis_risk === true` hiện cảnh báo đỏ toàn màn + nút Gọi cấp cứu (`tel:115`) ghi nhận `PUT .../emergency-call`; nếu an toàn cho nút tiếp tục sang `ClassifyStart`.
- **Edge cases & Xử lý lỗi:**
  - Mã lỗi `1004` (`RED_ALERT_SCREENING_NOT_FOUND`), `1005` (`RED_ALERT_ALREADY_ATTACHED`, `RED_ALERT_NO_ANAPHYLAXIS_RISK`), `1001` (validation).
  - Offline / lỗi tải config: fallback hiển thị ngay 4 câu hỏi tiêu chuẩn phản vệ cục bộ và số cấp cứu `115` để không chặn an toàn người bệnh.
  - Giữ toàn bộ `testID` và hành vi hiện có của `MedicalRecordHistoryScreen` và `ClassifyStartScreen` để không làm gãy `PatientRecordScreens.test.tsx`.

## 3. Bản đồ Mã nguồn & Giao diện Kỹ thuật

| Đường dẫn | Vai trò / Symbol chính | Quyền thao tác | Ghi chú |
| :--- | :--- | :--- | :--- |
| `src/contracts/triage.contract.ts` | `RedAlertConfigResponse`, `SubmitRedAlertRequest`, `RedAlertScreeningResponse`, `UpdateEmergencyCallRequest` | Tạo mới | Khớp OpenAPI `160.191.46.107:8090` |
| `src/features/triage/api/triageMock.ts` | Mock 5 API sàng lọc báo động đỏ | Tạo mới | Bám sát mã lỗi `1004`/`1005` |
| `src/features/triage/api/triageRepository.ts` | `getRedAlertConfig`, `submitRedAlert`, `listRedAlerts`, `attachRedAlertPatient`, `recordEmergencyCall` | Tạo mới | `USE_MOCK` fallback offline-safe |
| `src/features/triage/components/RedAlertBanner.tsx` | `RedAlertBanner` | Tạo mới | Banner Warm Paper cảnh báo đỏ |
| `src/features/triage/screens/RedAlertScreeningScreen.tsx` | `RedAlertScreeningScreen` | Tạo mới | Màn sàng lọc + gọi 115 + attach |
| `src/features/medical-record/screens/MedicalRecordHistoryScreen.tsx` | `MedicalRecordHistoryScreen` | Sửa | Thêm `RedAlertBanner` đầu màn |
| `src/features/medical-record/screens/ClassifyStartScreen.tsx` | `ClassifyStartScreen` | Sửa | Thêm lối vào kiểm tra Báo động đỏ |
| `__tests__/features/triage/triageRepository.test.ts` | Unit tests 5 endpoint | Tạo mới | Verify request/response & lỗi `1004`/`1005` |
| `__tests__/features/triage/RedAlertScreeningScreen.test.tsx` | Screen tests luồng an toàn & nguy cơ phản vệ | Tạo mới | Verify nút 115 & điều hướng |
| `src/core/navigation/routeTypes.ts` | `PatientRecordStackParamList.RedAlertScreening` | Additive hub | Chỉ thêm dòng route mới |
| `src/features/medical-record/navigation/PatientRecordNavigator.tsx` | `<Stack.Screen name="RedAlertScreening" />` | Additive hub | Chỉ thêm đăng ký màn mới |

- **State / Type / API / Event contract:** `RedAlertScreening: { returnTo?: 'ClassifyStart' | 'MedicalRecordHistory' } | undefined`.
- **Tài liệu nền cần tuân thủ:** `GLOSSARY.md`, `docs/adr/` (ADR-0002).
- **Độ tươi ngữ cảnh:** Khảo sát ngày `2026-12-20` trên `feat/sync-team-api-170` (`5f975f5`).

## 4. Phụ thuộc & Giao tiếp giữa các Task

- **Nhận từ `blocked_by`:** [./01-core-error-codes-refresh-cleartext.md](./01-core-error-codes-refresh-cleartext.md) — `isApiSuccessCode('1000')` và bảng mã lỗi `1000–1012`.
- **Bàn giao cho `blocks`:** [./12-ship-sync-team-api-170.md](./12-ship-sync-team-api-170.md).
- **Lưu ý chồng lấn (Overlap):** `routeTypes.ts` và `PatientRecordNavigator.tsx` là `files_additive_hub` dùng chung với `#08` / `#09` — chỉ thêm dòng đăng ký độc lập. Không sửa `MedicalRecordSummaryCard.tsx` hoặc `PatientRecordScreens.test.tsx` (thuộc `#09`).

## 5. Phạm vi Loại trừ (Out of Scope)

- Không sửa `MedicalRecordSummaryCard.tsx`, `MedicalRecordDetailScreen.tsx`, `PatientRecordScreens.test.tsx` (thuộc `#09`).
- Không mở rộng refactor ngoài vùng `files_owned`.

## 6. Tiêu chí Nghiệm thu & Kiểm chứng

- [ ] 5 API `/api/v1/triage/red-alert*` được gọi đúng method/path/payload và parse Zod sạch.
- [ ] Có nút/banner mở `RedAlertScreening` trên cả `MedicalRecordHistoryScreen` và `ClassifyStartScreen`.
- [ ] Chọn ≥1 dấu hiệu phản vệ hiển thị cảnh báo đỏ khẩn cấp + nút gọi cấp cứu `115` gọi `PUT .../emergency-call`.
- [ ] Toàn bộ test mới/liên quan và `tsc --noEmit` pass.

```bash
# Test targeted vùng liên quan
npx jest __tests__/features/triage/triageRepository.test.ts __tests__/features/triage/RedAlertScreeningScreen.test.tsx --forceExit

# Typecheck
npm run typecheck
```

- **Kiểm tra trình duyệt / thủ công (nếu chạm UI):** Kiểm tra trên thiết bị/simulator luồng 0 triệu chứng (đi tiếp `ClassifyStart`) và ≥1 triệu chứng (cảnh báo đỏ + nút `115`).

## 7. Điểm mở đầu cho `combo-feature`

- Áp dụng đúng bảng màu Warm Paper V3 (`AlertBox` danger, `LargeButton` ≥48px touch target cho nút gọi 115) và không dùng emoji trang trí.
- Khi đã có `sessionStore.user`, gọi `attachRedAlertPatient(application_session_id)` ngay sau khi submit thành công để gắn phiên sàng lọc vào hồ sơ bệnh nhân.
