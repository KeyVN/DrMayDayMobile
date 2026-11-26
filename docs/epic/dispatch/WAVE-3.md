# Wave 3 — Doctor Pending (`EPIC-10b1`), Integration & Benchmark (`EPIC-12b0`), Patient Record (`EPIC-06`), Wire AI (`EPIC-09b`) & Doctor Case Detail (`EPIC-10b2`)

> **Điều kiện mở Wave 3**: Toàn bộ **Wave 2 (`#16a`, `#10`, `#11`, `#12`, `#15`)** đã merge vào `main` và `main` pass `npm run typecheck && npm run lint && npm test`.
>
> **Chống xung đột Wave 3**:
>
> - **Dev 1** sở hữu `DoctorPendingQueueScreen.tsx` + `doctorPending{Repository,Mock}.ts` — **không sửa** `DoctorWorkspaceNavigator.tsx` (đã nối sẵn 2 stub từ Wave 1 `#9`) hay `DoctorCaseDetailScreen.tsx`.
> - **Dev 2** chỉ tạo file test tích hợp sớm & báo cáo benchmark cho cụm Wave 1–2 (`__tests__/integration/coreFlowsAndBenchmark.test.tsx`, `docs/uat/BENCHMARK_DYNAMIC_FORM.md`) — **không sửa `src/**`\*\*.
> - **Dev 3** sở hữu `src/features/medical-record/**` (chỉ import read-only `DynamicFormWizard` — **không sửa** `dynamic-form/`).
> - **Dev 4** sở hữu `src/features/lesion/screens/LesionPhotoScreen.tsx` & `__tests__/features/lesion/LesionPhotoScreen.test.tsx` (chỉ import read-only `src/features/ai-predict/` — không ai khác sửa `LesionPhotoScreen.tsx` trong Wave 3).
> - **Dev 5** sở hữu `DoctorCaseDetailScreen.tsx` + `doctorCaseDetail{Repository,Mock}.ts` (chỉ import read-only `DynamicFormWizard`, `Uas7ChartCard`, `LesionProgressGallery` — **không sửa** `DoctorWorkspaceNavigator.tsx` hay `DoctorPendingQueueScreen.tsx`).
>
> **Wave 3 Gate**: Cả 5 PR (`#13a`, `#18a`, `#14`, `#16b`, `#13b`) merge vào `main` và pass full test suite trước khi mở **Wave 4**.

---

## Wave 3 — Dev 1 (`#13a` / `EPIC-10b1`): B — Luồng Bác sĩ (Phần 2a): Pending Queue & Tiếp nhận ca

- **Người phụ trách**: **Dev 1**
- **Nhánh Git**: `feat/w3-dev1-epic10b1-doctor-pending-queue` (tạo từ `main` sau Wave 2)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 1 (`#9` `EPIC-10a`), Wave 0 (`#3` `medicalRecord.contract.ts`)

### Phạm vi file sở hữu (0% trùng với Dev 2, 3, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/doctor/cases/screens/DoctorPendingQueueScreen.tsx` (thay thế stub Wave 1: `medrec04` lọc theo `status`, `patient_id`, `page`, `limit`; hiển thị thẻ tóm tắt `medrec06`; thao tác tiếp nhận ca `medrec07` kèm xử lý lỗi nhận ca trùng `1010`; điều hướng sang `DoctorCaseDetail` qua `DoctorWorkspaceStackParamList`)
  - `src/features/doctor/api/doctorPendingRepository.ts` (`medrec04/06/07`) & `src/features/doctor/api/doctorPendingMock.ts`
  - `__tests__/features/doctor/cases/DoctorPendingQueue*.test.tsx`
- **CẤM sửa**: `DoctorWorkspaceNavigator.tsx`, `DoctorCaseDetailScreen.tsx`, `doctorCaseDetail*.ts`, `src/core/**`, `src/contracts/**`, `src/features/{dynamic-form,uas7,lesion,medical-record,clinical,ai-predict}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Tài khoản `Doctor` lọc được danh sách hồ sơ `pending` (`medrec04`), xem thẻ tóm tắt (`medrec06`) và tiếp nhận ca (`medrec07`).
- Xử lý rõ ràng mã lỗi nhận ca trùng `1010` và chặn thao tác tiếp nhận khi offline (ADR-0004).
- Điều hướng sang `DoctorCaseDetail` truyền đúng `medicalRecordId` theo `routeTypes.ts`.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 3 — Dev 2 (`#18a` / `EPIC-12b0`): D — Kiểm thử Tích hợp Sớm Wave 1–2 & Benchmark Dynamic Form `< 500ms`

- **Người phụ trách**: **Dev 2**
- **Nhánh Git**: `test/w3-dev2-epic12b0-core-flows-benchmark` (tạo từ `main` sau Wave 2)
- **Cỡ**: **S**
- **Phụ thuộc (Blocked by)**: Wave 2 (`#10–#12`, `#15`, `#16a`), Wave 1 (`#5–#9`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 3, 4, 5)

- **Được phép sửa/tạo**:
  - `__tests__/integration/coreFlowsAndBenchmark.test.tsx` (kiểm thử tích hợp xuyên module cụm Wave 1–2: Auth + Profile + UAS7 + Media Queue + Dynamic Form rẽ nhánh 2 cấp ảnh + **assertion benchmark render/chuyển section `< 500ms`** + Notifications Deep-link cô lập vai trò + Doctor Patients & Clinical Lab/Rx)
  - `docs/uat/BENCHMARK_DYNAMIC_FORM.md` (ghi lại **2 lớp số liệu** đo `< 500ms`: (1) Jest benchmark làm regression guard và (2) tối thiểu 1 lượt đo thực tế trên Android Emulator/Device; kèm tổng hợp kết quả chạy test cụm Wave 1–2, kết quả Live Smoke Check cho `Auth`/`Profile` nếu `DrMayDayBackend` đang chạy, và danh sách Known Issues gắn nhãn theo `docs/TRIAGE.md` nếu phát hiện lỗi trong `src/**`)
- **CẤM sửa**: `src/**`, `package.json`, `android/**`, `ios/**`, `__tests__/integration/patientFlow.test.tsx`, `__tests__/integration/doctorFlow.test.tsx`, `docs/uat/UAT_*.md`. (Nếu phát hiện lỗi trong `src/**`, ghi rõ repro trong `docs/uat/BENCHMARK_DYNAMIC_FORM.md` để mở nhánh bugfix riêng tại Wave 3 Gate hoặc Wave 4.5).

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Suite `__tests__/integration/coreFlowsAndBenchmark.test.tsx` pass 100%, đảm bảo Test Isolation giữa các case và có assertion định lượng thời gian chuyển section/render Dynamic Form `< 500ms`.
- `docs/uat/BENCHMARK_DYNAMIC_FORM.md` lưu đầy đủ số liệu Jest + thiết bị/emulator thực tế và phát hiện tích hợp trước Wave 4.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 3 — Dev 3 (`#14` / `EPIC-06`): A2 — Bệnh án, Lịch sử khám, Xét nghiệm & Đơn thuốc (Patient)

- **Người phụ trách**: **Dev 3**
- **Nhánh Git**: `feat/w3-dev3-epic06-patient-medical-record` (tạo từ `main` sau Wave 2)
- **Cỡ**: **M+** (6 màn hình)
- **Phụ thuộc (Blocked by)**: Wave 2 (`#10` — `EPIC-05`), Wave 1 (`#5` — `EPIC-02`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 4, 5)

- **Được phép sửa/tạo**:
  - `src/features/medical-record/**`:
    - `navigation/PatientRecordNavigator.tsx` (thay thế stub Wave 0)
    - `api/patientRecordRepository.ts` (`medrec01/02` classify, `medrec03` tạo bệnh án kèm `answers[]`, `medrec05/06/08/10/13`, `lab02` xem kết quả xét nghiệm, và mock/contract `GET` đơn thuốc theo ADR-0002) & `api/patientRecordMock.ts`
    - `screens/ClassifyStartScreen.tsx` (luồng phân loại `classifyquestions`/`classify` → chọn `Template` phù hợp)
    - `screens/CreateMedicalRecordScreen.tsx` (nhúng `<DynamicFormWizard mode="patient" ... />` từ `src/features/dynamic-form/`, nộp `medrec03` với `answers[]` đã strip câu hỏi ẩn, hỗ trợ đủ 5 trạng thái `draft | pending | in_progress | completed | cancelled`, khóa nộp khi offline theo ADR-0004)
    - `screens/MedicalRecordHistoryScreen.tsx` (danh sách `medrec13` + thẻ tóm tắt `medrec06`, hỗ trợ xem lại từ cache MMKV khi mất mạng kèm `<OfflineBanner />`)
    - `screens/MedicalRecordDetailScreen.tsx` (xem chi tiết + sửa câu trả lời qua upsert `medrec10` khi chưa `completed`, chặn rõ ràng mã `1010`, điều hướng tới xem Xét nghiệm & Đơn thuốc)
    - `screens/PatientLabResultScreen.tsx` (`lab02`: danh sách `lab_requests` + mảng `items[]` gồm `test_name`, trạng thái "Đang chờ kết quả" khi `result_id` rỗng, `result_value`, `result_note`)
    - `screens/PatientPrescriptionScreen.tsx` (đơn thuốc điện tử: `note` chung + mảng `items[]` gồm `medicine_name`, `dosage`, `frequency`, `duration`, `instruction`)
  - `__tests__/features/medical-record/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{dynamic-form,doctor,clinical,lesion,ai-predict}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Bệnh nhân hoàn thành trọn luồng: phân loại → điền Dynamic Form rẽ nhánh → nộp bệnh án (`medrec03`) → xem lại trong lịch sử (`medrec13`) ngay cả khi offline (đọc từ MMKV cache + hiển thị trạng thái offline).
- Chỉnh sửa câu trả lời (`medrec10`) hoạt động khi chưa `completed` và bị chặn rõ ràng ở mã `1010` khi đã `completed`.
- Hiển thị đầy đủ danh sách phiếu xét nghiệm (`lab02`, phân biệt hạng mục chờ kết quả vs đã có kết quả) và đơn thuốc điện tử.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 3 — Dev 4 (`#16b` / `EPIC-09b`): A3 — Nối `useAiPredict` & Fallback vào `LesionPhotoScreen`

- **Người phụ trách**: **Dev 4**
- **Nhánh Git**: `feat/w3-dev4-epic09b-wire-ai-lesion-photo` (tạo từ `main` sau Wave 2)
- **Cỡ**: **S**
- **Phụ thuộc (Blocked by)**: Wave 2 (`#12` — `EPIC-08`, `#16a` — `EPIC-09a`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3, 5)

- **Được phép sửa/tạo**:
  - `src/features/lesion/screens/LesionPhotoScreen.tsx` (nối `useAiPredict` + `AiPredictResultPanel` từ `src/features/ai-predict/` vào điểm cắm `AiPredictPort` đã chừa ở Wave 2 để tự điền `hives_count`, `local_auas`, `annotated_url` vào payload `lphoto01`, bảo đảm fallback tự nhập không bao giờ chặn lưu `lphoto01`)
  - `__tests__/features/lesion/LesionPhotoScreen.test.tsx` (cập nhật/bổ sung test kiểm chứng đủ 3 nhánh AI thành công / timeout `> 5s` / lỗi server ngay trên màn `LesionPhotoScreen`)
- **CẤM sửa**: `src/features/ai-predict/**`, `src/features/lesion/components/LesionProgressGallery.tsx`, `src/core/**`, `src/contracts/**`, `src/features/{doctor,medical-record,clinical,dynamic-form}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Test màn `LesionPhotoScreen.test.tsx` kiểm chứng đủ 3 nhánh tích hợp thực tế:
  1. AI thành công: tự điền `hives_count`, `local_auas`, `annotated_url` vào form `lphoto01` và vẫn cho bệnh nhân sửa tay.
  2. AI timeout (`> 5000ms`): hiển thị thông báo fallback nhẹ nhàng, không chặn lưu `lphoto01`.
  3. AI lỗi mạng/500: hiển thị fallback, cho tự nhập và lưu `lphoto01` bình thường.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 3 — Dev 5 (`#13b` / `EPIC-10b2`): B — Luồng Bác sĩ (Phần 2b): Chi tiết Ca khám, Theo dõi & Chốt/Hủy Bệnh án

- **Người phụ trách**: **Dev 5**
- **Nhánh Git**: `feat/w3-dev5-epic10b2-doctor-case-detail-close` (tạo từ `main` sau Wave 2)
- **Cỡ**: **M+**
- **Phụ thuộc (Blocked by)**: Wave 2 (`#10` `EPIC-05`, `#12` `EPIC-08`, `#15` `EPIC-11`), Wave 1 (`#7` `EPIC-07`, `#9` `EPIC-10a`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3, 4)

- **Được phép sửa/tạo**:
  - `src/features/doctor/cases/screens/DoctorCaseDetailScreen.tsx` (thay thế stub Wave 1):
    - Xem hồ sơ khai báo của Bệnh nhân & cập nhật câu trả lời ở các section `doctor`/`patdoc` (`medrec08`/`medrec10`) bằng cách **import read-only** `<DynamicFormWizard mode="doctor" ... />` từ `src/features/dynamic-form/`
    - Xem lịch sử khám của bệnh nhân (`medrec13`), biểu đồ UAS7 (`uas704` — **import read-only** `<Uas7ChartCard />` từ `src/features/uas7/`) và ảnh tổn thương da (**import read-only** `<LesionProgressGallery />` từ `src/features/lesion/`)
    - Nút mở luồng Chỉ định Xét nghiệm & Kê đơn thuốc qua route `ClinicalFlow` (từ `DoctorRootStack` Wave 0 — truyền `{ medicalRecordId, assignedDoctorId }`)
    - Nhập chỉ dẫn y tế (`instructions`) và **chốt/hủy bệnh án** (`medrec11`: chuyển `status` sang `completed` hoặc `cancelled`, ghi `completed_at`; chỉ `assigned_doctor_id` được phép thực hiện, xử lý lỗi `1009`; khóa chỉnh sửa ngay sau khi `completed`)
  - `src/features/doctor/api/doctorCaseDetailRepository.ts` (`medrec05/08/10/11/13`) & `src/features/doctor/api/doctorCaseDetailMock.ts`
  - `__tests__/features/doctor/cases/DoctorCaseDetail*.test.tsx`
- **CẤM sửa**: `DoctorWorkspaceNavigator.tsx`, `DoctorPendingQueueScreen.tsx`, `doctorPending*.ts`, `src/core/**`, `src/contracts/**`, `src/features/{dynamic-form,uas7,lesion,medical-record,clinical,ai-predict}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Bác sĩ xem được hồ sơ bệnh án (`medrec05/08`), lịch sử khám (`medrec13`), biểu đồ UAS7 (`Uas7ChartCard`) và ảnh tổn thương (`LesionProgressGallery`).
- Điền/lưu section `doctor`/`patdoc` qua `medrec10`, chốt/hủy bệnh án qua `medrec11` (chỉ cho `assigned_doctor_id`, xử lý lỗi `1009`) và tự động khóa chỉnh sửa sau khi `completed`.
- Nút chuyển sang `ClinicalFlow` truyền đúng `medicalRecordId` và `assignedDoctorId`.
- `npm run typecheck && npm run lint && npm test` pass.
