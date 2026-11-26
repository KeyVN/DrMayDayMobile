# DrMayDayMobile — Kế hoạch Phân công Công việc (5 Dev × 5 Wave)

> Tài liệu phân công và đặc tả chi tiết toàn bộ 12 hạng mục (`EPIC-01` → `EPIC-12`) từ `docs/epic/TICKETS.md`, mở rộng từ 4 lên **5 lập trình viên (Dev 1, Dev 2, Dev 3, Dev 4, Dev 5)** xuyên suốt **5 đợt (Wave 0 → Wave 4)**, giữ nguyên **Wave 0 đang chạy (4 Dev)**, cân bằng tải (`7.0–7.5` điểm/người cho Waves 1–4) và bảo đảm **tập file sở hữu rời nhau hoàn toàn trong cùng một Wave**.

## 1. Tài liệu tham chiếu bắt buộc

- Ngữ cảnh tổng quan: `docs/epic/HANDOFF.md`
- Danh sách 12 ticket gốc & tiêu chí nghiệm thu: `docs/epic/TICKETS.md`
- Thuật ngữ miền (Ubiquitous Language): `GLOSSARY.md`
- Quyết định kiến trúc (ADR): `docs/adr/0001-react-native-cli-typescript.md` → `docs/adr/0006-two-step-media-upload-and-ai-fallback.md`
- Mẫu gọi API Backend thật: `../DrMayDayBackend/api-requests.http`

---

## 2. Mục lục mô tả chi tiết theo từng Wave

| Wave                  | Tài liệu chi tiết        | Mục tiêu chốt Wave (Merge Gate)                                                                                                                                                                                                                                     |
| --------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wave 0.0 & Wave 0** | [WAVE-0.md](./WAVE-0.md) | _(Đã hoàn thành)_ Cài thư viện dùng chung + chốt toàn bộ `src/core/**` & `src/contracts/*.contract.ts` trước khi viết tính năng; Dev 5 onboarding sẵn sàng cho Wave 1                                                                                               |
| **Wave 1**            | [WAVE-1.md](./WAVE-1.md) | _(Đã hoàn thành)_ Hoàn thiện Auth (`EPIC-02`), Media Upload 2 bước (`EPIC-04`), UAS7 & Biểu đồ (`EPIC-07`), Profile (`EPIC-03`), Doctor Directory & 2 Case Stubs (`EPIC-10a`)                                                                                       |
| **Wave 2**            | [WAVE-2.md](./WAVE-2.md) | Hoàn thiện Standalone AI Predict (`EPIC-09a`), Dynamic Form Engine (`EPIC-05`), Notification Inbox & Deep-link (`EPIC-12a`), Lesion 3 cấp & Body Map (`EPIC-08`), Doctor Lab & Rx (`EPIC-11`)                                                                       |
| **Wave 3**            | [WAVE-3.md](./WAVE-3.md) | Hoàn thiện Doctor Pending Queue (`EPIC-10b1`), Integration & Benchmark Wave 1–2 (`EPIC-12b0`), Patient Medical Record (`EPIC-06`), Wire AI vào Lesion (`EPIC-09b`), Doctor Case Detail (`EPIC-10b2`)                                                                |
| **Wave 4**            | [WAVE-4.md](./WAVE-4.md) | Tích hợp Firebase Native SDK + HTTPS/TLS (`EPIC-12b1`), Integration & Device UAT Bệnh nhân (`EPIC-12b2`), Integration & Device UAT Bác sĩ (`EPIC-12b3`), HDSD & README (`EPIC-12b4a`), Release Report & Backend Checklist (`EPIC-12b4b`) + Bugfix Gate (`Wave 4.5`) |

---

## 3. Bảng phân công tổng thể

| #   | Đầu việc                                                                                                                                                        | Người phụ trách | Nhánh Git                                          | Phạm vi File/State (Rời nhau trong cùng Wave)                                                                                                                                                                                                                                                                                                                                                 | Cỡ  | Phụ thuộc (Blocked by)                            | Wave         |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------------------------------- | ------------ |
| 0.0 | **EPIC-01 (Bootstrap)**: Cài thư viện chung, cấu hình TS/Jest & provider stubs mỏng _(Đã merge PR #1)_                                                          | **Dev 1**       | `chore/w0-dev1-epic01-bootstrap`                   | `package.json`, `package-lock.json`, `tsconfig.json`, `jest.config.js`, `jest.setup.js`, `src/core/session/sessionStore.ts` (stub), `src/core/storage/QueryPersistProvider.tsx` (stub), `src/core/theme/ThemeProvider.tsx` (stub), `src/core/api/apiClient.ts` (stub)                                                                                                                         | S   | _(Không có)_                                      | **Wave 0.0** |
| 1   | **EPIC-01a**: Root Navigation Shell, Feature Navigator stubs & Contracts Auth/Profile/Notification _(Đã merge PR #2)_                                           | **Dev 1**       | `feat/w0-dev1-epic01a-navigation-contracts`        | `App.tsx`, `src/core/navigation/**`, `src/features/*/navigation/*Navigator.tsx`, `src/features/auth/screens/ChangePasswordScreen.tsx` (stub), `src/contracts/auth.contract.ts`, `src/contracts/profile.contract.ts`, `src/contracts/notification.contract.ts`, `__tests__/core/navigation/**`, `__tests__/App.test.tsx`                                                                       | M   | `#0.0`                                            | **Wave 0**   |
| 2   | **EPIC-01b**: Axios Client, Interceptors, Mapper mã `1000/1001/1002..9998/2xxx-3xxx`, Zod Coercion, `USE_MOCK` & Contracts API/Media/Template _(Đã hoàn thành)_ | **Dev 2**       | `feat/w0-dev2-epic01b-api-zod-contracts`           | `src/core/api/**`, `src/core/config/mockConfig.ts`, `src/contracts/api.contract.ts`, `src/contracts/media.contract.ts`, `src/contracts/template.contract.ts`, `__tests__/core/api/**`                                                                                                                                                                                                         | M   | `#0.0`                                            | **Wave 0**   |
| 3   | **EPIC-01c**: MMKV Encrypted Storage & Query Persister (`Read-only`), Keychain JWT, Zustand `sessionStore` & Contracts MedicalRecord/UAS7 _(Đã hoàn thành)_     | **Dev 3**       | `feat/w0-dev3-epic01c-storage-session-contracts`   | `src/core/storage/**`, `src/core/session/**`, `src/contracts/medicalRecord.contract.ts`, `src/contracts/uas7.contract.ts`, `__tests__/core/storage/**`, `__tests__/core/session/**`                                                                                                                                                                                                           | M   | `#0.0`                                            | **Wave 0**   |
| 4   | **EPIC-01d**: Design System (nút lớn, `ErrorBanner`, `OfflineBanner`, `FormField`) & Contracts Lesion (`AiPredictPort`) / Clinical _(Đã hoàn thành)_            | **Dev 4**       | `feat/w0-dev4-epic01d-design-system-contracts`     | `src/core/theme/**`, `src/core/ui/**`, `src/contracts/lesion.contract.ts`, `src/contracts/clinical.contract.ts`, `__tests__/core/ui/**`                                                                                                                                                                                                                                                       | M   | `#0.0`                                            | **Wave 0**   |
| 5   | **EPIC-02**: A1 — Xác thực, Lưu JWT, Quên MK/OTP & Đổi MK _(Đã hoàn thành)_                                                                                     | **Dev 1**       | `feat/w1-dev1-epic02-auth-jwt-otp`                 | `src/features/auth/**`, `__tests__/features/auth/**`                                                                                                                                                                                                                                                                                                                                          | M   | Wave 0 (`#1–#4`)                                  | **Wave 1**   |
| 6   | **EPIC-04**: D5 — `MediaUploadQueue` 2 bước (tối đa 10 ảnh, song song 3, retry) _(Đã hoàn thành)_                                                               | **Dev 2**       | `feat/w1-dev2-epic04-media-upload-queue`           | `src/features/media/**`, `__tests__/features/media/**`                                                                                                                                                                                                                                                                                                                                        | M   | Wave 0 (`#1–#4`)                                  | **Wave 1**   |
| 7   | **EPIC-07**: A4 — UAS7 hằng ngày (`HSS7`/`ISS7`/`note`), chặn lặp `1010` & Biểu đồ _(Đã hoàn thành)_                                                            | **Dev 3**       | `feat/w1-dev3-epic07-uas7-charts`                  | `src/features/uas7/**`, `__tests__/features/uas7/**`                                                                                                                                                                                                                                                                                                                                          | M   | Wave 0 (`#1–#4`) _(soft: `#5`)_                   | **Wave 1**   |
| 8   | **EPIC-03**: A1 — Hồ sơ cá nhân (mapper 2 chiều SLIDE 2 ↔ Backend) & Cấu hình thông báo _(Đã hoàn thành)_                                                       | **Dev 4**       | `feat/w1-dev4-epic03-profile-notif-config`         | `src/features/profile/**`, `__tests__/features/profile/**`                                                                                                                                                                                                                                                                                                                                    | M   | Wave 0 (`#1–#4`) _(soft: `#5`)_                   | **Wave 1**   |
| 9   | **EPIC-10a**: B — Luồng Bác sĩ (Phần 1): Tìm kiếm (`docpat01`), Tạo mới Bệnh nhân (`docpat02`) & 2 Case Screen Stubs cho Wave 3 _(Đã hoàn thành)_               | **Dev 5**       | `feat/w1-dev5-epic10a-doctor-patients`             | `src/features/doctor/patients/**`, `src/features/doctor/api/doctorPatient*.ts`, `src/features/doctor/navigation/DoctorWorkspaceNavigator.tsx`, `src/features/doctor/cases/screens/DoctorPendingQueueScreen.tsx` (stub), `src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx` (stub), `__tests__/features/doctor/patients/**`                                                        | M   | Wave 0 (`#1–#4`) _(soft: `#5`)_                   | **Wave 1**   |
| 16a | **EPIC-09a**: A3 — Standalone `AiPredictClient` (timeout 5s, Zod), `useAiPredict` fallback hook & `AiPredictResultPanel`                                        | **Dev 1**       | `feat/w2-dev1-epic09a-ai-predict-standalone`       | `src/features/ai-predict/**`, `__tests__/features/ai-predict/**`                                                                                                                                                                                                                                                                                                                              | S   | Wave 0 (`#2`, `#4`)                               | **Wave 2**   |
| 10  | **EPIC-05**: A2 — Dynamic Form Engine 4 tầng, `filled_by`, `trigger_image_upload`, rẽ nhánh giữ-rồi-strip, `< 500ms` & Cache MMKV                               | **Dev 2**       | `feat/w2-dev2-epic05-dynamic-form-engine`          | `src/features/dynamic-form/**`, `__tests__/features/dynamic-form/**`                                                                                                                                                                                                                                                                                                                          | L   | Wave 1 (`#6`)                                     | **Wave 2**   |
| 11  | **EPIC-12a**: D — `PushMessagingAdapter` (No-op/Mock), `token01`, Inbox Thông báo (`notif01/02/04`) & Deep-link Router                                          | **Dev 3**       | `feat/w2-dev3-epic12a-notifications-deeplink`      | `src/features/notifications/**`, `__tests__/features/notifications/**`                                                                                                                                                                                                                                                                                                                        | M   | Wave 1 (`#5`, `#8`)                               | **Wave 2**   |
| 12  | **EPIC-08**: A3 — Theo dõi tổn thương da 3 cấp (`Episode → Location/Body Map SVG → Photo 3 mốc`)                                                                | **Dev 4**       | `feat/w2-dev4-epic08-lesion-bodymap`               | `src/features/lesion/**`, `__tests__/features/lesion/**`                                                                                                                                                                                                                                                                                                                                      | L   | Wave 1 (`#5`, `#6`)                               | **Wave 2**   |
| 15  | **EPIC-11**: B — Bác sĩ: Chỉ định Xét nghiệm (`lab01/02`), Nhập kết quả XN & Kê đơn thuốc (`rx01`, chặn `1009`)                                                 | **Dev 5**       | `feat/w2-dev5-epic11-doctor-lab-prescription`      | `src/features/clinical/**`, `__tests__/features/clinical/**`                                                                                                                                                                                                                                                                                                                                  | M   | Wave 1 (`#9`), Wave 0 (`#4`)                      | **Wave 2**   |
| 13a | **EPIC-10b1**: B — Luồng Bác sĩ (Phần 2a): Danh sách hồ sơ Pending (`medrec04/06`) & Tiếp nhận ca (`medrec07`, chặn `1010`)                                     | **Dev 1**       | `feat/w3-dev1-epic10b1-doctor-pending-queue`       | `src/features/doctor/cases/screens/DoctorPendingQueueScreen.tsx`, `src/features/doctor/api/doctorPendingRepository.ts`, `src/features/doctor/api/doctorPendingMock.ts`, `__tests__/features/doctor/cases/DoctorPendingQueue*.test.tsx`                                                                                                                                                        | M   | Wave 1 (`#9`), Wave 0 (`#3`)                      | **Wave 3**   |
| 18a | **EPIC-12b0**: D — Kiểm thử Tích hợp Sớm cho Cụm Wave 1–2 & Benchmark Dynamic Form `< 500ms`                                                                    | **Dev 2**       | `test/w3-dev2-epic12b0-core-flows-benchmark`       | `__tests__/integration/coreFlowsAndBenchmark.test.tsx`, `docs/uat/BENCHMARK_DYNAMIC_FORM.md`                                                                                                                                                                                                                                                                                                  | S   | Wave 2 (`#10–#12`, `#15`, `#16a`), Wave 1         | **Wave 3**   |
| 14  | **EPIC-06**: A2 — Bệnh nhân: Phân loại & Tạo Bệnh án (`medrec03`), Lịch sử/Upsert (`medrec13/06/10`) Offline MMKV, Kết quả XN (`lab02`) & Đơn thuốc             | **Dev 3**       | `feat/w3-dev3-epic06-patient-medical-record`       | `src/features/medical-record/**`, `__tests__/features/medical-record/**`                                                                                                                                                                                                                                                                                                                      | M+  | Wave 2 (`#10`), Wave 1 (`#5`)                     | **Wave 3**   |
| 16b | **EPIC-09b**: A3 — Nối `useAiPredict` & `AiPredictResultPanel` vào `LesionPhotoScreen` (`lphoto01`)                                                             | **Dev 4**       | `feat/w3-dev4-epic09b-wire-ai-lesion-photo`        | `src/features/lesion/screens/LesionPhotoScreen.tsx`, `__tests__/features/lesion/LesionPhotoScreen.test.tsx`                                                                                                                                                                                                                                                                                   | S   | Wave 2 (`#12`, `#16a`)                            | **Wave 3**   |
| 13b | **EPIC-10b2**: B — Luồng Bác sĩ (Phần 2b): Chi tiết Ca khám (`medrec08/10/13`), Xem UAS7/Lesion, Nối `ClinicalFlow` & Chốt/Hủy (`medrec11`, chặn `1009`)        | **Dev 5**       | `feat/w3-dev5-epic10b2-doctor-case-detail-close`   | `src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx`, `src/features/doctor/api/doctorCaseDetailRepository.ts`, `src/features/doctor/api/doctorCaseDetailMock.ts`, `__tests__/features/doctor/cases/DoctorCaseDetail*.test.tsx`                                                                                                                                                      | M+  | Wave 2 (`#10`, `#12`, `#15`), Wave 1 (`#7`, `#9`) | **Wave 3**   |
| 17  | **EPIC-12b1**: D — Tích hợp `@react-native-firebase/app` & `messaging` (No-op guard), tự gọi `token01` sau Login, build Android/iOS & HTTPS/TLS                 | **Dev 1**       | `feat/w4-dev1-epic12b1-firebase-native-tls`        | `package.json`, `package-lock.json`, `jest.setup.js`, `android/**`, `ios/**`, `App.tsx`, `src/features/notifications/adapters/firebaseMessagingAdapter.ts`, `src/features/notifications/adapters/messagingAdapter.ts`, `src/features/auth/hooks/usePostLoginDeviceToken.ts`, `src/features/auth/screens/LoginScreen.tsx`, `__tests__/features/notifications/firebaseMessagingAdapter.test.ts` | M   | Wave 3 (`#13a`, `#13b`, `#14`, `#16b`), `#11`     | **Wave 4**   |
| 18  | **EPIC-12b2**: D — Kiểm thử tích hợp & UAT Luồng Bệnh nhân + Deep-link                                                                                          | **Dev 2**       | `test/w4-dev2-epic12b2-uat-patient-flow`           | `__tests__/integration/patientFlow.test.tsx`, `docs/uat/UAT_PATIENT.md`                                                                                                                                                                                                                                                                                                                       | S   | Wave 3 (`#14`, `#16b`, `#18a`), `#7`, `#11`       | **Wave 4**   |
| 19  | **EPIC-12b3**: D — Kiểm thử tích hợp & UAT Luồng Bác sĩ + Cô lập Role & Bảo mật `401/9998/1009/1010`                                                            | **Dev 3**       | `test/w4-dev3-epic12b3-uat-doctor-flow`            | `__tests__/integration/doctorFlow.test.tsx`, `docs/uat/UAT_DOCTOR.md`                                                                                                                                                                                                                                                                                                                         | S   | Wave 3 (`#13a`, `#13b`), Wave 2 (`#15`)           | **Wave 4**   |
| 20a | **EPIC-12b4a**: D — Tài liệu Hướng dẫn Sử dụng (Patient & Doctor) & Cập nhật `README.md`                                                                        | **Dev 4**       | `docs/w4-dev4-epic12b4a-user-guide-readme`         | `docs/USER_GUIDE.md`, `README.md`                                                                                                                                                                                                                                                                                                                                                             | S   | Wave 3 (`#13a`, `#13b`, `#14`, `#16b`)            | **Wave 4**   |
| 20b | **EPIC-12b4b**: D — Báo cáo Tổng kết Phát hành, Checklist tắt `USE_MOCK` cho Backend & Mô tả PR Release                                                         | **Dev 5**       | `docs/w4-dev5-epic12b4b-release-backend-checklist` | `docs/RELEASE_REPORT.md`, `docs/BACKEND_SWITCH_CHECKLIST.md`                                                                                                                                                                                                                                                                                                                                  | S   | Wave 3 (`#13a`, `#13b`, `#14`, `#16b`)            | **Wave 4**   |

---

## 4. Biểu đồ phụ thuộc theo Wave

```mermaid
flowchart LR
  subgraph W00["Wave 0.0 (Bootstrap)"]
    E00["#0.0 Dev 1\nDeps + Stubs"]
  end

  subgraph W0["Wave 0 (Core & Contracts — 4 Dev)"]
    E01a["#1 Dev 1\nEPIC-01a Nav"]
    E01b["#2 Dev 2\nEPIC-01b API/Zod"]
    E01c["#3 Dev 3\nEPIC-01c MMKV/Session"]
    E01d["#4 Dev 4\nEPIC-01d UI/Contracts"]
  end

  subgraph W1["Wave 1 (Core Features — 5 Dev)"]
    E02["#5 Dev 1\nEPIC-02 Auth"]
    E04["#6 Dev 2\nEPIC-04 Media"]
    E07["#7 Dev 3\nEPIC-07 UAS7"]
    E03["#8 Dev 4\nEPIC-03 Profile"]
    E10a["#9 Dev 5\nEPIC-10a Doc Patients"]
  end

  subgraph W2["Wave 2 (Engines & Clinical — 5 Dev)"]
    E09a["#16a Dev 1\nEPIC-09a AI Standalone"]
    E05["#10 Dev 2\nEPIC-05 Dynamic Form"]
    E12a["#11 Dev 3\nEPIC-12a Notif/Link"]
    E08["#12 Dev 4\nEPIC-08 Lesion/Map"]
    E11["#15 Dev 5\nEPIC-11 Lab & Rx"]
  end

  subgraph W3["Wave 3 (Integration & Case Flows — 5 Dev)"]
    E10b1["#13a Dev 1\nEPIC-10b1 Pending Queue"]
    E12b0["#18a Dev 2\nEPIC-12b0 Int & Bench"]
    E06["#14 Dev 3\nEPIC-06 Patient Rec"]
    E09b["#16b Dev 4\nEPIC-09b Wire AI"]
    E10b2["#13b Dev 5\nEPIC-10b2 Case Detail"]
  end

  subgraph W4["Wave 4 (Native, UAT & Release — 5 Dev)"]
    E12b1["#17 Dev 1\nEPIC-12b1 Firebase"]
    E12b2["#18 Dev 2\nEPIC-12b2 UAT Patient"]
    E12b3["#19 Dev 3\nEPIC-12b3 UAT Doctor"]
    E12b4a["#20a Dev 4\nEPIC-12b4a Guide/README"]
    E12b4b["#20b Dev 5\nEPIC-12b4b Release/Mock"]
  end

  E00 --> W0
  W0 --> W1
  W1 --> W2
  W2 --> W3
  W3 --> W4
```

---

## 5. Lộ trình chuyên môn & Cân bằng tải của 5 Dev

> Quy ước chấm tải: `S = 1`, `M = 2`, `M+ = 2.5`, `L = 3`. Khối lượng phần còn lại (**Wave 1–4**) của cả 5 người nằm trong biên **7.0 – 7.5 điểm** (chênh tối đa 0.5 điểm) và không có ai phải gánh 2 Wave nặng liên tiếp.

| Dev       | Mạch nghiệp vụ phụ trách                          | Wave 0.0 / 0                       | Wave 1                           | Wave 2                              | Wave 3                              | Wave 4                                | Tải W1–W4 |
| --------- | ------------------------------------------------- | ---------------------------------- | -------------------------------- | ----------------------------------- | ----------------------------------- | ------------------------------------- | --------- |
| **Dev 1** | Platform, Auth, AI Client, Pending & Native       | `#0.0` Bootstrap + `#1` `EPIC-01a` | `#5` `EPIC-02` Auth (M)          | `#16a` `EPIC-09a` AI Standalone (S) | `#13a` `EPIC-10b1` Pending (M)      | `#17` `EPIC-12b1` Firebase Native (M) | **7.0**   |
| **Dev 2** | Network, Media, Dynamic Form & Patient UAT        | `#2` `EPIC-01b` API/Zod            | `#6` `EPIC-04` Media Queue (M)   | `#10` `EPIC-05` Dynamic Form (L)    | `#18a` `EPIC-12b0` Int & Bench (S)  | `#18` `EPIC-12b2` UAT Patient (S)     | **7.0**   |
| **Dev 3** | Storage/Session, UAS7, Notif & Patient Record     | `#3` `EPIC-01c` MMKV/Session       | `#7` `EPIC-07` UAS7 & Charts (M) | `#11` `EPIC-12a` Notif & Link (M)   | `#14` `EPIC-06` Patient Rec (M+)    | `#19` `EPIC-12b3` UAT Doctor (S)      | **7.5**   |
| **Dev 4** | Design System, Profile, Lesion/AI Wiring & Guides | `#4` `EPIC-01d` UI & Contracts     | `#8` `EPIC-03` Profile (M)       | `#12` `EPIC-08` Lesion/BodyMap (L)  | `#16b` `EPIC-09b` Wire AI (S)       | `#20a` `EPIC-12b4a` Guide/README (S)  | **7.0**   |
| **Dev 5** | Doctor Clinical Core (Patients → Lab/Rx → Cases)  | _(Onboarding)_                     | `#9` `EPIC-10a` Doc Patients (M) | `#15` `EPIC-11` Lab & Rx (M)        | `#13b` `EPIC-10b2` Case Detail (M+) | `#20b` `EPIC-12b4b` Release/Mock (S)  | **7.5**   |

---

## 6. Bộ Quy tắc Git & Chống xung đột bắt buộc

1. **Cắt nhánh từ `main` sạch sau mỗi Wave Gate**: Không cắt nhánh Wave `N+1` cho tới khi toàn bộ PR của Wave `N` (4 PR ở Wave 0; 5 PR ở các Wave 1–4) đã merge vào `main` và `main` pass `npm run typecheck && npm run lint && npm test`.
2. **Không dùng Barrel chung (`index.ts`)**: Tuyệt đối **không** tạo hoặc chỉnh sửa file `src/contracts/index.ts` hay `src/features/index.ts`. Mọi import đi thẳng tới file cụ thể (ví dụ `src/contracts/uas7.contract.ts`).
3. **Ranh giới quyền sở hữu file (File Ownership Lock)**: Trong cùng một Wave, mỗi Dev **chỉ tạo/sửa** các đường dẫn được liệt kê trong mục **"Phạm vi file sở hữu"** của tài liệu Wave tương ứng. Nếu phát hiện thiếu type trong `src/contracts/*`, tạo issue nhỏ để đồng bộ tại Wave Gate — **không tự ý sửa chéo file của thành viên khác trong cùng Wave**.
4. **Khóa `package.json` và cấu hình Native**: Chỉ `Wave 0.0` (Dev 1), bước đệm `Wave 1 → Wave 2` (nếu cài `@testing-library/react-native` & CI) và `Wave 4 / EPIC-12b1` (Dev 1) được phép chỉnh sửa `package.json`, `package-lock.json`, `android/**`, `ios/**`.
5. **Tuân thủ Thuật ngữ (`GLOSSARY.md`)**: Trong code TypeScript & UI dùng đúng tên miền chuẩn (`Patient`, `Doctor`, `MedicalRecord`, `Template`, `MediaAttachment`, `LesionEpisode`, `LesionLocation`, `LesionMilestone`, `AiPredictService`, `UAS7`, `HSS7`, `ISS7`, `LabRequest`, `Prescription`).

---

## 7. Tiêu chuẩn Kiểm thử & Chất lượng (Áp dụng từ Wave 2 → Release)

1. **Bước đệm Test Infra tại Wave 1 Gate (khuyến nghị trước khi mở Wave 2)**: Dev 1 mở 1 PR nhỏ (`chore/w1-gate-test-infra`) trên `main` sạch để:
   - Cài `@testing-library/react-native` (tránh phải viết Component/Integration Test phức tạp ở Wave 2–4 chỉ bằng `react-test-renderer`).
   - Bổ sung cơ chế tự động reset in-memory state của mock `react-native-mmkv` và `react-native-keychain` trong `jest.setup.js` để tránh rò rỉ state giữa các test case.
   - Bổ sung workflow CI (`.github/workflows/ci.yml`) chạy `npm run typecheck && npm run lint && npm test` tự động trên mọi PR vào `main`.
2. **Test Isolation bắt buộc**: Mọi file test từ Wave 2 trở đi phải dọn state trong `beforeEach`/`afterEach` (MMKV, Keychain, Zustand `sessionStore`, `QueryClient` cache và Jest fake timers nếu dùng).
3. **Ngưỡng Coverage mục tiêu**: Đạt **≥ 80% statements/branches** cho `src/core/**` và toàn bộ pure engines/validators (`aiPredictClient`, `visibilityEngine`, `answerReducer`, `formValidator`, `deepLinkRouter`, `lesionValidator`, `clinicalValidators`, `mediaUploadQueue`, `uas7Calculator`). Kết quả đo từ `npm test -- --coverage` được tổng hợp trong `docs/RELEASE_REPORT.md` ở Wave 4.
4. **Phân tách 3 tầng kiểm thử**:
   - **Unit & Component Test (Jest)**: Kiểm chứng logic thuần, Zod coercion, validator, state machine và UI tương tác ở từng Wave.
   - **Integration Test (Jest)**: Kiểm chứng luồng xuyên module trên mock (`EPIC-12b0` ở Wave 3; `patientFlow.test.tsx` & `doctorFlow.test.tsx` ở Wave 4).
   - **Device Smoke / Manual E2E & Live-API Check**: Chạy trên thiết bị thật/emulator (Camera/Upload thật, Keychain/MMKV kill-app, Offline thật, System Font Scale `1.3x–1.5x` theo ADR-0003, đo hiệu năng `< 500ms` thực tế và smoke-test đối chiếu `DrMayDayBackend` khi tắt `USE_MOCK`).
5. **Bugfix Gate (Wave 4.5 — trước Release Gate)**: Vì các nhánh test ở Wave 3 (`EPIC-12b0`) và Wave 4 (`EPIC-12b2/12b3`) cấm sửa `src/**`, mọi lỗi `priority/high` ghi nhận trong _Known Issues_ (theo `docs/TRIAGE.md`) phải được sửa qua nhánh `fix/w4.5-*` kèm regression test trước khi chạy Release Gate cuối cùng.
