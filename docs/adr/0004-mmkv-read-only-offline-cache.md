# 0004. Lưu cache Offline dạng Read-Only bằng `react-native-mmkv` mã hóa (và Mở rộng Hybrid Draft Sync cho Bác sĩ V3)

- **Status**: accepted (amended for Doctor Clinical V3 Offline Draft Sync)

Sử dụng `react-native-mmkv` (bật mã hóa) kết hợp persister của `@tanstack/react-query` để lưu cục bộ cấu trúc `Template` biểu mẫu động và lịch sử câu trả lời bệnh án nhằm đạt thời gian render form `< 500ms` và cho phép xem lại khi mất mạng. Ở phạm vi nền tảng (toàn bộ luồng Bệnh nhân và các thao tác chốt hồ sơ), chế độ offline là **chỉ đọc (Read-only)**: mọi thao tác tạo/cập nhật phía Bệnh nhân (nộp bệnh án, upload ảnh, chấm/sửa điểm UAS7), cài đặt thông báo, tiếp nhận ca và ký chốt ca đều yêu cầu kết nối mạng.

## Considered Options

- **Offline Write Queue toàn hệ thống (SQLite / WatermelonDB + đồng bộ nền)**: Cho phép nhập liệu hoàn toàn khi mất mạng cho cả 2 vai trò nhưng tăng mạnh độ phức tạp xử lý xung đột (ví dụ ràng buộc duy nhất theo ngày của UAS7, upload nhiều ảnh, tranh chấp tiếp nhận ca `1010`).
- **MMKV mã hóa + Read-only Offline (và giới hạn hàng đợi nháp cho Bác sĩ V3)**: Đáp ứng yêu cầu xem lại Templates và lịch sử khi rớt mạng với tốc độ đọc đồng bộ cực nhanh, giảm rủi ro sai lệch dữ liệu ở luồng Bệnh nhân, đồng thời bảo vệ dữ liệu nhập liệu dài của Bác sĩ khi phòng khám chập chờn mạng.

## Consequences

- Khi thiết bị mất mạng (`onlineManager` kiểm tra kết nối tại `QueryPersistProvider.tsx` qua `HEAD https://clients3.google.com/generate_204` mỗi `2500ms` và khi `AppState` chuyển `active`), ứng dụng hiển thị `OfflineBanner` rõ ràng và vô hiệu hóa/cảnh báo ở các hành động bắt buộc trực tuyến.
- Toàn bộ kho cache y tế mã hóa trong MMKV (`drmayday-medical-cache`) bị xóa ngay bởi `clearMedicalCache()` khi người dùng đăng xuất, thu hồi phiên hoặc đổi tài khoản.

## Amendment: Kiến trúc 2 MMKV Instances & Mô hình Hybrid (Doctor Clinical V3)

1. **Tách 2 instance MMKV độc lập (`src/core/storage/mmkvStorage.ts`)**:
   - **`getMedicalMmkv()` (`id: 'drmayday-medical-cache'`, mã hóa AES-128, bị xóa sạch bởi `clearMedicalCache()`)**: lưu React Query persister (`drmayday-react-query-cache`, `staleTime: 5m`, `gcTime/maxAge: 24h`, `queries.networkMode: 'offlineFirst'`, `mutations.networkMode: 'online'`), session metadata (`drmayday-session-meta`), cache trực tiếp Template (`useTemplateCache.ts`) & bệnh án Bệnh nhân (`usePatientRecordCache.ts`), và toàn bộ dữ liệu nháp/adapter lâm sàng V3 (`doctor_clinical_v3:*`, `doctor-clinical:v3:*`).
   - **`getPreferencesMmkv()` (`id: 'drmayday-preferences'`, không mã hóa, giữ lại qua lần đăng xuất)**: lưu cấu hình ưu tiên không nhạy cảm như cache cục bộ `drmayday-user-notification-settings` (`notificationSettingsStore.ts`).
   - **JWT Access & Refresh Token** tách riêng hoàn toàn khỏi MMKV, lưu tại OS Keychain/Keystore (`src/core/storage/keychainTokenStore.ts`, `ACCESSIBLE.AFTER_FIRST_UNLOCK`).
   - _Technical debt đã ghi nhận_: `mmkvStorage.ts` hiện vẫn dùng hằng số `DEFAULT_MEDICAL_ENCRYPTION_KEY = 'drmayday-aes-128'` vì `configureMedicalEncryptionKey()` chưa được gọi lúc khởi động; cần nâng cấp để cấp khóa ngẫu nhiên lưu trong Keychain ở đợt tăng cường bảo mật sau.
2. **Ranh giới Hybrid Offline cho Không gian Bác sĩ V3 (`src/features/doctor-clinical/adapters/`)**:
   - **Giữ nguyên Read-Only (bắt buộc online)**: toàn bộ luồng Bệnh nhân (Dynamic Form, UAS7, Lesion), upload ảnh (`MediaUploadQueue`, `DoctorPhotoCaptureSheet`), `notification-settings`, tạo bệnh nhân/tạo bệnh án hộ, tiếp nhận ca (`claim`), chỉ định/kê đơn (`clinicalRepository`) và **ký/chốt bệnh án** (`doctorSignAdapter.signAndCloseRecord`).
   - **Cho phép Offline Clinical Draft & Auto-Replay Sync Queue**: trên không gian khám Bác sĩ V3, `clinicalDraftStore.ts` lưu bản nháp từng nhóm lâm sàng và xếp hàng `pendingOps` (có chống trùng theo `opKey`) trong `drmayday-medical-cache`, hỗ trợ **15 loại thao tác upsert/idempotent (`ClinicalPendingSyncOpType`)**: `update_exam`, `update_record_admin`, `upsert_chronic_diagnosis`, `upsert_acute_diagnosis`, `upsert_chronic_findings`, `upsert_acute_findings`, `add_vital_signs`, `upsert_self_history`, `upsert_allergy_context`, `upsert_previous_episodes`, `upsert_infection_status`, `upsert_lab_results`, `upsert_stimulation_session`, `create_stimulation_results`, `upsert_proms`.
   - `clinicalDraftSyncEngine.ts` (`syncClinicalDraft` single-flight & `useClinicalDraftSync`) **tự động đồng bộ lại khi mạng chuyển từ `offline → online`** (kèm nút **`Đồng bộ ngay`** trên `PatientStrip`), dừng sớm khi gặp lỗi phân quyền/khóa (`1009`/`1010`). Các adapter bổ trợ (`promsLocalAdapter.ts`, `doctorSignAdapter.ts`, `hisSourceAdapter.ts`) và fallback bản nháp `stop-instructions` (`is_local_draft: true`) cũng tuân thủ lưu trong `drmayday-medical-cache` và bị xóa sạch khi logout.
