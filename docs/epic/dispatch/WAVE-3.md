# Wave 3 — Doctor Cases (`EPIC-10b`), Patient Medical Record (`EPIC-06`), Doctor Lab/Rx (`EPIC-11`) & AI Predict (`EPIC-09`)

> **Điều kiện mở Wave 3**: Toàn bộ **Wave 2 (`#9`–`#12`)** đã merge vào `main` và `main` pass `npm run typecheck && npm run lint && npm test`.
>
> **Chống xung đột Wave 3**:
>
> - **Dev 1** sở hữu `src/features/doctor/cases/**` + `DoctorWorkspaceNavigator.tsx` (chỉ đọc/import `DynamicFormWizard`, `Uas7ChartCard`, `LesionProgressGallery` — **không sửa** chúng).
> - **Dev 2** sở hữu `src/features/medical-record/**` (chỉ đọc/import `DynamicFormWizard` — **không sửa** `dynamic-form/`).
> - **Dev 3** sở hữu `src/features/clinical/**` (nối với `EPIC-10b` qua route `ClinicalFlow` đã đăng ký ở `DoctorRootStack` từ Wave 0 — **không sửa** `doctor/`).
> - **Dev 4** sở hữu `src/features/ai-predict/**` + `src/features/lesion/screens/LesionPhotoScreen.tsx` (không ai khác sửa `lesion/` trong Wave 3).
>
> **Wave 3 Gate**: Cả 4 PR (`#13`–`#16`) merge vào `main` và pass full test suite trước khi mở **Wave 4**.

---

## Wave 3 — Dev 1 (`#13` / `EPIC-10b`): B — Luồng Bác sĩ (Phần 2): Pending, Tiếp nhận, Khám & Chốt Bệnh án

- **Người phụ trách**: **Dev 1**
- **Nhánh Git**: `feat/w3-dev1-epic10b-doctor-cases-close` (tạo từ `main` sau Wave 2)
- **Cỡ**: **L**
- **Phụ thuộc (Blocked by)**: Wave 2 (`#9` `EPIC-10a`, `#10` `EPIC-05`, `#12` `EPIC-08`), Wave 1 (`#7` `EPIC-07`)

### Phạm vi file sở hữu (0% trùng với Dev 2, 3, 4)

- **Được phép sửa/tạo**:
  - `src/features/doctor/cases/**`:
    - `screens/DoctorPendingQueueScreen.tsx` (`medrec04`: lọc theo `status`, `patient_id`, `page`, `limit`; hiển thị thẻ tóm tắt `medrec06`; thao tác tiếp nhận ca `medrec07` kèm xử lý lỗi nhận ca trùng `1010`)
    - `screens/DoctorCaseDetailScreen.tsx`:
      - Xem hồ sơ khai báo của Bệnh nhân & cập nhật câu trả lời ở các section `doctor`/`patdoc` (`medrec08`/`medrec10`) bằng cách **import** `<DynamicFormWizard mode="doctor" ... />` từ `src/features/dynamic-form/`
      - Xem lịch sử khám của bệnh nhân (`medrec13`), biểu đồ UAS7 (`uas704` — **import** `<Uas7ChartCard />` từ `src/features/uas7/`) và ảnh tổn thương da (**import** `<LesionProgressGallery />` từ `src/features/lesion/`)
      - Nút mở luồng Chỉ định Xét nghiệm & Kê đơn thuốc qua route `ClinicalFlow` (từ `DoctorRootStack` Wave 0 — truyền `{ medicalRecordId, assignedDoctorId }`)
      - Nhập chỉ dẫn y tế (`instructions`) và **chốt/hủy bệnh án** (`medrec11`: chuyển `status` sang `completed` hoặc `cancelled`, ghi `completed_at`; chỉ `assigned_doctor_id` được phép thực hiện, xử lý lỗi `1009`; khóa chỉnh sửa ngay sau khi `completed`)
  - `src/features/doctor/api/doctorCaseRepository.ts` (`medrec04/05/06/07/08/10/11/13`) & `src/features/doctor/api/doctorCaseMock.ts`
  - `src/features/doctor/navigation/DoctorWorkspaceNavigator.tsx` (gắn màn hình thật cho `DoctorPendingQueue` và `DoctorCaseDetail`)
  - `__tests__/features/doctor/cases/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{dynamic-form,uas7,lesion,medical-record,clinical,ai-predict}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Tài khoản `Doctor` lọc được danh sách hồ sơ `pending`, tiếp nhận ca (`medrec07`, xử lý tốt lỗi trùng `1010`), xem được lịch sử bệnh án + biểu đồ UAS7 + ảnh tổn thương.
- Điền/lưu section `doctor`/`patdoc` qua `medrec10`, chốt/hủy bệnh án qua `medrec11` (chỉ cho `assigned_doctor_id`) và tự động khóa chỉnh sửa sau khi `completed`.
- Nút chuyển sang `ClinicalFlow` truyền đúng `medicalRecordId` và `assignedDoctorId`.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 3 — Dev 2 (`#14` / `EPIC-06`): A2 — Bệnh án, Lịch sử khám, Xét nghiệm & Đơn thuốc (Patient)

- **Người phụ trách**: **Dev 2**
- **Nhánh Git**: `feat/w3-dev2-epic06-patient-medical-record` (tạo từ `main` sau Wave 2)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 2 (`#10` — `EPIC-05`), Wave 1 (`#5` — `EPIC-02`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 3, 4)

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

## Wave 3 — Dev 3 (`#15` / `EPIC-11`): B — Luồng Bác sĩ: Chỉ định Xét nghiệm & Kê đơn thuốc

- **Người phụ trách**: **Dev 3**
- **Nhánh Git**: `feat/w3-dev3-epic11-doctor-lab-prescription` (tạo từ `main` sau Wave 2)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 2 (`#9` — `EPIC-10a`), Wave 0 (`#4` — `clinical.contract.ts`) _(nối route độc lập với `#13` qua `ClinicalFlow` ở `DoctorRootStack`)_

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 4)

- **Được phép sửa/tạo**:
  - `src/features/clinical/**`:
    - `navigation/ClinicalNavigator.tsx` (thay thế stub Wave 0, khớp chính xác 3 màn hình `LabRequest`, `LabResultEntry`, `Prescription` trong `DoctorRootStackParamList.ClinicalFlow`)
    - `api/clinicalRepository.ts` (`lab01` tạo phiếu nhiều hạng mục, `lab02` xem danh sách & kết quả, mock/contract nhập kết quả xét nghiệm theo ADR-0002, `rx01` kê đơn thuốc nhiều dòng `items[]`) & `api/clinicalMock.ts`
    - `utils/clinicalValidators.ts` (Zod schema validate từng dòng xét nghiệm `test_name` không rỗng, từng dòng thuốc `medicine_name`, `dosage`, `frequency`, `duration` không rỗng; kiểm tra quyền `assigned_doctor_id` / xử lý mã lỗi `1009`)
    - `screens/LabRequestScreen.tsx` (thêm/xóa động nhiều hạng mục `items[]`, nhập `note` chung, gửi `lab01`, hiển thị lại danh sách phiếu từ `lab02`)
    - `screens/LabResultEntryScreen.tsx` (nhập `result_value`, `result_note` cho từng hạng mục đang chờ kết quả — mock/contract nội bộ)
    - `screens/PrescriptionScreen.tsx` (thêm/xóa động nhiều dòng thuốc `items[]` gồm `medicine_name`, `dosage`, `frequency`, `duration`, `instruction`, nhập `note` chung, gửi `rx01`, chặn rõ ràng nếu không phải `assigned_doctor_id` — `1009`)
  - `__tests__/features/clinical/**`
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{doctor,medical-record,lesion,ai-predict}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng validation từng dòng thuốc (`items[]`) và từng hạng mục xét nghiệm (`items[]`) trước khi gửi; từ chối mảng rỗng hoặc dòng thiếu trường bắt buộc.
- Unit test kiểm chứng chặn thao tác kê đơn/chỉ định khi không phải `assigned_doctor_id` (client guard + xử lý mã lỗi server `1009`).
- Dữ liệu vừa tạo (`lab01`, nhập kết quả, `rx01`) cập nhật vào React Query cache (`lab02` / `prescription`) để hiển thị lại ngay.
- `npm run typecheck && npm run lint && npm test` pass.

---

## Wave 3 — Dev 4 (`#16` / `EPIC-09`): A3 — Tích hợp AI Predict Client & Fallback vào Luồng Tổn thương

- **Người phụ trách**: **Dev 4**
- **Nhánh Git**: `feat/w3-dev4-epic09-ai-predict-fallback` (tạo từ `main` sau Wave 2)
- **Cỡ**: **M**
- **Phụ thuộc (Blocked by)**: Wave 2 (`#12` — `EPIC-08`)

### Phạm vi file sở hữu (0% trùng với Dev 1, 2, 3)

- **Được phép sửa/tạo**:
  - `src/features/ai-predict/**`:
    - `api/aiPredictClient.ts` (HTTP client tách riêng hoàn toàn khỏi `apiClient` chính, base URL riêng `AI_PREDICT_BASE_URL`, **timeout cứng 5000ms**, không gửi nhầm JWT nội bộ nếu không cấu hình, parse response qua Zod sang `AiPredictResult`: `hives_count`, `local_auas`, `annotated_url?`)
    - `api/aiPredictMock.ts` (mock hỗ trợ giả lập 3 kịch bản: thành công, timeout `> 5s`, lỗi mạng/500)
    - `hooks/useAiPredict.ts` (state machine `idle | predicting | success | fallback_timeout | fallback_error`, cho phép bệnh nhân tự nhập/chỉnh sửa `hives_count` và `local_auas` bất kỳ lúc nào — **tuyệt đối không chặn luồng lưu `lphoto01`** theo ADR-0006)
    - `components/AiPredictResultPanel.tsx` (hiển thị kết quả gợi ý AI + ảnh khoanh vùng `annotated_url` nếu có, hoặc thông báo fallback nhẹ nhàng khi AI timeout/lỗi)
  - `src/features/lesion/screens/LesionPhotoScreen.tsx` (nối `useAiPredict` + `AiPredictResultPanel` vào điểm cắm `AiPredictPort` đã chừa ở Wave 2 để tự điền `hives_count`, `local_auas`, `annotated_url` vào payload `lphoto01`)
  - `__tests__/features/ai-predict/**` & `__tests__/features/lesion/LesionPhotoScreen.test.tsx` (cập nhật nếu cần khi nối `useAiPredict`)
- **CẤM sửa**: `src/core/**`, `src/contracts/**`, `src/features/{doctor,medical-record,clinical,dynamic-form}/**`, `package.json`.

### Tiêu chí nghiệm thu (Acceptance Criteria)

- Unit test kiểm chứng đủ **3 nhánh** của `AiPredictClient` & `useAiPredict`:
  1. AI thành công: điền đúng `hives_count`, `local_auas`, `annotated_url` vào form `lphoto01`.
  2. AI timeout (`> 5000ms`): hủy request đúng hạn, hiển thị thông báo fallback nhẹ nhàng, cho phép tự nhập và lưu `lphoto01` bình thường.
  3. AI trả lỗi (HTTP 500 / network error / payload sai schema): kích hoạt fallback, không bao giờ chặn lưu `lphoto01`.
- `npm run typecheck && npm run lint && npm test` pass.
